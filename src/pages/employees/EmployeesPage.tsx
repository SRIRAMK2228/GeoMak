import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Eye,
  Edit2,
  Trash2,
  Users,
  UserCheck,
  UserX,
  Building2,
  Search,
  Mail,
  Phone,
  Calendar,
  CreditCard,
  FileText,
  ShieldCheck,
  HeartPulse,
  Briefcase,
  User,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
} from 'lucide-react';
import { Employee, VisaRecord, InsurancePolicy } from '../../types';
import DataTable from '../../components/ui/DataTable';
import StatusBadge from '../../components/ui/StatusBadge';
import { Card, KPICard } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { Modal, ConfirmDialog } from '../../components/ui/Modal';
import { Input, SelectInput, TextArea } from '../../components/ui/Input';
import { formatDate, daysUntilExpiry, formatExpiryDuration } from '../../utils';
import { loadFromStorage, saveToStorage, logActivity } from '../../utils/storage';
import { api, markIdDeleted } from '../../services/api';

/* ------------------------------------------------------------------ */
/*  Section Header component for the form                              */
/* ------------------------------------------------------------------ */
const SectionHeader: React.FC<{
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  color: string;
  number: number;
  isOpen: boolean;
  onToggle: () => void;
  onClear?: () => void;
}> = ({ icon, title, subtitle, color, number, isOpen, onToggle, onClear }) => (
  <div
    onClick={onToggle}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
      padding: '10px 14px',
      borderRadius: '8px',
      border: `1px solid ${color}30`,
      backgroundColor: `${color}08`,
      cursor: 'pointer',
      width: '100%',
      textAlign: 'left',
      boxSizing: 'border-box',
    }}
  >
    <div
      style={{
        width: '28px',
        height: '28px',
        borderRadius: '6px',
        backgroundColor: `${color}18`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: color,
        fontSize: '12px',
        fontWeight: 700,
        flexShrink: 0,
      }}
    >
      {number}
    </div>
    <div style={{ color: color, display: 'flex', alignItems: 'center', flexShrink: 0 }}>{icon}</div>
    <div style={{ flex: 1 }}>
      <div style={{ fontSize: '13px', fontWeight: 700, color: '#172B4D' }}>{title}</div>
      {subtitle && <div style={{ fontSize: '11px', color: '#64748B' }}>{subtitle}</div>}
    </div>
    {onClear && (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClear();
        }}
        style={{
          padding: '4px 10px',
          fontSize: '11px',
          fontWeight: 600,
          color: color,
          backgroundColor: '#FFFFFF',
          border: `1px solid ${color}40`,
          borderRadius: '6px',
          cursor: 'pointer',
          flexShrink: 0,
        }}
      >
        Clear
      </button>
    )}
    <div style={{ color: '#94A3B8', display: 'flex', alignItems: 'center' }}>
      {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/*  Expiry status badge helper                                         */
/* ------------------------------------------------------------------ */
const ExpiryBadge: React.FC<{ date?: string; label: string }> = ({ date, label }) => {
  if (!date) return <span style={{ fontSize: '11px', color: '#94A3B8' }}>Not Set</span>;
  const days = daysUntilExpiry(date);
  const isExpired = days < 0;
  const isSoon = days >= 0 && days <= 30;
  const bg = isExpired ? '#FEF2F2' : isSoon ? '#FFFBEB' : '#F0FDF4';
  const color = isExpired ? '#DC2626' : isSoon ? '#D97706' : '#16A34A';
  const border = isExpired ? '#FECACA' : isSoon ? '#FDE68A' : '#BBF7D0';
  const durationText = formatExpiryDuration(date, days);
  const text = isExpired
    ? (durationText.startsWith('Expired') ? durationText : `Expired (${durationText} ago)`)
    : days === 0
    ? 'Expires Today'
    : `${durationText} left`;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        fontSize: '10px',
        fontWeight: 600,
        padding: '2px 7px',
        borderRadius: '10px',
        backgroundColor: bg,
        color: color,
        border: `1px solid ${border}`,
      }}
    >
      <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: color }} />
      {text}
    </span>
  );
};

/* ------------------------------------------------------------------ */
/*  Deduplication Helper                                               */
/* ------------------------------------------------------------------ */
const deduplicateEmployeeList = (list: Employee[]): Employee[] => {
  const seenNames = new Set<string>();
  const seenEmails = new Set<string>();
  const seenEmiratesIds = new Set<string>();
  const seenPassports = new Set<string>();
  const result: Employee[] = [];

  for (const emp of list) {
    if (!emp) continue;
    const fullName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim().toLowerCase();
    const email = (emp.email || '').trim().toLowerCase();
    const eid = (emp.emiratesId || '').trim().replace(/[^0-9]/g, '');
    const pass = (emp.passportNumber || '').trim().toUpperCase();

    if (fullName && seenNames.has(fullName)) continue;
    if (email && seenEmails.has(email)) continue;
    if (eid && seenEmiratesIds.has(eid)) continue;
    if (pass && seenPassports.has(pass)) continue;

    if (fullName) seenNames.add(fullName);
    if (email) seenEmails.add(email);
    if (eid) seenEmiratesIds.add(eid);
    if (pass) seenPassports.add(pass);
    result.push(emp);
  }
  return result;
};

/* ------------------------------------------------------------------ */
/*  Main EmployeesPage Component                                       */
/* ------------------------------------------------------------------ */
export const EmployeesPage: React.FC = () => {
  const [employeeList, setEmployeeList] = useState<Employee[]>(() => {
    try {
      const stored = loadFromStorage<Employee[]>('prodesk_employees', []);
      return Array.isArray(stored) ? deduplicateEmployeeList(stored) : [];
    } catch {
      return [];
    }
  });

  const safeEmployees = useMemo(() => {
    return Array.isArray(employeeList) ? employeeList : [];
  }, [employeeList]);

  useEffect(() => {
    let mounted = true;
    api.getEmployees().then((data) => {
      if (mounted && data !== null && Array.isArray(data)) {
        const currentStored = loadFromStorage<Employee[]>('prodesk_employees', []);
          const normalized: Employee[] = data.map((emp: any) => {
            const localMatch = currentStored.find(
              (e) => String(e.id) === String(emp.id) || e.employeeId === (emp.employeeId || emp.employee_id)
            );
            return {
              ...(localMatch || {}),
              ...emp,
              id: String(emp.id || localMatch?.id || Date.now()),
              employeeId: emp.employeeId || emp.employee_id || localMatch?.employeeId || '',
              firstName: emp.firstName || emp.first_name || localMatch?.firstName || '',
              lastName: emp.lastName || emp.last_name || localMatch?.lastName || '',
              email: emp.email || localMatch?.email || '',
              phone: emp.phone || localMatch?.phone || '',
              department: emp.department || localMatch?.department || '',
              designation: emp.designation || localMatch?.designation || '',
              nationality: emp.nationality || localMatch?.nationality || '',
              joinDate: emp.joinDate || emp.join_date || localMatch?.joinDate || '',
              status: emp.status || localMatch?.status || 'Active',
              dateOfBirth: emp.dateOfBirth || emp.date_of_birth || localMatch?.dateOfBirth || '',
              gender: emp.gender || localMatch?.gender || '',
              maritalStatus: emp.maritalStatus || emp.marital_status || localMatch?.maritalStatus || '',
              emergencyContactName: emp.emergencyContactName || emp.emergency_contact_name || localMatch?.emergencyContactName || '',
              emergencyContactPhone: emp.emergencyContactPhone || emp.emergency_contact_phone || localMatch?.emergencyContactPhone || '',
              passportNumber: emp.passportNumber || emp.passport_number || localMatch?.passportNumber || '',
              passportExpiry: emp.passportExpiry || emp.passport_expiry || localMatch?.passportExpiry || '',
              passportIssueDate: emp.passportIssueDate || emp.passport_issue_date || localMatch?.passportIssueDate || '',
              passportIssueCountry: emp.passportIssueCountry || emp.passport_issue_country || localMatch?.passportIssueCountry || '',
              passportPlaceOfBirth: emp.passportPlaceOfBirth || emp.passport_place_of_birth || localMatch?.passportPlaceOfBirth || '',
              visaNumber: emp.visaNumber || emp.visa_number || localMatch?.visaNumber || '',
              visaExpiry: emp.visaExpiry || emp.visa_expiry || localMatch?.visaExpiry || '',
              visaType: emp.visaType || emp.visa_type || localMatch?.visaType || '',
              visaIssueDate: emp.visaIssueDate || emp.visa_issue_date || localMatch?.visaIssueDate || '',
              visaSponsor: emp.visaSponsor || emp.visa_sponsor || localMatch?.visaSponsor || '',
              visaUidNumber: emp.visaUidNumber || emp.visa_uid_number || localMatch?.visaUidNumber || '',
              visaFileNumber: emp.visaFileNumber || emp.visa_file_number || localMatch?.visaFileNumber || '',
              visaStatus: emp.visaStatus || emp.visa_status || localMatch?.visaStatus || '',
              emiratesId: emp.emiratesId || emp.emirates_id || localMatch?.emiratesId || '',
              emiratesIdExpiry: emp.emiratesIdExpiry || emp.emirates_id_expiry || localMatch?.emiratesIdExpiry || '',
              emiratesIdIssueDate: emp.emiratesIdIssueDate || emp.emirates_id_issue_date || localMatch?.emiratesIdIssueDate || '',
              labourCardNumber: emp.labourCardNumber || emp.labour_card_number || localMatch?.labourCardNumber || '',
              labourCardExpiry: emp.labourCardExpiry || emp.labour_card_expiry || localMatch?.labourCardExpiry || '',
              labourCardIssueDate: emp.labourCardIssueDate || emp.labour_card_issue_date || localMatch?.labourCardIssueDate || '',
              labourCardPersonalNumber: emp.labourCardPersonalNumber || emp.labour_card_personal_number || localMatch?.labourCardPersonalNumber || '',
              tradeLicenseNumber: emp.tradeLicenseNumber || emp.trade_license_number || localMatch?.tradeLicenseNumber || '',
              tradeLicenseName: emp.tradeLicenseName || emp.trade_license_name || localMatch?.tradeLicenseName || '',
              tradeLicenseAuthority: emp.tradeLicenseAuthority || emp.trade_license_authority || localMatch?.tradeLicenseAuthority || '',
              tradeLicenseIssueDate: emp.tradeLicenseIssueDate || emp.trade_license_issue_date || localMatch?.tradeLicenseIssueDate || '',
              tradeLicenseExpiry: emp.tradeLicenseExpiry || emp.trade_license_expiry || localMatch?.tradeLicenseExpiry || '',
              tradeLicenseType: emp.tradeLicenseType || emp.trade_license_type || localMatch?.tradeLicenseType || '',
              healthInsuranceProvider: emp.healthInsuranceProvider || emp.health_insurance_provider || localMatch?.healthInsuranceProvider || '',
              healthInsurancePolicyNumber: emp.healthInsurancePolicyNumber || emp.health_insurance_policy_number || localMatch?.healthInsurancePolicyNumber || '',
              healthInsurancePlanType: emp.healthInsurancePlanType || emp.health_insurance_plan_type || localMatch?.healthInsurancePlanType || '',
              healthInsuranceStartDate: emp.healthInsuranceStartDate || emp.health_insurance_start_date || localMatch?.healthInsuranceStartDate || '',
              healthInsuranceEndDate: emp.healthInsuranceEndDate || emp.health_insurance_end_date || localMatch?.healthInsuranceEndDate || '',
              healthInsuranceCardNumber: emp.healthInsuranceCardNumber || emp.health_insurance_card_number || localMatch?.healthInsuranceCardNumber || '',
              healthInsuranceMembers: emp.healthInsuranceMembers || emp.health_insurance_members || localMatch?.healthInsuranceMembers || 1,
              tenancyContractNumber: emp.tenancyContractNumber || emp.tenancy_contract_number || localMatch?.tenancyContractNumber || '',
              tenancyLandlordName: emp.tenancyLandlordName || emp.tenancy_landlord_name || localMatch?.tenancyLandlordName || '',
              tenancyPropertyAddress: emp.tenancyPropertyAddress || emp.tenancy_property_address || localMatch?.tenancyPropertyAddress || '',
              tenancyStartDate: emp.tenancyStartDate || emp.tenancy_start_date || localMatch?.tenancyStartDate || '',
              tenancyEndDate: emp.tenancyEndDate || emp.tenancy_end_date || localMatch?.tenancyEndDate || '',
              tenancyEjariNumber: emp.tenancyEjariNumber || emp.tenancy_ejari_number || localMatch?.tenancyEjariNumber || '',
              tenancyAnnualRent: emp.tenancyAnnualRent || emp.tenancy_annual_rent || localMatch?.tenancyAnnualRent || '',
              vehiclePlateNumber: emp.vehiclePlateNumber || emp.vehicle_plate_number || localMatch?.vehiclePlateNumber || '',
              vehicleMake: emp.vehicleMake || emp.vehicle_make || localMatch?.vehicleMake || '',
              vehicleModel: emp.vehicleModel || emp.vehicle_model || localMatch?.vehicleModel || '',
              vehicleYear: emp.vehicleYear || emp.vehicle_year || localMatch?.vehicleYear || '',
              vehicleColor: emp.vehicleColor || emp.vehicle_color || localMatch?.vehicleColor || '',
              vehicleChassisNumber: emp.vehicleChassisNumber || emp.vehicle_chassis_number || localMatch?.vehicleChassisNumber || '',
              vehicleRegistrationExpiry: emp.vehicleRegistrationExpiry || emp.vehicle_registration_expiry || localMatch?.vehicleRegistrationExpiry || '',
              vehicleInsuranceExpiry: emp.vehicleInsuranceExpiry || emp.vehicle_insurance_expiry || localMatch?.vehicleInsuranceExpiry || '',
              vehicleMulkiyaNumber: emp.vehicleMulkiyaNumber || emp.vehicle_mulkiya_number || localMatch?.vehicleMulkiyaNumber || '',
              avatar: emp.avatar || '',
            };
          });
        const deduplicated = deduplicateEmployeeList(normalized);
        setEmployeeList(deduplicated);
        saveToStorage('prodesk_employees', deduplicated);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Listen to external updates from Expiry Calendar or other tabs
  useEffect(() => {
    const handleSync = () => {
      const stored = loadFromStorage<Employee[]>('prodesk_employees', []);
      if (Array.isArray(stored)) {
        setEmployeeList(deduplicateEmployeeList(stored));
      }
    };
    window.addEventListener('storage', handleSync);
    window.addEventListener('prodesk_data_updated', handleSync);
    window.addEventListener('focus', handleSync);
    return () => {
      window.removeEventListener('storage', handleSync);
      window.removeEventListener('prodesk_data_updated', handleSync);
      window.removeEventListener('focus', handleSync);
    };
  }, []);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);

  // Collapsible sections state
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    personal: true,
    passport: false,
    visa: false,
    emiratesId: false,
    labourCard: false,
    healthInsurance: false,
  });

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Form State
  const emptyForm: Partial<Employee> = {
    employeeId: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    department: '',
    designation: '',
    nationality: '',
    joinDate: '',
    dateOfBirth: '',
    gender?: "Female" | "Male" | "",
    maritalStatus?: "Divorced" | "Married" | "Single" | "Widowed" | "",
    emergencyContactName: '',
    emergencyContactPhone: '',
    status: '' as any,
    passportNumber: '',
    passportIssueDate: '',
    passportExpiry: '',
    passportIssueCountry: '',
    passportPlaceOfBirth: '',
    visaNumber: '',
    visaType: '',
    visaIssueDate: '',
    visaExpiry: '',
    visaSponsor: '',
    visaUidNumber: '',
    visaFileNumber: '',
    visaStatus: undefined,
    emiratesId: '',
    emiratesIdIssueDate: '',
    emiratesIdExpiry: '',
    labourCardNumber: '',
    labourCardIssueDate: '',
    labourCardExpiry: '',
    labourCardPersonalNumber: '',
    tradeLicenseNumber: '',
    tradeLicenseName: '',
    tradeLicenseAuthority: '',
    tradeLicenseIssueDate: '',
    tradeLicenseExpiry: '',
    licenseType?: "Commercial" | "Freezone" | "Industrial" | "Professional" | "Trade License" | "",
    healthInsuranceProvider: '',
    healthInsurancePolicyNumber: '',
    healthInsurancePlanType: '',
    healthInsuranceStartDate: '',
    healthInsuranceEndDate: '',
    healthInsuranceCardNumber: '',
    healthInsuranceMembers: undefined,
    tenancyContractNumber: '',
    tenancyLandlordName: '',
    tenancyPropertyAddress: '',
    tenancyStartDate: '',
    tenancyEndDate: '',
    tenancyEjariNumber: '',
    tenancyAnnualRent: '',
    vehiclePlateNumber: '',
    vehicleMake: '',
    vehicleModel: '',
    vehicleYear: '',
    vehicleColor: '',
    vehicleChassisNumber: '',
    vehicleRegistrationExpiry: '',
    vehicleInsuranceExpiry: '',
    vehicleMulkiyaNumber: '',
  };

  const [formData, setFormData] = useState<Partial<Employee>>(emptyForm);

  const f = (key: keyof Employee) => (formData[key] as string) || '';
  const setF = (key: keyof Employee, value: any) =>
    setFormData((prev) => ({ ...prev, [key]: value }));

  const activeCount = safeEmployees.filter((e) => e && e.status === 'Active').length;
  const onLeaveCount = safeEmployees.filter((e) => e && e.status === 'On Leave').length;
  const uniqueDepts = new Set(safeEmployees.map((e) => e?.department || 'Administration')).size;

  const [formError, setFormError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const handleOpenAdd = () => {
    setIsEditing(false);
    setSelectedEmployee(null);
    setFormError(null);
    setFormData({ ...emptyForm });
    setOpenSections({
      personal: true,
      passport: false,
      visa: false,
      emiratesId: false,
      labourCard: false,
      healthInsurance: false,
    });
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (emp: Employee) => {
    setIsEditing(true);
    setSelectedEmployee(emp);
    setFormError(null);
    setFormData({ ...emp });
    setOpenSections({
      personal: true,
      passport: true,
      visa: true,
      emiratesId: true,
      labourCard: true,
      healthInsurance: true,
    });
    setIsAddModalOpen(true);
  };

  const handleOpenView = (emp: Employee) => {
    setSelectedEmployee(emp);
    setIsViewModalOpen(true);
  };

  /* ------------------------------------------------------------------ */
  /*  Sync visa data from employee to Visa Tracking page automatically   */
  /* ------------------------------------------------------------------ */
  const syncVisaRecord = (emp: Employee, skipApi: boolean = false) => {
    // Check if employee has actual confirmed visa details entered
    const hasVisaInfo = Boolean(
      (emp.visaNumber && emp.visaNumber.trim()) ||
      (emp.visaFileNumber && emp.visaFileNumber.trim()) ||
      (emp.visaUidNumber && emp.visaUidNumber.trim()) ||
      (emp.visaExpiry && emp.visaExpiry.trim())
    );

    const empId = String(emp.id || emp.employeeId);
    const employeeName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Employee';
    const visas = loadFromStorage<VisaRecord[]>('prodesk_visas', []);

    // If NO confirmed visa info is provided, remove any existing visa record for this employee
    if (!hasVisaInfo) {
      const filtered = visas.filter((v) => {
        const match =
          String(v.employeeId || (v as any).employee_id) === empId ||
          Boolean((v.employeeName || (v as any).employee_name || '').trim().toLowerCase() === employeeName.toLowerCase());
        if (match && v.id) markIdDeleted(v.id);
        return !match;
      });
      if (filtered.length !== visas.length) {
        saveToStorage('prodesk_visas', filtered);
        window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_visas' } }));
        window.dispatchEvent(new Event('storage'));
      }
      return;
    }

    // Determine visa status
    let visaStatus: VisaRecord['status'] = 'Active';
    if (emp.visaStatus === 'Cancelled') visaStatus = 'Cancelled';
    else if (emp.visaStatus === 'In Process') visaStatus = 'In Process';
    else if (emp.visaStatus === 'Expired') visaStatus = 'Expired';
    else if (emp.visaExpiry) {
      const days = daysUntilExpiry(emp.visaExpiry);
      if (days < 0) visaStatus = 'Expired';
      else if (days <= 60) visaStatus = 'Expiring Soon';
      else visaStatus = 'Active';
    }

    const existingIdx = visas.findIndex(
      (v) => String(v.employeeId || (v as any).employee_id) === empId ||
             Boolean(v.employeeName && (v.employeeName || (v as any).employee_name || '').trim().toLowerCase() === employeeName.toLowerCase())
    );

    const visaRecord: VisaRecord = {
      id: existingIdx >= 0 ? visas[existingIdx].id : `visa-${empId || Date.now()}`,
      employeeId: empId,
      employeeName,
      visaType: emp.visaType ? (emp.visaType.includes('Visa') ? emp.visaType : `${emp.visaType} Visa`) : '',
      visaNumber: emp.visaNumber?.trim() || emp.visaFileNumber?.trim() || emp.visaUidNumber?.trim() || '',
      issueDate: emp.visaIssueDate?.trim() || '',
      expiryDate: emp.visaExpiry?.trim() || '',
      status: visaStatus,
      sponsorEntity: emp.visaSponsor?.trim() || '',
    };

    if (existingIdx >= 0) {
      visas[existingIdx] = { ...visas[existingIdx], ...visaRecord };
    } else {
      visas.unshift(visaRecord);
    }

    saveToStorage('prodesk_visas', visas);
    window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_visas' } }));
    window.dispatchEvent(new Event('storage'));

    // Also try backend if not already synced by employee endpoint
    if (!skipApi) {
      if (existingIdx >= 0) {
        api.updateVisa(visaRecord.id, visaRecord).catch(() => {});
      } else {
        api.createVisa(visaRecord).catch(() => {});
      }
    }
  };

  /* ------------------------------------------------------------------ */
  /*  Sync health insurance data from employee to Insurance page        */
  /* ------------------------------------------------------------------ */
  const syncInsuranceRecord = (emp: Employee, skipApi: boolean = false) => {
    // Check if employee has actual confirmed health insurance details entered
    const hasInsuranceInfo = Boolean(
      (emp.healthInsurancePolicyNumber && emp.healthInsurancePolicyNumber.trim()) ||
      (emp.healthInsuranceCardNumber && emp.healthInsuranceCardNumber.trim()) ||
      (emp.healthInsuranceEndDate && emp.healthInsuranceEndDate.trim())
    );

    const empId = String(emp.id || emp.employeeId);
    const employeeName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Employee';
    const policies = loadFromStorage<InsurancePolicy[]>('prodesk_insurance', []);

    // If NO confirmed health insurance info is provided, remove any existing policy for this employee
    if (!hasInsuranceInfo) {
      const filtered = policies.filter((p) => {
        const match =
          String(p.employeeId || (p as any).employee_id) === empId ||
          Boolean((p.employeeName || (p as any).employee_name || '').trim().toLowerCase() === employeeName.toLowerCase());
        if (match && p.id) markIdDeleted(p.id);
        return !match;
      });
      if (filtered.length !== policies.length) {
        saveToStorage('prodesk_insurance', filtered);
        window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_insurance' } }));
        window.dispatchEvent(new Event('storage'));
      }
      return;
    }

    // Determine policy status
    let status: InsurancePolicy['status'] = 'Active';
    if (emp.healthInsuranceEndDate) {
      const days = daysUntilExpiry(emp.healthInsuranceEndDate);
      if (days < 0) status = 'Expired';
      else if (days <= 60) status = 'Expiring Soon';
      else status = 'Active';
    }

    const existingIdx = policies.findIndex(
      (p) => String(p.employeeId || (p as any).employee_id) === empId ||
             Boolean(p.employeeName && (p.employeeName || (p as any).employee_name || '').trim().toLowerCase() === employeeName.toLowerCase())
    );

    const policyRecord: InsurancePolicy = {
      id: existingIdx >= 0 ? policies[existingIdx].id : `ins-${empId || Date.now()}`,
      employeeId: empId,
      employeeName,
      provider: emp.healthInsuranceProvider?.trim() || (existingIdx >= 0 ? policies[existingIdx].provider : ''),
      policyNumber: emp.healthInsurancePolicyNumber?.trim() || emp.healthInsuranceCardNumber?.trim() || '',
      planType: emp.healthInsurancePlanType?.trim() || (existingIdx >= 0 ? policies[existingIdx].planType : ''),
      startDate: emp.healthInsuranceStartDate?.trim() || (existingIdx >= 0 ? policies[existingIdx].startDate : ''),
      endDate: emp.healthInsuranceEndDate?.trim() || '',
      premium: existingIdx >= 0 && policies[existingIdx].premium ? policies[existingIdx].premium : 0,
      members: Number(emp.healthInsuranceMembers) || (existingIdx >= 0 ? policies[existingIdx].members : 0),
      status,
    };

    if (existingIdx >= 0) {
      policies[existingIdx] = { ...policies[existingIdx], ...policyRecord };
    } else {
      policies.unshift(policyRecord);
    }

    saveToStorage('prodesk_insurance', policies);
    window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_insurance' } }));
    window.dispatchEvent(new Event('storage'));

    // Also sync with backend API if not already synced by employee endpoint
    if (!skipApi) {
      if (existingIdx >= 0) {
        api.updateInsurance(policyRecord.id, policyRecord).catch(() => {});
      } else {
        api.createInsurance(policyRecord).catch(() => {});
      }
    }
  };

  const handleSave = async () => {
    setFormError(null);
    if (!formData.employeeId || !formData.employeeId.trim()) {
      setFormError('Please enter Employee ID to register the employee.');
      setOpenSections((prev) => ({ ...prev, personal: true }));
      return;
    }
    if (!formData.firstName || !formData.firstName.trim()) {
      setFormError('Please enter at least First Name to register the employee.');
      setOpenSections((prev) => ({ ...prev, personal: true }));
      return;
    }

    const cleanEmpId = (formData.employeeId || '').trim();
    const cleanFirst = formData.firstName.trim();
    const cleanLast = (formData.lastName || '').trim();
    const cleanFullName = `${cleanFirst} ${cleanLast}`.trim().toLowerCase();
    const cleanEmail = (formData.email || '').trim().toLowerCase();
    const cleanPhone = (formData.phone || '').trim().replace(/[^0-9]/g, '');
    const cleanPassport = (formData.passportNumber || '').trim().toUpperCase();
    const cleanEmiratesId = (formData.emiratesId || '').trim().replace(/[^0-9]/g, '');
    const cleanLabourCard = (formData.labourCardNumber || '').trim().replace(/[^0-9]/g, '');

    // Duplicate Check Across All Registered Employees (Reject duplicate creation)
    const duplicateEmp = employeeList.find((e) => {
      if (isEditing && selectedEmployee && e.id === selectedEmployee.id) return false;
      const existingEmpId = (e.employeeId || '').trim().toLowerCase();
      const existingFullName = `${e.firstName || ''} ${e.lastName || ''}`.trim().toLowerCase();
      const existingEmail = (e.email || '').trim().toLowerCase();
      const existingPhone = (e.phone || '').trim().replace(/[^0-9]/g, '');
      const existingPassport = (e.passportNumber || '').trim().toUpperCase();
      const existingEmiratesId = (e.emiratesId || '').trim().replace(/[^0-9]/g, '');
      const existingLabourCard = (e.labourCardNumber || '').trim().replace(/[^0-9]/g, '');

      if (cleanEmpId && existingEmpId && existingEmpId === cleanEmpId.toLowerCase()) return true;
      if (cleanFullName && existingFullName && existingFullName === cleanFullName) return true;
      if (cleanEmail && existingEmail && existingEmail === cleanEmail) return true;
      if (cleanPassport && existingPassport && existingPassport === cleanPassport) return true;
      if (cleanEmiratesId && existingEmiratesId && existingEmiratesId === cleanEmiratesId) return true;
      if (cleanLabourCard && existingLabourCard && existingLabourCard === cleanLabourCard) return true;
      if (cleanPhone && cleanPhone.length >= 7 && existingPhone && existingPhone === cleanPhone) return true;
      return false;
    });

    if (duplicateEmp) {
      let reason = `Employee "${cleanFirst} ${cleanLast}" already exists with ID ${duplicateEmp.employeeId}.`;
      const existingEmpId = (duplicateEmp.employeeId || '').trim().toLowerCase();
      const existingFullName = `${duplicateEmp.firstName || ''} ${duplicateEmp.lastName || ''}`.trim().toLowerCase();
      const existingEmail = (duplicateEmp.email || '').trim().toLowerCase();
      const existingPassport = (duplicateEmp.passportNumber || '').trim().toUpperCase();
      const existingEmiratesId = (duplicateEmp.emiratesId || '').trim().replace(/[^0-9]/g, '');
      const existingLabourCard = (duplicateEmp.labourCardNumber || '').trim().replace(/[^0-9]/g, '');

      if (cleanEmpId && existingEmpId === cleanEmpId.toLowerCase()) {
        reason = `Employee ID "${cleanEmpId}" is already registered to ${duplicateEmp.firstName} ${duplicateEmp.lastName}.`;
      } else if (cleanFullName && existingFullName === cleanFullName) {
        reason = `Employee "${cleanFirst} ${cleanLast}" (${duplicateEmp.employeeId}) already exists.`;
      } else if (cleanEmail && existingEmail === cleanEmail) {
        reason = `Email "${cleanEmail}" is already registered to employee ${duplicateEmp.employeeId} (${duplicateEmp.firstName} ${duplicateEmp.lastName}).`;
      } else if (cleanPassport && existingPassport === cleanPassport) {
        reason = `Passport Number "${formData.passportNumber}" is already registered to employee ${duplicateEmp.employeeId}.`;
      } else if (cleanEmiratesId && existingEmiratesId === cleanEmiratesId) {
        reason = `Emirates ID "${formData.emiratesId}" is already registered to employee ${duplicateEmp.employeeId}.`;
      } else if (cleanLabourCard && existingLabourCard === cleanLabourCard) {
        reason = `Labour Card Number "${formData.labourCardNumber}" is already registered to employee ${duplicateEmp.employeeId}.`;
      } else if (cleanPhone && (duplicateEmp.phone || '').trim().replace(/[^0-9]/g, '') === cleanPhone) {
        reason = `Phone number "${formData.phone}" is already registered to employee ${duplicateEmp.employeeId}.`;
      }

      const fullMsg = `Duplicate Employee Rejected! ${reason} Duplicate employee profiles are strictly not allowed.`;
      setFormError(fullMsg);
      alert(fullMsg);
      return;
    }

    if (isEditing && selectedEmployee) {
      const updatedEmp: Employee = {
        ...selectedEmployee,
        ...(formData as Employee),
        employeeId: cleanEmpId,
        firstName: cleanFirst,
        lastName: cleanLast,
        email: cleanEmail,
      };

      const res = await api.updateEmployeeResult(selectedEmployee.id, updatedEmp);
      if (!res.ok && !res.offline) {
        const errMsg = res.error || 'Failed to update employee in database.';
        setFormError(errMsg);
        alert(errMsg);
        return;
      }

      const finalEmp = res.ok && res.data ? res.data : updatedEmp;
      const updated = employeeList.map((e) =>
        e.id === selectedEmployee.id ? finalEmp : e
      );
      setEmployeeList(updated);
      saveToStorage('prodesk_employees', updated);
      window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_employees' } }));
      logActivity('Updated', `${cleanFirst} ${cleanLast}`.trim(), 'Employee');

      // Immediately sync visa and insurance in localStorage so data never hides on navigation
      syncVisaRecord(finalEmp, res.ok);
      syncInsuranceRecord(finalEmp, res.ok);

      if (res.ok) {
        const [freshVisas, freshIns] = await Promise.all([api.getVisas(), api.getInsurance()]);
        if (freshVisas) {
          saveToStorage('prodesk_visas', freshVisas);
          window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_visas' } }));
        }
        if (freshIns) {
          saveToStorage('prodesk_insurance', freshIns);
          window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_insurance' } }));
        }
      }
    } else {
      const newEmp: Employee = {
        ...(emptyForm as Employee),
        ...(formData as Employee),
        id: String(Date.now()),
        employeeId: cleanEmpId,
        firstName: cleanFirst,
        lastName: cleanLast,
        email: cleanEmail,
        phone: formData.phone || '',
        department: formData.department || '',
        designation: formData.designation || '',
        nationality: formData.nationality || '',
        joinDate: formData.joinDate || '',
        status: (formData.status as any) || 'Active',
      };

      const res = await api.createEmployeeResult(newEmp);
      if (!res.ok && !res.offline) {
        const errMsg = res.error || 'Failed to save employee to database.';
        setFormError(errMsg);
        alert(errMsg);
        return;
      }

      const finalEmp = res.ok && res.data ? res.data : newEmp;
      const updated = [finalEmp, ...employeeList];
      setEmployeeList(updated);
      saveToStorage('prodesk_employees', updated);
      window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_employees' } }));
      logActivity('Created', `${cleanFirst} ${cleanLast}`.trim(), 'Employee');

      // Immediately sync visa and insurance in localStorage so data never hides on navigation
      syncVisaRecord(finalEmp, res.ok);
      syncInsuranceRecord(finalEmp, res.ok);

      if (res.ok) {
        const [freshVisas, freshIns] = await Promise.all([api.getVisas(), api.getInsurance()]);
        if (freshVisas) {
          saveToStorage('prodesk_visas', freshVisas);
          window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_visas' } }));
        }
        if (freshIns) {
          saveToStorage('prodesk_insurance', freshIns);
          window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_insurance' } }));
        }
      }
      showToast('Succesfully Register Empolyee');
    }

    setIsAddModalOpen(false);
  };

  const handleDelete = async () => {
    if (deleteTarget) {
      const res = await api.deleteEmployeeResult(deleteTarget.id);
      if (!res.ok && !res.offline && res.status !== 404) {
        alert(res.error || 'Failed to delete employee from database.');
        return;
      }

      const updated = employeeList.filter((e) => e.id !== deleteTarget.id);
      setEmployeeList(updated);
      saveToStorage('prodesk_employees', updated);
      window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_employees' } }));
      logActivity('Deleted', `${deleteTarget.firstName || ''} ${deleteTarget.lastName || ''}`.trim(), 'Employee');

      const empId = String(deleteTarget.id || deleteTarget.employeeId);
      const empName = `${deleteTarget.firstName || ''} ${deleteTarget.lastName || ''}`.trim().toLowerCase();

      // Remove linked visa and insurance records locally (backend delete_employee already deleted them in DB)
      const visas = loadFromStorage<VisaRecord[]>('prodesk_visas', []);
      const filteredVisas = visas.filter((v) => {
        const match =
          String(v.employeeId || (v as any).employee_id) === empId ||
          Boolean((v.employeeName || (v as any).employee_name || '').trim().toLowerCase() === empName);
        if (match && v.id) markIdDeleted(v.id);
        return !match;
      });
      if (filteredVisas.length !== visas.length) {
        saveToStorage('prodesk_visas', filteredVisas);
        window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_visas' } }));
      }

      const policies = loadFromStorage<InsurancePolicy[]>('prodesk_insurance', []);
      const filteredPolicies = policies.filter((p) => {
        const match =
          String(p.employeeId || (p as any).employee_id) === empId ||
          Boolean((p.employeeName || (p as any).employee_name || '').trim().toLowerCase() === empName);
        if (match && p.id) markIdDeleted(p.id);
        return !match;
      });
      if (filteredPolicies.length !== policies.length) {
        saveToStorage('prodesk_insurance', filteredPolicies);
        window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_insurance' } }));
      }

      setDeleteTarget(null);
    }
  };

  const columns = [
    {
      key: 'employeeId',
      label: 'Employee ID',
      width: '110px',
      render: (val: string, row: Employee) => (
        <span style={{ fontWeight: 600, color: '#172B4D', fontFamily: 'monospace' }}>
          {val || row?.employeeId || (row as any)?.employee_id || '—'}
        </span>
      ),
    },
    {
      key: 'name',
      label: 'Full Name',
      render: (_: any, row: Employee) => {
        const fName = row?.firstName || (row as any)?.first_name || '';
        const lName = row?.lastName || (row as any)?.last_name || '';
        const initials = ((fName.charAt(0) || 'E') + (lName.charAt(0) || '')).toUpperCase();

        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                backgroundColor: '#EFF6FF',
                color: '#2563EB',
                fontSize: '11px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {initials}
            </div>
            <div>
              <div style={{ fontWeight: 600, color: '#172B4D' }}>
                {fName || 'Unnamed'} {lName}
              </div>
              <div style={{ fontSize: '11px', color: '#8993A4' }}>{row?.email || '—'}</div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'department',
      label: 'Department',
      render: (val: string) => val || '—',
    },
    {
      key: 'designation',
      label: 'Designation',
      render: (val: string) => val || '—',
    },
    {
      key: 'nationality',
      label: 'Nationality',
      render: (val: string) => val || '—',
    },
    {
      key: 'joinDate',
      label: 'Joined',
      render: (val: string) => (val ? formatDate(val) : '—'),
    },
    {
      key: 'status',
      label: 'Status',
      render: (val: string) => <StatusBadge status={val || 'Active'} />,
    },
  ];

  /* ---------------------------------------------------------------- */
  /*  View Profile - Detail row component for the view modal           */
  /* ---------------------------------------------------------------- */
  const DetailRow: React.FC<{ label: string; value?: string | number; mono?: boolean }> = ({
    label,
    value,
    mono,
  }) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0' }}>
      <span style={{ fontSize: '12px', color: '#64748B' }}>{label}</span>
      <strong
        style={{
          fontSize: '12px',
          color: value ? '#172B4D' : '#94A3B8',
          fontFamily: mono ? 'monospace' : 'inherit',
        }}
      >
        {value || 'N/A'}
      </strong>
    </div>
  );

  const ViewSection: React.FC<{
    icon: React.ReactNode;
    title: string;
    color: string;
    children: React.ReactNode;
    expiryDate?: string;
  }> = ({ icon, title, color, children, expiryDate }) => (
    <div
      style={{
        border: '1px solid #E2E8F0',
        borderRadius: '8px',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 14px',
          backgroundColor: `${color}08`,
          borderBottom: '1px solid #E2E8F0',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ color: color }}>{icon}</div>
          <span style={{ fontSize: '13px', fontWeight: 700, color: '#172B4D' }}>{title}</span>
        </div>
        {expiryDate && <ExpiryBadge date={expiryDate} label={title} />}
      </div>
      <div style={{ padding: '10px 14px' }}>{children}</div>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {toastMsg && (
        <div
          style={{
            position: 'fixed',
            top: '68px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 18px',
            backgroundColor: '#ECFDF5',
            border: '1px solid #10B981',
            borderRadius: '8px',
            color: '#16845B',
            fontSize: '13px',
            fontWeight: 600,
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
          }}
        >
          <CheckCircle2 size={16} />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Page Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 700, color: '#172B4D', margin: 0 }}>
            Employee Directory
          </h1>
        </div>
        <Button variant="primary" icon={<Plus size={16} />} onClick={handleOpenAdd}>
          New Employee
        </Button>
      </div>

      {/* Stats Summary Row */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '14px',
        }}
      >
        <KPICard
          title="Total Workforce"
          value={safeEmployees.length}
          icon={<Users size={18} />}
          color="blue"
        />
        <KPICard
          title="Active Personnel"
          value={activeCount}
          icon={<UserCheck size={18} />}
          color="green"
        />
        <KPICard
          title="On Leave"
          value={onLeaveCount}
          icon={<UserX size={18} />}
          color="amber"
        />
        <KPICard
          title="Departments"
          value={uniqueDepts}
          icon={<Building2 size={18} />}
          color="gray"
        />
      </div>

      {/* Employees DataTable */}
      <DataTable
        columns={columns}
        data={safeEmployees}
        searchPlaceholder="Search employees by name, ID, department..."
        searchFields={[
          'firstName',
          'lastName',
          'employeeId',
          'department',
          'designation',
          'nationality',
        ]}
        onRowClick={handleOpenView}
        actions={(emp) => (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '6px',
            }}
          >
            <button
              onClick={() => handleOpenView(emp)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#64748B',
                cursor: 'pointer',
                padding: '4px',
                borderRadius: '4px',
              }}
            >
              <Eye size={15} />
            </button>
            <button
              onClick={() => handleOpenEdit(emp)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#2563EB',
                cursor: 'pointer',
                padding: '4px',
                borderRadius: '4px',
              }}
            >
              <Edit2 size={15} />
            </button>
            <button
              onClick={() => setDeleteTarget(emp)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#DC4444',
                cursor: 'pointer',
                padding: '4px',
                borderRadius: '4px',
              }}
            >
              <Trash2 size={15} />
            </button>
          </div>
        )}
      />

      {/* ============================================================ */}
      {/*  ADD / EDIT EMPLOYEE — FULL COMPREHENSIVE MODAL               */}
      {/* ============================================================ */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={isEditing ? 'Edit Employee & Documents' : 'Register New Employee — Complete Profile'}
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSave}>
              {isEditing ? 'Save Changes' : 'Create Employee Record'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {formError && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '6px',
                backgroundColor: '#FEF2F2',
                border: '1px solid #FECACA',
                color: '#DC2626',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              ⚠️ {formError}
            </div>
          )}

          {/* ───────── SECTION: Personal Info ───────── */}
          <SectionHeader
            icon={<User size={16} />}
            title="Personal & Employment Information"
            subtitle="Basic employee details, department, nationality"
            color="#2563EB"
            number={1}
            isOpen={openSections.personal}
            onToggle={() => toggleSection('personal')}
          />
          {openSections.personal && (
            <div style={{ padding: '0 4px' }}>
              <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 14px' }}>
                <Input
                  label="Employee ID"
                  required
                  value={f('employeeId')}
                  onChange={(e) => setF('employeeId', e.target.value)}
                  placeholder="e.g. EMP-001"
                />
                <Input
                  label="First Name"
                  required
                  value={f('firstName')}
                  onChange={(e) => setF('firstName', e.target.value)}
                  placeholder="e.g. Mohammed"
                />
                <Input
                  label="Last Name"
                  value={f('lastName')}
                  onChange={(e) => setF('lastName', e.target.value)}
                  placeholder="e.g. Al Maktoum"
                />
                <Input
                  label="Corporate Email"
                  type="email"
                  value={f('email')}
                  onChange={(e) => setF('email', e.target.value)}
                  placeholder="e.g. mohammed@geomak.ae"
                />
                <Input
                  label="Phone Number"
                  type="tel"
                  value={f('phone')}
                  onChange={(e) => setF('phone', e.target.value)}
                  placeholder="+971 50 123 4567"
                />
                <SelectInput
                  label="Department"
                  value={f('department')}
                  onChange={(e) => setF('department', e.target.value)}
                  options={[
                    { value: '', label: '-- Select Department --' },
                    { value: 'Administration', label: 'Administration' },
                    { value: 'Human Resources', label: 'Human Resources' },
                    { value: 'Finance', label: 'Finance' },
                    { value: 'Operations', label: 'Operations' },
                    { value: 'IT', label: 'IT' },
                    { value: 'Sales', label: 'Sales' },
                    { value: 'Marketing', label: 'Marketing' },
                    { value: 'Legal & PRO', label: 'Legal & PRO' },
                    { value: 'Logistics', label: 'Logistics' },
                    { value: 'Procurement', label: 'Procurement' },
                  ]}
                />
                <Input
                  label="Designation / Job Title"
                  value={f('designation')}
                  onChange={(e) => setF('designation', e.target.value)}
                  placeholder="e.g. Senior PRO Specialist"
                />
                <Input
                  label="Nationality"
                  value={f('nationality')}
                  onChange={(e) => setF('nationality', e.target.value)}
                  placeholder="e.g. India / Pakistan / Philippines / UAE"
                />
                <Input
                  label="Date of Birth"
                  type="date"
                  value={f('dateOfBirth')}
                  onChange={(e) => setF('dateOfBirth', e.target.value)}
                />
                <SelectInput
                  label="Gender"
                  value={f('gender')}
                  onChange={(e) => setF('gender', e.target.value)}
                  options={[
                    { value: '', label: '-- Select Gender --' },
                    { value: 'Male', label: 'Male' },
                    { value: 'Female', label: 'Female' },
                  ]}
                />
                <SelectInput
                  label="Marital Status"
                  value={f('maritalStatus')}
                  onChange={(e) => setF('maritalStatus', e.target.value)}
                  options={[
                    { value: '', label: '-- Select Marital Status --' },
                    { value: 'Single', label: 'Single' },
                    { value: 'Married', label: 'Married' },
                    { value: 'Divorced', label: 'Divorced' },
                    { value: 'Widowed', label: 'Widowed' },
                  ]}
                />
                <Input
                  label="Date of Joining"
                  type="date"
                  value={f('joinDate')}
                  onChange={(e) => setF('joinDate', e.target.value)}
                />
                <SelectInput
                  label="Employment Status"
                  value={f('status')}
                  onChange={(e) => setF('status', e.target.value as any)}
                  options={[
                    { value: '', label: '-- Select Status --' },
                    { value: 'Active', label: 'Active' },
                    { value: 'On Leave', label: 'On Leave' },
                    { value: 'Inactive', label: 'Inactive' },
                    { value: 'Terminated', label: 'Terminated' },
                  ]}
                />
                <Input
                  label="Emergency Contact Name"
                  value={f('emergencyContactName')}
                  onChange={(e) => setF('emergencyContactName', e.target.value)}
                  placeholder="e.g. Ahmed Al Hashemi"
                />
                <Input
                  label="Emergency Contact Phone"
                  type="tel"
                  value={f('emergencyContactPhone')}
                  onChange={(e) => setF('emergencyContactPhone', e.target.value)}
                  placeholder="+971 55 987 6543"
                />
              </div>
            </div>
          )}

          {/* ───────── SECTION: Passport ───────── */}
          <SectionHeader
            icon={<FileText size={16} />}
            title="Passport Details"
            subtitle="International travel document"
            color="#4F46E5"
            number={2}
            isOpen={openSections.passport}
            onToggle={() => toggleSection('passport')}
            onClear={() =>
              setFormData((prev) => ({
                ...prev,
                passportNumber: '',
                passportPlaceOfBirth: '',
                passportIssueCountry: '',
                passportIssueDate: '',
                passportExpiry: '',
              }))
            }
          />
          {openSections.passport && (
            <div style={{ padding: '0 4px' }}>
              <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 14px' }}>
                <Input
                  label="Passport Number"
                  value={f('passportNumber')}
                  onChange={(e) => setF('passportNumber', e.target.value)}
                  placeholder="e.g. Z1234567"
                />
                <Input
                  label="Place of Birth"
                  value={f('passportPlaceOfBirth')}
                  onChange={(e) => setF('passportPlaceOfBirth', e.target.value)}
                  placeholder="e.g. Mumbai, India"
                />
                <Input
                  label="Issue Country"
                  value={f('passportIssueCountry')}
                  onChange={(e) => setF('passportIssueCountry', e.target.value)}
                  placeholder="e.g. India / Pakistan / Philippines"
                />
                <Input
                  label="Issue Date"
                  type="date"
                  value={f('passportIssueDate')}
                  onChange={(e) => setF('passportIssueDate', e.target.value)}
                />
                <Input
                  label="Expiry Date"
                  type="date"
                  value={f('passportExpiry')}
                  onChange={(e) => setF('passportExpiry', e.target.value)}
                />
              </div>
            </div>
          )}

          {/* ───────── SECTION: Visa ───────── */}
          <SectionHeader
            icon={<ShieldCheck size={16} />}
            title="UAE Visa / Residence Permit"
            subtitle="Employment visa, entry permit, or residence visa"
            color="#7C3AED"
            number={3}
            isOpen={openSections.visa}
            onToggle={() => toggleSection('visa')}
            onClear={() =>
              setFormData((prev) => ({
                ...prev,
                visaNumber: '',
                visaType: '',
                visaUidNumber: '',
                visaFileNumber: '',
                visaSponsor: '',
                visaStatus: undefined,
                visaIssueDate: '',
                visaExpiry: '',
              }))
            }
          />
          {openSections.visa && (
            <div style={{ padding: '0 4px' }}>
              <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 14px' }}>
                <Input
                  label="Visa Number"
                  value={f('visaNumber')}
                  onChange={(e) => setF('visaNumber', e.target.value)}
                  placeholder="e.g. 201/2026/1234567"
                />
                <SelectInput
                  label="Visa Type"
                  value={f('visaType')}
                  onChange={(e) => setF('visaType', e.target.value)}
                  options={[
                    { value: '', label: '-- Select Visa Type --' },
                    { value: 'Employment', label: 'Employment Visa' },
                    { value: 'Investor', label: 'Investor Visa' },
                    { value: 'Partner', label: 'Partner Visa' },
                    { value: 'Dependent', label: 'Dependent Visa' },
                    { value: 'Golden', label: 'Golden Visa' },
                    { value: 'Green', label: 'Green Visa' },
                    { value: 'Freelancer', label: 'Freelancer Visa' },
                    { value: 'Visit', label: 'Visit Visa' },
                    { value: 'Transit', label: 'Transit Visa' },
                    { value: 'Other', label: 'Other' },
                  ]}
                />
                <Input
                  label="UID Number"
                  value={f('visaUidNumber')}
                  onChange={(e) => setF('visaUidNumber', e.target.value)}
                  placeholder="e.g. 784-1990-1234567-1"
                />
                <Input
                  label="File Number"
                  value={f('visaFileNumber')}
                  onChange={(e) => setF('visaFileNumber', e.target.value)}
                  placeholder="e.g. 201/2026/1234567"
                />
                <Input
                  label="Sponsor / Company"
                  value={f('visaSponsor')}
                  onChange={(e) => setF('visaSponsor', e.target.value)}
                  placeholder="e.g. Geomak Trading LLC"
                />
                <SelectInput
                  label="Visa Status"
                  value={f('visaStatus')}
                  onChange={(e) => setF('visaStatus', e.target.value as any)}
                  options={[
                    { value: '', label: '-- Select Status --' },
                    { value: 'Active', label: 'Active' },
                    { value: 'In Process', label: 'In Process' },
                    { value: 'Expired', label: 'Expired' },
                    { value: 'Cancelled', label: 'Cancelled' },
                  ]}
                />
                <Input
                  label="Issue Date"
                  type="date"
                  value={f('visaIssueDate')}
                  onChange={(e) => setF('visaIssueDate', e.target.value)}
                />
                <Input
                  label="Expiry Date"
                  type="date"
                  value={f('visaExpiry')}
                  onChange={(e) => setF('visaExpiry', e.target.value)}
                />
              </div>
            </div>
          )}

          {/* ───────── SECTION: Emirates ID ───────── */}
          <SectionHeader
            icon={<CreditCard size={16} />}
            title="Emirates ID"
            subtitle="UAE Federal Authority identity card"
            color="#0891B2"
            number={4}
            isOpen={openSections.emiratesId}
            onToggle={() => toggleSection('emiratesId')}
            onClear={() =>
              setFormData((prev) => ({
                ...prev,
                emiratesId: '',
                emiratesIdIssueDate: '',
                emiratesIdExpiry: '',
              }))
            }
          />
          {openSections.emiratesId && (
            <div style={{ padding: '0 4px' }}>
              <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 14px' }}>
                <Input
                  label="Emirates ID Number"
                  value={f('emiratesId')}
                  onChange={(e) => setF('emiratesId', e.target.value)}
                  placeholder="e.g. 784-1990-1234567-1"
                />
                <Input
                  label="Issue Date"
                  type="date"
                  value={f('emiratesIdIssueDate')}
                  onChange={(e) => setF('emiratesIdIssueDate', e.target.value)}
                />
                <Input
                  label="Expiry Date"
                  type="date"
                  value={f('emiratesIdExpiry')}
                  onChange={(e) => setF('emiratesIdExpiry', e.target.value)}
                />
              </div>
            </div>
          )}

          {/* ───────── SECTION: Labour Card ───────── */}
          <SectionHeader
            icon={<Briefcase size={16} />}
            title="Labour Card / Work Permit"
            subtitle="MOHRE labour card and personal number"
            color="#EA580C"
            number={5}
            isOpen={openSections.labourCard}
            onToggle={() => toggleSection('labourCard')}
            onClear={() =>
              setFormData((prev) => ({
                ...prev,
                labourCardNumber: '',
                labourCardPersonalNumber: '',
                labourCardIssueDate: '',
                labourCardExpiry: '',
              }))
            }
          />
          {openSections.labourCard && (
            <div style={{ padding: '0 4px' }}>
              <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 14px' }}>
                <Input
                  label="Labour Card Number"
                  value={f('labourCardNumber')}
                  onChange={(e) => setF('labourCardNumber', e.target.value)}
                  placeholder="e.g. 7654321"
                />
                <Input
                  label="Personal Number (MOHRE)"
                  value={f('labourCardPersonalNumber')}
                  onChange={(e) => setF('labourCardPersonalNumber', e.target.value)}
                  placeholder="e.g. 123456"
                />
                <Input
                  label="Issue Date"
                  type="date"
                  value={f('labourCardIssueDate')}
                  onChange={(e) => setF('labourCardIssueDate', e.target.value)}
                />
                <Input
                  label="Expiry Date"
                  type="date"
                  value={f('labourCardExpiry')}
                  onChange={(e) => setF('labourCardExpiry', e.target.value)}
                />
              </div>
            </div>
          )}

          {/* ───────── SECTION: Health Insurance ───────── */}
          <SectionHeader
            icon={<HeartPulse size={16} />}
            title="Health Insurance"
            subtitle="Medical insurance policy details"
            color="#E11D48"
            number={6}
            isOpen={openSections.healthInsurance}
            onToggle={() => toggleSection('healthInsurance')}
            onClear={() =>
              setFormData((prev) => ({
                ...prev,
                healthInsuranceProvider: '',
                healthInsurancePolicyNumber: '',
                healthInsuranceCardNumber: '',
                healthInsurancePlanType: '',
                healthInsuranceStartDate: '',
                healthInsuranceEndDate: '',
                healthInsuranceMembers: undefined,
              }))
            }
          />
          {openSections.healthInsurance && (
            <div style={{ padding: '0 4px' }}>
              <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 14px' }}>
                <SelectInput
                  label="Insurance Underwriter / TPA"
                  value={f('healthInsuranceProvider') || ''}
                  onChange={(e) => setF('healthInsuranceProvider', e.target.value)}
                  options={[
                    { value: '', label: '-- Select Insurance Underwriter --' },
                    { value: 'Daman (National Health Insurance Company)', label: 'Daman (National Health Insurance Company)' },
                    { value: 'Sukoon Insurance', label: 'Sukoon Insurance' },
                    { value: 'GIG Gulf', label: 'GIG Gulf' },
                    { value: 'ADNIC (Abu Dhabi National Insurance Company)', label: 'ADNIC (Abu Dhabi National Insurance Company)' },
                    { value: 'Orient Insurance (Al-Futtaim)', label: 'Orient Insurance (Al-Futtaim)' },
                    { value: 'Cigna Healthcare', label: 'Cigna Healthcare' },
                    { value: 'MetLife Gulf', label: 'MetLife Gulf' },
                    { value: 'Dubai Insurance Company', label: 'Dubai Insurance Company' },
                    { value: 'Takaful Emarat & Salama (Islamic Arab Insurance Co.)', label: 'Takaful Emarat & Salama (Islamic Arab Insurance Co.)' },
                  ]}
                />
                <Input
                  label="Policy Number"
                  value={f('healthInsurancePolicyNumber')}
                  onChange={(e) => setF('healthInsurancePolicyNumber', e.target.value)}
                  placeholder="e.g. POL-2026-00123"
                />
                <Input
                  label="Insurance Card Number"
                  value={f('healthInsuranceCardNumber')}
                  onChange={(e) => setF('healthInsuranceCardNumber', e.target.value)}
                  placeholder="e.g. IC-9876543"
                />
                <SelectInput
                  label="Coverage Tier"
                  value={f('healthInsurancePlanType')}
                  onChange={(e) => setF('healthInsurancePlanType', e.target.value)}
                  options={[
                    { value: '', label: '-- Select Coverage Tier --' },
                    { value: 'Basic / Essential Benefits Plan (EBP)', label: 'Basic / Essential Benefits Plan (EBP)' },
                    { value: 'Silver / Enhanced', label: 'Silver / Enhanced' },
                    { value: 'Gold / Executive', label: 'Gold / Executive' },
                    { value: 'Platinum / VIP', label: 'Platinum / VIP' },
                  ]}
                />
                <Input
                  label="Coverage Start Date"
                  type="date"
                  value={f('healthInsuranceStartDate')}
                  onChange={(e) => setF('healthInsuranceStartDate', e.target.value)}
                />
                <Input
                  label="Coverage End Date"
                  type="date"
                  value={f('healthInsuranceEndDate')}
                  onChange={(e) => setF('healthInsuranceEndDate', e.target.value)}
                />
                <Input
                  label="Members Covered"
                  type="number"
                  value={formData.healthInsuranceMembers !== undefined && formData.healthInsuranceMembers !== null ? String(formData.healthInsuranceMembers) : ''}
                  onChange={(e) => setF('healthInsuranceMembers', e.target.value === '' ? undefined : parseInt(e.target.value) || undefined)}
                  placeholder="e.g. 1"
                />
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* ============================================================ */}
      {/*  VIEW EMPLOYEE — COMPREHENSIVE PROFILE MODAL                  */}
      {/* ============================================================ */}
      {selectedEmployee && (
        <Modal
          isOpen={isViewModalOpen}
          onClose={() => setIsViewModalOpen(false)}
          title={`Employee Profile: ${selectedEmployee.firstName || ''} ${selectedEmployee.lastName || ''}`}
          size="xl"
          footer={
            <div style={{ display: 'flex', gap: '8px' }}>
              <Button
                variant="primary"
                size="sm"
                icon={<Edit2 size={14} />}
                onClick={() => {
                  setIsViewModalOpen(false);
                  handleOpenEdit(selectedEmployee);
                }}
              >
                Edit Profile
              </Button>
              <Button variant="secondary" onClick={() => setIsViewModalOpen(false)}>
                Close
              </Button>
            </div>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Header snippet */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                padding: '14px',
                backgroundColor: '#F8FAFC',
                borderRadius: '8px',
                border: '1px solid #E2E8F0',
              }}
            >
              <div
                style={{
                  width: '50px',
                  height: '50px',
                  borderRadius: '50%',
                  backgroundColor: '#2563EB',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '17px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {((selectedEmployee.firstName || 'E').charAt(0) + (selectedEmployee.lastName || '').charAt(0)).toUpperCase()}
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: 0, fontSize: '17px', color: '#172B4D' }}>
                  {selectedEmployee.firstName || 'Unnamed'} {selectedEmployee.lastName || ''}
                </h3>
                <div style={{ fontSize: '13px', color: '#64748B' }}>
                  {selectedEmployee.designation || 'Staff'} &bull;{' '}
                  {selectedEmployee.department || 'Administration'} &bull;{' '}
                  {selectedEmployee.employeeId}
                </div>
                <div style={{ marginTop: '4px' }}>
                  <StatusBadge status={selectedEmployee.status || 'Active'} />
                </div>
              </div>
            </div>

            {/* Personal Details */}
            <ViewSection icon={<User size={15} />} title="Personal & Employment" color="#2563EB">
              <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 20px' }}>
                <DetailRow label="Nationality" value={selectedEmployee.nationality} />
                <DetailRow label="Date of Birth" value={selectedEmployee.dateOfBirth ? formatDate(selectedEmployee.dateOfBirth) : undefined} />
                <DetailRow label="Gender" value={selectedEmployee.gender} />
                <DetailRow label="Marital Status" value={selectedEmployee.maritalStatus} />
                <DetailRow label="Email" value={selectedEmployee.email} />
                <DetailRow label="Phone" value={selectedEmployee.phone} />
                <DetailRow label="Date Joined" value={selectedEmployee.joinDate ? formatDate(selectedEmployee.joinDate) : undefined} />
                <DetailRow label="Emergency Contact" value={selectedEmployee.emergencyContactName ? `${selectedEmployee.emergencyContactName} (${selectedEmployee.emergencyContactPhone || '—'})` : undefined} />
              </div>
            </ViewSection>

            {/* Passport */}
            <ViewSection icon={<FileText size={15} />} title="Passport" color="#4F46E5" expiryDate={selectedEmployee.passportExpiry}>
              {(selectedEmployee.passportNumber || selectedEmployee.passportExpiry) ? (
                <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 20px' }}>
                  <DetailRow label="Passport No" value={selectedEmployee.passportNumber} mono />
                  <DetailRow label="Issue Country" value={selectedEmployee.passportIssueCountry} />
                  <DetailRow label="Place of Birth" value={selectedEmployee.passportPlaceOfBirth} />
                  <DetailRow label="Issue Date" value={selectedEmployee.passportIssueDate ? formatDate(selectedEmployee.passportIssueDate) : undefined} />
                  <DetailRow label="Expiry Date" value={selectedEmployee.passportExpiry ? formatDate(selectedEmployee.passportExpiry) : undefined} />
                </div>
              ) : (
                <div style={{ padding: '6px 4px', fontSize: '13px', color: '#94A3B8', fontStyle: 'italic' }}>
                  No Passport details recorded
                </div>
              )}
            </ViewSection>

            {/* Visa */}
            <ViewSection icon={<ShieldCheck size={15} />} title="UAE Visa" color="#7C3AED" expiryDate={selectedEmployee.visaExpiry}>
              {(selectedEmployee.visaNumber || selectedEmployee.visaExpiry || selectedEmployee.visaFileNumber || selectedEmployee.visaUidNumber) ? (
                <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 20px' }}>
                  <DetailRow label="Visa No" value={selectedEmployee.visaNumber} mono />
                  <DetailRow label="Visa Type" value={selectedEmployee.visaType} />
                  <DetailRow label="UID Number" value={selectedEmployee.visaUidNumber} mono />
                  <DetailRow label="File Number" value={selectedEmployee.visaFileNumber} mono />
                  <DetailRow label="Sponsor" value={selectedEmployee.visaSponsor} />
                  <DetailRow label="Status" value={selectedEmployee.visaStatus} />
                  <DetailRow label="Issue Date" value={selectedEmployee.visaIssueDate ? formatDate(selectedEmployee.visaIssueDate) : undefined} />
                  <DetailRow label="Expiry Date" value={selectedEmployee.visaExpiry ? formatDate(selectedEmployee.visaExpiry) : undefined} />
                </div>
              ) : (
                <div style={{ padding: '6px 4px', fontSize: '13px', color: '#94A3B8', fontStyle: 'italic' }}>
                  No UAE Visa details recorded
                </div>
              )}
            </ViewSection>

            {/* Emirates ID */}
            <ViewSection icon={<CreditCard size={15} />} title="Emirates ID" color="#0891B2" expiryDate={selectedEmployee.emiratesIdExpiry}>
              <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 20px' }}>
                <DetailRow label="Emirates ID No" value={selectedEmployee.emiratesId} mono />
                <DetailRow label="Issue Date" value={selectedEmployee.emiratesIdIssueDate ? formatDate(selectedEmployee.emiratesIdIssueDate) : undefined} />
                <DetailRow label="Expiry Date" value={selectedEmployee.emiratesIdExpiry ? formatDate(selectedEmployee.emiratesIdExpiry) : undefined} />
              </div>
            </ViewSection>

            {/* Labour Card */}
            <ViewSection icon={<Briefcase size={15} />} title="Labour Card" color="#EA580C" expiryDate={selectedEmployee.labourCardExpiry}>
              <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 20px' }}>
                <DetailRow label="Card Number" value={selectedEmployee.labourCardNumber} mono />
                <DetailRow label="Personal Number" value={selectedEmployee.labourCardPersonalNumber} mono />
                <DetailRow label="Issue Date" value={selectedEmployee.labourCardIssueDate ? formatDate(selectedEmployee.labourCardIssueDate) : undefined} />
                <DetailRow label="Expiry Date" value={selectedEmployee.labourCardExpiry ? formatDate(selectedEmployee.labourCardExpiry) : undefined} />
              </div>
            </ViewSection>

            {/* Health Insurance */}
            <ViewSection icon={<HeartPulse size={15} />} title="Health Insurance" color="#E11D48" expiryDate={selectedEmployee.healthInsuranceEndDate}>
              {(selectedEmployee.healthInsurancePolicyNumber || selectedEmployee.healthInsuranceCardNumber || selectedEmployee.healthInsuranceEndDate || selectedEmployee.healthInsuranceProvider) ? (
                <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 20px' }}>
                  <DetailRow label="Provider" value={selectedEmployee.healthInsuranceProvider} />
                  <DetailRow label="Policy No" value={selectedEmployee.healthInsurancePolicyNumber} mono />
                  <DetailRow label="Card Number" value={selectedEmployee.healthInsuranceCardNumber} mono />
                  <DetailRow label="Plan Type" value={selectedEmployee.healthInsurancePlanType} />
                  <DetailRow label="Start Date" value={selectedEmployee.healthInsuranceStartDate ? formatDate(selectedEmployee.healthInsuranceStartDate) : undefined} />
                  <DetailRow label="End Date" value={selectedEmployee.healthInsuranceEndDate ? formatDate(selectedEmployee.healthInsuranceEndDate) : undefined} />
                  <DetailRow label="Members" value={selectedEmployee.healthInsuranceMembers} />
                </div>
              ) : (
                <div style={{ padding: '6px 4px', fontSize: '13px', color: '#94A3B8', fontStyle: 'italic' }}>
                  No Health Insurance policy recorded
                </div>
              )}
            </ViewSection>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Confirm Employee Record Deletion"
        message={`Are you sure you want to permanently remove ${deleteTarget?.firstName} ${deleteTarget?.lastName} (${deleteTarget?.employeeId}) and all associated document records from the directory? This action cannot be undone.`}
        confirmText="Delete Record"
        variant="danger"
      />
    </div>
  );
};

export default EmployeesPage;
