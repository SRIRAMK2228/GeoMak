import React, { useState, useEffect, useMemo } from 'react';
import {
  Heart,
  Shield,
  CreditCard,
  Users,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { InsurancePolicy, Employee } from '../../types';
import DataTable from '../../components/ui/DataTable';
import StatusBadge from '../../components/ui/StatusBadge';
import { Card, KPICard } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { Modal, ConfirmDialog } from '../../components/ui/Modal';
import { Input, SelectInput } from '../../components/ui/Input';
import { formatDate, formatCurrency, daysUntilExpiry } from '../../utils';
import { loadFromStorage, saveToStorage } from '../../utils/storage';
import { api } from '../../services/api';

// Helper to synchronize all employees' health insurance details into policies list
export const syncInsuranceFromAllEmployees = (currentPolicies: InsurancePolicy[]): InsurancePolicy[] => {
  const employees = loadFromStorage<Employee[]>('prodesk_employees', []);
  if (!Array.isArray(employees) || employees.length === 0) return currentPolicies;

  let updated = [...currentPolicies];
  let hasChanges = false;

  // 1. Remove any insurance policies that belong to employees who have NO confirmed insurance details
  const prevCount = updated.length;
  updated = updated.filter((p) => {
    if (!p) return false;
    // Never filter out a policy record that has its own confirmed policy number or end date
    if ((p.policyNumber && p.policyNumber.trim()) || (p.endDate && p.endDate.trim())) {
      return true;
    }
    const pEmpName = (p.employeeName || (p as any).employee_name || '').trim().toLowerCase();
    const matchingEmp = employees.find(
      (e) => String(e.id || e.employeeId) === String(p.employeeId || (p as any).employee_id) ||
             (pEmpName && `${e.firstName || ''} ${e.lastName || ''}`.trim().toLowerCase() === pEmpName)
    );
    if (!matchingEmp) return true;
    const empHasConfirmedIns = Boolean(
      (matchingEmp.healthInsurancePolicyNumber && matchingEmp.healthInsurancePolicyNumber.trim()) ||
      (matchingEmp.healthInsuranceCardNumber && matchingEmp.healthInsuranceCardNumber.trim()) ||
      (matchingEmp.healthInsuranceEndDate && matchingEmp.healthInsuranceEndDate.trim())
    );
    return empHasConfirmedIns;
  });
  if (updated.length !== prevCount) {
    hasChanges = true;
  }

  // 2. Add / update policies ONLY for employees who have confirmed insurance details
  employees.forEach((emp) => {
    const hasInsuranceInfo = Boolean(
      (emp.healthInsurancePolicyNumber && emp.healthInsurancePolicyNumber.trim()) ||
      (emp.healthInsuranceCardNumber && emp.healthInsuranceCardNumber.trim()) ||
      (emp.healthInsuranceEndDate && emp.healthInsuranceEndDate.trim())
    );

    if (!hasInsuranceInfo) return;

    const employeeName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Employee';
    const empId = String(emp.id || emp.employeeId);

    // Determine status
    let status: InsurancePolicy['status'] = 'Active';
    if (emp.healthInsuranceEndDate) {
      const days = daysUntilExpiry(emp.healthInsuranceEndDate);
      if (days < 0) status = 'Expired';
      else if (days <= 60) status = 'Expiring Soon';
      else status = 'Active';
    }

    const existingIdx = updated.findIndex(
      (p) => String(p.employeeId || (p as any).employee_id) === empId ||
             Boolean(p.employeeName && (p.employeeName || (p as any).employee_name || '').trim().toLowerCase() === employeeName.toLowerCase())
    );

    const defaultProvider = 'Daman (National Health Insurance Company)';
    const defaultPlan = 'Basic / Essential Benefits Plan (EBP)';

    const record: InsurancePolicy = {
      id: existingIdx >= 0 ? updated[existingIdx].id : `ins-${empId || Date.now()}`,
      employeeId: empId,
      employeeName,
      provider: emp.healthInsuranceProvider?.trim() || (existingIdx >= 0 ? updated[existingIdx].provider : defaultProvider),
      policyNumber: emp.healthInsurancePolicyNumber?.trim() || emp.healthInsuranceCardNumber?.trim() || '',
      planType: emp.healthInsurancePlanType?.trim() || (existingIdx >= 0 ? updated[existingIdx].planType : defaultPlan),
      startDate: emp.healthInsuranceStartDate?.trim() || emp.joinDate || (existingIdx >= 0 ? updated[existingIdx].startDate : new Date().toISOString().split('T')[0]),
      endDate: emp.healthInsuranceEndDate?.trim() || '',
      premium: existingIdx >= 0 && updated[existingIdx].premium ? updated[existingIdx].premium : 6000,
      members: Number(emp.healthInsuranceMembers) || (existingIdx >= 0 ? updated[existingIdx].members : 1),
      status,
    };

    if (existingIdx >= 0) {
      updated[existingIdx] = { ...updated[existingIdx], ...record };
      hasChanges = true;
    } else {
      updated.unshift(record);
      hasChanges = true;
    }
  });

  // Deduplicate records by policy number and employee name
  const seenNums = new Set<string>();
  const seenEmps = new Set<string>();
  const deduplicated: InsurancePolicy[] = [];
  for (const p of updated) {
    if (!p) continue;
    const num = (p.policyNumber || '').trim().toLowerCase();
    const emp = (p.employeeName || '').trim().toLowerCase();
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
    deduplicated.push(p);
  }
  updated = deduplicated;

  if (hasChanges) {
    saveToStorage('prodesk_insurance', updated);
  }
  return updated;
};

export const InsurancePage: React.FC = () => {
  const [policies, setPolicies] = useState<InsurancePolicy[]>(() => {
    const raw = loadFromStorage<InsurancePolicy[]>('prodesk_insurance', []);
    return syncInsuranceFromAllEmployees(raw);
  });
  const [employeeList, setEmployeeList] = useState<Employee[]>(() =>
    loadFromStorage<Employee[]>('prodesk_employees', [])
  );

  useEffect(() => {
    let mounted = true;
    Promise.all([api.getEmployees(), api.getInsurance()]).then(([empData, insData]) => {
      if (!mounted) return;
      if (empData !== null && Array.isArray(empData)) {
        setEmployeeList(empData);
        saveToStorage('prodesk_employees', empData);
      }
      if (insData !== null && Array.isArray(insData)) {
        const merged = syncInsuranceFromAllEmployees(insData);
        setPolicies(merged);
        saveToStorage('prodesk_insurance', merged);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Listen for insurance data updates and employee updates in real time
  useEffect(() => {
    const handleSync = (e?: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (!detail || detail.key === 'prodesk_insurance' || detail.key === 'prodesk_employees') {
        const stored = loadFromStorage<InsurancePolicy[]>('prodesk_insurance', []);
        const synced = syncInsuranceFromAllEmployees(Array.isArray(stored) ? stored : []);
        setPolicies(synced);
        setEmployeeList(loadFromStorage<Employee[]>('prodesk_employees', []));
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
  const [selectedPolicy, setSelectedPolicy] = useState<InsurancePolicy | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<InsurancePolicy | null>(null);
  const [activeTab, setActiveTab] = useState<'All' | 'Active' | 'Expiring Soon' | 'Expired'>('All');
  const [formError, setFormError] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState<Partial<InsurancePolicy>>({
    employeeName: '',
    provider: 'Daman (National Health Insurance Company)',
    policyNumber: '',
    planType: 'Basic / Essential Benefits Plan (EBP)',
    startDate: new Date().toISOString().split('T')[0],
    endDate: '2027-06-30',
    premium: 8500,
    members: 1,
    status: 'Active',
  });

  const activeCount = policies.filter((p) => p.status === 'Active').length;
  const expiringCount = policies.filter((p) => p.status === 'Expiring Soon').length;
  const expiredCount = policies.filter((p) => p.status === 'Expired').length;
  const totalPremium = policies.reduce((acc, p) => acc + (p.premium || 0), 0);
  const totalMembers = policies.reduce((acc, p) => acc + (p.members || 1), 0);

  const filteredPolicies = useMemo(() => {
    if (activeTab === 'All') return policies;
    return policies.filter((p) => p.status === activeTab);
  }, [policies, activeTab]);

  const insuranceTabs = [
    { key: 'All', label: 'All', count: policies.length },
    { key: 'Active', label: 'Active', count: activeCount },
    { key: 'Expiring Soon', label: 'Expiring Soon', count: expiringCount },
    { key: 'Expired', label: 'Expired', count: expiredCount },
  ];

  // Dynamic DHA Health Insurance Compliance Calculation
  const totalEmployees = employeeList.length;
  const insuredEmployeesCount = employeeList.filter((e) => {
    const hasIns = Boolean(
      (e.healthInsurancePolicyNumber && e.healthInsurancePolicyNumber.trim()) ||
      (e.healthInsuranceCardNumber && e.healthInsuranceCardNumber.trim()) ||
      (e.healthInsuranceEndDate && e.healthInsuranceEndDate.trim())
    );
    if (!hasIns) return false;
    if (e.healthInsuranceEndDate) {
      return daysUntilExpiry(e.healthInsuranceEndDate) >= 0;
    }
    return true;
  }).length;

  const compliancePercentage = totalEmployees > 0
    ? Math.round((Math.min(insuredEmployeesCount, totalEmployees) / totalEmployees) * 100)
    : (activeCount > 0 ? 100 : 0);

  const complianceText = totalEmployees > 0
    ? `${compliancePercentage}% DHA`
    : (activeCount > 0 ? '100% DHA' : '0% DHA');

  const complianceColor: 'green' | 'amber' | 'red' =
    compliancePercentage >= 100 ? 'green' : compliancePercentage >= 50 ? 'amber' : 'red';

  const complianceIcon = compliancePercentage >= 100
    ? <CheckCircle2 size={18} />
    : <AlertTriangle size={18} />;

  const handleOpenAdd = () => {
    setIsEditing(false);
    setSelectedPolicy(null);
    setFormError(null);
    setFormData({
      employeeName: '',
      provider: 'Daman (National Health Insurance Company)',
      policyNumber: `DH-2026-${Math.floor(100 + Math.random() * 900)}`,
      planType: 'Basic / Essential Benefits Plan (EBP)',
      startDate: new Date().toISOString().split('T')[0],
      endDate: '2027-06-30',
      premium: 7500,
      members: 1,
      status: 'Active',
    });
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (policy: InsurancePolicy) => {
    setIsEditing(true);
    setSelectedPolicy(policy);
    setFormError(null);
    setFormData({ ...policy });
    setIsAddModalOpen(true);
  };

  const handleOpenView = (policy: InsurancePolicy) => {
    setSelectedPolicy(policy);
    setIsViewModalOpen(true);
  };

  const handleSave = async () => {
    setFormError(null);
    if (!formData.employeeName || !formData.employeeName.trim() || !formData.policyNumber || !formData.policyNumber.trim() || !formData.endDate) {
      const msg = 'Please fill out all required fields.';
      setFormError(msg);
      alert(msg);
      return;
    }

    const cleanPolicyNum = formData.policyNumber.trim().toLowerCase();
    const cleanEmpName = formData.employeeName.trim().toLowerCase();

    // Strict duplicate check against all health insurance policies
    const duplicatePolicy = policies.find((p) => {
      if (isEditing && selectedPolicy && p.id === selectedPolicy.id) return false;
      const existingNum = (p.policyNumber || '').trim().toLowerCase();
      const existingEmp = (p.employeeName || '').trim().toLowerCase();
      if (cleanPolicyNum && existingNum === cleanPolicyNum) return true;
      if (cleanEmpName && existingEmp === cleanEmpName) return true;
      return false;
    });

    if (duplicatePolicy) {
      const reason = (duplicatePolicy.policyNumber || '').trim().toLowerCase() === cleanPolicyNum
        ? `An insurance policy with number "${formData.policyNumber.trim()}" (${duplicatePolicy.employeeName}) already exists.`
        : `An insurance policy for employee "${formData.employeeName.trim()}" (Policy: ${duplicatePolicy.policyNumber}) already exists.`;
      const fullMsg = `Duplicate Policy Rejected! ${reason} Duplicate insurance policies are strictly not allowed.`;
      setFormError(fullMsg);
      alert(fullMsg);
      return;
    }

    if (isEditing && selectedPolicy) {
      const updatedData = {
        ...formData,
        employeeName: formData.employeeName.trim(),
        policyNumber: formData.policyNumber.trim(),
      };
      const res = await api.updateInsuranceResult(selectedPolicy.id, updatedData);
      if (!res.ok && !res.offline) {
        const msg = res.error || 'Failed to update policy in database.';
        setFormError(msg);
        alert(msg);
        return;
      }
      const savedPolicy = res.ok && res.data ? res.data : ({ ...selectedPolicy, ...updatedData } as InsurancePolicy);
      setPolicies((prev) => {
        const updated = prev.map((p) =>
          p.id === selectedPolicy.id ? savedPolicy : p
        );
        saveToStorage('prodesk_insurance', updated);
        window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_insurance' } }));
        return updated;
      });
    } else {
      const newPolicy: InsurancePolicy = {
        id: String(Date.now()),
        employeeId: String(Date.now()),
        employeeName: formData.employeeName.trim(),
        provider: formData.provider || 'Daman (National Health Insurance Company)',
        policyNumber: formData.policyNumber.trim(),
        planType: formData.planType || 'Basic / Essential Benefits Plan (EBP)',
        startDate: formData.startDate || new Date().toISOString().split('T')[0],
        endDate: formData.endDate || '2027-06-30',
        premium: Number(formData.premium) || 6000,
        members: Number(formData.members) || 1,
        status: (formData.status as any) || 'Active',
      };
      const res = await api.createInsuranceResult(newPolicy);
      if (!res.ok && !res.offline) {
        const msg = res.error || 'Failed to save insurance policy to database.';
        setFormError(msg);
        alert(msg);
        return;
      }
      const savedPolicy = res.ok && res.data ? res.data : newPolicy;
      const updated = [savedPolicy, ...policies];
      setPolicies(updated);
      saveToStorage('prodesk_insurance', updated);
      window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_insurance' } }));
    }

    setIsAddModalOpen(false);
  };

  const handleDelete = async () => {
    if (deleteTarget) {
      const res = await api.deleteInsuranceResult(deleteTarget.id);
      if (!res.ok && !res.offline && res.status !== 404) {
        alert(res.error || 'Failed to delete insurance policy from database.');
        return;
      }
      const updated = policies.filter((p) => p.id !== deleteTarget.id);
      setPolicies(updated);
      saveToStorage('prodesk_insurance', updated);
      window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_insurance' } }));
      setDeleteTarget(null);
    }
  };

  const columns = [
    {
      key: 'employeeName',
      label: 'Insured Employee',
      render: (val: string, row: InsurancePolicy) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Heart size={16} style={{ color: '#DC4444', flexShrink: 0 }} />
          <div>
            <div style={{ fontWeight: 600, color: '#172B4D' }}>{val}</div>
            <div style={{ fontSize: '11px', color: '#8993A4', fontFamily: 'monospace' }}>
              {row.policyNumber}
            </div>
          </div>
        </div>
      ),
    },
    { key: 'provider', label: 'Insurance Provider' },
    {
      key: 'planType',
      label: 'Coverage Tier',
      render: (val: string) => (
        <span
          style={{
            fontSize: '11px',
            padding: '2px 8px',
            borderRadius: '4px',
            backgroundColor: '#EFF6FF',
            color: '#2563EB',
            fontWeight: 500,
          }}
        >
          {val}
        </span>
      ),
    },
    {
      key: 'premium',
      label: 'Annual Premium',
      render: (val: number) => (
        <span style={{ fontWeight: 600, color: '#172B4D' }}>{formatCurrency(val)}</span>
      ),
    },
    {
      key: 'members',
      label: 'Covered Lives',
      render: (val: number) => <span>{val} member(s)</span>,
    },
    {
      key: 'endDate',
      label: 'Expiry Date',
      render: (val: string) => formatDate(val),
    },
    {
      key: 'status',
      label: 'Policy Status',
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
            Corporate Health Insurance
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
          title="Active Policies"
          value={activeCount}
          icon={<Heart size={18} />}
          color="blue"
        />
        <KPICard
          title="Total Covered Lives"
          value={totalMembers}
          icon={<Users size={18} />}
          color="green"
        />
        <KPICard
          title="Total Annual Premium"
          value={formatCurrency(totalPremium)}
          icon={<CreditCard size={18} />}
          color="amber"
        />
        <KPICard
          title="Compliance Status"
          value={complianceText}
          icon={complianceIcon}
          color={complianceColor}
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
        {insuranceTabs.map((tab) => {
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
                border: isSelected ? '1px solid #0284C7' : '1px solid transparent',
                backgroundColor: isSelected ? '#F0F9FF' : 'transparent',
                color: isSelected ? '#0369A1' : '#64748B',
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
                  backgroundColor: isSelected ? '#0284C7' : '#F1F5F9',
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

      {/* Policies DataTable */}
      <DataTable
        columns={columns}
        data={filteredPolicies}
        searchPlaceholder="Search policies by employee, provider, policy no..."
        searchFields={['employeeName', 'provider', 'policyNumber', 'planType']}
        onRowClick={handleOpenView}
      />

      {/* Add / Edit Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={isEditing ? 'Edit Health Insurance Record' : 'Register New Insurance Policy'}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSave}>
              {isEditing ? 'Save Changes' : 'Register Policy'}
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
            label="Insured Employee Name"
            required
            value={formData.employeeName || ''}
            onChange={(e) => setFormData({ ...formData, employeeName: e.target.value })}
            placeholder="e.g. Tariq Al Hashemi"
          />
          <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <SelectInput
              label="Insurance Underwriter / TPA"
              value={formData.provider || 'Daman (National Health Insurance Company)'}
              onChange={(e) => setFormData({ ...formData, provider: e.target.value })}
              options={[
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
              label="Policy / Certificate Number"
              required
              value={formData.policyNumber || ''}
              onChange={(e) => setFormData({ ...formData, policyNumber: e.target.value })}
              placeholder="e.g. DH-2026-9021"
            />
          </div>
          <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <SelectInput
              label="Coverage Tier"
              value={formData.planType || 'Basic / Essential Benefits Plan (EBP)'}
              onChange={(e) => setFormData({ ...formData, planType: e.target.value })}
              options={[
                { value: 'Basic / Essential Benefits Plan (EBP)', label: 'Basic / Essential Benefits Plan (EBP)' },
                { value: 'Silver / Enhanced', label: 'Silver / Enhanced' },
                { value: 'Gold / Executive', label: 'Gold / Executive' },
                { value: 'Platinum / VIP', label: 'Platinum / VIP' },
              ]}
            />
            <Input
              label="Covered Lives (Family/Dependents)"
              type="number"
              value={String(formData.members || 1)}
              onChange={(e) => setFormData({ ...formData, members: Number(e.target.value) })}
            />
          </div>
          <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="Effective Start Date"
              type="date"
              value={formData.startDate || ''}
              onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
            />
            <Input
              label="Policy Expiry Date"
              type="date"
              required
              value={formData.endDate || ''}
              onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
            />
          </div>
          <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="Annual Premium Cost (AED)"
              type="number"
              value={String(formData.premium || '')}
              onChange={(e) => setFormData({ ...formData, premium: Number(e.target.value) })}
              placeholder="8500"
            />
            <SelectInput
              label="Policy Status"
              value={formData.status || 'Active'}
              onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
              options={[
                { value: 'Active', label: 'Active' },
                { value: 'Expiring Soon', label: 'Expiring Soon' },
                { value: 'Pending', label: 'Pending Endorsement' },
                { value: 'Expired', label: 'Expired' },
              ]}
            />
          </div>
        </div>
      </Modal>

      {/* View Modal */}
      {selectedPolicy && (
        <Modal
          isOpen={isViewModalOpen}
          onClose={() => setIsViewModalOpen(false)}
          title={`Insurance Policy: ${selectedPolicy.policyNumber}`}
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
                  <StatusBadge status={selectedPolicy.status} size="md" />
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '11px', color: '#64748B', textTransform: 'uppercase' }}>Plan Tier</span>
                <div style={{ fontWeight: 600, color: '#172B4D' }}>{selectedPolicy.planType}</div>
              </div>
            </div>

            <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div>
                <span style={{ color: '#64748B' }}>Primary Insured:</span>
                <div style={{ fontWeight: 600, color: '#172B4D', marginTop: '2px' }}>
                  {selectedPolicy.employeeName}
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B' }}>Underwriter:</span>
                <div style={{ fontWeight: 600, color: '#172B4D', marginTop: '2px' }}>
                  {selectedPolicy.provider}
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B' }}>Annual Premium:</span>
                <div style={{ fontWeight: 600, color: '#172B4D', marginTop: '2px' }}>
                  {formatCurrency(selectedPolicy.premium)}
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B' }}>Insured Dependents:</span>
                <div style={{ fontWeight: 500, color: '#172B4D', marginTop: '2px' }}>
                  {selectedPolicy.members} covered individual(s)
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B' }}>Policy Duration:</span>
                <div style={{ fontWeight: 500, color: '#172B4D', marginTop: '2px' }}>
                  {formatDate(selectedPolicy.startDate)} — {formatDate(selectedPolicy.endDate)}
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
        title="Confirm Policy Deletion"
        message={`Are you sure you want to delete policy ${deleteTarget?.policyNumber} for ${deleteTarget?.employeeName}?`}
        confirmText="Delete Policy"
        variant="danger"
      />
    </div>
  );
};

export default InsurancePage;
