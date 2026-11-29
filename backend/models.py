from sqlalchemy import Column, String, Integer, Float, DateTime, Text
from sqlalchemy.sql import func
try:
    from .database import Base
except ImportError:
    from database import Base


class Employee(Base):
    __tablename__ = "employees"

    id = Column(String(64), primary_key=True, index=True)
    employee_id = Column(String(32), unique=True, index=True, nullable=False)
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False, default="")
    email = Column(String(191), nullable=False, default="")
    phone = Column(String(50), default="")
    department = Column(String(100), default="Administration")
    designation = Column(String(100), default="Staff")
    nationality = Column(String(100), default="UAE")
    join_date = Column(String(50), nullable=False)
    status = Column(String(50), default="Active")
    date_of_birth = Column(String(50), nullable=True)
    gender = Column(String(20), default="Male")
    marital_status = Column(String(30), default="Single")
    emergency_contact_name = Column(String(150), nullable=True)
    emergency_contact_phone = Column(String(50), nullable=True)

    # 1. Passport
    passport_number = Column(String(50), nullable=True)
    passport_issue_date = Column(String(50), nullable=True)
    passport_expiry = Column(String(50), nullable=True)
    passport_issue_country = Column(String(100), nullable=True)
    passport_place_of_birth = Column(String(150), nullable=True)

    # 2. Visa
    visa_number = Column(String(50), nullable=True)
    visa_type = Column(String(50), default="Employment")
    visa_issue_date = Column(String(50), nullable=True)
    visa_expiry = Column(String(50), nullable=True)
    visa_sponsor = Column(String(150), nullable=True)
    visa_uid_number = Column(String(50), nullable=True)
    visa_file_number = Column(String(50), nullable=True)
    visa_status = Column(String(50), default="Active")

    # 3. Emirates ID
    emirates_id = Column(String(50), nullable=True)
    emirates_id_issue_date = Column(String(50), nullable=True)
    emirates_id_expiry = Column(String(50), nullable=True)

    # 4. Labour Card
    labour_card_number = Column(String(50), nullable=True)
    labour_card_issue_date = Column(String(50), nullable=True)
    labour_card_expiry = Column(String(50), nullable=True)
    labour_card_personal_number = Column(String(50), nullable=True)

    # 5. Trade License
    trade_license_number = Column(String(100), nullable=True)
    trade_license_name = Column(String(255), nullable=True)
    trade_license_authority = Column(String(150), nullable=True)
    trade_license_issue_date = Column(String(50), nullable=True)
    trade_license_expiry = Column(String(50), nullable=True)
    trade_license_type = Column(String(50), default="Trade License")

    # 6. Health Insurance
    health_insurance_provider = Column(String(150), nullable=True)
    health_insurance_policy_number = Column(String(100), nullable=True)
    health_insurance_plan_type = Column(String(50), default="Basic")
    health_insurance_start_date = Column(String(50), nullable=True)
    health_insurance_end_date = Column(String(50), nullable=True)
    health_insurance_card_number = Column(String(100), nullable=True)
    health_insurance_members = Column(Integer, default=1)

    # 7. Tenancy Contract
    tenancy_contract_number = Column(String(100), nullable=True)
    tenancy_landlord_name = Column(String(255), nullable=True)
    tenancy_property_address = Column(String(255), nullable=True)
    tenancy_start_date = Column(String(50), nullable=True)
    tenancy_end_date = Column(String(50), nullable=True)
    tenancy_ejari_number = Column(String(100), nullable=True)
    tenancy_annual_rent = Column(String(50), nullable=True)

    # 8. Vehicle Fleet
    vehicle_plate_number = Column(String(50), nullable=True)
    vehicle_make = Column(String(100), nullable=True)
    vehicle_model = Column(String(100), nullable=True)
    vehicle_year = Column(String(20), nullable=True)
    vehicle_color = Column(String(50), nullable=True)
    vehicle_chassis_number = Column(String(100), nullable=True)
    vehicle_registration_expiry = Column(String(50), nullable=True)
    vehicle_insurance_expiry = Column(String(50), nullable=True)
    vehicle_mulkiya_number = Column(String(100), nullable=True)

    # 9. ILOE Insurance
    iloe_expiry = Column(String(50), nullable=True)

    avatar = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class VisaRecord(Base):
    __tablename__ = "visa_records"

    id = Column(String(64), primary_key=True, index=True)
    employee_id = Column(String(64), nullable=False, index=True)
    employee_name = Column(String(255), nullable=False)
    visa_type = Column(String(100), default="Employment Visa")
    visa_number = Column(String(100), nullable=False, default="")
    issue_date = Column(String(50), nullable=False, default="")
    expiry_date = Column(String(50), nullable=False, default="")
    status = Column(String(50), default="Active")
    sponsor_entity = Column(String(255), default="GeoMak")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class InsurancePolicy(Base):
    __tablename__ = "insurance_policies"

    id = Column(String(64), primary_key=True, index=True)
    employee_id = Column(String(64), nullable=False, index=True)
    employee_name = Column(String(255), nullable=False)
    provider = Column(String(150), nullable=False, default="Daman (National Health Insurance Company)")
    policy_number = Column(String(100), nullable=False, default="")
    plan_type = Column(String(100), default="Comprehensive")
    start_date = Column(String(50), nullable=False, default="")
    end_date = Column(String(50), nullable=False, default="")
    premium = Column(Float, default=0.0)
    status = Column(String(50), default="Active")
    members = Column(Integer, default=1)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class TradeLicense(Base):
    __tablename__ = "trade_licenses"

    id = Column(String(64), primary_key=True, index=True)
    license_name = Column(String(255), nullable=False)
    license_number = Column(String(100), nullable=False)
    type = Column(String(100), default="Commercial")
    issuing_authority = Column(String(150), default="Department of Economy and Tourism (DET)")
    issue_date = Column(String(50), nullable=False)
    expiry_date = Column(String(50), nullable=False)
    status = Column(String(50), default="Active")
    entity = Column(String(255), default="GeoMak")
    cost = Column(Float, default=0.0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class Task(Base):
    __tablename__ = "tasks"

    id = Column(String(64), primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    assigned_to = Column(String(150), nullable=False, default="")
    start_date = Column(String(50), nullable=True)
    due_date = Column(String(50), nullable=False)
    priority = Column(String(50), default="Medium")
    status = Column(String(50), default="To Do")
    category = Column(String(100), default="Administrative")
    created_date = Column(String(50), nullable=False, default="")
    employee_id = Column(String(64), nullable=True, index=True)
    employee_name = Column(String(255), nullable=True)
    document_type = Column(String(100), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class Document(Base):
    __tablename__ = "documents"

    id = Column(String(64), primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    type = Column(String(100), nullable=False, default="Other")
    related_to = Column(String(255), nullable=False, default="General Corporate")
    related_entity_id = Column(String(64), nullable=True, default="")
    issue_date = Column(String(50), nullable=False, default="")
    expiry_date = Column(String(50), nullable=False, index=True)
    status = Column(String(50), default="Valid")
    reference_number = Column(String(100), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class ActivityLog(Base):
    __tablename__ = "activities"

    id = Column(String(64), primary_key=True, index=True)
    action = Column(String(100), nullable=False)
    entity = Column(String(255), nullable=False)
    entity_type = Column(String(100), nullable=False)
    user = Column(String(150), nullable=False, default="Admin User")
    timestamp = Column(String(64), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class AppSetting(Base):
    __tablename__ = "app_settings"

    key = Column(String(120), primary_key=True, index=True)
    value = Column(Text, nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
