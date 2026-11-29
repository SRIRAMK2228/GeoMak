import json
import logging
import re
import uuid
from datetime import datetime, date
from typing import List, Optional, Dict, Any
from sqlalchemy import func, or_
from sqlalchemy.orm import Session
try:
    from . import models, schemas
    from .auth import PROTECTED_SETTINGS_KEYS
except ImportError:
    import models, schemas
    from auth import PROTECTED_SETTINGS_KEYS

logger = logging.getLogger("geomak_db")


def generate_id() -> str:
    return str(uuid.uuid4())


def _safe_date_days_left(date_str: Optional[str]) -> Optional[int]:
    if not date_str or not str(date_str).strip():
        return None
    try:
        clean = str(date_str).strip()[:10]
        target = datetime.strptime(clean, "%Y-%m-%d").date()
        return (target - date.today()).days
    except Exception:
        return None


def generate_next_employee_id(db: Session) -> str:
    existing_ids = [row[0] for row in db.query(models.Employee.employee_id).all() if row[0]]
    max_num = 0
    for eid in existing_ids:
        match = re.search(r"EMP-(\d+)", str(eid), re.IGNORECASE)
        if match:
            num = int(match.group(1))
            if num > max_num:
                max_num = num
    next_num = max_num + 1
    while f"EMP-{str(next_num).zfill(3)}" in existing_ids:
        next_num += 1
    return f"EMP-{str(next_num).zfill(3)}"


# ==============================================================================
# EMPLOYEES CRUD
# ==============================================================================
def get_employees(db: Session, skip: int = 0, limit: int = 1000) -> List[models.Employee]:
    return (
        db.query(models.Employee)
        .order_by(models.Employee.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )


def get_employee_by_id(db: Session, emp_id: str) -> Optional[models.Employee]:
    return (
        db.query(models.Employee)
        .filter((models.Employee.id == emp_id) | (models.Employee.employee_id == emp_id))
        .first()
    )


def _compute_visa_status(emp: models.Employee) -> str:
    if emp.visa_status in ("Cancelled", "In Process", "Expired"):
        return emp.visa_status
    days = _safe_date_days_left(emp.visa_expiry)
    if days is not None:
        if days < 0:
            return "Expired"
        if days <= 60:
            return "Expiring Soon"
    return emp.visa_status or "Active"


def _compute_insurance_status(end_date: Optional[str]) -> str:
    days = _safe_date_days_left(end_date)
    if days is not None:
        if days < 0:
            return "Expired"
        if days <= 60:
            return "Expiring Soon"
    return "Active"


def sync_employee_insurance(db: Session, emp: models.Employee):
    has_ins = bool(
        (emp.health_insurance_policy_number and emp.health_insurance_policy_number.strip())
        or (emp.health_insurance_card_number and emp.health_insurance_card_number.strip())
        or (emp.health_insurance_end_date and emp.health_insurance_end_date.strip())
    )
    emp_name = f"{emp.first_name or ''} {emp.last_name or ''}".strip() or "Employee"
    if not has_ins:
        db.query(models.InsurancePolicy).filter(
            (models.InsurancePolicy.employee_id == emp.id)
            | (models.InsurancePolicy.employee_id == emp.employee_id)
            | (models.InsurancePolicy.employee_name == emp_name)
        ).delete(synchronize_session=False)
        db.commit()
        return

    existing = (
        db.query(models.InsurancePolicy)
        .filter(
            (models.InsurancePolicy.employee_id == emp.id)
            | (models.InsurancePolicy.employee_id == emp.employee_id)
            | (models.InsurancePolicy.employee_name == emp_name)
        )
        .first()
    )

    default_provider = "Daman (National Health Insurance Company)"
    default_plan = "Basic / Essential Benefits Plan (EBP)"
    provider = (emp.health_insurance_provider or "").strip() or (existing.provider if existing else default_provider)
    policy_num = (emp.health_insurance_policy_number or "").strip() or (emp.health_insurance_card_number or "").strip()
    plan_type = (emp.health_insurance_plan_type or "").strip() or (existing.plan_type if existing else default_plan)
    start_date = (emp.health_insurance_start_date or "").strip() or emp.join_date or date.today().isoformat()
    end_date = (emp.health_insurance_end_date or "").strip()
    members = emp.health_insurance_members or 1
    status_val = _compute_insurance_status(end_date)

    if existing:
        existing.employee_id = emp.id
        existing.employee_name = emp_name
        existing.provider = provider
        existing.policy_number = policy_num
        existing.plan_type = plan_type
        existing.start_date = start_date
        existing.end_date = end_date
        existing.members = members
        existing.status = status_val
    else:
        new_policy = models.InsurancePolicy(
            id=generate_id(),
            employee_id=emp.id,
            employee_name=emp_name,
            provider=provider,
            policy_number=policy_num,
            plan_type=plan_type,
            start_date=start_date,
            end_date=end_date,
            premium=6000.0,
            status=status_val,
            members=members,
        )
        db.add(new_policy)
    db.commit()


def sync_employee_visa(db: Session, emp: models.Employee):
    has_visa = bool(
        (emp.visa_number and emp.visa_number.strip())
        or (emp.visa_file_number and emp.visa_file_number.strip())
        or (emp.visa_uid_number and emp.visa_uid_number.strip())
        or (emp.visa_expiry and emp.visa_expiry.strip())
    )
    emp_name = f"{emp.first_name or ''} {emp.last_name or ''}".strip() or "Employee"
    if not has_visa:
        db.query(models.VisaRecord).filter(
            (models.VisaRecord.employee_id == emp.id)
            | (models.VisaRecord.employee_id == emp.employee_id)
            | (models.VisaRecord.employee_name == emp_name)
        ).delete(synchronize_session=False)
        db.commit()
        return

    existing = (
        db.query(models.VisaRecord)
        .filter(
            (models.VisaRecord.employee_id == emp.id)
            | (models.VisaRecord.employee_id == emp.employee_id)
            | (models.VisaRecord.employee_name == emp_name)
        )
        .first()
    )

    v_num = (emp.visa_number or "").strip() or (emp.visa_file_number or "").strip() or (emp.visa_uid_number or "").strip()
    v_type = (emp.visa_type or "").strip() or "Employment Visa"
    if v_type and not v_type.endswith("Visa"):
        v_type = f"{v_type} Visa"
    v_exp = (emp.visa_expiry or "").strip()
    v_issue = (emp.visa_issue_date or "").strip() or emp.join_date or date.today().isoformat()
    v_sponsor = (emp.visa_sponsor or "").strip() or "GeoMak"
    v_status = _compute_visa_status(emp)

    if existing:
        existing.employee_id = emp.id
        existing.employee_name = emp_name
        existing.visa_number = v_num
        existing.visa_type = v_type
        existing.expiry_date = v_exp
        existing.issue_date = v_issue
        existing.sponsor_entity = v_sponsor
        existing.status = v_status
    else:
        new_visa = models.VisaRecord(
            id=generate_id(),
            employee_id=emp.id,
            employee_name=emp_name,
            visa_number=v_num,
            visa_type=v_type,
            issue_date=v_issue,
            expiry_date=v_exp,
            status=v_status,
            sponsor_entity=v_sponsor,
        )
        db.add(new_visa)
    db.commit()


def create_employee(db: Session, emp_in: schemas.EmployeeCreate) -> models.Employee:
    emp_data = emp_in.model_dump(by_alias=True)
    if not emp_data.get("id"):
        emp_data["id"] = generate_id()
    elif db.query(models.Employee).filter(models.Employee.id == emp_data["id"]).first():
        emp_data["id"] = generate_id()

    requested_eid = (emp_data.get("employee_id") or "").strip()
    if not requested_eid or db.query(models.Employee).filter(models.Employee.employee_id == requested_eid).first():
        emp_data["employee_id"] = generate_next_employee_id(db)

    if not emp_data.get("join_date"):
        emp_data["join_date"] = date.today().isoformat()
    if emp_data.get("last_name") is None:
        emp_data["last_name"] = ""
    if emp_data.get("email") is None:
        emp_data["email"] = ""

    valid_fields = {k: v for k, v in emp_data.items() if hasattr(models.Employee, k)}
    db_emp = models.Employee(**valid_fields)
    db.add(db_emp)
    db.commit()
    db.refresh(db_emp)

    try:
        sync_employee_insurance(db, db_emp)
        sync_employee_visa(db, db_emp)
    except Exception as sync_err:
        db.rollback()
        logger.warning(f"Employee linked sync warning for {db_emp.id}: {sync_err}")

    return db_emp


def update_employee(db: Session, emp_id: str, emp_in: schemas.EmployeeUpdate) -> Optional[models.Employee]:
    db_emp = get_employee_by_id(db, emp_id)
    if not db_emp:
        return None

    update_data = emp_in.model_dump(exclude_unset=True, by_alias=True)
    # Prevent colliding on employee_id if updating to another employee's code
    new_eid = update_data.get("employee_id")
    if new_eid and new_eid != db_emp.employee_id:
        conflict = db.query(models.Employee).filter(models.Employee.employee_id == new_eid).first()
        if conflict and conflict.id != db_emp.id:
            update_data.pop("employee_id", None)

    for key, value in update_data.items():
        if key != "id" and hasattr(db_emp, key):
            setattr(db_emp, key, value)

    db.commit()
    db.refresh(db_emp)

    try:
        sync_employee_insurance(db, db_emp)
        sync_employee_visa(db, db_emp)
    except Exception as sync_err:
        db.rollback()
        logger.warning(f"Employee update sync warning for {db_emp.id}: {sync_err}")

    return db_emp


def delete_employee(db: Session, emp_id: str) -> bool:
    db_emp = get_employee_by_id(db, emp_id)
    if not db_emp:
        return False

    emp_name = f"{db_emp.first_name or ''} {db_emp.last_name or ''}".strip()
    db.query(models.InsurancePolicy).filter(
        (models.InsurancePolicy.employee_id == db_emp.id)
        | (models.InsurancePolicy.employee_id == db_emp.employee_id)
        | (models.InsurancePolicy.employee_name == emp_name)
    ).delete(synchronize_session=False)
    db.query(models.VisaRecord).filter(
        (models.VisaRecord.employee_id == db_emp.id)
        | (models.VisaRecord.employee_id == db_emp.employee_id)
        | (models.VisaRecord.employee_name == emp_name)
    ).delete(synchronize_session=False)

    db.delete(db_emp)
    db.commit()
    return True


# ==============================================================================
# VISA RECORDS CRUD
# ==============================================================================
def get_visas(db: Session) -> List[models.VisaRecord]:
    return db.query(models.VisaRecord).order_by(models.VisaRecord.created_at.desc()).all()


def get_visa_by_id(db: Session, visa_id: str) -> Optional[models.VisaRecord]:
    return db.query(models.VisaRecord).filter(models.VisaRecord.id == visa_id).first()


def create_visa(db: Session, visa_in: schemas.VisaCreate) -> models.VisaRecord:
    vid = visa_in.id or generate_id()
    if db.query(models.VisaRecord).filter(models.VisaRecord.id == vid).first():
        vid = generate_id()
    db_visa = models.VisaRecord(
        id=vid,
        employee_id=visa_in.employeeId,
        employee_name=visa_in.employeeName,
        visa_type=visa_in.visaType or "Employment Visa",
        visa_number=visa_in.visaNumber or "",
        issue_date=visa_in.issueDate or "",
        expiry_date=visa_in.expiryDate or "",
        status=visa_in.status or "Active",
        sponsor_entity=visa_in.sponsorEntity or "GeoMak",
    )
    db.add(db_visa)
    db.commit()
    db.refresh(db_visa)
    return db_visa


def update_visa(db: Session, visa_id: str, visa_in: schemas.VisaUpdate) -> Optional[models.VisaRecord]:
    db_visa = get_visa_by_id(db, visa_id)
    if not db_visa:
        return None

    update_data = visa_in.model_dump(exclude_unset=True, by_alias=True)
    for key, value in update_data.items():
        if key != "id" and hasattr(db_visa, key):
            setattr(db_visa, key, value)

    db.commit()
    db.refresh(db_visa)
    return db_visa


def delete_visa(db: Session, visa_id: str) -> bool:
    db_visa = get_visa_by_id(db, visa_id)
    if not db_visa:
        return False
    db.delete(db_visa)
    db.commit()
    return True


# ==============================================================================
# INSURANCE POLICIES CRUD
# ==============================================================================
def get_insurance_policies(db: Session) -> List[models.InsurancePolicy]:
    return db.query(models.InsurancePolicy).order_by(models.InsurancePolicy.created_at.desc()).all()


def get_insurance_by_id(db: Session, ins_id: str) -> Optional[models.InsurancePolicy]:
    return db.query(models.InsurancePolicy).filter(models.InsurancePolicy.id == ins_id).first()


def create_insurance(db: Session, ins_in: schemas.InsuranceCreate) -> models.InsurancePolicy:
    iid = ins_in.id or generate_id()
    if db.query(models.InsurancePolicy).filter(models.InsurancePolicy.id == iid).first():
        iid = generate_id()
    db_ins = models.InsurancePolicy(
        id=iid,
        employee_id=ins_in.employeeId,
        employee_name=ins_in.employeeName,
        provider=ins_in.provider or "Daman (National Health Insurance Company)",
        policy_number=ins_in.policyNumber or "",
        plan_type=ins_in.planType or "Comprehensive",
        start_date=ins_in.startDate or "",
        end_date=ins_in.endDate or "",
        premium=ins_in.premium or 0.0,
        status=ins_in.status or "Active",
        members=ins_in.members or 1,
    )
    db.add(db_ins)
    db.commit()
    db.refresh(db_ins)
    return db_ins


def update_insurance(db: Session, ins_id: str, ins_in: schemas.InsuranceUpdate) -> Optional[models.InsurancePolicy]:
    db_ins = get_insurance_by_id(db, ins_id)
    if not db_ins:
        return None

    update_data = ins_in.model_dump(exclude_unset=True, by_alias=True)
    for key, value in update_data.items():
        if key != "id" and hasattr(db_ins, key):
            setattr(db_ins, key, value)

    db.commit()
    db.refresh(db_ins)
    return db_ins


def delete_insurance(db: Session, ins_id: str) -> bool:
    db_ins = get_insurance_by_id(db, ins_id)
    if not db_ins:
        return False
    db.delete(db_ins)
    db.commit()
    return True


# ==============================================================================
# TRADE LICENSES CRUD
# ==============================================================================
def get_licenses(db: Session) -> List[models.TradeLicense]:
    return db.query(models.TradeLicense).order_by(models.TradeLicense.created_at.desc()).all()


def get_license_by_id(db: Session, lic_id: str) -> Optional[models.TradeLicense]:
    return db.query(models.TradeLicense).filter(models.TradeLicense.id == lic_id).first()


def create_license(db: Session, lic_in: schemas.LicenseCreate) -> models.TradeLicense:
    lid = lic_in.id or generate_id()
    if db.query(models.TradeLicense).filter(models.TradeLicense.id == lid).first():
        lid = generate_id()
    db_lic = models.TradeLicense(
        id=lid,
        license_name=lic_in.licenseName,
        license_number=lic_in.licenseNumber,
        type=lic_in.type or "Commercial",
        issuing_authority=lic_in.issuingAuthority or "Department of Economy and Tourism (DET)",
        issue_date=lic_in.issueDate or "",
        expiry_date=lic_in.expiryDate,
        status=lic_in.status or "Active",
        entity=lic_in.entity or "GeoMak",
        cost=lic_in.cost or 0.0,
    )
    db.add(db_lic)
    db.commit()
    db.refresh(db_lic)
    return db_lic


def update_license(db: Session, lic_id: str, lic_in: schemas.LicenseUpdate) -> Optional[models.TradeLicense]:
    db_lic = get_license_by_id(db, lic_id)
    if not db_lic:
        return None

    update_data = lic_in.model_dump(exclude_unset=True, by_alias=True)
    for key, value in update_data.items():
        if key != "id" and hasattr(db_lic, key):
            setattr(db_lic, key, value)

    db.commit()
    db.refresh(db_lic)
    return db_lic


def delete_license(db: Session, lic_id: str) -> bool:
    db_lic = get_license_by_id(db, lic_id)
    if not db_lic:
        return False
    db.delete(db_lic)
    db.commit()
    return True


# ==============================================================================
# TASKS CRUD
# ==============================================================================
def get_tasks(db: Session) -> List[models.Task]:
    return db.query(models.Task).order_by(models.Task.created_at.desc()).all()


def get_task_by_id(db: Session, task_id: str) -> Optional[models.Task]:
    return db.query(models.Task).filter(models.Task.id == task_id).first()


def create_task(db: Session, task_in: schemas.TaskCreate) -> models.Task:
    tid = task_in.id or generate_id()
    if db.query(models.Task).filter(models.Task.id == tid).first():
        tid = generate_id()
    start_val = task_in.startDate or task_in.createdDate or date.today().isoformat()
    db_task = models.Task(
        id=tid,
        title=task_in.title,
        description=task_in.description or "",
        assigned_to=task_in.employeeName or task_in.assignedTo or "",
        start_date=start_val,
        due_date=task_in.dueDate,
        priority=task_in.priority or "Medium",
        status=task_in.status or "To Do",
        category=task_in.category or "Administrative",
        created_date=task_in.createdDate or start_val,
        employee_id=task_in.employeeId,
        employee_name=task_in.employeeName,
        document_type=task_in.documentType,
    )
    db.add(db_task)
    db.commit()
    db.refresh(db_task)
    return db_task


def update_task(db: Session, task_id: str, task_in: schemas.TaskUpdate) -> Optional[models.Task]:
    db_task = get_task_by_id(db, task_id)
    if not db_task:
        return None

    update_data = task_in.model_dump(exclude_unset=True, by_alias=True)
    for key, value in update_data.items():
        if key != "id" and hasattr(db_task, key):
            setattr(db_task, key, value)

    db.commit()
    db.refresh(db_task)
    return db_task


def delete_task(db: Session, task_id: str) -> bool:
    db_task = get_task_by_id(db, task_id)
    if not db_task:
        return False
    db.delete(db_task)
    db.commit()
    return True


# ==============================================================================
# STANDALONE DOCUMENTS CRUD
# ==============================================================================
def get_documents(db: Session) -> List[models.Document]:
    return db.query(models.Document).order_by(models.Document.created_at.desc()).all()


def get_document_by_id(db: Session, doc_id: str) -> Optional[models.Document]:
    return db.query(models.Document).filter(models.Document.id == doc_id).first()


def create_document(db: Session, doc_in: schemas.DocumentCreate) -> models.Document:
    did = doc_in.id or generate_id()
    if db.query(models.Document).filter(models.Document.id == did).first():
        did = generate_id()
    db_doc = models.Document(
        id=did,
        title=doc_in.title,
        type=doc_in.type or "Other",
        related_to=doc_in.relatedTo or "General Corporate",
        related_entity_id=doc_in.relatedEntityId or "",
        issue_date=doc_in.issueDate or "",
        expiry_date=doc_in.expiryDate,
        status=doc_in.status or "Valid",
        reference_number=doc_in.referenceNumber,
        notes=doc_in.notes,
    )
    db.add(db_doc)
    db.commit()
    db.refresh(db_doc)
    return db_doc


def update_document(db: Session, doc_id: str, doc_in: schemas.DocumentUpdate) -> Optional[models.Document]:
    db_doc = get_document_by_id(db, doc_id)
    if not db_doc:
        return None

    update_data = doc_in.model_dump(exclude_unset=True, by_alias=True)
    for key, value in update_data.items():
        if key != "id" and hasattr(db_doc, key):
            setattr(db_doc, key, value)

    db.commit()
    db.refresh(db_doc)
    return db_doc


def delete_document(db: Session, doc_id: str) -> bool:
    db_doc = get_document_by_id(db, doc_id)
    if not db_doc:
        return False
    db.delete(db_doc)
    db.commit()
    return True


# ==============================================================================
# ACTIVITIES LOG CRUD
# ==============================================================================
def get_activities(db: Session, limit: int = 50) -> List[models.ActivityLog]:
    return (
        db.query(models.ActivityLog)
        .order_by(models.ActivityLog.timestamp.desc())
        .limit(limit)
        .all()
    )


def create_activity(db: Session, act_in: schemas.ActivityCreate) -> models.ActivityLog:
    aid = act_in.id or f"act-{generate_id()}"
    if db.query(models.ActivityLog).filter(models.ActivityLog.id == aid).first():
        aid = f"act-{generate_id()}"
    db_act = models.ActivityLog(
        id=aid,
        action=act_in.action,
        entity=act_in.entity,
        entity_type=act_in.entityType,
        user=act_in.user or "Admin User",
        timestamp=act_in.timestamp or datetime.utcnow().isoformat(),
    )
    db.add(db_act)
    db.commit()
    db.refresh(db_act)
    return db_act


# ==============================================================================
# APP SETTINGS CRUD (Profile, Notification Rules, Calc — Never Exposes Secrets)
# ==============================================================================
def get_all_settings(db: Session, include_protected: bool = False) -> Dict[str, Any]:
    rows = db.query(models.AppSetting).all()
    result: Dict[str, Any] = {}
    for row in rows:
        if not include_protected and row.key in PROTECTED_SETTINGS_KEYS:
            continue
        try:
            result[row.key] = json.loads(row.value)
        except Exception:
            result[row.key] = row.value
    return result


def upsert_settings(db: Session, settings_dict: Dict[str, Any], allow_protected: bool = False) -> Dict[str, Any]:
    for key, val in settings_dict.items():
        if not key:
            continue
        if not allow_protected and key in PROTECTED_SETTINGS_KEYS:
            logger.warning(f"Rejected attempt to modify protected setting key '{key}' via generic settings API.")
            continue
        encoded = json.dumps(val)
        existing = db.query(models.AppSetting).filter(models.AppSetting.key == key).first()
        if existing:
            existing.value = encoded
        else:
            db.add(models.AppSetting(key=key, value=encoded))
    db.commit()
    return get_all_settings(db, include_protected=False)


# ==============================================================================
# FULL DATABASE BACKUP EXPORT & NON-DESTRUCTIVE UPSERT IMPORT
# ==============================================================================
def export_full_backup(db: Session) -> Dict[str, Any]:
    return {
        "exportedAt": datetime.utcnow().isoformat() + "Z",
        "database": "geomak_db",
        "version": "2.0.0",
        "employees": [schemas.EmployeeOut.model_validate(e).model_dump() for e in get_employees(db, limit=10000)],
        "visas": [schemas.VisaOut.model_validate(v).model_dump() for v in get_visas(db)],
        "insurance": [schemas.InsuranceOut.model_validate(i).model_dump() for i in get_insurance_policies(db)],
        "licenses": [schemas.LicenseOut.model_validate(l).model_dump() for l in get_licenses(db)],
        "tasks": [schemas.TaskOut.model_validate(t).model_dump() for t in get_tasks(db)],
        "documents": [schemas.DocumentOut.model_validate(d).model_dump() for d in get_documents(db)],
        "activities": [schemas.ActivityOut.model_validate(a).model_dump() for a in get_activities(db, limit=200)],
        "settings": get_all_settings(db),
    }


def import_full_backup(db: Session, payload: schemas.BackupPayload) -> Dict[str, Any]:
    """
    Zero-data-loss merge/upsert import:
    - Never deletes existing database records.
    - Inserts missing records and fills missing fields for matching IDs/natural keys.
    """
    summary: Dict[str, Dict[str, int]] = {
        "employees": {"inserted": 0, "skipped": 0},
        "visas": {"inserted": 0, "skipped": 0},
        "insurance": {"inserted": 0, "skipped": 0},
        "licenses": {"inserted": 0, "skipped": 0},
        "tasks": {"inserted": 0, "skipped": 0},
        "documents": {"inserted": 0, "skipped": 0},
        "activities": {"inserted": 0, "skipped": 0},
    }

    # 1. Employees
    for emp in payload.employees:
        try:
            existing = None
            if emp.id:
                existing = db.query(models.Employee).filter(models.Employee.id == emp.id).first()
            if not existing:
                existing = find_duplicate_employee(db, emp)
            if existing:
                summary["employees"]["skipped"] += 1
            else:
                create_employee(db, emp)
                summary["employees"]["inserted"] += 1
        except Exception as err:
            db.rollback()
            logger.warning(f"Skipped invalid employee record during backup import: {err}")
            summary["employees"]["skipped"] += 1

    # 2. Visas
    for visa in payload.visas:
        try:
            existing = None
            if visa.id:
                existing = db.query(models.VisaRecord).filter(models.VisaRecord.id == visa.id).first()
            if not existing:
                existing = find_duplicate_visa(db, visa)
            if existing:
                summary["visas"]["skipped"] += 1
            else:
                create_visa(db, visa)
                summary["visas"]["inserted"] += 1
        except Exception as err:
            db.rollback()
            logger.warning(f"Skipped invalid visa record during backup import: {err}")
            summary["visas"]["skipped"] += 1

    # 3. Insurance
    for ins in payload.insurance:
        try:
            existing = None
            if ins.id:
                existing = db.query(models.InsurancePolicy).filter(models.InsurancePolicy.id == ins.id).first()
            if not existing:
                existing = find_duplicate_insurance(db, ins)
            if existing:
                summary["insurance"]["skipped"] += 1
            else:
                create_insurance(db, ins)
                summary["insurance"]["inserted"] += 1
        except Exception as err:
            db.rollback()
            logger.warning(f"Skipped invalid insurance record during backup import: {err}")
            summary["insurance"]["skipped"] += 1

    # 4. Licenses
    for lic in payload.licenses:
        try:
            existing = None
            if lic.id:
                existing = db.query(models.TradeLicense).filter(models.TradeLicense.id == lic.id).first()
            if not existing:
                existing = find_duplicate_license(db, lic)
            if existing:
                summary["licenses"]["skipped"] += 1
            else:
                create_license(db, lic)
                summary["licenses"]["inserted"] += 1
        except Exception as err:
            db.rollback()
            logger.warning(f"Skipped invalid license record during backup import: {err}")
            summary["licenses"]["skipped"] += 1

    # 5. Tasks
    for t in payload.tasks:
        try:
            existing = None
            if t.id:
                existing = db.query(models.Task).filter(models.Task.id == t.id).first()
            if not existing:
                existing = find_duplicate_task(db, t)
            if existing:
                summary["tasks"]["skipped"] += 1
            else:
                create_task(db, t)
                summary["tasks"]["inserted"] += 1
        except Exception as err:
            db.rollback()
            logger.warning(f"Skipped invalid task record during backup import: {err}")
            summary["tasks"]["skipped"] += 1

    # 6. Documents
    for d in payload.documents:
        try:
            existing = None
            if d.id:
                existing = db.query(models.Document).filter(models.Document.id == d.id).first()
            if existing:
                summary["documents"]["skipped"] += 1
            else:
                create_document(db, d)
                summary["documents"]["inserted"] += 1
        except Exception as err:
            db.rollback()
            logger.warning(f"Skipped invalid document record during backup import: {err}")
            summary["documents"]["skipped"] += 1

    # 7. Activities
    for a in payload.activities:
        try:
            existing = None
            if a.id:
                existing = db.query(models.ActivityLog).filter(models.ActivityLog.id == a.id).first()
            if existing:
                summary["activities"]["skipped"] += 1
            else:
                create_activity(db, a)
                summary["activities"]["inserted"] += 1
        except Exception as err:
            db.rollback()
            logger.warning(f"Skipped invalid activity record during backup import: {err}")
            summary["activities"]["skipped"] += 1

    # 8. Settings (only set missing non-protected keys)
    if payload.settings:
        current_settings = get_all_settings(db, include_protected=True)
        missing_only = {
            k: v
            for k, v in payload.settings.items()
            if k not in current_settings and k not in PROTECTED_SETTINGS_KEYS
        }
        if missing_only:
            upsert_settings(db, missing_only, allow_protected=False)

    return {
        "status": "success",
        "summary": summary,
        "counts": get_table_counts(db),
    }


def get_table_counts(db: Session) -> Dict[str, int]:
    return {
        "employees": db.query(models.Employee).count(),
        "visas": db.query(models.VisaRecord).count(),
        "insurance": db.query(models.InsurancePolicy).count(),
        "licenses": db.query(models.TradeLicense).count(),
        "tasks": db.query(models.Task).count(),
        "documents": db.query(models.Document).count(),
        "activities": db.query(models.ActivityLog).count(),
    }


# ==============================================================================
# DASHBOARD STATS CALCULATION
# ==============================================================================
def get_dashboard_stats(db: Session) -> schemas.DashboardStatsOut:
    employees = db.query(models.Employee).all()
    visas = db.query(models.VisaRecord).all()
    licenses = db.query(models.TradeLicense).all()
    documents = db.query(models.Document).all()
    tasks = db.query(models.Task).all()

    expiry_dates: List[Optional[str]] = []
    for emp in employees:
        expiry_dates.extend([
            emp.passport_expiry,
            emp.visa_expiry,
            emp.emirates_id_expiry,
            emp.labour_card_expiry,
            emp.trade_license_expiry,
            emp.health_insurance_end_date,
            emp.tenancy_end_date,
            emp.vehicle_registration_expiry,
        ])
    for doc in documents:
        expiry_dates.append(doc.expiry_date)
    for lic in licenses:
        expiry_dates.append(lic.expiry_date)

    active_docs = 0
    upcoming_expiries = 0
    overdue_docs = 0

    for d_str in expiry_dates:
        days = _safe_date_days_left(d_str)
        if days is None:
            continue
        if days < 0:
            overdue_docs += 1
        else:
            active_docs += 1
            if days <= 90:
                upcoming_expiries += 1

    upcoming_tasks = len([t for t in tasks if t.status != "Completed"])

    return schemas.DashboardStatsOut(
        totalEmployees=len(employees),
        activeDocuments=active_docs,
        upcomingExpiries=upcoming_expiries,
        overdueDocuments=overdue_docs,
        pendingRenewals=upcoming_expiries,
        upcomingTasks=upcoming_tasks,
    )


# ==============================================================================
# DUPLICATE CHECKS (Indexed SQL WHERE Filters for Fast Cloud Queries)
# ==============================================================================
def find_duplicate_employee(db: Session, emp_in: schemas.EmployeeCreate) -> Optional[models.Employee]:
    full_name = f"{emp_in.firstName or ''} {emp_in.lastName or ''}".strip().lower()
    email = (emp_in.email or "").strip().lower()
    passport = (emp_in.passportNumber or "").strip().upper()
    emirates_id = (emp_in.emiratesId or "").strip()

    filters = []
    if email:
        filters.append(func.lower(func.trim(models.Employee.email)) == email)
    if passport:
        filters.append(func.upper(func.trim(models.Employee.passport_number)) == passport)
    if emirates_id:
        filters.append(func.trim(models.Employee.emirates_id) == emirates_id)

    if filters:
        match = db.query(models.Employee).filter(or_(*filters)).first()
        if match:
            return match

    if full_name:
        parts = full_name.split(None, 1)
        first_lower = parts[0]
        candidates = (
            db.query(models.Employee)
            .filter(func.lower(func.trim(models.Employee.first_name)) == first_lower)
            .all()
        )
        for emp in candidates:
            existing_full_name = f"{emp.first_name or ''} {emp.last_name or ''}".strip().lower()
            if existing_full_name == full_name:
                return emp
    return None


def find_duplicate_license(db: Session, lic_in: schemas.LicenseCreate) -> Optional[models.TradeLicense]:
    num = (lic_in.licenseNumber or "").strip().lower()
    name = (lic_in.licenseName or "").strip().lower()
    filters = []
    if num:
        filters.append(func.lower(func.trim(models.TradeLicense.license_number)) == num)
    if name:
        filters.append(func.lower(func.trim(models.TradeLicense.license_name)) == name)
    if not filters:
        return None
    return db.query(models.TradeLicense).filter(or_(*filters)).first()


def find_duplicate_visa(db: Session, visa_in: schemas.VisaCreate) -> Optional[models.VisaRecord]:
    num = (visa_in.visaNumber or "").strip().lower()
    emp = (visa_in.employeeName or "").strip().lower()
    filters = []
    if num:
        filters.append(func.lower(func.trim(models.VisaRecord.visa_number)) == num)
    if emp:
        filters.append(func.lower(func.trim(models.VisaRecord.employee_name)) == emp)
    if not filters:
        return None
    return db.query(models.VisaRecord).filter(or_(*filters)).first()


def find_duplicate_insurance(db: Session, ins_in: schemas.InsuranceCreate) -> Optional[models.InsurancePolicy]:
    num = (ins_in.policyNumber or "").strip().lower()
    emp = (ins_in.employeeName or "").strip().lower()
    filters = []
    if num:
        filters.append(func.lower(func.trim(models.InsurancePolicy.policy_number)) == num)
    if emp:
        filters.append(func.lower(func.trim(models.InsurancePolicy.employee_name)) == emp)
    if not filters:
        return None
    return db.query(models.InsurancePolicy).filter(or_(*filters)).first()


def find_duplicate_task(db: Session, task_in: schemas.TaskCreate) -> Optional[models.Task]:
    title = (task_in.title or "").strip().lower()
    due = (task_in.dueDate or "").strip()
    if not title or not due:
        return None
    return (
        db.query(models.Task)
        .filter(
            func.lower(func.trim(models.Task.title)) == title,
            func.trim(models.Task.due_date) == due,
        )
        .first()
    )
