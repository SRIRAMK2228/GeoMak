import React, { useState, useEffect, useMemo } from 'react';
import {
  Shield,
  CheckCircle2,
  AlertTriangle,
  Clock,
  RotateCw,
  Building,
} from 'lucide-react';
import { VisaRecord, Employee } from '../../types';
import DataTable from '../../components/ui/DataTable';
import StatusBadge from '../../components/ui/StatusBadge';
import { Card, KPICard } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { Modal, ConfirmDialog } from '../../components/ui/Modal';
import { Input, SelectInput } from '../../components/ui/Input';
import { formatDate, getExpiryStatus, daysUntilExpiry } from '../../utils';
import { loadFromStorage, saveToStorage, logActivity } from '../../utils/storage';
import { api } from '../../services/api';

// Helper to synchronize all employees' visa details into visasList
const syncVisasFromAllEmployees = (currentVisas: VisaRecord[]): VisaRecord[] => {
  const employees = loadFromStorage<Employee[]>('prodesk_employees', []);
  if (!Array.isArray(employees) || employees.length === 0) return currentVisas;

  let updated = [...currentVisas];
  let hasChanges = false;

  // 1. Remove any visa records that belong to employees who have NO confirmed visa details
  // This automatically cleans up any dummy records (like 'sri' / 'V-EMP-003')
  const prevCount = updated.length;
  updated = updated.filter((v) => {
    if (!v) return false;
    // Never filter out a visa record that has its own confirmed visa number or expiry date
    if ((v.visaNumber && v.visaNumber.trim()) || (v.expiryDate && v.expiryDate.trim())) {
      return true;
    }
    const vEmpName = (v.employeeName || (v as any).employee_name || '').trim().toLowerCase();
    const matchingEmp = employees.find(
      (e) => String(e.id || e.employeeId) === String(v.employeeId || (v as any).employee_id) ||
             (vEmpName && `${e.firstName || ''} ${e.lastName || ''}`.trim().toLowerCase() === vEmpName)
    );
    if (!matchingEmp) return true;
    const empHasConfirmedVisa = Boolean(
      (matchingEmp.visaNumber && matchingEmp.visaNumber.trim()) ||
      (matchingEmp.visaFileNumber && matchingEmp.visaFileNumber.trim()) ||
      (matchingEmp.visaUidNumber && matchingEmp.visaUidNumber.trim()) ||
      (matchingEmp.visaExpiry && matchingEmp.visaExpiry.trim())
    );
    return empHasConfirmedVisa;
  });
  if (updated.length !== prevCount) {
    hasChanges = true;
  }

  // 2. Add / update visas ONLY for employees who have confirmed visa details
  employees.forEach((emp) => {
    const hasVisaInfo = Boolean(
      (emp.visaNumber && emp.visaNumber.trim()) ||
      (emp.visaFileNumber && emp.visaFileNumber.trim()) ||
      (emp.visaUidNumber && emp.visaUidNumber.trim()) ||
      (emp.visaExpiry && emp.visaExpiry.trim())
    );

    if (!hasVisaInfo) return;

    const employeeName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Employee';
    const empId = String(emp.id || emp.employeeId);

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

    const existingIdx = updated.findIndex(
      (v) => String(v.employeeId || (v as any).employee_id) === empId ||
             Boolean(v.employeeName && (v.employeeName || (v as any).employee_name || '').trim().toLowerCase() === employeeName.toLowerCase())
    );

    const record: VisaRecord = {
      id: existingIdx >= 0 ? updated[existingIdx].id : `visa-${empId || Date.now()}`,
      employeeId: empId,
      employeeName,
      visaType: emp.visaType ? (emp.visaType.includes('Visa') ? emp.visaType : `${emp.visaType} Visa`) : 'Employment Visa',
      visaNumber: emp.visaNumber?.trim() || emp.visaFileNumber?.trim() || emp.visaUidNumber?.trim() || '',
      issueDate: emp.visaIssueDate?.trim() || emp.joinDate || new Date().toISOString().split('T')[0],
      expiryDate: emp.visaExpiry?.trim() || '',
      status: visaStatus,
      sponsorEntity: emp.visaSponsor?.trim() || 'GeoMak',
    };

    if (existingIdx >= 0) {
      updated[existingIdx] = { ...updated[existingIdx], ...record };
      hasChanges = true;
    } else {
      updated.unshift(record);
      hasChanges = true;
    }
  });

  // Deduplicate records by visa number and employee name
  const seenNums = new Set<string>();
  const seenEmps = new Set<string>();
  const deduplicated: VisaRecord[] = [];
  for (const v of updated) {
    if (!v) continue;
    const num = (v.visaNumber || '').trim().toLowerCase();
    const emp = (v.employeeName || '').trim().toLowerCase();
    if (num && seenNums.has(num)) {
      hasChanges = true;
      continue;
    }
    if (emp && seenEmps.has(emp)) {
      hasChanges = true;
      continue;
    }
    if (num) seenNums.add(num);
    if (emp) seenEmps.add(emp);
    deduplicated.push(v);
  }
  updated = deduplicated;

  if (hasChanges) {
    saveToStorage('prodesk_visas', updated);
  }
  return updated;
};

export const VisaPage: React.FC = () => {
  const [visasList, setVisasList] = useState<VisaRecord[]>(() => {
    const raw = loadFromStorage<VisaRecord[]>('prodesk_visas', []);
    return syncVisasFromAllEmployees(raw);
  });

  useEffect(() => {
    let mounted = true;
    Promise.all([api.getEmployees(), api.getVisas()]).then(([empData, visaData]) => {
      if (!mounted) return;
      if (empData !== null && Array.isArray(empData)) {
        saveToStorage('prodesk_employees', empData);
      }
      if (visaData !== null && Array.isArray(visaData)) {
        const merged = syncVisasFromAllEmployees(visaData);
        setVisasList(merged);
        saveToStorage('prodesk_visas', merged);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Listen for visa data updates and employee updates in real time
  useEffect(() => {
    const handleSync = (e?: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (!detail || detail.key === 'prodesk_visas' || detail.key === 'prodesk_employees') {
        const stored = loadFromStorage<VisaRecord[]>('prodesk_visas', []);
        const synced = syncVisasFromAllEmployees(Array.isArray(stored) ? stored : []);
        setVisasList(synced);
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
  const [selectedVisa, setSelectedVisa] = useState<VisaRecord | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<VisaRecord | null>(null);
  const [activeTab, setActiveTab] = useState<'All' | 'Active' | 'Expiring Soon' | 'In Process' | 'Expired'>('All');
  const [formError, setFormError] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState<Partial<VisaRecord>>({
    employeeName: '',
    visaType: 'Employment Visa',
    visaNumber: '',
    sponsorEntity: 'GeoMak',
    issueDate: new Date().toISOString().split('T')[0],
    expiryDate: '2027-12-31',
    status: 'Active',
  });

  const activeCount = visasList.filter((v) => v.status === 'Active').length;
  const expiringCount = visasList.filter((v) => v.status === 'Expiring Soon').length;
  const inProcessCount = visasList.filter((v) => v.status === 'In Process').length;
  const expiredCount = visasList.filter((v) => v.status === 'Expired').length;

  const filteredVisas = useMemo(() => {
    if (activeTab === 'All') return visasList;
    return visasList.filter((v) => v.status === activeTab);
  }, [visasList, activeTab]);

  const visaTabs = [
    { key: 'All', label: 'All', count: visasList.length },
    { key: 'Active', label: 'Active', count: activeCount },
    { key: 'Expiring Soon', label: 'Expiring Soon', count: expiringCount },
    { key: 'In Process', label: 'In Process', count: inProcessCount },
    { key: 'Expired', label: 'Expired', count: expiredCount },
  ];

  const handleOpenAdd = () => {
    setIsEditing(false);
    setSelectedVisa(null);
    setFormError(null);
    setFormData({
      employeeName: '',
      visaType: 'Employment Visa',
      visaNumber: `V-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      sponsorEntity: 'GeoMak',
      issueDate: new Date().toISOString().split('T')[0],
      expiryDate: '2028-12-31',
      status: 'Active',
    });
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (visa: VisaRecord) => {
    setIsEditing(true);
    setSelectedVisa(visa);
    setFormError(null);
    setFormData({ ...visa });
    setIsAddModalOpen(true);
  };

  const handleOpenView = (visa: VisaRecord) => {
    setSelectedVisa(visa);
    setIsViewModalOpen(true);
  };

  const handleSave = async () => {
    setFormError(null);
    if (!formData.employeeName || !formData.employeeName.trim() || !formData.visaNumber || !formData.visaNumber.trim() || !formData.expiryDate) {
      const msg = 'Please complete all required fields.';
      setFormError(msg);
      alert(msg);
      return;
    }

    const cleanVisaNum = formData.visaNumber.trim().toLowerCase();
    const cleanEmpName = formData.employeeName.trim().toLowerCase();

    // Strict duplicate check against all visa records
    const duplicateVisa = visasList.find((v) => {
      if (isEditing && selectedVisa && v.id === selectedVisa.id) return false;
      const existingNum = (v.visaNumber || '').trim().toLowerCase();
      const existingEmp = (v.employeeName || '').trim().toLowerCase();
      if (cleanVisaNum && existingNum === cleanVisaNum) return true;
      if (cleanEmpName && existingEmp === cleanEmpName) return true;
      return false;
    });

    if (duplicateVisa) {
      const reason = (duplicateVisa.visaNumber || '').trim().toLowerCase() === cleanVisaNum
        ? `A visa record with number "${formData.visaNumber.trim()}" (${duplicateVisa.employeeName}) already exists.`
        : `A visa record for employee "${formData.employeeName.trim()}" (Visa No: ${duplicateVisa.visaNumber}) already exists.`;
      const fullMsg = `Duplicate Visa Rejected! ${reason} Duplicate visa records are strictly not allowed.`;
      setFormError(fullMsg);
      alert(fullMsg);
      return;
    }

    if (isEditing && selectedVisa) {
      const updatedData = {
        ...formData,
        employeeName: formData.employeeName.trim(),
        visaNumber: formData.visaNumber.trim(),
      };
      const res = await api.updateVisaResult(selectedVisa.id, updatedData);
      if (!res.ok && !res.offline) {
        const msg = res.error || 'Failed to update visa in database.';
        setFormError(msg);
        alert(msg);
        return;
      }
      const savedVisa = res.ok && res.data ? res.data : ({ ...selectedVisa, ...updatedData } as VisaRecord);
      setVisasList((prev) => {
        const updated = prev.map((v) =>
          v.id === selectedVisa.id ? savedVisa : v
        );
        saveToStorage('prodesk_visas', updated);
        return updated;
      });
      logActivity('Updated', `${formData.employeeName.trim()} (Visa)`, 'Visa');
    } else {
      const newVisa: VisaRecord = {
        id: String(Date.now()),
        employeeId: String(Date.now()),
        employeeName: formData.employeeName.trim(),
        visaType: formData.visaType || 'Employment Visa',
        visaNumber: formData.visaNumber.trim(),
        issueDate: formData.issueDate || new Date().toISOString().split('T')[0],
        expiryDate: formData.expiryDate || '2028-12-31',
        sponsorEntity: formData.sponsorEntity || 'GeoMak',
        status: (formData.status as any) || 'Active',
      };
      const res = await api.createVisaResult(newVisa);
      if (!res.ok && !res.offline) {
        const msg = res.error || 'Failed to save visa to database.';
        setFormError(msg);
        alert(msg);
        return;
      }
      const savedVisa = res.ok && res.data ? res.data : newVisa;
      const updated = [savedVisa, ...visasList];
      setVisasList(updated);
      saveToStorage('prodesk_visas', updated);
      logActivity('Created', `${savedVisa.employeeName} (Visa)`, 'Visa');
    }

    setIsAddModalOpen(false);
  };

  const handleDelete = async () => {
    if (deleteTarget) {
      const res = await api.deleteVisaResult(deleteTarget.id);
      if (!res.ok && !res.offline && res.status !== 404) {
        alert(res.error || 'Failed to delete visa record from database.');
        return;
      }
      const updated = visasList.filter((v) => v.id !== deleteTarget.id);
      setVisasList(updated);
      saveToStorage('prodesk_visas', updated);
      logActivity('Deleted', `${deleteTarget.employeeName} (Visa)`, 'Visa');
      setDeleteTarget(null);
    }
  };

  const columns = [
    {
      key: 'employeeName',
      label: 'Employee Name',
      render: (val: string, row: VisaRecord) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Shield size={16} style={{ color: '#2563EB', flexShrink: 0 }} />
          <div>
            <div style={{ fontWeight: 600, color: '#172B4D' }}>{val}</div>
            <div style={{ fontSize: '11px', color: '#8993A4', fontFamily: 'monospace' }}>
              {row.visaNumber}
            </div>
          </div>
        </div>
      ),
    },
    { key: 'visaType', label: 'Visa Category' },
    { key: 'sponsorEntity', label: 'Sponsoring Entity' },
    {
      key: 'issueDate',
      label: 'Issued Date',
      render: (val: string) => formatDate(val),
    },
    {
      key: 'expiryDate',
      label: 'Expiry Date',
      render: (val: string) => <span style={{ fontWeight: 500 }}>{formatDate(val)}</span>,
    },
    {
      key: 'status',
      label: 'GDRFA Status',
      render: (val: string) => <StatusBadge status={val} />,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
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
            Visa & Residency Tracking
          </h1>
        </div>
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
          title="Total Visa Records"
          value={visasList.length}
          icon={<Shield size={18} />}
          color="blue"
        />
        <KPICard
          title="Active Residency"
          value={activeCount}
          icon={<CheckCircle2 size={18} />}
          color="green"
        />
        <KPICard
          title="Expiring Within 60 Days"
          value={expiringCount}
          icon={<Clock size={18} />}
          color="amber"
        />
        <KPICard
          title="Renewals In Process"
          value={inProcessCount}
          icon={<RotateCw size={18} />}
          color="blue"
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
        {visaTabs.map((tab) => {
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

      {/* Visas DataTable */}
      <DataTable
        columns={columns}
        data={filteredVisas}
        searchPlaceholder="Search by employee, visa number, sponsor..."
        searchFields={['employeeName', 'visaNumber', 'visaType', 'sponsorEntity']}
        onRowClick={handleOpenView}
      />

      {/* Add / Edit Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={isEditing ? 'Edit Visa Record' : 'Register New Visa'}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSave}>
              {isEditing ? 'Save Changes' : 'Register Visa'}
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
            label="Employee Full Name"
            required
            value={formData.employeeName || ''}
            onChange={(e) => setFormData({ ...formData, employeeName: e.target.value })}
            placeholder="e.g. Tariq Al Hashemi"
          />
          <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <SelectInput
              label="Visa Classification"
              value={formData.visaType || 'Employment Visa'}
              onChange={(e) => setFormData({ ...formData, visaType: e.target.value })}
              options={[
                { value: 'Employment Visa', label: 'Employment Visa' },
                { value: 'Investor / Partner Visa', label: 'Investor / Partner Visa' },
                { value: 'Golden Visa (10-Yr)', label: 'Golden Visa (10-Yr)' },
                { value: 'Mission / Temporary Visa', label: 'Mission / Temporary Visa' },
                { value: 'Family Sponsorship', label: 'Family Sponsorship' },
              ]}
            />
            <Input
              label="Visa File / Number"
              required
              value={formData.visaNumber || ''}
              onChange={(e) => setFormData({ ...formData, visaNumber: e.target.value })}
              placeholder="e.g. 201/2026/123456"
            />
          </div>
          <SelectInput
            label="Sponsor Corporate Entity"
            value={formData.sponsorEntity || 'GeoMak'}
            onChange={(e) => setFormData({ ...formData, sponsorEntity: e.target.value })}
            options={[
              { value: 'GeoMak', label: 'GeoMak (Main Company)' },
              { value: 'GeoMak DMCC', label: 'GeoMak DMCC (Freezone)' },
              { value: 'GeoMak Abu Dhabi LLC', label: 'GeoMak Abu Dhabi LLC' },
            ]}
          />
          <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="Issue Date"
              type="date"
              value={formData.issueDate || ''}
              onChange={(e) => setFormData({ ...formData, issueDate: e.target.value })}
            />
            <Input
              label="Expiry Date"
              type="date"
              required
              value={formData.expiryDate || ''}
              onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
            />
          </div>
          <SelectInput
            label="Current Status"
            value={formData.status || 'Active'}
            onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
            options={[
              { value: 'Active', label: 'Active' },
              { value: 'Expiring Soon', label: 'Expiring Soon' },
              { value: 'In Process', label: 'In Process' },
              { value: 'Expired', label: 'Expired' },
              { value: 'Cancelled', label: 'Cancelled' },
            ]}
          />
        </div>
      </Modal>

      {/* View Modal */}
      {selectedVisa && (
        <Modal
          isOpen={isViewModalOpen}
          onClose={() => setIsViewModalOpen(false)}
          title={`Visa Record: ${selectedVisa.employeeName}`}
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
                  <StatusBadge status={selectedVisa.status} size="md" />
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '11px', color: '#64748B', textTransform: 'uppercase' }}>Classification</span>
                <div style={{ fontWeight: 600, color: '#172B4D' }}>{selectedVisa.visaType}</div>
              </div>
            </div>

            <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div>
                <span style={{ color: '#64748B' }}>Employee Name:</span>
                <div style={{ fontWeight: 600, color: '#172B4D', marginTop: '2px' }}>
                  {selectedVisa.employeeName}
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B' }}>Visa File Number:</span>
                <div style={{ fontWeight: 600, color: '#172B4D', marginTop: '2px', fontFamily: 'monospace' }}>
                  {selectedVisa.visaNumber}
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B' }}>Sponsoring License:</span>
                <div style={{ fontWeight: 500, color: '#172B4D', marginTop: '2px' }}>
                  {selectedVisa.sponsorEntity}
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B' }}>Valid Period:</span>
                <div style={{ fontWeight: 500, color: '#172B4D', marginTop: '2px' }}>
                  {formatDate(selectedVisa.issueDate)} — {formatDate(selectedVisa.expiryDate)}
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
        title="Confirm Visa Record Deletion"
        message={`Are you sure you want to delete visa record ${deleteTarget?.visaNumber} for ${deleteTarget?.employeeName}?`}
        confirmText="Delete Visa"
        variant="danger"
      />
    </div>
  );
};

export default VisaPage;
