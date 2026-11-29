import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2,
  Plus,
  Eye,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  CreditCard,
  FileText,
} from 'lucide-react';
import { License } from '../../types';
import DataTable from '../../components/ui/DataTable';
import StatusBadge from '../../components/ui/StatusBadge';
import { Card, KPICard } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { Modal, ConfirmDialog } from '../../components/ui/Modal';
import { Input, SelectInput } from '../../components/ui/Input';
import { formatDate, formatCurrency } from '../../utils';
import { loadFromStorage, saveToStorage } from '../../utils/storage';
import { api } from '../../services/api';

const MAINLAND_AUTHORITIES: { [emirate: string]: string } = {
  'Dubai': 'Department of Economy and Tourism (DET)',
  'Abu Dhabi': 'Abu Dhabi Department of Economic Development (ADDED)',
  'Sharjah': 'Sharjah Economic Development Department (SEDD)',
  'Ajman': 'Department of Economic Development – Ajman (Ajman DED)',
  'Ras Al Khaimah': 'Ras Al Khaimah Department of Economic Development (RAK DED)',
  'Fujairah': 'Fujairah Department of Industry and Economy',
};

const FREE_ZONE_AUTHORITIES: { [location: string]: string[] } = {
  'Dubai': [
    'Dubai Multi Commodities Centre (DMCC)',
    'Jebel Ali Free Zone Authority (JAFZA)',
    'Dubai International Financial Centre (DIFC)',
    'Dubai Airport Free Zone (DAFZ)',
    'International Free Zone Authority (IFZA)',
    'Dubai South, Dubai Silicon Oasis (DSO)',
    'Meydan Free Zone, Dubai Development Authority (DDA)',
  ],
  'Abu Dhabi': [
    'Abu Dhabi Global Market (ADGM)',
    'Khalifa Economic Zones Abu Dhabi (KEZAD)',
    'Masdar City Free Zone, twofour54',
  ],
  'Sharjah': [
    'Sharjah Airport International Free Zone (SAIF Zone)',
    'Hamriyah Free Zone Authority (HFZA)',
    'Sharjah Media City (Shams)',
    'Sharjah Publishing City (SPC)',
  ],
  'Northern Emirates': [
    'Ras Al Khaimah Economic Zone (RAKEZ)',
    'Ajman Free Zone (AFZ)',
    'Fujairah Creative City',
    'Umm Al Quwain Free Trade Zone (UAQ FTZ)',
  ],
};

const OFFSHORE_REGISTRARS: string[] = [
  'RAK International Corporate Centre (RAK ICC)',
  'JAFZA Offshore',
  'Ajman Offshore',
];

// Helper to compute operational status based on issuance date & expiry deadline
export const computeLicenseStatus = (
  issueDate?: string,
  expiryDate?: string
): License['status'] => {
  if (!expiryDate || !expiryDate.trim()) return 'Active';

  const today = new Date().toISOString().split('T')[0];
  const expiry = expiryDate.trim();
  const issue = issueDate ? issueDate.trim() : '';

  // 1. If expiry date has passed -> Expired
  if (expiry < today) {
    return 'Expired';
  }

  // 2. If issuance date is in the future -> Pending Renewal
  if (issue && today < issue) {
    return 'Pending Renewal';
  }

  // Calculate days remaining to expiry
  const msPerDay = 1000 * 60 * 60 * 24;
  const todayDate = new Date(today);
  const expDate = new Date(expiry);
  const diffDays = Math.ceil((expDate.getTime() - todayDate.getTime()) / msPerDay);

  // 3. Expiring soon if within 90 days
  if (diffDays <= 90) {
    return 'Expiring Soon';
  }

  // 4. Otherwise Active & Valid
  return 'Active';
};

export const getLicenseStatusMeta = (
  issueDate?: string,
  expiryDate?: string
): {
  status: License['status'];
  badgeText: string;
  detail: string;
  color: string;
  bgColor: string;
  borderColor: string;
} => {
  const status = computeLicenseStatus(issueDate, expiryDate);
  if (!expiryDate || !expiryDate.trim()) {
    return {
      status: 'Active',
      badgeText: 'Active & Valid',
      detail: 'No expiry deadline specified',
      color: '#16A34A',
      bgColor: '#F0FDF4',
      borderColor: '#86EFAC',
    };
  }

  const today = new Date().toISOString().split('T')[0];
  const expiry = expiryDate.trim();
  const issue = issueDate ? issueDate.trim() : '';

  const msPerDay = 1000 * 60 * 60 * 24;
  const todayDate = new Date(today);
  const expDate = new Date(expiry);
  const diffDays = Math.ceil((expDate.getTime() - todayDate.getTime()) / msPerDay);

  if (expiry < today) {
    const daysAgo = Math.abs(diffDays);
    return {
      status: 'Expired',
      badgeText: 'Expired',
      detail: `Expired ${daysAgo === 0 ? 'today' : daysAgo === 1 ? '1 day ago' : `${daysAgo} days ago`}`,
      color: '#DC2626',
      bgColor: '#FEF2F2',
      borderColor: '#FCA5A5',
    };
  }

  if (issue && today < issue) {
    return {
      status: 'Pending Renewal',
      badgeText: 'Renewal Application In Progress',
      detail: `Upcoming effective date (${formatDate(issue)})`,
      color: '#D97706',
      bgColor: '#FFFBEB',
      borderColor: '#FCD34D',
    };
  }

  if (diffDays <= 90) {
    return {
      status: 'Expiring Soon',
      badgeText: 'Expiring Soon (< 90 Days)',
      detail: `${diffDays === 0 ? 'Expires today' : diffDays === 1 ? 'Expires tomorrow' : `Due in ${diffDays} days`}`,
      color: '#EA580C',
      bgColor: '#FFF7ED',
      borderColor: '#FDBA74',
    };
  }

  return {
    status: 'Active',
    badgeText: 'Active & Valid',
    detail: `${diffDays} days remaining`,
    color: '#16A34A',
    bgColor: '#F0FDF4',
    borderColor: '#86EFAC',
  };
};

function findAuthorityHierarchy(authority: string) {
  if (!authority) return { category: '', location: '', authority: '' };

  for (const [emirate, auth] of Object.entries(MAINLAND_AUTHORITIES)) {
    if (authority === auth || authority.includes(emirate) || auth.includes(authority)) {
      return {
        category: 'Mainland Authorities (Emirate-Level)',
        location: emirate,
        authority: auth,
      };
    }
  }

  for (const [location, authList] of Object.entries(FREE_ZONE_AUTHORITIES)) {
    for (const auth of authList) {
      if (authority === auth || authority.includes(auth) || auth.includes(authority)) {
        return {
          category: 'Major Free Zone & Financial Authorities',
          location,
          authority: auth,
        };
      }
    }
  }

  for (const auth of OFFSHORE_REGISTRARS) {
    if (authority === auth || authority.includes(auth) || auth.includes(authority)) {
      return {
        category: 'Offshore Registrars',
        location: '',
        authority: auth,
      };
    }
  }

  return {
    category: '',
    location: '',
    authority,
  };
}

/* ------------------------------------------------------------------ */
/*  Deduplication Helper                                               */
/* ------------------------------------------------------------------ */
const deduplicateLicenses = (list: License[]): License[] => {
  const seenNums = new Set<string>();
  const seenNames = new Set<string>();
  const result: License[] = [];
  for (const lic of list) {
    if (!lic) continue;
    const num = (lic.licenseNumber || '').trim().toLowerCase();
    const name = (lic.licenseName || '').trim().toLowerCase();
    if (num && seenNums.has(num)) continue;
    if (name && seenNames.has(name)) continue;
    if (num) seenNums.add(num);
    if (name) seenNames.add(name);
    result.push(lic);
  }
  return result;
};

export const LicensesPage: React.FC = () => {
  const [licenseList, setLicenseList] = useState<License[]>(() => {
    const loaded = loadFromStorage<License[]>('prodesk_licenses', []);
    return deduplicateLicenses(loaded.map((l) => ({ ...l, status: computeLicenseStatus(l.issueDate, l.expiryDate) })));
  });

  useEffect(() => {
    let mounted = true;
    api.getLicenses().then((data) => {
      if (mounted && data !== null && Array.isArray(data)) {
        const synced = deduplicateLicenses(data.map((l) => ({ ...l, status: computeLicenseStatus(l.issueDate, l.expiryDate) })));
        setLicenseList(synced);
        saveToStorage('prodesk_licenses', synced);
      }
    });
    const handleSync = (e?: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (mounted && (!detail || detail.key === 'prodesk_licenses')) {
        const reloaded = loadFromStorage<License[]>('prodesk_licenses', []);
        setLicenseList(
          deduplicateLicenses(reloaded.map((l) => ({ ...l, status: computeLicenseStatus(l.issueDate, l.expiryDate) })))
        );
      }
    };
    window.addEventListener('storage', handleSync);
    window.addEventListener('prodesk_data_updated', handleSync);
    return () => {
      mounted = false;
      window.removeEventListener('storage', handleSync);
      window.removeEventListener('prodesk_data_updated', handleSync);
    };
  }, []);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedLicense, setSelectedLicense] = useState<License | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<License | null>(null);
  const [activeTab, setActiveTab] = useState<'All' | 'Active' | 'Expiring Soon' | 'Expired'>('All');
  const [formError, setFormError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const [selectedJurisdiction, setSelectedJurisdiction] = useState<string>('Mainland (Onshore)');
  const [customJurisdiction, setCustomJurisdiction] = useState<string>('');

  const [authorityCategory, setAuthorityCategory] = useState<string>('');
  const [authorityLocation, setAuthorityLocation] = useState<string>('');

  const defaultIssue = new Date().toISOString().split('T')[0];
  const defaultExpiry = '2027-12-31';

  // Form State
  const [formData, setFormData] = useState<Partial<License>>({
    licenseName: '',
    licenseNumber: '',
    type: 'Mainland (Onshore)',
    issuingAuthority: '',
    issueDate: defaultIssue,
    expiryDate: defaultExpiry,
    entity: '',
    cost: undefined,
    status: computeLicenseStatus(defaultIssue, defaultExpiry),
  });

  // Real-time synchronization of Operational Status based on dates
  useEffect(() => {
    if (formData.expiryDate) {
      const calculated = computeLicenseStatus(formData.issueDate, formData.expiryDate);
      setFormData((prev) => (prev.status !== calculated ? { ...prev, status: calculated } : prev));
    }
  }, [formData.issueDate, formData.expiryDate]);

  const statusMeta = getLicenseStatusMeta(formData.issueDate, formData.expiryDate);

  const activeCount = licenseList.filter((l) => l.status === 'Active').length;
  const expiringCount = licenseList.filter((l) => l.status === 'Expiring Soon').length;
  const expiredCount = licenseList.filter((l) => l.status === 'Expired').length;
  const totalCost = licenseList.reduce((acc, l) => acc + (l.cost || 0), 0);

  const filteredLicenses = useMemo(() => {
    if (activeTab === 'All') return licenseList;
    return licenseList.filter((l) => l.status === activeTab);
  }, [licenseList, activeTab]);

  const licenseTabs = [
    { key: 'All', label: 'All', count: licenseList.length },
    { key: 'Active', label: 'Active', count: activeCount },
    { key: 'Expiring Soon', label: 'Expiring Soon', count: expiringCount },
    { key: 'Expired', label: 'Expired', count: expiredCount },
  ];

  const handleOpenAdd = () => {
    setIsEditing(false);
    setSelectedLicense(null);
    setFormError(null);
    setSelectedJurisdiction('Mainland (Onshore)');
    setCustomJurisdiction('');
    setAuthorityCategory('');
    setAuthorityLocation('');
    const todayStr = new Date().toISOString().split('T')[0];
    const initialExpiry = '2027-12-31';
    setFormData({
      licenseName: '',
      licenseNumber: '',
      type: 'Mainland (Onshore)',
      issuingAuthority: '',
      issueDate: todayStr,
      expiryDate: initialExpiry,
      entity: '',
      cost: undefined,
      status: computeLicenseStatus(todayStr, initialExpiry),
    });
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (lic: License) => {
    setIsEditing(true);
    setSelectedLicense(lic);
    setFormError(null);
    const standardOptions = [
      'Mainland (Onshore)',
      'Free Zone',
      'Offshore',
      'Dual License (Mainland + Free Zone)',
    ];
    if (lic.type && standardOptions.includes(lic.type)) {
      setSelectedJurisdiction(lic.type);
      setCustomJurisdiction('');
    } else {
      setSelectedJurisdiction('Other');
      setCustomJurisdiction(lic.type || '');
    }

    const hierarchy = findAuthorityHierarchy(lic.issuingAuthority || '');
    setAuthorityCategory(hierarchy.category || 'Mainland Authorities (Emirate-Level)');
    setAuthorityLocation(hierarchy.location || 'Dubai');

    const calculatedStatus = computeLicenseStatus(lic.issueDate, lic.expiryDate);
    setFormData({ ...lic, status: calculatedStatus, entity: lic.entity || 'GeoMak' });
    setIsAddModalOpen(true);
  };

  const handleOpenView = (lic: License) => {
    setSelectedLicense(lic);
    setIsViewModalOpen(true);
  };

  const handleSave = async () => {
    setFormError(null);
    if (!formData.licenseName || !formData.licenseName.trim() || !formData.licenseNumber || !formData.licenseNumber.trim() || !formData.expiryDate) {
      const msg = 'Please fill out all required license information.';
      setFormError(msg);
      alert(msg);
      return;
    }

    if (!formData.issuingAuthority) {
      const msg = 'Please select an Issuing Authority.';
      setFormError(msg);
      alert(msg);
      return;
    }

    const cleanLicNum = formData.licenseNumber.trim().toLowerCase();
    const cleanLicName = formData.licenseName.trim().toLowerCase();

    // Strict duplicate check against all trade licenses
    const duplicateLic = licenseList.find((l) => {
      if (isEditing && selectedLicense && l.id === selectedLicense.id) return false;
      const existingNum = (l.licenseNumber || '').trim().toLowerCase();
      const existingName = (l.licenseName || '').trim().toLowerCase();
      if (cleanLicNum && existingNum === cleanLicNum) return true;
      if (cleanLicName && existingName === cleanLicName) return true;
      return false;
    });

    if (duplicateLic) {
      const reason = (duplicateLic.licenseNumber || '').trim().toLowerCase() === cleanLicNum
        ? `A trade license with number "${formData.licenseNumber.trim()}" (${duplicateLic.licenseName}) already exists.`
        : `A trade license named "${formData.licenseName.trim()}" (License No: ${duplicateLic.licenseNumber}) already exists.`;
      const fullMsg = `Duplicate License Rejected! ${reason} Duplicate trade licenses are strictly not allowed.`;
      setFormError(fullMsg);
      alert(fullMsg);
      return;
    }

    const finalJurisdiction =
      selectedJurisdiction === 'Other'
        ? customJurisdiction.trim()
        : selectedJurisdiction;

    if (selectedJurisdiction === 'Other' && !finalJurisdiction) {
      const msg = 'Please specify the custom Jurisdiction Category.';
      setFormError(msg);
      alert(msg);
      return;
    }

    const calculatedStatus = computeLicenseStatus(formData.issueDate, formData.expiryDate);

    if (isEditing && selectedLicense) {
      const updatedData = {
        ...formData,
        licenseName: formData.licenseName.trim(),
        licenseNumber: formData.licenseNumber.trim(),
        type: finalJurisdiction || 'Mainland (Onshore)',
        status: calculatedStatus,
        entity: formData.entity || 'GeoMak',
      };
      const res = await api.updateLicenseResult(selectedLicense.id, updatedData);
      if (!res.ok && !res.offline) {
        const msg = res.error || 'Failed to update license in database.';
        setFormError(msg);
        alert(msg);
        return;
      }
      const savedLic = res.ok && res.data ? res.data : ({ ...selectedLicense, ...updatedData } as License);
      setLicenseList((prev) => {
        const updated = prev.map((l) =>
          l.id === selectedLicense.id ? savedLic : l
        );
        saveToStorage('prodesk_licenses', updated);
        return updated;
      });
    } else {
      const newLicense: License = {
        id: String(Date.now()),
        licenseName: formData.licenseName.trim(),
        licenseNumber: formData.licenseNumber.trim(),
        type: finalJurisdiction || 'Mainland (Onshore)',
        issuingAuthority: formData.issuingAuthority || 'Department of Economic Development',
        issueDate: formData.issueDate || new Date().toISOString().split('T')[0],
        expiryDate: formData.expiryDate || '2027-12-31',
        entity: formData.entity || 'GeoMak',
        cost: Number(formData.cost) || 12000,
        status: calculatedStatus,
      };
      const res = await api.createLicenseResult(newLicense);
      if (!res.ok && !res.offline) {
        const msg = res.error || 'Failed to save trade license to database.';
        setFormError(msg);
        alert(msg);
        return;
      }
      const savedLic = res.ok && res.data ? res.data : newLicense;
      const updated = [savedLic, ...licenseList];
      setLicenseList(updated);
      saveToStorage('prodesk_licenses', updated);
      showToast('Succesfully Register Trade Licenses');
    }

    setIsAddModalOpen(false);
  };

  const handleDelete = async () => {
    if (deleteTarget) {
      const res = await api.deleteLicenseResult(deleteTarget.id);
      if (!res.ok && !res.offline && res.status !== 404) {
        alert(res.error || 'Failed to delete trade license from database.');
        return;
      }
      const updated = licenseList.filter((l) => l.id !== deleteTarget.id);
      setLicenseList(updated);
      saveToStorage('prodesk_licenses', updated);
      setDeleteTarget(null);
    }
  };

  const columns = [
    {
      key: 'licenseName',
      label: 'License Designation',
      render: (val: string, row: License) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Building2 size={16} style={{ color: '#2563EB', flexShrink: 0 }} />
          <div>
            <div style={{ fontWeight: 600, color: '#172B4D' }}>{val}</div>
            <div style={{ fontSize: '11px', color: '#8993A4', fontFamily: 'monospace' }}>
              {row.licenseNumber}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      label: 'Jurisdiction Category',
      render: (val: string) => (
        <span
          style={{
            fontSize: '11px',
            padding: '2px 8px',
            borderRadius: '4px',
            backgroundColor: '#F1F5F9',
            color: '#475569',
            fontWeight: 500,
          }}
        >
          {val}
        </span>
      ),
    },
    { key: 'issuingAuthority', label: 'Issuing Authority' },
    { key: 'entity', label: 'Registered Legal Entity' },
    {
      key: 'cost',
      label: 'Annual Fee',
      render: (val: number) => (
        <span style={{ fontWeight: 600, color: '#172B4D' }}>{formatCurrency(val)}</span>
      ),
    },
    {
      key: 'expiryDate',
      label: 'Renewal Date',
      render: (val: string) => <span style={{ fontWeight: 500 }}>{formatDate(val)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (val: string) => <StatusBadge status={val} />,
    },
  ];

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

      {/* Header */}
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
            Trade Licenses
          </h1>
        </div>
        <Button variant="primary" icon={<Plus size={16} />} onClick={handleOpenAdd}>
          Register Trade License
        </Button>
      </div>

      {/* KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '14px',
        }}
      >
        <KPICard
          title="Total Licenses"
          value={licenseList.length}
          icon={<Building2 size={18} />}
          color="blue"
        />
        <KPICard
          title="Active Valid Permits"
          value={activeCount}
          icon={<CheckCircle2 size={18} />}
          color="green"
        />
        <KPICard
          title="Due For Renewal (90d)"
          value={expiringCount}
          icon={<Clock size={18} />}
          color="amber"
        />
        <KPICard
          title="Total Annual Gov Fees"
          value={formatCurrency(totalCost)}
          icon={<CreditCard size={18} />}
          color="amber"
        />
      </div>

      {/* Filter Tabs */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          borderBottom: '1px solid #E2E8F0',
          paddingBottom: '8px',
          overflowX: 'auto',
        }}
      >
        {licenseTabs.map((tab) => {
          const isSelected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                borderRadius: '6px',
                fontSize: '13px',
                fontWeight: isSelected ? 600 : 500,
                border: isSelected ? '1px solid #2563EB' : '1px solid transparent',
                backgroundColor: isSelected ? '#EFF6FF' : 'transparent',
                color: isSelected ? '#1D4ED8' : '#64748B',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <span>{tab.label}</span>
              <span
                style={{
                  fontSize: '11px',
                  padding: '1px 6px',
                  borderRadius: '10px',
                  backgroundColor: isSelected ? '#2563EB' : '#F1F5F9',
                  color: isSelected ? '#FFFFFF' : '#64748B',
                  fontWeight: 600,
                }}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Licenses DataTable */}
      <DataTable
        columns={columns}
        data={filteredLicenses}
        searchPlaceholder="Search licenses by name, number, authority, entity..."
        searchFields={['licenseName', 'licenseNumber', 'type', 'issuingAuthority', 'entity']}
        onRowClick={handleOpenView}
        actions={(lic) => (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px' }}>
            <button
              onClick={() => handleOpenView(lic)}
              title="View License"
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
              onClick={() => handleOpenEdit(lic)}
              title="Edit License"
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
              onClick={() => setDeleteTarget(lic)}
              title="Delete License"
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

      {/* Add / Edit Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={isEditing ? 'Edit License Details' : 'Register Commercial Trade License'}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSave}>
              {isEditing ? 'Save Changes' : 'Register License'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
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
          <Input
            label="License Name / Designation"
            required
            value={formData.licenseName || ''}
            onChange={(e) => setFormData({ ...formData, licenseName: e.target.value })}
            placeholder="e.g. GeoMak – Main Commercial License"
          />
          <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="License Number"
              required
              value={formData.licenseNumber || ''}
              onChange={(e) => setFormData({ ...formData, licenseNumber: e.target.value })}
              placeholder="e.g. TL-2026-0099"
            />
            <SelectInput
              label="Jurisdiction Category"
              value={selectedJurisdiction}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedJurisdiction(val);
                if (val !== 'Other') {
                  setFormData({ ...formData, type: val });
                } else {
                  setFormData({ ...formData, type: customJurisdiction.trim() });
                }
              }}
              options={[
                { value: 'Mainland (Onshore)', label: 'Mainland (Onshore)' },
                { value: 'Free Zone', label: 'Free Zone' },
                { value: 'Offshore', label: 'Offshore' },
                { value: 'Dual License (Mainland + Free Zone)', label: 'Dual License (Mainland + Free Zone)' },
                { value: 'Other', label: 'Other' },
              ]}
            />
          </div>
          {selectedJurisdiction === 'Other' && (
            <Input
              label="Specify Custom Jurisdiction Category"
              required
              value={customJurisdiction}
              onChange={(e) => {
                setCustomJurisdiction(e.target.value);
                setFormData({ ...formData, type: e.target.value });
              }}
              placeholder="e.g. Special Economic Zone / ADGM"
            />
          )}
          {/* Multi-level Cascading Issuing Authority Selection */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              backgroundColor: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: '8px',
              padding: '12px',
            }}
          >
            <div style={{ fontSize: '13px', fontWeight: 600, color: '#172B4D' }}>
              Issuing Authority Classification
            </div>

            {/* Level 1: Category */}
            <SelectInput
              label="1. Authority Category"
              required
              value={authorityCategory}
              onChange={(e) => {
                const cat = e.target.value;
                setAuthorityCategory(cat);
                setAuthorityLocation('');
                if (cat === 'Mainland Authorities (Emirate-Level)') {
                  setAuthorityLocation('Dubai');
                  setFormData((prev) => ({ ...prev, issuingAuthority: MAINLAND_AUTHORITIES['Dubai'] }));
                } else if (cat === 'Offshore Registrars') {
                  setFormData((prev) => ({ ...prev, issuingAuthority: OFFSHORE_REGISTRARS[0] }));
                } else {
                  setFormData((prev) => ({ ...prev, issuingAuthority: '' }));
                }
              }}
              options={[
                { value: '', label: 'Select Authority Category...' },
                { value: 'Mainland Authorities (Emirate-Level)', label: '1. Mainland Authorities (Emirate-Level)' },
                { value: 'Major Free Zone & Financial Authorities', label: '2. Major Free Zone & Financial Authorities' },
                { value: 'Offshore Registrars', label: '3. Offshore Registrars' },
              ]}
            />

            {/* Level 2: Mainland Location -> Auto Authority */}
            {authorityCategory === 'Mainland Authorities (Emirate-Level)' && (
              <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <SelectInput
                  label="2. Select Emirate / Location"
                  required
                  value={authorityLocation}
                  onChange={(e) => {
                    const loc = e.target.value;
                    setAuthorityLocation(loc);
                    const auth = MAINLAND_AUTHORITIES[loc] || '';
                    setFormData((prev) => ({ ...prev, issuingAuthority: auth }));
                  }}
                  options={[
                    { value: '', label: 'Select Emirate...' },
                    ...Object.keys(MAINLAND_AUTHORITIES).map((em) => ({ value: em, label: em })),
                  ]}
                />
                <Input
                  label="Issuing Authority"
                  readOnly
                  value={formData.issuingAuthority || ''}
                  style={{ backgroundColor: '#F1F5F9', color: '#1E293B', fontWeight: 600 }}
                />
              </div>
            )}

            {/* Level 2 & 3: Major Free Zone & Financial Authorities */}
            {authorityCategory === 'Major Free Zone & Financial Authorities' && (
              <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <SelectInput
                  label="2. Select Location / Emirate"
                  required
                  value={authorityLocation}
                  onChange={(e) => {
                    const loc = e.target.value;
                    setAuthorityLocation(loc);
                    setFormData((prev) => ({ ...prev, issuingAuthority: '' }));
                  }}
                  options={[
                    { value: '', label: 'Select Location...' },
                    ...Object.keys(FREE_ZONE_AUTHORITIES).map((loc) => ({ value: loc, label: loc })),
                  ]}
                />

                {/* Level 3: Specific Free Zone Authority */}
                <SelectInput
                  label="3. Select Free Zone Authority"
                  required
                  disabled={!authorityLocation}
                  value={formData.issuingAuthority || ''}
                  onChange={(e) => setFormData((prev) => ({ ...prev, issuingAuthority: e.target.value }))}
                  options={[
                    { value: '', label: authorityLocation ? 'Select Free Zone Authority...' : 'First select location above' },
                    ...(authorityLocation && FREE_ZONE_AUTHORITIES[authorityLocation]
                      ? FREE_ZONE_AUTHORITIES[authorityLocation].map((auth) => ({
                          value: auth,
                          label: auth,
                        }))
                      : []),
                  ]}
                />
              </div>
            )}

            {/* Level 2: Offshore Registrars */}
            {authorityCategory === 'Offshore Registrars' && (
              <SelectInput
                label="2. Select Offshore Registrar"
                required
                value={formData.issuingAuthority || ''}
                onChange={(e) => setFormData((prev) => ({ ...prev, issuingAuthority: e.target.value }))}
                options={[
                  { value: '', label: 'Select Offshore Registrar...' },
                  ...OFFSHORE_REGISTRARS.map((auth) => ({ value: auth, label: auth })),
                ]}
              />
            )}

            {/* Selected Result Confirmation */}
            {formData.issuingAuthority && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 12px',
                  backgroundColor: '#ECFDF5',
                  border: '1px solid #10B981',
                  borderRadius: '6px',
                  fontSize: '12px',
                  color: '#065F46',
                }}
              >
                <CheckCircle2 size={15} style={{ color: '#10B981', flexShrink: 0 }} />
                <span>
                  Selected Issuing Authority: <strong style={{ color: '#047857' }}>{formData.issuingAuthority}</strong>
                </span>
              </div>
            )}
          </div>

          <Input
            label="Associated Legal Company Entity"
            value={formData.entity ?? ''}
            onChange={(e) => setFormData({ ...formData, entity: e.target.value })}
            placeholder="e.g. GeoMak"
          />
          <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="Issuance Date"
              type="date"
              value={formData.issueDate || ''}
              onChange={(e) => setFormData({ ...formData, issueDate: e.target.value })}
            />
            <Input
              label="Expiry / Renewal Deadline"
              type="date"
              required
              value={formData.expiryDate || ''}
              onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
            />
          </div>
          <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="Annual Renewal Fee (AED)"
              type="number"
              value={formData.cost !== undefined && formData.cost !== null ? String(formData.cost) : ''}
              onChange={(e) => setFormData({ ...formData, cost: e.target.value === '' ? undefined : Number(e.target.value) })}
              placeholder="e.g. 15000"
            />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                <label style={{ fontSize: '12px', fontWeight: 600, color: '#172B4D' }}>
                  Operational Status
                </label>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    color: '#0284C7',
                    backgroundColor: '#E0F2FE',
                    padding: '1px 6px',
                    borderRadius: '4px',
                  }}
                >
                  ⚡ Auto-calculated
                </span>
              </div>
              <SelectInput
                value={formData.status || statusMeta.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                options={[
                  { value: 'Active', label: 'Active & Valid' },
                  { value: 'Expiring Soon', label: 'Expiring Soon (< 90 Days)' },
                  { value: 'Pending Renewal', label: 'Renewal Application In Progress' },
                  { value: 'Expired', label: 'Expired' },
                ]}
              />
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  marginTop: '6px',
                  padding: '6px 10px',
                  backgroundColor: statusMeta.bgColor,
                  border: `1px solid ${statusMeta.borderColor}`,
                  borderRadius: '6px',
                  fontSize: '11px',
                }}
              >
                <StatusBadge status={statusMeta.status} />
                <span style={{ fontWeight: 600, color: statusMeta.color }}>
                  {statusMeta.badgeText}:
                </span>
                <span style={{ color: '#475569' }}>
                  {statusMeta.detail}
                </span>
              </div>
            </div>
          </div>
        </div>
      </Modal>

      {/* View Modal */}
      {selectedLicense && (
        <Modal
          isOpen={isViewModalOpen}
          onClose={() => setIsViewModalOpen(false)}
          title={`License Details: ${selectedLicense.licenseNumber}`}
          size="md"
          footer={
            <Button variant="secondary" onClick={() => setIsViewModalOpen(false)}>
              Close
            </Button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 16px',
                backgroundColor: '#F8FAFC',
                borderRadius: '6px',
                border: '1px solid #E2E8F0',
              }}
            >
              <div>
                <span style={{ fontSize: '11px', color: '#64748B', textTransform: 'uppercase' }}>Status</span>
                <div style={{ marginTop: '2px' }}>
                  <StatusBadge status={selectedLicense.status} size="md" />
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '11px', color: '#64748B', textTransform: 'uppercase' }}>Jurisdiction Category</span>
                <div style={{ fontWeight: 600, color: '#172B4D' }}>{selectedLicense.type}</div>
              </div>
            </div>

            <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div>
                <span style={{ color: '#64748B' }}>License Name:</span>
                <div style={{ fontWeight: 600, color: '#172B4D', marginTop: '2px' }}>
                  {selectedLicense.licenseName}
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B' }}>Issuing Authority:</span>
                <div style={{ fontWeight: 600, color: '#172B4D', marginTop: '2px' }}>
                  {selectedLicense.issuingAuthority}
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B' }}>Annual Renewal Fee:</span>
                <div style={{ fontWeight: 600, color: '#172B4D', marginTop: '2px' }}>
                  {formatCurrency(selectedLicense.cost)}
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B' }}>Registered Entity:</span>
                <div style={{ fontWeight: 500, color: '#172B4D', marginTop: '2px' }}>
                  {selectedLicense.entity}
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B' }}>Effective Period:</span>
                <div style={{ fontWeight: 500, color: '#172B4D', marginTop: '2px' }}>
                  {formatDate(selectedLicense.issueDate)} — {formatDate(selectedLicense.expiryDate)}
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Confirm License Deletion"
        message={`Are you sure you want to delete ${deleteTarget?.licenseName} (${deleteTarget?.licenseNumber}) from active records?`}
        confirmText="Delete License"
        variant="danger"
      />
    </div>
  );
};

export default LicensesPage;
