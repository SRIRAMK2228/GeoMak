import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  CreditCard,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Eye,
  Users,
  Search,
  ExternalLink,
  ShieldCheck,
  Building2,
} from 'lucide-react';
import { Employee, EmiratesIdRecord } from '../../types';
import DataTable from '../../components/ui/DataTable';
import StatusBadge from '../../components/ui/StatusBadge';
import { KPICard } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatDate, formatExpiryDuration, daysUntilExpiry } from '../../utils';
import { loadFromStorage, saveToStorage } from '../../utils/storage';
import { api } from '../../services/api';

// Synchronizes and filters only employees who have filed Emirates ID details
export const syncEmiratesIdFromEmployees = (employees: Employee[]): EmiratesIdRecord[] => {
  if (!Array.isArray(employees)) return [];

  return employees
    .filter((emp) => {
      // ONLY include employees who have confirmed Emirates ID details filed
      return Boolean(
        (emp.emiratesId && emp.emiratesId.trim()) ||
        (emp.emiratesIdExpiry && emp.emiratesIdExpiry.trim())
      );
    })
    .map((emp) => {
      const empId = String(emp.id || emp.employeeId);
      const employeeName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Employee';
      const expiryDate = emp.emiratesIdExpiry?.trim() || '';
      const issueDate = emp.emiratesIdIssueDate?.trim() || '';

      let status: EmiratesIdRecord['status'] = 'Active';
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
        emiratesId: emp.emiratesId?.trim() || 'Pending Entry',
        issueDate,
        expiryDate,
        status,
        avatar: emp.avatar,
        daysRemaining: days,
      };
    });
};

export const EmiratesIdPage: React.FC = () => {
  const [employees, setEmployees] = useState<Employee[]>(() =>
    loadFromStorage<Employee[]>('prodesk_employees', [])
  );
  const [activeTab, setActiveTab] = useState<'All' | 'Active' | 'Expiring Soon' | 'Expired'>('All');
  const [selectedRecord, setSelectedRecord] = useState<EmiratesIdRecord | null>(null);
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

  const allRecords = useMemo(() => syncEmiratesIdFromEmployees(employees), [employees]);

  const activeCount = allRecords.filter((r) => r.status === 'Active').length;
  const expiringCount = allRecords.filter((r) => r.status === 'Expiring Soon').length;
  const expiredCount = allRecords.filter((r) => r.status === 'Expired').length;

  const filteredRecords = useMemo(() => {
    if (activeTab === 'All') return allRecords;
    return allRecords.filter((r) => r.status === activeTab);
  }, [allRecords, activeTab]);

  const handleOpenView = (record: EmiratesIdRecord) => {
    setSelectedRecord(record);
    setIsViewModalOpen(true);
  };

  const columns = [
    {
      key: 'employeeName',
      label: 'Employee Name & ID',
      render: (val: string, row: EmiratesIdRecord) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              backgroundColor: '#0891B2',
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
      key: 'emiratesId',
      label: 'Emirates ID Number',
      render: (val: string) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <CreditCard size={15} style={{ color: '#0891B2', flexShrink: 0 }} />
          <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0F172A', letterSpacing: '0.5px' }}>
            {val}
          </span>
        </div>
      ),
    },
    {
      key: 'designation',
      label: 'Designation & Nationality',
      render: (val: string, row: EmiratesIdRecord) => (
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
      render: (_val: any, row: EmiratesIdRecord) => {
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
      label: 'ICP Status',
      render: (val: string) => <StatusBadge status={val} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (_val: any, row: EmiratesIdRecord) => (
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
              Emirates ID Tracking
            </h1>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                color: '#0891B2',
                backgroundColor: '#ECFEFF',
                border: '1px solid #CFFAFE',
                padding: '2px 8px',
                borderRadius: '12px',
              }}
            >
              ICP UAE Federal Identity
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
          title="Total Registered IDs"
          value={allRecords.length}
          icon={<CreditCard size={18} />}
          color="blue"
        />
        <KPICard
          title="Active & Valid Cards"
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
                border: isSelected ? '1px solid #0891B2' : '1px solid transparent',
                backgroundColor: isSelected ? '#ECFEFF' : 'transparent',
                color: isSelected ? '#0E7490' : '#64748B',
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
                  backgroundColor: isSelected ? '#0891B2' : '#F1F5F9',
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
        searchPlaceholder="Search by employee, Emirates ID number, department..."
        searchFields={['employeeName', 'emiratesId', 'department', 'designation', 'nationality']}
        onRowClick={handleOpenView}
      />

      {/* View Details Modal (Read-Only) */}
      {selectedRecord && (
        <Modal
          isOpen={isViewModalOpen}
          onClose={() => setIsViewModalOpen(false)}
          title={`Emirates ID Details: ${selectedRecord.employeeName}`}
          size="md"
          footer={
            <Button variant="secondary" onClick={() => setIsViewModalOpen(false)}>
              Close
            </Button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Visual UAE ID Card Header */}
            <div
              style={{
                background: 'linear-flex(135deg, #0F172A 0%, #1E293B 100%)',
                backgroundColor: '#0F172A',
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
                  <ShieldCheck size={18} style={{ color: '#38BDF8' }} />
                  <span style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', color: '#94A3B8' }}>
                    United Arab Emirates • Federal Identity
                  </span>
                </div>
                <StatusBadge status={selectedRecord.status} size="sm" />
              </div>

              <div style={{ fontSize: '12px', color: '#94A3B8', marginBottom: '2px' }}>ID Number / رقم الهوية</div>
              <div style={{ fontSize: '19px', fontFamily: 'monospace', fontWeight: 700, letterSpacing: '1px', color: '#38BDF8' }}>
                {selectedRecord.emiratesId}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '14px', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '10px' }}>
                <div>
                  <div style={{ fontSize: '11px', color: '#94A3B8' }}>Name / الاسم</div>
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>{selectedRecord.employeeName}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#94A3B8' }}>Expiry Date / تاريخ الانتهاء</div>
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>
                    {selectedRecord.expiryDate ? formatDate(selectedRecord.expiryDate) : 'Not specified'}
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
                <span style={{ color: '#64748B', fontSize: '11px', textTransform: 'uppercase' }}>Compliance Status</span>
                <div style={{ marginTop: '2px' }}>
                  <StatusBadge status={selectedRecord.status} />
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B', fontSize: '11px', textTransform: 'uppercase' }}>Validity Countdown</span>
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
              <Users size={16} style={{ color: '#0891B2', flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Employee Synchronization:</strong> Emirates ID records are automatically maintained through each employee's profile. To modify or renew these details, please update the employee directly in the Employees page.
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default EmiratesIdPage;
