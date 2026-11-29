import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Eye,
  Users,
  Search,
  ExternalLink,
  ShieldCheck,
  FileText,
} from 'lucide-react';
import { Employee, LabourCardRecord } from '../../types';
import DataTable from '../../components/ui/DataTable';
import StatusBadge from '../../components/ui/StatusBadge';
import { KPICard } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatDate, formatExpiryDuration, daysUntilExpiry } from '../../utils';
import { loadFromStorage, saveToStorage } from '../../utils/storage';
import { api } from '../../services/api';

// Synchronizes and filters only employees who have filed Labour Card / MOHRE details
export const syncLabourCardsFromEmployees = (employees: Employee[]): LabourCardRecord[] => {
  if (!Array.isArray(employees)) return [];

  return employees
    .filter((emp) => {
      // ONLY include employees who have confirmed Labour Card details filed
      return Boolean(
        (emp.labourCardNumber && emp.labourCardNumber.trim()) ||
        (emp.labourCardPersonalNumber && emp.labourCardPersonalNumber.trim()) ||
        (emp.labourCardExpiry && emp.labourCardExpiry.trim())
      );
    })
    .map((emp) => {
      const empId = String(emp.id || emp.employeeId);
      const employeeName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Employee';
      const expiryDate = emp.labourCardExpiry?.trim() || '';
      const issueDate = emp.labourCardIssueDate?.trim() || '';

      let status: LabourCardRecord['status'] = 'Active';
      let days = 999;
      if (expiryDate) {
        days = daysUntilExpiry(expiryDate);
        if (days < 0) status = 'Expired';
        else if (days <= 60) status = 'Expiring Soon';
        else status = 'Active';
      }

      return {
        id: empId,
        employeeId: emp.employeeId || empId,
        employeeName,
        department: emp.department || 'General',
        designation: emp.designation || 'Staff',
        nationality: emp.nationality || 'UAE',
        cardNumber: emp.labourCardNumber?.trim() || 'Pending Entry',
        personalNumber: emp.labourCardPersonalNumber?.trim() || '—',
        issueDate,
        expiryDate,
        status,
        avatar: emp.avatar,
        daysRemaining: days,
      };
    });
};

export const LabourCardPage: React.FC = () => {
  const [employees, setEmployees] = useState<Employee[]>(() =>
    loadFromStorage<Employee[]>('prodesk_employees', [])
  );
  const [activeTab, setActiveTab] = useState<'All' | 'Active' | 'Expiring Soon' | 'Expired'>('All');
  const [selectedRecord, setSelectedRecord] = useState<LabourCardRecord | null>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    api.getEmployees().then((data) => {
      if (mounted && data && Array.isArray(data)) {
        setEmployees(data);
        saveToStorage('prodesk_employees', data);
      }
    });
    const handleSync = () => {
      if (mounted) {
        setEmployees(loadFromStorage<Employee[]>('prodesk_employees', []));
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

  const allRecords = useMemo(() => syncLabourCardsFromEmployees(employees), [employees]);

  const activeCount = allRecords.filter((r) => r.status === 'Active').length;
  const expiringCount = allRecords.filter((r) => r.status === 'Expiring Soon').length;
  const expiredCount = allRecords.filter((r) => r.status === 'Expired').length;

  const filteredRecords = useMemo(() => {
    if (activeTab === 'All') return allRecords;
    return allRecords.filter((r) => r.status === activeTab);
  }, [allRecords, activeTab]);

  const handleOpenView = (record: LabourCardRecord) => {
    setSelectedRecord(record);
    setIsViewModalOpen(true);
  };

  const columns = [
    {
      key: 'employeeName',
      label: 'Employee Name & ID',
      render: (val: string, row: LabourCardRecord) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              backgroundColor: '#EA580C',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: '13px',
              flexShrink: 0,
            }}
          >
            {val
              .split(' ')
              .map((n) => n[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div>
            <div style={{ fontWeight: 600, color: '#172B4D' }}>{val}</div>
            <div style={{ fontSize: '11px', color: '#64748B', fontFamily: 'monospace' }}>
              {row.employeeId} • {row.department}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'cardNumber',
      label: 'Labour Card Number',
      render: (val: string) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Briefcase size={15} style={{ color: '#EA580C', flexShrink: 0 }} />
          <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0F172A', letterSpacing: '0.5px' }}>
            {val}
          </span>
        </div>
      ),
    },
    {
      key: 'personalNumber',
      label: 'MOHRE Personal No',
      render: (val: string) => (
        <span style={{ fontFamily: 'monospace', fontWeight: 500, color: '#334155' }}>
          {val || '—'}
        </span>
      ),
    },
    {
      key: 'designation',
      label: 'Designation & Nationality',
      render: (val: string, row: LabourCardRecord) => (
        <div>
          <div style={{ fontWeight: 500, color: '#172B4D' }}>{val}</div>
          <div style={{ fontSize: '11px', color: '#64748B' }}>{row.nationality}</div>
        </div>
      ),
    },
    {
      key: 'issueDate',
      label: 'Issue Date',
      render: (val: string) => (
        <span style={{ color: val ? '#334155' : '#94A3B8' }}>
          {val ? formatDate(val) : '—'}
        </span>
      ),
    },
    {
      key: 'expiryDate',
      label: 'Expiry Date',
      render: (val: string) => (
        <span style={{ fontWeight: 600, color: '#172B4D' }}>
          {val ? formatDate(val) : '—'}
        </span>
      ),
    },
    {
      key: 'daysRemaining',
      label: 'Validity Duration',
      render: (_val: any, row: LabourCardRecord) => {
        if (!row.expiryDate) return <span style={{ color: '#94A3B8' }}>—</span>;
        return (
          <span
            style={{
              fontSize: '12px',
              color:
                row.status === 'Expired'
                  ? '#DC2626'
                  : row.status === 'Expiring Soon'
                  ? '#EA580C'
                  : '#16A34A',
              fontWeight: 500,
            }}
          >
            {formatExpiryDuration(row.expiryDate)}
          </span>
        );
      },
    },
    {
      key: 'status',
      label: 'MOHRE Status',
      render: (val: string) => <StatusBadge status={val} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (_val: any, row: LabourCardRecord) => (
        <Button
          size="sm"
          variant="secondary"
          icon={<Eye size={14} />}
          onClick={(e) => {
            e.stopPropagation();
            handleOpenView(row);
          }}
        >
          View
        </Button>
      ),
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1 style={{ fontSize: '24px', fontWeight: 700, color: '#172B4D', margin: 0 }}>
              Labour Cards & MOHRE Work Permits
            </h1>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                color: '#EA580C',
                backgroundColor: '#FFF7ED',
                border: '1px solid #FFEDD5',
                padding: '2px 8px',
                borderRadius: '12px',
              }}
            >
              MOHRE Electronic Work Permit
            </span>
          </div>
        </div>

        <Link to="/employees" style={{ textDecoration: 'none' }}>
          <Button variant="secondary" icon={<Users size={16} />}>
            Manage in Employees
          </Button>
        </Link>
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
          title="Total Work Permits"
          value={allRecords.length}
          icon={<Briefcase size={18} />}
          color="blue"
        />
        <KPICard
          title="Active Valid Permits"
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
          title="Expired & Past Due"
          value={expiredCount}
          icon={<AlertTriangle size={18} />}
          color="red"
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
        {(['All', 'Active', 'Expiring Soon', 'Expired'] as const).map((tab) => {
          const isSelected = activeTab === tab;
          const count =
            tab === 'All'
              ? allRecords.length
              : tab === 'Active'
              ? activeCount
              : tab === 'Expiring Soon'
              ? expiringCount
              : expiredCount;

          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                borderRadius: '6px',
                fontSize: '13px',
                fontWeight: isSelected ? 600 : 500,
                border: isSelected ? '1px solid #EA580C' : '1px solid transparent',
                backgroundColor: isSelected ? '#FFF7ED' : 'transparent',
                color: isSelected ? '#C2410C' : '#64748B',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <span>{tab}</span>
              <span
                style={{
                  fontSize: '11px',
                  padding: '1px 6px',
                  borderRadius: '10px',
                  backgroundColor: isSelected ? '#EA580C' : '#F1F5F9',
                  color: isSelected ? '#FFFFFF' : '#64748B',
                  fontWeight: 600,
                }}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* DataTable */}
      <DataTable
        columns={columns}
        data={filteredRecords}
        emptyMessage="No records found"
        searchPlaceholder="Search by employee, labour card number, personal number, department..."
        searchFields={['employeeName', 'cardNumber', 'personalNumber', 'department', 'designation', 'nationality']}
        onRowClick={handleOpenView}
      />

      {/* View Details Modal (Read-Only) */}
      {selectedRecord && (
        <Modal
          isOpen={isViewModalOpen}
          onClose={() => setIsViewModalOpen(false)}
          title={`Labour Card Details: ${selectedRecord.employeeName}`}
          size="md"
          footer={
            <Button variant="secondary" onClick={() => setIsViewModalOpen(false)}>
              Close
            </Button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Visual MOHRE Card Header */}
            <div
              style={{
                backgroundColor: '#1E293B',
                color: '#FFFFFF',
                borderRadius: '8px',
                padding: '16px',
                border: '1px solid #334155',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Briefcase size={18} style={{ color: '#FB923C' }} />
                  <span style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', color: '#94A3B8' }}>
                    UAE MOHRE • Electronic Labour Card
                  </span>
                </div>
                <StatusBadge status={selectedRecord.status} size="sm" />
              </div>

              <div style={{ fontSize: '12px', color: '#94A3B8', marginBottom: '2px' }}>Labour Card Number / رقم بطاقة العمل</div>
              <div style={{ fontSize: '19px', fontFamily: 'monospace', fontWeight: 700, letterSpacing: '1px', color: '#FB923C' }}>
                {selectedRecord.cardNumber}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '14px', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '10px' }}>
                <div>
                  <div style={{ fontSize: '11px', color: '#94A3B8' }}>Employee Name / اسم الموظف</div>
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>{selectedRecord.employeeName}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#94A3B8' }}>MOHRE Personal No / الرقم الشخصي</div>
                  <div style={{ fontSize: '13px', fontWeight: 600, fontFamily: 'monospace' }}>
                    {selectedRecord.personalNumber || '—'}
                  </div>
                </div>
              </div>
            </div>

            {/* Detailed Metadata Grid */}
            <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 20px', fontSize: '13px' }}>
              <div>
                <span style={{ color: '#64748B', fontSize: '11px', textTransform: 'uppercase' }}>Employee ID</span>
                <div style={{ fontWeight: 600, color: '#172B4D', marginTop: '2px', fontFamily: 'monospace' }}>
                  {selectedRecord.employeeId}
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B', fontSize: '11px', textTransform: 'uppercase' }}>Department</span>
                <div style={{ fontWeight: 600, color: '#172B4D', marginTop: '2px' }}>
                  {selectedRecord.department}
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B', fontSize: '11px', textTransform: 'uppercase' }}>Designation</span>
                <div style={{ fontWeight: 600, color: '#172B4D', marginTop: '2px' }}>
                  {selectedRecord.designation}
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B', fontSize: '11px', textTransform: 'uppercase' }}>Nationality</span>
                <div style={{ fontWeight: 600, color: '#172B4D', marginTop: '2px' }}>
                  {selectedRecord.nationality}
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B', fontSize: '11px', textTransform: 'uppercase' }}>Issue Date</span>
                <div style={{ fontWeight: 500, color: '#172B4D', marginTop: '2px' }}>
                  {selectedRecord.issueDate ? formatDate(selectedRecord.issueDate) : 'Not recorded'}
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B', fontSize: '11px', textTransform: 'uppercase' }}>Expiry Date</span>
                <div style={{ fontWeight: 600, color: '#172B4D', marginTop: '2px' }}>
                  {selectedRecord.expiryDate ? formatDate(selectedRecord.expiryDate) : 'Not recorded'}
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B', fontSize: '11px', textTransform: 'uppercase' }}>MOHRE Status</span>
                <div style={{ marginTop: '2px' }}>
                  <StatusBadge status={selectedRecord.status} />
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B', fontSize: '11px', textTransform: 'uppercase' }}>Validity Duration</span>
                <div
                  style={{
                    fontWeight: 600,
                    color:
                      selectedRecord.status === 'Expired'
                        ? '#DC2626'
                        : selectedRecord.status === 'Expiring Soon'
                        ? '#EA580C'
                        : '#16A34A',
                    marginTop: '2px',
                  }}
                >
                  {selectedRecord.expiryDate ? formatExpiryDuration(selectedRecord.expiryDate) : '—'}
                </div>
              </div>
            </div>

            {/* Read-only Synchronization Notice */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                padding: '12px',
                backgroundColor: '#F8FAFC',
                border: '1px solid #E2E8F0',
                borderRadius: '6px',
                fontSize: '12px',
                color: '#475569',
              }}
            >
              <Users size={16} style={{ color: '#EA580C', flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Employee Synchronization:</strong> Labour Card and MOHRE work permit records are automatically maintained through each employee's profile. To modify or renew these details, please update the employee directly in the Employees page.
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default LabourCardPage;
