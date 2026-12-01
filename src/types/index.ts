// GEOMAK UAE – Type Definitions

export interface Employee {
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  nationality: string;
  joinDate: string;
  dateOfBirth?: string;
  gender?: 'Male' | 'Female';
  maritalStatus?: 'Single' | 'Married' | 'Divorced' | 'Widowed';
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  status: 'Active' | 'Inactive' | 'On Leave' | 'Terminated';

  // 1. Passport
  passportNumber?: string;
  passportIssueDate?: string;
  passportExpiry?: string;
  passportIssueCountry?: string;
  passportPlaceOfBirth?: string;

  // 2. Visa
  visaNumber?: string;
  visaType?: string;
  visaIssueDate?: string;
  visaExpiry?: string;
  visaSponsor?: string;
  visaUidNumber?: string;
  visaFileNumber?: string;
  visaStatus?: 'Active' | 'Expired' | 'Cancelled' | 'In Process';

  // 3. Emirates ID
  emiratesId?: string;
  emiratesIdIssueDate?: string;
  emiratesIdExpiry?: string;

  // 4. Labour Card
  labourCardNumber?: string;
  labourCardIssueDate?: string;
  labourCardExpiry?: string;
  labourCardPersonalNumber?: string;

  // 5. Trade License (company license linked to employee)
  tradeLicenseNumber?: string;
  tradeLicenseName?: string;
  tradeLicenseAuthority?: string;
  tradeLicenseIssueDate?: string;
  tradeLicenseExpiry?: string;
  tradeLicenseType?: 'Trade License' | 'Commercial' | 'Professional' | 'Industrial' | 'Freezone';

  // 6. Health Insurance
  healthInsuranceProvider?: string;
  healthInsurancePolicyNumber?: string;
  healthInsurancePlanType?: string;
  healthInsuranceStartDate?: string;
  healthInsuranceEndDate?: string;
  healthInsuranceCardNumber?: string;
  healthInsuranceMembers?: number;

  // 7. Tenancy Contract
  tenancyContractNumber?: string;
  tenancyLandlordName?: string;
  tenancyPropertyAddress?: string;
  tenancyStartDate?: string;
  tenancyEndDate?: string;
  tenancyEjariNumber?: string;
  tenancyAnnualRent?: string;

  // 8. Vehicle Fleet
  vehiclePlateNumber?: string;
  vehicleMake?: string;
  vehicleModel?: string;
  vehicleYear?: string;
  vehicleColor?: string;
  vehicleChassisNumber?: string;
  vehicleRegistrationExpiry?: string;
  vehicleInsuranceExpiry?: string;
  vehicleMulkiyaNumber?: string;

  iloeExpiry?: string;

  avatar?: string;
}

export interface Document {
  id: string;
  title: string;
  type: DocumentType;
  relatedTo: string;
  relatedEntityId: string;
  issueDate: string;
  expiryDate: string;
  status: 'Valid' | 'Expiring Soon' | 'Expired' | 'Pending Renewal';
  referenceNumber?: string;
  notes?: string;
}

export type DocumentType =
  | 'Passport'
  | 'Visa'
  | 'Emirates ID'
  | 'Labour Card'
  | 'Trade License'
  | 'Health Insurance'
  | 'Vehicle Registration'
  | 'Tenancy Contract'
  | 'Other';

export interface Task {
  id: string;
  title: string;
  description: string;
  assignedTo?: string;
  dueDate: string;
  priority?: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: 'Upcoming' | 'In Progress' | 'Completed' | 'Overdue' | 'To Do' | 'Over Due';
  category?: string;
  createdDate: string;
  startDate?: string;
  employeeId?: string;
  employeeName?: string;
  documentType?: string;
}

export interface VisaRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  visaType: string;
  visaNumber: string;
  issueDate: string;
  expiryDate: string;
  status: 'Active' | 'Expiring Soon' | 'Expired' | 'Cancelled' | 'In Process';
  sponsorEntity: string;
}

export interface EmiratesIdRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  designation: string;
  nationality: string;
  emiratesId: string;
  issueDate?: string;
  expiryDate?: string;
  status: 'Active' | 'Expiring Soon' | 'Expired';
  avatar?: string;
  daysRemaining?: number;
}

export interface LabourCardRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  designation: string;
  nationality: string;
  cardNumber: string;
  personalNumber?: string;
  issueDate?: string;
  expiryDate?: string;
  status: 'Active' | 'Expiring Soon' | 'Expired';
  avatar?: string;
  daysRemaining?: number;
}

export interface InsurancePolicy {
  id: string;
  employeeId: string;
  employeeName: string;
  provider: string;
  policyNumber: string;
  planType: string;
  startDate: string;
  endDate: string;
  premium: number;
  status: 'Active' | 'Expiring Soon' | 'Expired' | 'Pending';
  members: number;
}

export interface License {
  id: string;
  licenseName: string;
  licenseNumber: string;
  type: 'Mainland (Onshore)' | 'Free Zone' | 'Offshore' | 'Dual License (Mainland + Free Zone)' | string;
  issuingAuthority: string;
  issueDate: string;
  expiryDate: string;
  status: 'Active' | 'Expiring Soon' | 'Expired' | 'Pending Renewal';
  entity: string;
  cost: number;
}

export interface Activity {
  id: string;
  action: string;
  entity: string;
  entityType: string;
  user: string;
  timestamp: string;
}

export interface DashboardStats {
  totalEmployees: number;
  activeDocuments: number;
  upcomingExpiries: number;
  upcomingExpiriesUnder30?: number;
  overdueDocuments: number;
  pendingRenewals?: number;
  pendingTasks?: number;
  upcomingTasks: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'danger' | 'success';
  timestamp: string;
  read: boolean;
}

export type SortDirection = 'asc' | 'desc';

export interface TableColumn<T> {
  key: keyof T | string;
  label: string;
  sortable?: boolean;
  width?: string;
  whiteSpace?: 'normal' | 'nowrap';
  render?: (value: any, row: T) => React.ReactNode;
}

export interface PaginationState {
  page: number;
  pageSize: number;
  total: number;
}

export interface CalculatorItem {
  id: string;
  description: string;
  category: string;
  quantity: number;
  unitPrice: number;
  applyVat: boolean;
  notes?: string;
}

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  email: string;
  role?: string;
  status: 'Active' | 'Inactive';
}
