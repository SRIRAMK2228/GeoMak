import os
import logging
from contextlib import asynccontextmanager
from pathlib import Path
from typing import List

from fastapi import FastAPI, Depends, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

try:
    from .database import engine, get_db, run_safe_migrations, DATABASE_NAME, IS_DB_CONFIGURED
    from . import models, schemas, crud
except ImportError:
    from database import engine, get_db, run_safe_migrations, DATABASE_NAME, IS_DB_CONFIGURED
    import models, schemas, crud

logger = logging.getLogger("geomak_db")

# Ensure schema / additive columns exist at startup without blocking boot if DB temporarily offline
_migration_completed = run_safe_migrations(engine)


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
)

# CORS Middleware (Configured via CORS_ORIGINS for online multi-origin hosting)
raw_origins = os.getenv("CORS_ORIGINS", "*").strip()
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
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def check_db_configured_middleware(request: Request, call_next):
    # On Vercel without a configured cloud PostgreSQL URL, return 503 on data endpoints
    # so the frontend uses persistent browser localStorage instead of ephemeral /tmp containers.
    if not IS_DB_CONFIGURED and request.url.path.startswith("/api/") and request.url.path != "/api/health":
        return JSONResponse(
            status_code=503,
            content={
                "detail": "Cloud PostgreSQL DATABASE_URL / POSTGRES_URL is not configured yet. Using persistent browser storage."
            },
        )
    return await call_next(request)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled error on {request.method} {request.url.path}: {exc}")
    return JSONResponse(
        status_code=503,
        content={"detail": f"Server database error: {str(exc)}"},
    )


# ==============================================================================
# HEALTH & SYSTEM
# ==============================================================================
@app.get("/api/health", tags=["System"])
def health_check():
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
            "error": "No cloud PostgreSQL DATABASE_URL or POSTGRES_URL configured in Vercel Environment Variables.",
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
            counts = crud.get_table_counts(db)
        finally:
            db.close()
    except Exception as e:
        db_connected = False
        error_msg = str(e)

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
@app.get("/api/stats", response_model=schemas.DashboardStatsOut, response_model_by_alias=False, tags=["Dashboard"])
def get_dashboard_metrics(db: Session = Depends(get_db)):
    return crud.get_dashboard_stats(db)


# ==============================================================================
# EMPLOYEES ENDPOINTS
# ==============================================================================
@app.get("/api/employees", response_model=List[schemas.EmployeeOut], response_model_by_alias=False, tags=["Employees"])
def list_employees(skip: int = 0, limit: int = 1000, db: Session = Depends(get_db)):
    return crud.get_employees(db, skip=skip, limit=limit)


@app.post("/api/employees", response_model=schemas.EmployeeOut, response_model_by_alias=False, status_code=status.HTTP_201_CREATED, tags=["Employees"])
def create_employee(employee: schemas.EmployeeCreate, db: Session = Depends(get_db)):
    existing = crud.find_duplicate_employee(db, employee)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Duplicate Employee Rejected: Employee with this name ({employee.firstName} {employee.lastName}) or email/ID already exists.",
        )
    return crud.create_employee(db, employee)


@app.get("/api/employees/{emp_id}", response_model=schemas.EmployeeOut, response_model_by_alias=False, tags=["Employees"])
def get_employee(emp_id: str, db: Session = Depends(get_db)):
    emp = crud.get_employee_by_id(db, emp_id)
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")
    return emp


@app.put("/api/employees/{emp_id}", response_model=schemas.EmployeeOut, response_model_by_alias=False, tags=["Employees"])
def update_employee(emp_id: str, employee: schemas.EmployeeUpdate, db: Session = Depends(get_db)):
    updated = crud.update_employee(db, emp_id, employee)
    if not updated:
        raise HTTPException(status_code=404, detail="Employee not found")
    return updated


@app.delete("/api/employees/{emp_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Employees"])
def delete_employee(emp_id: str, db: Session = Depends(get_db)):
    success = crud.delete_employee(db, emp_id)
    if not success:
        raise HTTPException(status_code=404, detail="Employee not found")
    return None


# ==============================================================================
# STANDALONE DOCUMENTS ENDPOINTS (Persisted in PostgreSQL)
# ==============================================================================
@app.get("/api/documents", response_model=List[schemas.DocumentOut], response_model_by_alias=False, tags=["Documents"])
def list_documents(db: Session = Depends(get_db)):
    return crud.get_documents(db)


@app.post("/api/documents", response_model=schemas.DocumentOut, response_model_by_alias=False, status_code=status.HTTP_201_CREATED, tags=["Documents"])
def create_document(doc: schemas.DocumentCreate, db: Session = Depends(get_db)):
    return crud.create_document(db, doc)


@app.put("/api/documents/{doc_id}", response_model=schemas.DocumentOut, response_model_by_alias=False, tags=["Documents"])
def update_document(doc_id: str, doc: schemas.DocumentUpdate, db: Session = Depends(get_db)):
    updated = crud.update_document(db, doc_id, doc)
    if not updated:
        raise HTTPException(status_code=404, detail="Document not found")
    return updated


@app.delete("/api/documents/{doc_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Documents"])
def delete_document(doc_id: str, db: Session = Depends(get_db)):
    success = crud.delete_document(db, doc_id)
    if not success:
        raise HTTPException(status_code=404, detail="Document not found")
    return None


# ==============================================================================
# VISA TRACKING ENDPOINTS
# ==============================================================================
@app.get("/api/visas", response_model=List[schemas.VisaOut], response_model_by_alias=False, tags=["Visa Tracking"])
def list_visas(db: Session = Depends(get_db)):
    return crud.get_visas(db)


@app.post("/api/visas", response_model=schemas.VisaOut, response_model_by_alias=False, status_code=status.HTTP_201_CREATED, tags=["Visa Tracking"])
def create_visa(visa: schemas.VisaCreate, db: Session = Depends(get_db)):
    existing = crud.find_duplicate_visa(db, visa)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Duplicate Visa Rejected: Visa number '{visa.visaNumber}' or employee '{visa.employeeName}' already exists.",
        )
    return crud.create_visa(db, visa)


@app.put("/api/visas/{visa_id}", response_model=schemas.VisaOut, response_model_by_alias=False, tags=["Visa Tracking"])
def update_visa(visa_id: str, visa: schemas.VisaUpdate, db: Session = Depends(get_db)):
    updated = crud.update_visa(db, visa_id, visa)
    if not updated:
        raise HTTPException(status_code=404, detail="Visa record not found")
    return updated


@app.delete("/api/visas/{visa_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Visa Tracking"])
def delete_visa(visa_id: str, db: Session = Depends(get_db)):
    success = crud.delete_visa(db, visa_id)
    if not success:
        raise HTTPException(status_code=404, detail="Visa record not found")
    return None


# ==============================================================================
# HEALTH INSURANCE ENDPOINTS
# ==============================================================================
@app.get("/api/insurance", response_model=List[schemas.InsuranceOut], response_model_by_alias=False, tags=["Health Insurance"])
def list_insurance(db: Session = Depends(get_db)):
    return crud.get_insurance_policies(db)


@app.post("/api/insurance", response_model=schemas.InsuranceOut, response_model_by_alias=False, status_code=status.HTTP_201_CREATED, tags=["Health Insurance"])
def create_insurance(policy: schemas.InsuranceCreate, db: Session = Depends(get_db)):
    existing = crud.find_duplicate_insurance(db, policy)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Duplicate Policy Rejected: Policy number '{policy.policyNumber}' or employee '{policy.employeeName}' already exists.",
        )
    return crud.create_insurance(db, policy)


@app.put("/api/insurance/{ins_id}", response_model=schemas.InsuranceOut, response_model_by_alias=False, tags=["Health Insurance"])
def update_insurance(ins_id: str, policy: schemas.InsuranceUpdate, db: Session = Depends(get_db)):
    updated = crud.update_insurance(db, ins_id, policy)
    if not updated:
        raise HTTPException(status_code=404, detail="Insurance policy not found")
    return updated


@app.delete("/api/insurance/{ins_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Health Insurance"])
def delete_insurance(ins_id: str, db: Session = Depends(get_db)):
    success = crud.delete_insurance(db, ins_id)
    if not success:
        raise HTTPException(status_code=404, detail="Insurance policy not found")
    return None


# ==============================================================================
# TRADE LICENSES ENDPOINTS
# ==============================================================================
@app.get("/api/licenses", response_model=List[schemas.LicenseOut], response_model_by_alias=False, tags=["Trade Licenses"])
def list_licenses(db: Session = Depends(get_db)):
    return crud.get_licenses(db)


@app.post("/api/licenses", response_model=schemas.LicenseOut, response_model_by_alias=False, status_code=status.HTTP_201_CREATED, tags=["Trade Licenses"])
def create_license(license_in: schemas.LicenseCreate, db: Session = Depends(get_db)):
    existing = crud.find_duplicate_license(db, license_in)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Duplicate License Rejected: License number '{license_in.licenseNumber}' or name already exists.",
        )
    return crud.create_license(db, license_in)


@app.put("/api/licenses/{lic_id}", response_model=schemas.LicenseOut, response_model_by_alias=False, tags=["Trade Licenses"])
def update_license(lic_id: str, license_in: schemas.LicenseUpdate, db: Session = Depends(get_db)):
    updated = crud.update_license(db, lic_id, license_in)
    if not updated:
        raise HTTPException(status_code=404, detail="Trade license not found")
    return updated


@app.delete("/api/licenses/{lic_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Trade Licenses"])
def delete_license(lic_id: str, db: Session = Depends(get_db)):
    success = crud.delete_license(db, lic_id)
    if not success:
        raise HTTPException(status_code=404, detail="Trade license not found")
    return None


# ==============================================================================
# OFFICE TASKS ENDPOINTS
# ==============================================================================
@app.get("/api/tasks", response_model=List[schemas.TaskOut], response_model_by_alias=False, tags=["Office Tasks"])
def list_tasks(db: Session = Depends(get_db)):
    return crud.get_tasks(db)


@app.post("/api/tasks", response_model=schemas.TaskOut, response_model_by_alias=False, status_code=status.HTTP_201_CREATED, tags=["Office Tasks"])
def create_task(task: schemas.TaskCreate, db: Session = Depends(get_db)):
    existing = crud.find_duplicate_task(db, task)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Duplicate Task Rejected: Task '{task.title}' with due date '{task.dueDate}' already exists.",
        )
    return crud.create_task(db, task)


@app.put("/api/tasks/{task_id}", response_model=schemas.TaskOut, response_model_by_alias=False, tags=["Office Tasks"])
def update_task(task_id: str, task: schemas.TaskUpdate, db: Session = Depends(get_db)):
    updated = crud.update_task(db, task_id, task)
    if not updated:
        raise HTTPException(status_code=404, detail="Task not found")
    return updated


@app.delete("/api/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Office Tasks"])
def delete_task(task_id: str, db: Session = Depends(get_db)):
    success = crud.delete_task(db, task_id)
    if not success:
        raise HTTPException(status_code=404, detail="Task not found")
    return None


# ==============================================================================
# AUDIT LOG ACTIVITIES ENDPOINTS (Persisted in PostgreSQL)
# ==============================================================================
@app.get("/api/activities", response_model=List[schemas.ActivityOut], response_model_by_alias=False, tags=["Audit Log"])
def list_activities(db: Session = Depends(get_db)):
    return crud.get_activities(db)


@app.post("/api/activities", response_model=schemas.ActivityOut, response_model_by_alias=False, status_code=status.HTTP_201_CREATED, tags=["Audit Log"])
def log_activity(activity: schemas.ActivityCreate, db: Session = Depends(get_db)):
    return crud.create_activity(db, activity)


@app.get("/api/notifications", tags=["Notifications"])
def list_notifications():
    return []


# ==============================================================================
# PERSISTENT APP SETTINGS ENDPOINTS (Admin Profile, Auth Hash, Notification Rules)
# ==============================================================================
@app.get("/api/settings", tags=["Settings"])
def get_settings(db: Session = Depends(get_db)):
    return {"settings": crud.get_all_settings(db)}


@app.put("/api/settings", tags=["Settings"])
def update_settings(payload: schemas.AppSettingsPayload, db: Session = Depends(get_db)):
    saved = crud.upsert_settings(db, payload.settings)
    return {"status": "saved", "settings": saved}


# ==============================================================================
# DATABASE BACKUP, RESTORE & SYNC ENDPOINTS (Zero Data Loss)
# ==============================================================================
@app.get("/api/backup/export", tags=["Backup & Sync"])
def export_database_backup(db: Session = Depends(get_db)):
    return crud.export_full_backup(db)


@app.post("/api/backup/import", tags=["Backup & Sync"])
def import_database_backup(payload: schemas.BackupPayload, db: Session = Depends(get_db)):
    return crud.import_full_backup(db, payload)


# ==============================================================================
# COMPLIANCE REPORTS SUMMARY
# ==============================================================================
@app.get("/api/reports/summary", tags=["Reports"])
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
        candidate = (DIST_DIR / full_path).resolve()
        if full_path and candidate.is_file() and str(candidate).startswith(str(DIST_DIR.resolve())):
            return FileResponse(str(candidate))
        return FileResponse(str(DIST_DIR / "index.html"))
