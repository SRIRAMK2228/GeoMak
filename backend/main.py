import os
import re
import logging
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List

from fastapi import FastAPI, Depends, HTTPException, Query, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

try:
    from .database import engine, get_db, run_safe_migrations, DATABASE_NAME, IS_DB_CONFIGURED
    from . import models, schemas, crud
    from .auth import (
        ALLOWED_ADMIN_USERNAMES,
        AUTH_COOKIE_NAME,
        TOKEN_TTL_SECONDS,
        check_login_rate_limit,
        clear_failed_logins,
        create_access_token,
        extract_token_from_request,
        get_admin_profile,
        get_client_ip,
        get_current_admin,
        get_jwt_secret,
        get_or_create_admin_password_hash,
        get_token_version,
        hash_password_pbkdf2,
        increment_token_version,
        record_failed_login,
        revoke_token_jti,
        verify_access_token,
        verify_password,
        _set_raw_setting,
    )
except ImportError:
    from database import engine, get_db, run_safe_migrations, DATABASE_NAME, IS_DB_CONFIGURED
    import models, schemas, crud
    from auth import (
        ALLOWED_ADMIN_USERNAMES,
        AUTH_COOKIE_NAME,
        TOKEN_TTL_SECONDS,
        check_login_rate_limit,
        clear_failed_logins,
        create_access_token,
        extract_token_from_request,
        get_admin_profile,
        get_client_ip,
        get_current_admin,
        get_jwt_secret,
        get_or_create_admin_password_hash,
        get_token_version,
        hash_password_pbkdf2,
        increment_token_version,
        record_failed_login,
        revoke_token_jti,
        verify_access_token,
        verify_password,
        _set_raw_setting,
    )

logger = logging.getLogger("geomak_db")

# Ensure schema / additive columns exist at startup without blocking boot if DB temporarily offline
_migration_completed = run_safe_migrations(engine)

IS_PRODUCTION = os.getenv("ENVIRONMENT", "development").strip().lower() == "production"
ENABLE_DOCS = os.getenv("ENABLE_DOCS", "false").strip().lower() == "true"


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _migration_completed
    if not _migration_completed:
        _migration_completed = run_safe_migrations(engine)
    yield


app = FastAPI(
    title="Pro Desk Geomak API",
    description="Enterprise Office Administration and HR Management Backend API powered by Python & PostgreSQL",
    version="2.0.0",
    lifespan=lifespan,
    docs_url=None if (IS_PRODUCTION and not ENABLE_DOCS) else "/docs",
    redoc_url=None if (IS_PRODUCTION and not ENABLE_DOCS) else "/redoc",
    openapi_url=None if (IS_PRODUCTION and not ENABLE_DOCS) else "/openapi.json",
)

# CORS Middleware (Strict explicit origins by default; never enables credentials with wildcard)
DEFAULT_DEV_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000"
raw_origins = os.getenv("CORS_ORIGINS", DEFAULT_DEV_ORIGINS).strip()
if raw_origins == "*":
    allow_origins = ["*"]
    allow_credentials = False
else:
    allow_origins = [o.strip() for o in raw_origins.split(",") if o.strip()]
    allow_credentials = True

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=allow_credentials,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "Origin", "X-Requested-With"],
)
# Compress JSON responses > 500 bytes for fast cloud transfer
app.add_middleware(GZipMiddleware, minimum_size=500)


@app.middleware("http")
async def security_headers_and_db_middleware(request: Request, call_next):
    # On Vercel without a configured cloud PostgreSQL URL, return 503 on data endpoints
    # so the frontend uses persistent browser localStorage instead of ephemeral /tmp containers.
    if (
        not IS_DB_CONFIGURED
        and request.url.path.startswith("/api/")
        and request.url.path not in ("/api/health", "/api/auth/login", "/api/auth/logout")
    ):
        response = JSONResponse(
            status_code=503,
            content={
                "detail": "Cloud PostgreSQL DATABASE_URL / POSTGRES_URL is not configured yet. Using persistent browser storage."
            },
        )
    else:
        response = await call_next(request)

    # Defensive HTTP Security Headers
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=()"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "script-src 'self' 'unsafe-inline'; "
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
        "font-src 'self' https://fonts.gstatic.com data:; "
        "img-src 'self' data: blob: https:; "
        "connect-src 'self'; "
        "frame-ancestors 'none'; "
        "base-uri 'self'; "
        "form-action 'self'"
    )
    if IS_PRODUCTION or request.url.scheme == "https":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

    return response


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled error on {request.method} {request.url.path}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=503,
        content={"detail": "Internal server or database error occurred. Please check server logs."},
    )


# ==============================================================================
# AUTHENTICATION & SESSION MANAGEMENT ENDPOINTS
# ==============================================================================
@app.post("/api/auth/login", tags=["Authentication"])
def login_admin(payload: schemas.LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    client_ip = get_client_ip(request)
    check_login_rate_limit(client_ip)

    username = (payload.username or "").strip()
    password = (payload.password or "").strip()

    if not username or not password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter both username and password.",
        )

    if re.search(r"[A-Z]", username):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username must contain lowercase letters only! Capital letters are not allowed.",
        )

    admin_profile = get_admin_profile(db)
    allowed_usernames = set(ALLOWED_ADMIN_USERNAMES)
    if admin_profile.get("username"):
        allowed_usernames.add(admin_profile["username"].lower())
    if admin_profile.get("email"):
        allowed_usernames.add(admin_profile["email"].lower())

    if username.lower() not in allowed_usernames:
        record_failed_login(client_ip)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid administrator credentials.",
        )

    stored_hash = get_or_create_admin_password_hash(db)
    is_valid, needs_migration, upgraded_hash = verify_password(password, stored_hash)

    if not is_valid:
        record_failed_login(client_ip)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid administrator credentials.",
        )

    clear_failed_logins(client_ip)

    if needs_migration and upgraded_hash:
        try:
            _set_raw_setting(db, "admin_password_hash", upgraded_hash)
        except Exception as mig_err:
            logger.warning(f"Password hash auto-upgrade notice: {mig_err}")

    secret = get_jwt_secret(db)
    token_ver = get_token_version(db)
    access_token, exp = create_access_token(
        username="admin",
        secret_key=secret,
        token_version=token_ver,
        ttl_seconds=TOKEN_TTL_SECONDS,
    )
    user_profile = get_admin_profile(db)

    try:
        crud.create_activity(
            db,
            schemas.ActivityCreate(
                action="Signed In",
                entity="Administrator Portal",
                entityType="Security",
                user=user_profile.get("name", "Admin User"),
                timestamp=datetime.utcnow().isoformat(),
            ),
        )
    except Exception:
        pass

    response.set_cookie(
        key=AUTH_COOKIE_NAME,
        value=access_token,
        httponly=True,
        secure=IS_PRODUCTION or request.url.scheme == "https",
        samesite="lax",
        max_age=TOKEN_TTL_SECONDS,
        path="/",
    )

    return {
        "status": "authenticated",
        "accessToken": access_token,
        "tokenType": "bearer",
        "expiresAt": exp,
        "user": user_profile,
    }


@app.post("/api/auth/logout", tags=["Authentication"])
def logout_admin(request: Request, response: Response, db: Session = Depends(get_db)):
    token = extract_token_from_request(request)
    if token:
        try:
            secret = get_jwt_secret(db)
            payload = verify_access_token(token, secret, expected_version=get_token_version(db))
            revoke_token_jti(str(payload.get("jti", "")), int(payload.get("exp", 0)))
        except Exception:
            pass

    response.delete_cookie(key=AUTH_COOKIE_NAME, path="/")
    return {"status": "logged_out"}


@app.get("/api/auth/me", tags=["Authentication"])
def get_authenticated_user(
    admin_claims: Dict[str, Any] = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return {
        "authenticated": True,
        "user": get_admin_profile(db),
        "expiresAt": admin_claims.get("exp"),
    }


@app.post("/api/auth/change-password", tags=["Authentication"])
def change_admin_password(
    payload: schemas.ChangePasswordRequest,
    request: Request,
    response: Response,
    admin_claims: Dict[str, Any] = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    current_pw = (payload.currentPassword or "").strip()
    new_pw = (payload.newPassword or "").strip()

    if len(new_pw) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be at least 8 characters long.",
        )

    stored_hash = get_or_create_admin_password_hash(db)
    is_valid, _, _ = verify_password(current_pw, stored_hash)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Current password is incorrect.",
        )

    new_hash = hash_password_pbkdf2(new_pw)
    _set_raw_setting(db, "admin_password_hash", new_hash)
    new_version = increment_token_version(db)

    secret = get_jwt_secret(db)
    new_token, exp = create_access_token(
        username="admin",
        secret_key=secret,
        token_version=new_version,
        ttl_seconds=TOKEN_TTL_SECONDS,
    )

    user_profile = get_admin_profile(db)
    try:
        crud.create_activity(
            db,
            schemas.ActivityCreate(
                action="Updated",
                entity=f"{user_profile.get('name', 'Admin')} (Password Updated)",
                entityType="Security",
                user=user_profile.get("name", "Admin User"),
                timestamp=datetime.utcnow().isoformat(),
            ),
        )
    except Exception:
        pass

    response.set_cookie(
        key=AUTH_COOKIE_NAME,
        value=new_token,
        httponly=True,
        secure=IS_PRODUCTION or request.url.scheme == "https",
        samesite="lax",
        max_age=TOKEN_TTL_SECONDS,
        path="/",
    )

    return {
        "status": "password_updated",
        "accessToken": new_token,
        "expiresAt": exp,
    }


# ==============================================================================
# HEALTH & SYSTEM
# ==============================================================================
@app.get("/api/health", tags=["System"])
def health_check(request: Request):
    global _migration_completed
    if not IS_DB_CONFIGURED:
        return {
            "status": "db_disconnected",
            "system": "Pro Desk Geomak Enterprise API",
            "database": "postgresql",
            "database_name": DATABASE_NAME,
            "connected": False,
            "environment": os.getenv("ENVIRONMENT", "production"),
            "counts": None,
            "error": "No cloud PostgreSQL DATABASE_URL or POSTGRES_URL configured.",
            "version": "2.0.0",
        }
    db_connected = False
    error_msg = None
    counts = None
    try:
        from sqlalchemy import text
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            db_connected = True
        if not _migration_completed:
            _migration_completed = run_safe_migrations(engine)
        db = next(get_db())
        try:
            # Only return detailed table counts if caller holds a valid admin token
            token = extract_token_from_request(request)
            if token:
                try:
                    verify_access_token(token, get_jwt_secret(db), expected_version=get_token_version(db))
                    counts = crud.get_table_counts(db)
                except Exception:
                    counts = None
        finally:
            db.close()
    except Exception as e:
        db_connected = False
        logger.warning(f"Database health check warning: {e}")
        error_msg = "Database connection unavailable."

    dialect_name = "postgresql" if "postgres" in engine.dialect.name.lower() else engine.dialect.name

    return {
        "status": "online" if db_connected else "db_disconnected",
        "system": "Pro Desk Geomak Enterprise API",
        "database": dialect_name,
        "database_name": DATABASE_NAME,
        "connected": db_connected,
        "environment": os.getenv("ENVIRONMENT", "development"),
        "counts": counts,
        "error": error_msg,
        "version": "2.0.0",
    }


# ==============================================================================
# DASHBOARD STATS
# ==============================================================================
@app.get(
    "/api/stats",
    response_model=schemas.DashboardStatsOut,
    response_model_by_alias=False,
    tags=["Dashboard"],
    dependencies=[Depends(get_current_admin)],
)
def get_dashboard_metrics(db: Session = Depends(get_db)):
    return crud.get_dashboard_stats(db)


# ==============================================================================
# EMPLOYEES ENDPOINTS
# ==============================================================================
@app.get(
    "/api/employees",
    response_model=List[schemas.EmployeeOut],
    response_model_by_alias=False,
    tags=["Employees"],
    dependencies=[Depends(get_current_admin)],
)
def list_employees(
    skip: int = Query(default=0, ge=0, le=100_000),
    limit: int = Query(default=1000, ge=1, le=2000),
    db: Session = Depends(get_db),
):
    return crud.get_employees(db, skip=skip, limit=limit)


@app.post(
    "/api/employees",
    response_model=schemas.EmployeeOut,
    response_model_by_alias=False,
    status_code=status.HTTP_201_CREATED,
    tags=["Employees"],
    dependencies=[Depends(get_current_admin)],
)
def create_employee(employee: schemas.EmployeeCreate, db: Session = Depends(get_db)):
    existing = crud.find_duplicate_employee(db, employee)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Duplicate Employee Rejected: Employee with this name ({employee.firstName} {employee.lastName}) or email/ID already exists.",
        )
    return crud.create_employee(db, employee)


@app.get(
    "/api/employees/{emp_id}",
    response_model=schemas.EmployeeOut,
    response_model_by_alias=False,
    tags=["Employees"],
    dependencies=[Depends(get_current_admin)],
)
def get_employee(emp_id: str, db: Session = Depends(get_db)):
    emp = crud.get_employee_by_id(db, emp_id)
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")
    return emp


@app.put(
    "/api/employees/{emp_id}",
    response_model=schemas.EmployeeOut,
    response_model_by_alias=False,
    tags=["Employees"],
    dependencies=[Depends(get_current_admin)],
)
def update_employee(emp_id: str, employee: schemas.EmployeeUpdate, db: Session = Depends(get_db)):
    updated = crud.update_employee(db, emp_id, employee)
    if not updated:
        raise HTTPException(status_code=404, detail="Employee not found")
    return updated


@app.delete(
    "/api/employees/{emp_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["Employees"],
    dependencies=[Depends(get_current_admin)],
)
def delete_employee(emp_id: str, db: Session = Depends(get_db)):
    success = crud.delete_employee(db, emp_id)
    if not success:
        raise HTTPException(status_code=404, detail="Employee not found")
    return None


# ==============================================================================
# STANDALONE DOCUMENTS ENDPOINTS (Persisted in PostgreSQL)
# ==============================================================================
@app.get(
    "/api/documents",
    response_model=List[schemas.DocumentOut],
    response_model_by_alias=False,
    tags=["Documents"],
    dependencies=[Depends(get_current_admin)],
)
def list_documents(db: Session = Depends(get_db)):
    return crud.get_documents(db)


@app.post(
    "/api/documents",
    response_model=schemas.DocumentOut,
    response_model_by_alias=False,
    status_code=status.HTTP_201_CREATED,
    tags=["Documents"],
    dependencies=[Depends(get_current_admin)],
)
def create_document(doc: schemas.DocumentCreate, db: Session = Depends(get_db)):
    return crud.create_document(db, doc)


@app.put(
    "/api/documents/{doc_id}",
    response_model=schemas.DocumentOut,
    response_model_by_alias=False,
    tags=["Documents"],
    dependencies=[Depends(get_current_admin)],
)
def update_document(doc_id: str, doc: schemas.DocumentUpdate, db: Session = Depends(get_db)):
    updated = crud.update_document(db, doc_id, doc)
    if not updated:
        raise HTTPException(status_code=404, detail="Document not found")
    return updated


@app.delete(
    "/api/documents/{doc_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["Documents"],
    dependencies=[Depends(get_current_admin)],
)
def delete_document(doc_id: str, db: Session = Depends(get_db)):
    success = crud.delete_document(db, doc_id)
    if not success:
        raise HTTPException(status_code=404, detail="Document not found")
    return None


# ==============================================================================
# VISA TRACKING ENDPOINTS
# ==============================================================================
@app.get(
    "/api/visas",
    response_model=List[schemas.VisaOut],
    response_model_by_alias=False,
    tags=["Visa Tracking"],
    dependencies=[Depends(get_current_admin)],
)
def list_visas(db: Session = Depends(get_db)):
    return crud.get_visas(db)


@app.post(
    "/api/visas",
    response_model=schemas.VisaOut,
    response_model_by_alias=False,
    status_code=status.HTTP_201_CREATED,
    tags=["Visa Tracking"],
    dependencies=[Depends(get_current_admin)],
)
def create_visa(visa: schemas.VisaCreate, db: Session = Depends(get_db)):
    existing = crud.find_duplicate_visa(db, visa)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Duplicate Visa Rejected: Visa number '{visa.visaNumber}' or employee '{visa.employeeName}' already exists.",
        )
    return crud.create_visa(db, visa)


@app.put(
    "/api/visas/{visa_id}",
    response_model=schemas.VisaOut,
    response_model_by_alias=False,
    tags=["Visa Tracking"],
    dependencies=[Depends(get_current_admin)],
)
def update_visa(visa_id: str, visa: schemas.VisaUpdate, db: Session = Depends(get_db)):
    updated = crud.update_visa(db, visa_id, visa)
    if not updated:
        raise HTTPException(status_code=404, detail="Visa record not found")
    return updated


@app.delete(
    "/api/visas/{visa_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["Visa Tracking"],
    dependencies=[Depends(get_current_admin)],
)
def delete_visa(visa_id: str, db: Session = Depends(get_db)):
    success = crud.delete_visa(db, visa_id)
    if not success:
        raise HTTPException(status_code=404, detail="Visa record not found")
    return None


# ==============================================================================
# HEALTH INSURANCE ENDPOINTS
# ==============================================================================
@app.get(
    "/api/insurance",
    response_model=List[schemas.InsuranceOut],
    response_model_by_alias=False,
    tags=["Health Insurance"],
    dependencies=[Depends(get_current_admin)],
)
def list_insurance(db: Session = Depends(get_db)):
    return crud.get_insurance_policies(db)


@app.post(
    "/api/insurance",
    response_model=schemas.InsuranceOut,
    response_model_by_alias=False,
    status_code=status.HTTP_201_CREATED,
    tags=["Health Insurance"],
    dependencies=[Depends(get_current_admin)],
)
def create_insurance(policy: schemas.InsuranceCreate, db: Session = Depends(get_db)):
    existing = crud.find_duplicate_insurance(db, policy)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Duplicate Policy Rejected: Policy number '{policy.policyNumber}' or employee '{policy.employeeName}' already exists.",
        )
    return crud.create_insurance(db, policy)


@app.put(
    "/api/insurance/{ins_id}",
    response_model=schemas.InsuranceOut,
    response_model_by_alias=False,
    tags=["Health Insurance"],
    dependencies=[Depends(get_current_admin)],
)
def update_insurance(ins_id: str, policy: schemas.InsuranceUpdate, db: Session = Depends(get_db)):
    updated = crud.update_insurance(db, ins_id, policy)
    if not updated:
        raise HTTPException(status_code=404, detail="Insurance policy not found")
    return updated


@app.delete(
    "/api/insurance/{ins_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["Health Insurance"],
    dependencies=[Depends(get_current_admin)],
)
def delete_insurance(ins_id: str, db: Session = Depends(get_db)):
    success = crud.delete_insurance(db, ins_id)
    if not success:
        raise HTTPException(status_code=404, detail="Insurance policy not found")
    return None


# ==============================================================================
# TRADE LICENSES ENDPOINTS
# ==============================================================================
@app.get(
    "/api/licenses",
    response_model=List[schemas.LicenseOut],
    response_model_by_alias=False,
    tags=["Trade Licenses"],
    dependencies=[Depends(get_current_admin)],
)
def list_licenses(db: Session = Depends(get_db)):
    return crud.get_licenses(db)


@app.post(
    "/api/licenses",
    response_model=schemas.LicenseOut,
    response_model_by_alias=False,
    status_code=status.HTTP_201_CREATED,
    tags=["Trade Licenses"],
    dependencies=[Depends(get_current_admin)],
)
def create_license(license_in: schemas.LicenseCreate, db: Session = Depends(get_db)):
    existing = crud.find_duplicate_license(db, license_in)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Duplicate License Rejected: License number '{license_in.licenseNumber}' or name already exists.",
        )
    return crud.create_license(db, license_in)


@app.put(
    "/api/licenses/{lic_id}",
    response_model=schemas.LicenseOut,
    response_model_by_alias=False,
    tags=["Trade Licenses"],
    dependencies=[Depends(get_current_admin)],
)
def update_license(lic_id: str, license_in: schemas.LicenseUpdate, db: Session = Depends(get_db)):
    updated = crud.update_license(db, lic_id, license_in)
    if not updated:
        raise HTTPException(status_code=404, detail="Trade license not found")
    return updated


@app.delete(
    "/api/licenses/{lic_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["Trade Licenses"],
    dependencies=[Depends(get_current_admin)],
)
def delete_license(lic_id: str, db: Session = Depends(get_db)):
    success = crud.delete_license(db, lic_id)
    if not success:
        raise HTTPException(status_code=404, detail="Trade license not found")
    return None


# ==============================================================================
# OFFICE TASKS ENDPOINTS
# ==============================================================================
@app.get(
    "/api/tasks",
    response_model=List[schemas.TaskOut],
    response_model_by_alias=False,
    tags=["Office Tasks"],
    dependencies=[Depends(get_current_admin)],
)
def list_tasks(db: Session = Depends(get_db)):
    return crud.get_tasks(db)


@app.post(
    "/api/tasks",
    response_model=schemas.TaskOut,
    response_model_by_alias=False,
    status_code=status.HTTP_201_CREATED,
    tags=["Office Tasks"],
    dependencies=[Depends(get_current_admin)],
)
def create_task(task: schemas.TaskCreate, db: Session = Depends(get_db)):
    existing = crud.find_duplicate_task(db, task)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Duplicate Task Rejected: Task '{task.title}' with due date '{task.dueDate}' already exists.",
        )
    return crud.create_task(db, task)


@app.put(
    "/api/tasks/{task_id}",
    response_model=schemas.TaskOut,
    response_model_by_alias=False,
    tags=["Office Tasks"],
    dependencies=[Depends(get_current_admin)],
)
def update_task(task_id: str, task: schemas.TaskUpdate, db: Session = Depends(get_db)):
    updated = crud.update_task(db, task_id, task)
    if not updated:
        raise HTTPException(status_code=404, detail="Task not found")
    return updated


@app.delete(
    "/api/tasks/{task_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["Office Tasks"],
    dependencies=[Depends(get_current_admin)],
)
def delete_task(task_id: str, db: Session = Depends(get_db)):
    success = crud.delete_task(db, task_id)
    if not success:
        raise HTTPException(status_code=404, detail="Task not found")
    return None


# ==============================================================================
# AUDIT LOG ACTIVITIES ENDPOINTS (Persisted in PostgreSQL)
# ==============================================================================
@app.get(
    "/api/activities",
    response_model=List[schemas.ActivityOut],
    response_model_by_alias=False,
    tags=["Audit Log"],
    dependencies=[Depends(get_current_admin)],
)
def list_activities(db: Session = Depends(get_db)):
    return crud.get_activities(db)


@app.post(
    "/api/activities",
    response_model=schemas.ActivityOut,
    response_model_by_alias=False,
    status_code=status.HTTP_201_CREATED,
    tags=["Audit Log"],
)
def log_activity(
    activity: schemas.ActivityCreate,
    admin_claims: Dict[str, Any] = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    profile = get_admin_profile(db)
    activity.user = profile.get("name") or admin_claims.get("sub") or "Admin User"
    activity.timestamp = datetime.utcnow().isoformat()
    return crud.create_activity(db, activity)


@app.get(
    "/api/notifications",
    tags=["Notifications"],
    dependencies=[Depends(get_current_admin)],
)
def list_notifications():
    return []


# ==============================================================================
# PERSISTENT APP SETTINGS ENDPOINTS (Admin Profile, Notification Rules)
# ==============================================================================
@app.get(
    "/api/settings",
    tags=["Settings"],
    dependencies=[Depends(get_current_admin)],
)
def get_settings(db: Session = Depends(get_db)):
    return {"settings": crud.get_all_settings(db, include_protected=False)}


@app.put(
    "/api/settings",
    tags=["Settings"],
    dependencies=[Depends(get_current_admin)],
)
def update_settings(payload: schemas.AppSettingsPayload, db: Session = Depends(get_db)):
    saved = crud.upsert_settings(db, payload.settings, allow_protected=False)
    return {"status": "saved", "settings": saved}


# ==============================================================================
# DATABASE BACKUP, RESTORE & SYNC ENDPOINTS (Zero Data Loss)
# ==============================================================================
@app.get(
    "/api/sync/snapshot",
    tags=["Backup & Sync"],
    dependencies=[Depends(get_current_admin)],
)
def get_fast_sync_snapshot(db: Session = Depends(get_db)):
    """
    Single-request batch sync endpoint: fetches employees, visas, insurance,
    licenses, tasks, and documents in ONE database session and ONE HTTP round-trip
    instead of 6 separate requests.
    """
    return {
        "employees": [schemas.EmployeeOut.model_validate(e).model_dump(by_alias=False) for e in crud.get_employees(db, limit=2000)],
        "visas": [schemas.VisaOut.model_validate(v).model_dump(by_alias=False) for v in crud.get_visas(db)],
        "insurance": [schemas.InsuranceOut.model_validate(i).model_dump(by_alias=False) for i in crud.get_insurance_policies(db)],
        "licenses": [schemas.LicenseOut.model_validate(l).model_dump(by_alias=False) for l in crud.get_licenses(db)],
        "tasks": [schemas.TaskOut.model_validate(t).model_dump(by_alias=False) for t in crud.get_tasks(db)],
        "documents": [schemas.DocumentOut.model_validate(d).model_dump(by_alias=False) for d in crud.get_documents(db)],
    }


@app.get(
    "/api/backup/export",
    tags=["Backup & Sync"],
    dependencies=[Depends(get_current_admin)],
)
def export_database_backup(db: Session = Depends(get_db)):
    return crud.export_full_backup(db)


@app.post(
    "/api/backup/import",
    tags=["Backup & Sync"],
    dependencies=[Depends(get_current_admin)],
)
def import_database_backup(payload: schemas.BackupPayload, db: Session = Depends(get_db)):
    return crud.import_full_backup(db, payload)


# ==============================================================================
# COMPLIANCE REPORTS SUMMARY
# ==============================================================================
@app.get(
    "/api/reports/summary",
    tags=["Reports"],
    dependencies=[Depends(get_current_admin)],
)
def get_reports_summary(db: Session = Depends(get_db)):
    stats = crud.get_dashboard_stats(db)
    employees = crud.get_employees(db)
    visas = crud.get_visas(db)
    licenses = crud.get_licenses(db)

    return {
        "stats": stats,
        "departmentBreakdown": [
            {"department": dept, "count": len([e for e in employees if e.department == dept])}
            for dept in set(e.department for e in employees if e.department)
        ],
        "visaStatusBreakdown": [
            {"status": "Active", "count": len([v for v in visas if v.status == "Active"])},
            {"status": "Expiring Soon", "count": len([v for v in visas if v.status == "Expiring Soon"])},
            {"status": "Expired", "count": len([v for v in visas if v.status == "Expired"])},
            {"status": "In Process", "count": len([v for v in visas if v.status == "In Process"])},
        ],
        "licenseTotalCost": sum(l.cost for l in licenses if l.cost),
    }


# ==============================================================================
# PRODUCTION FRONTEND STATIC SERVING (Single-Server Online Deployment)
# ==============================================================================
DIST_DIR = Path(__file__).resolve().parent.parent / "dist"
if DIST_DIR.exists() and (DIST_DIR / "index.html").exists():
    assets_dir = DIST_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend-assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_react_spa(full_path: str):
        # Never swallow API routes with SPA fallback
        if full_path.startswith("api/") or full_path == "api":
            raise HTTPException(status_code=404, detail="API endpoint not found")
        resolved_dist = DIST_DIR.resolve()
        candidate = (resolved_dist / full_path).resolve()
        if full_path and candidate.is_file() and candidate.is_relative_to(resolved_dist):
            return FileResponse(str(candidate))
        return FileResponse(str(resolved_dist / "index.html"))
