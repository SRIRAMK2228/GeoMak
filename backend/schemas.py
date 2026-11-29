from pydantic import BaseModel, ConfigDict, Field
from typing import Optional, List, Dict, Any


# ------------------------------------------------------------------------------
# Employee Schemas
# ------------------------------------------------------------------------------
class EmployeeBase(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True, extra="ignore")

    employeeId: Optional[str] = Field(default=None, alias="employee_id")
    firstName: str = Field(alias="first_name")
    lastName: Optional[str] = Field("", alias="last_name")
    email: Optional[str] = ""
    phone: Optional[str] = ""
    department: Optional[str] = "Administration"
    designation: Optional[str] = "Staff"
    nationality: Optional[str] = "UAE"
    joinDate: Optional[str] = Field("", alias="join_date")
    status: Optional[str] = "Active"
    dateOfBirth: Optional[str] = Field(None, alias="date_of_birth")
    gender: Optional[str] = "Male"
    maritalStatus: Optional[str] = Field("Single", alias="marital_status")
    emergencyContactName: Optional[str] = Field(None, alias="emergency_contact_name")
    emergencyContactPhone: Optional[str] = Field(None, alias="emergency_contact_phone")

    # 1. Passport
    passportNumber: Optional[str] = Field(None, alias="passport_number")
    passportIssueDate: Optional[str] = Field(None, alias="passport_issue_date")
    passportExpiry: Optional[str] = Field(None, alias="passport_expiry")
    passportIssueCountry: Optional[str] = Field(None, alias="passport_issue_country")
    passportPlaceOfBirth: Optional[str] = Field(None, alias="passport_place_of_birth")

    # 2. Visa
    visaNumber: Optional[str] = Field(None, alias="visa_number")
    visaType: Optional[str] = Field("Employment", alias="visa_type")
    visaIssueDate: Optional[str] = Field(None, alias="visa_issue_date")
    visaExpiry: Optional[str] = Field(None, alias="visa_expiry")
    visaSponsor: Optional[str] = Field(None, alias="visa_sponsor")
    visaUidNumber: Optional[str] = Field(None, alias="visa_uid_number")
    visaFileNumber: Optional[str] = Field(None, alias="visa_file_number")
    visaStatus: Optional[str] = Field("Active", alias="visa_status")

    # 3. Emirates ID
    emiratesId: Optional[str] = Field(None, alias="emirates_id")
    emiratesIdIssueDate: Optional[str] = Field(None, alias="emirates_id_issue_date")
    emiratesIdExpiry: Optional[str] = Field(None, alias="emirates_id_expiry")

    # 4. Labour Card
    labourCardNumber: Optional[str] = Field(None, alias="labour_card_number")
    labourCardIssueDate: Optional[str] = Field(None, alias="labour_card_issue_date")
    labourCardExpiry: Optional[str] = Field(None, alias="labour_card_expiry")
    labourCardPersonalNumber: Optional[str] = Field(None, alias="labour_card_personal_number")

    # 5. Trade License
    tradeLicenseNumber: Optional[str] = Field(None, alias="trade_license_number")
    tradeLicenseName: Optional[str] = Field(None, alias="trade_license_name")
    tradeLicenseAuthority: Optional[str] = Field(None, alias="trade_license_authority")
    tradeLicenseIssueDate: Optional[str] = Field(None, alias="trade_license_issue_date")
    tradeLicenseExpiry: Optional[str] = Field(None, alias="trade_license_expiry")
    tradeLicenseType: Optional[str] = Field("Trade License", alias="trade_license_type")

    # 6. Health Insurance
    healthInsuranceProvider: Optional[str] = Field(None, alias="health_insurance_provider")
    healthInsurancePolicyNumber: Optional[str] = Field(None, alias="health_insurance_policy_number")
    healthInsurancePlanType: Optional[str] = Field("Basic", alias="health_insurance_plan_type")
    healthInsuranceStartDate: Optional[str] = Field(None, alias="health_insurance_start_date")
    healthInsuranceEndDate: Optional[str] = Field(None, alias="health_insurance_end_date")
    healthInsuranceCardNumber: Optional[str] = Field(None, alias="health_insurance_card_number")
    healthInsuranceMembers: Optional[int] = Field(1, alias="health_insurance_members")

    # 7. Tenancy Contract
    tenancyContractNumber: Optional[str] = Field(None, alias="tenancy_contract_number")
    tenancyLandlordName: Optional[str] = Field(None, alias="tenancy_landlord_name")
    tenancyPropertyAddress: Optional[str] = Field(None, alias="tenancy_property_address")
    tenancyStartDate: Optional[str] = Field(None, alias="tenancy_start_date")
    tenancyEndDate: Optional[str] = Field(None, alias="tenancy_end_date")
    tenancyEjariNumber: Optional[str] = Field(None, alias="tenancy_ejari_number")
    tenancyAnnualRent: Optional[str] = Field(None, alias="tenancy_annual_rent")

    # 8. Vehicle Fleet
    vehiclePlateNumber: Optional[str] = Field(None, alias="vehicle_plate_number")
    vehicleMake: Optional[str] = Field(None, alias="vehicle_make")
    vehicleModel: Optional[str] = Field(None, alias="vehicle_model")
    vehicleYear: Optional[str] = Field(None, alias="vehicle_year")
    vehicleColor: Optional[str] = Field(None, alias="vehicle_color")
    vehicleChassisNumber: Optional[str] = Field(None, alias="vehicle_chassis_number")
    vehicleRegistrationExpiry: Optional[str] = Field(None, alias="vehicle_registration_expiry")
    vehicleInsuranceExpiry: Optional[str] = Field(None, alias="vehicle_insurance_expiry")
    vehicleMulkiyaNumber: Optional[str] = Field(None, alias="vehicle_mulkiya_number")

    # 9. ILOE
    iloeExpiry: Optional[str] = Field(None, alias="iloe_expiry")

    avatar: Optional[str] = None


class EmployeeCreate(EmployeeBase):
    id: Optional[str] = None


class EmployeeUpdate(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True, extra="ignore")

    employeeId: Optional[str] = Field(None, alias="employee_id")
    firstName: Optional[str] = Field(None, alias="first_name")
    lastName: Optional[str] = Field(None, alias="last_name")
    email: Optional[str] = None
    phone: Optional[str] = None
    department: Optional[str] = None
    designation: Optional[str] = None
    nationality: Optional[str] = None
    joinDate: Optional[str] = Field(None, alias="join_date")
    status: Optional[str] = None
    dateOfBirth: Optional[str] = Field(None, alias="date_of_birth")
    gender: Optional[str] = None
    maritalStatus: Optional[str] = Field(None, alias="marital_status")
    emergencyContactName: Optional[str] = Field(None, alias="emergency_contact_name")
    emergencyContactPhone: Optional[str] = Field(None, alias="emergency_contact_phone")

    # 1. Passport
    passportNumber: Optional[str] = Field(None, alias="passport_number")
    passportIssueDate: Optional[str] = Field(None, alias="passport_issue_date")
    passportExpiry: Optional[str] = Field(None, alias="passport_expiry")
    passportIssueCountry: Optional[str] = Field(None, alias="passport_issue_country")
    passportPlaceOfBirth: Optional[str] = Field(None, alias="passport_place_of_birth")

    # 2. Visa
    visaNumber: Optional[str] = Field(None, alias="visa_number")
    visaType: Optional[str] = Field(None, alias="visa_type")
    visaIssueDate: Optional[str] = Field(None, alias="visa_issue_date")
    visaExpiry: Optional[str] = Field(None, alias="visa_expiry")
    visaSponsor: Optional[str] = Field(None, alias="visa_sponsor")
    visaUidNumber: Optional[str] = Field(None, alias="visa_uid_number")
    visaFileNumber: Optional[str] = Field(None, alias="visa_file_number")
    visaStatus: Optional[str] = Field(None, alias="visa_status")

    # 3. Emirates ID
    emiratesId: Optional[str] = Field(None, alias="emirates_id")
    emiratesIdIssueDate: Optional[str] = Field(None, alias="emirates_id_issue_date")
    emiratesIdExpiry: Optional[str] = Field(None, alias="emirates_id_expiry")

    # 4. Labour Card
    labourCardNumber: Optional[str] = Field(None, alias="labour_card_number")
    labourCardIssueDate: Optional[str] = Field(None, alias="labour_card_issue_date")
    labourCardExpiry: Optional[str] = Field(None, alias="labour_card_expiry")
    labourCardPersonalNumber: Optional[str] = Field(None, alias="labour_card_personal_number")

    # 5. Trade License
    tradeLicenseNumber: Optional[str] = Field(None, alias="trade_license_number")
    tradeLicenseName: Optional[str] = Field(None, alias="trade_license_name")
    tradeLicenseAuthority: Optional[str] = Field(None, alias="trade_license_authority")
    tradeLicenseIssueDate: Optional[str] = Field(None, alias="trade_license_issue_date")
    tradeLicenseExpiry: Optional[str] = Field(None, alias="trade_license_expiry")
    tradeLicenseType: Optional[str] = Field(None, alias="trade_license_type")

    # 6. Health Insurance
    healthInsuranceProvider: Optional[str] = Field(None, alias="health_insurance_provider")
    healthInsurancePolicyNumber: Optional[str] = Field(None, alias="health_insurance_policy_number")
    healthInsurancePlanType: Optional[str] = Field(None, alias="health_insurance_plan_type")
    healthInsuranceStartDate: Optional[str] = Field(None, alias="health_insurance_start_date")
    healthInsuranceEndDate: Optional[str] = Field(None, alias="health_insurance_end_date")
    healthInsuranceCardNumber: Optional[str] = Field(None, alias="health_insurance_card_number")
    healthInsuranceMembers: Optional[int] = Field(None, alias="health_insurance_members")

    # 7. Tenancy Contract
    tenancyContractNumber: Optional[str] = Field(None, alias="tenancy_contract_number")
    tenancyLandlordName: Optional[str] = Field(None, alias="tenancy_landlord_name")
    tenancyPropertyAddress: Optional[str] = Field(None, alias="tenancy_property_address")
    tenancyStartDate: Optional[str] = Field(None, alias="tenancy_start_date")
    tenancyEndDate: Optional[str] = Field(None, alias="tenancy_end_date")
    tenancyEjariNumber: Optional[str] = Field(None, alias="tenancy_ejari_number")
    tenancyAnnualRent: Optional[str] = Field(None, alias="tenancy_annual_rent")

    # 8. Vehicle Fleet
    vehiclePlateNumber: Optional[str] = Field(None, alias="vehicle_plate_number")
    vehicleMake: Optional[str] = Field(None, alias="vehicle_make")
    vehicleModel: Optional[str] = Field(None, alias="vehicle_model")
    vehicleYear: Optional[str] = Field(None, alias="vehicle_year")
    vehicleColor: Optional[str] = Field(None, alias="vehicle_color")
    vehicleChassisNumber: Optional[str] = Field(None, alias="vehicle_chassis_number")
    vehicleRegistrationExpiry: Optional[str] = Field(None, alias="vehicle_registration_expiry")
    vehicleInsuranceExpiry: Optional[str] = Field(None, alias="vehicle_insurance_expiry")
    vehicleMulkiyaNumber: Optional[str] = Field(None, alias="vehicle_mulkiya_number")

    # 9. ILOE
    iloeExpiry: Optional[str] = Field(None, alias="iloe_expiry")

    avatar: Optional[str] = None


class EmployeeOut(EmployeeBase):
    id: str


# ------------------------------------------------------------------------------
# Document Schemas
# ------------------------------------------------------------------------------
class DocumentBase(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True, extra="ignore")

    title: str
    type: Optional[str] = "Other"
    relatedTo: Optional[str] = Field("General Corporate", alias="related_to")
    relatedEntityId: Optional[str] = Field("", alias="related_entity_id")
    issueDate: Optional[str] = Field("", alias="issue_date")
    expiryDate: str = Field(alias="expiry_date")
    status: Optional[str] = "Valid"
    referenceNumber: Optional[str] = Field(None, alias="reference_number")
    notes: Optional[str] = None


class DocumentCreate(DocumentBase):
    id: Optional[str] = None


class DocumentUpdate(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True, extra="ignore")

    title: Optional[str] = None
    type: Optional[str] = None
    relatedTo: Optional[str] = Field(None, alias="related_to")
    relatedEntityId: Optional[str] = Field(None, alias="related_entity_id")
    issueDate: Optional[str] = Field(None, alias="issue_date")
    expiryDate: Optional[str] = Field(None, alias="expiry_date")
    status: Optional[str] = None
    referenceNumber: Optional[str] = Field(None, alias="reference_number")
    notes: Optional[str] = None


class DocumentOut(DocumentBase):
    id: str


# ------------------------------------------------------------------------------
# Visa Schemas
# ------------------------------------------------------------------------------
class VisaBase(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True, extra="ignore")

    employeeId: str = Field(alias="employee_id")
    employeeName: str = Field(alias="employee_name")
    visaType: Optional[str] = Field("Employment Visa", alias="visa_type")
    visaNumber: str = Field("", alias="visa_number")
    issueDate: Optional[str] = Field("", alias="issue_date")
    expiryDate: Optional[str] = Field("", alias="expiry_date")
    status: Optional[str] = "Active"
    sponsorEntity: Optional[str] = Field("GeoMak", alias="sponsor_entity")


class VisaCreate(VisaBase):
    id: Optional[str] = None


class VisaUpdate(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True, extra="ignore")

    employeeId: Optional[str] = Field(None, alias="employee_id")
    employeeName: Optional[str] = Field(None, alias="employee_name")
    visaType: Optional[str] = Field(None, alias="visa_type")
    visaNumber: Optional[str] = Field(None, alias="visa_number")
    issueDate: Optional[str] = Field(None, alias="issue_date")
    expiryDate: Optional[str] = Field(None, alias="expiry_date")
    status: Optional[str] = None
    sponsorEntity: Optional[str] = Field(None, alias="sponsor_entity")


class VisaOut(VisaBase):
    id: str


# ------------------------------------------------------------------------------
# Insurance Schemas
# ------------------------------------------------------------------------------
class InsuranceBase(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True, extra="ignore")

    employeeId: str = Field(alias="employee_id")
    employeeName: str = Field(alias="employee_name")
    provider: Optional[str] = "Daman (National Health Insurance Company)"
    policyNumber: str = Field("", alias="policy_number")
    planType: Optional[str] = Field("Comprehensive", alias="plan_type")
    startDate: Optional[str] = Field("", alias="start_date")
    endDate: Optional[str] = Field("", alias="end_date")
    premium: Optional[float] = 0.0
    status: Optional[str] = "Active"
    members: Optional[int] = 1


class InsuranceCreate(InsuranceBase):
    id: Optional[str] = None


class InsuranceUpdate(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True, extra="ignore")

    employeeId: Optional[str] = Field(None, alias="employee_id")
    employeeName: Optional[str] = Field(None, alias="employee_name")
    provider: Optional[str] = None
    policyNumber: Optional[str] = Field(None, alias="policy_number")
    planType: Optional[str] = Field(None, alias="plan_type")
    startDate: Optional[str] = Field(None, alias="start_date")
    endDate: Optional[str] = Field(None, alias="end_date")
    premium: Optional[float] = None
    status: Optional[str] = None
    members: Optional[int] = None


class InsuranceOut(InsuranceBase):
    id: str


# ------------------------------------------------------------------------------
# License Schemas
# ------------------------------------------------------------------------------
class LicenseBase(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True, extra="ignore")

    licenseName: str = Field(alias="license_name")
    licenseNumber: str = Field(alias="license_number")
    type: Optional[str] = "Commercial"
    issuingAuthority: Optional[str] = Field("Department of Economy and Tourism (DET)", alias="issuing_authority")
    issueDate: Optional[str] = Field("", alias="issue_date")
    expiryDate: str = Field(alias="expiry_date")
    status: Optional[str] = "Active"
    entity: Optional[str] = "GeoMak"
    cost: Optional[float] = 0.0


class LicenseCreate(LicenseBase):
    id: Optional[str] = None


class LicenseUpdate(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True, extra="ignore")

    licenseName: Optional[str] = Field(None, alias="license_name")
    licenseNumber: Optional[str] = Field(None, alias="license_number")
    type: Optional[str] = None
    issuingAuthority: Optional[str] = Field(None, alias="issuing_authority")
    issueDate: Optional[str] = Field(None, alias="issue_date")
    expiryDate: Optional[str] = Field(None, alias="expiry_date")
    status: Optional[str] = None
    entity: Optional[str] = None
    cost: Optional[float] = None


class LicenseOut(LicenseBase):
    id: str


# ------------------------------------------------------------------------------
# Task Schemas
# ------------------------------------------------------------------------------
class TaskBase(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True, extra="ignore")

    title: str
    description: Optional[str] = ""
    assignedTo: Optional[str] = Field(default="", alias="assigned_to")
    startDate: Optional[str] = Field(default=None, alias="start_date")
    dueDate: str = Field(alias="due_date")
    priority: Optional[str] = "Medium"
    status: Optional[str] = "To Do"
    category: Optional[str] = "Administrative"
    createdDate: Optional[str] = Field(default="", alias="created_date")
    employeeId: Optional[str] = Field(default=None, alias="employee_id")
    employeeName: Optional[str] = Field(default=None, alias="employee_name")
    documentType: Optional[str] = Field(default=None, alias="document_type")


class TaskCreate(TaskBase):
    id: Optional[str] = None


class TaskUpdate(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True, extra="ignore")

    title: Optional[str] = None
    description: Optional[str] = None
    assignedTo: Optional[str] = Field(None, alias="assigned_to")
    startDate: Optional[str] = Field(None, alias="start_date")
    dueDate: Optional[str] = Field(None, alias="due_date")
    priority: Optional[str] = None
    status: Optional[str] = None
    category: Optional[str] = None
    createdDate: Optional[str] = Field(None, alias="created_date")
    employeeId: Optional[str] = Field(None, alias="employee_id")
    employeeName: Optional[str] = Field(None, alias="employee_name")
    documentType: Optional[str] = Field(None, alias="document_type")


class TaskOut(TaskBase):
    id: str


# ------------------------------------------------------------------------------
# Activity & Settings Schemas
# ------------------------------------------------------------------------------
class ActivityBase(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True, extra="ignore")

    action: str
    entity: str
    entityType: str = Field(alias="entity_type")
    user: Optional[str] = "Admin User"
    timestamp: str


class ActivityCreate(ActivityBase):
    id: Optional[str] = None


class ActivityOut(ActivityBase):
    id: str


class AppSettingsPayload(BaseModel):
    settings: Dict[str, Any] = Field(default_factory=dict)


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=150)
    password: str = Field(..., min_length=1, max_length=256)


class ChangePasswordRequest(BaseModel):
    currentPassword: str = Field(..., min_length=1, max_length=256)
    newPassword: str = Field(..., min_length=8, max_length=256)


class BackupPayload(BaseModel):
    employees: List[EmployeeCreate] = Field(default_factory=list)
    visas: List[VisaCreate] = Field(default_factory=list)
    insurance: List[InsuranceCreate] = Field(default_factory=list)
    licenses: List[LicenseCreate] = Field(default_factory=list)
    tasks: List[TaskCreate] = Field(default_factory=list)
    documents: List[DocumentCreate] = Field(default_factory=list)
    activities: List[ActivityCreate] = Field(default_factory=list)
    settings: Dict[str, Any] = Field(default_factory=dict)


# ------------------------------------------------------------------------------
# Dashboard Stats Schema
# ------------------------------------------------------------------------------
class DashboardStatsOut(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    totalEmployees: int
    activeDocuments: int
    upcomingExpiries: int
    overdueDocuments: int
    pendingRenewals: int
    upcomingTasks: int
