import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  FileText,
  Clock,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  ArrowRight,
  Bell,
  AlertCircle,
  CheckSquare,
} from 'lucide-react';
import { KPICard, Card } from '../../components/ui/Card';
import StatusBadge from '../../components/ui/StatusBadge';
import Button from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatDate, daysUntilExpiry, formatExpiryDuration } from '../../utils';
import { loadFromStorage, saveToStorage } from '../../utils/storage';
import { Employee, Document, Task } from '../../types';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { getTaskStatus } from '../tasks/TasksPage';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();

  const [employeesList, setEmployeesList] = useState<Employee[]>(() =>
    loadFromStorage<Employee[]>('prodesk_employees', [])
  );
  const [documentsList, setDocumentsList] = useState<Document[]>(() =>
    loadFromStorage<Document[]>('prodesk_documents', [])
  );
  const [tasksList, setTasksList] = useState<Task[]>(() =>
    loadFromStorage<Task[]>('prodesk_tasks', [])
  );

  // Login notification popup state (triggered on every login or initial session visit)
  const [isLoginPopupOpen, setIsLoginPopupOpen] = useState<boolean>(() => {
    const justLoggedIn = sessionStorage.getItem('show_login_popup') === 'true';
    const alreadyShown = sessionStorage.getItem('dashboard_popup_shown') === 'true';
    return justLoggedIn || !alreadyShown;
  });
  const [activePopupTab, setActivePopupTab] = useState<'all' | 'expiries' | 'tasks'>('all');
  const [loginToast, setLoginToast] = useState<string | null>(() => {
    try {
      const msg = sessionStorage.getItem('show_login_toast');
      if (msg) {
        sessionStorage.removeItem('show_login_toast');
        return msg;
      }
    } catch {}
    return null;
  });

  useEffect(() => {
    if (loginToast) {
      const timer = setTimeout(() => setLoginToast(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [loginToast]);

  const handleCloseLoginPopup = () => {
    setIsLoginPopupOpen(false);
    sessionStorage.removeItem('show_login_popup');
    sessionStorage.setItem('dashboard_popup_shown', 'true');
  };

  useEffect(() => {
    let mounted = true;
    api.getEmployees().then((data) => {
      if (mounted && data !== null && Array.isArray(data)) {
        setEmployeesList(data);
        saveToStorage('prodesk_employees', data);
      }
    });
    api.getDocuments().then((data) => {
      if (mounted && data !== null && Array.isArray(data)) {
        setDocumentsList(data);
        saveToStorage('prodesk_documents', data);
      }
    });
    api.getTasks().then((data) => {
      if (mounted && data !== null && Array.isArray(data)) {
        setTasksList(data);
        saveToStorage('prodesk_tasks', data);
      }
    });
    api.getVisas().then((data) => {
      if (mounted && data !== null && Array.isArray(data)) {
        saveToStorage('prodesk_visas', data);
      }
    });
    api.getInsurance().then((data) => {
      if (mounted && data !== null && Array.isArray(data)) {
        saveToStorage('prodesk_insurance', data);
      }
    });
    api.getLicenses().then((data) => {
      if (mounted && data !== null && Array.isArray(data)) {
        saveToStorage('prodesk_licenses', data);
      }
    });

    const handleSync = () => {
      if (mounted) {
        setEmployeesList(loadFromStorage<Employee[]>('prodesk_employees', []));
        setDocumentsList(loadFromStorage<Document[]>('prodesk_documents', []));
        setTasksList(loadFromStorage<Task[]>('prodesk_tasks', []));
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

  // Build upcoming expiries from real documents & employee records
  const allDocExpiries: {
    id: string;
    document: string;
    holder: string;
    expiryDate: string;
    daysLeft: number;
    type: string;
  }[] = [];

  // Expiries from documentsList
  documentsList.forEach((doc) => {
    if (doc.expiryDate) {
      allDocExpiries.push({
        id: `doc-${doc.id}`,
        document: doc.title || 'Document',
        holder: doc.relatedTo || 'Company',
        expiryDate: doc.expiryDate,
        daysLeft: daysUntilExpiry(doc.expiryDate),
        type: doc.type || 'Document',
      });
    }
  });

  // Expiries from employeesList
  employeesList.forEach((emp) => {
    const name = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Employee';
    if (emp.passportExpiry) {
      allDocExpiries.push({
        id: `emp-pass-${emp.id}`,
        document: `Passport (${emp.passportNumber || 'N/A'})`,
        holder: name,
        expiryDate: emp.passportExpiry,
        daysLeft: daysUntilExpiry(emp.passportExpiry),
        type: 'Passport',
      });
    }
    if (emp.visaExpiry) {
      allDocExpiries.push({
        id: `emp-visa-${emp.id}`,
        document: `UAE Visa (${emp.visaNumber || 'N/A'})`,
        holder: name,
        expiryDate: emp.visaExpiry,
        daysLeft: daysUntilExpiry(emp.visaExpiry),
        type: 'Visa',
      });
    }
    if (emp.emiratesIdExpiry) {
      allDocExpiries.push({
        id: `emp-eid-${emp.id}`,
        document: `Emirates ID (${emp.emiratesId || 'N/A'})`,
        holder: name,
        expiryDate: emp.emiratesIdExpiry,
        daysLeft: daysUntilExpiry(emp.emiratesIdExpiry),
        type: 'Emirates ID',
      });
    }
    if (emp.labourCardExpiry) {
      allDocExpiries.push({
        id: `emp-lc-${emp.id}`,
        document: `Labour Card (${emp.labourCardNumber || 'N/A'})`,
        holder: name,
        expiryDate: emp.labourCardExpiry,
        daysLeft: daysUntilExpiry(emp.labourCardExpiry),
        type: 'Labour Card',
      });
    }
    if (emp.tradeLicenseExpiry) {
      allDocExpiries.push({
        id: `emp-tl-${emp.id}`,
        document: `Trade License (${emp.tradeLicenseName || emp.tradeLicenseNumber || 'N/A'})`,
        holder: name,
        expiryDate: emp.tradeLicenseExpiry,
        daysLeft: daysUntilExpiry(emp.tradeLicenseExpiry),
        type: 'Trade License',
      });
    }
    if (emp.healthInsuranceEndDate) {
      allDocExpiries.push({
        id: `emp-hi-${emp.id}`,
        document: `Health Insurance (${emp.healthInsuranceProvider || 'N/A'})`,
        holder: name,
        expiryDate: emp.healthInsuranceEndDate,
        daysLeft: daysUntilExpiry(emp.healthInsuranceEndDate),
        type: 'Health Insurance',
      });
    }
    if (emp.tenancyEndDate) {
      allDocExpiries.push({
        id: `emp-tc-${emp.id}`,
        document: `Tenancy Contract (${emp.tenancyContractNumber || 'N/A'})`,
        holder: name,
        expiryDate: emp.tenancyEndDate,
        daysLeft: daysUntilExpiry(emp.tenancyEndDate),
        type: 'Tenancy Contract',
      });
    }
    if (emp.vehicleRegistrationExpiry) {
      allDocExpiries.push({
        id: `emp-vr-${emp.id}`,
        document: `Vehicle Fleet (${emp.vehiclePlateNumber || 'N/A'})`,
        holder: name,
        expiryDate: emp.vehicleRegistrationExpiry,
        daysLeft: daysUntilExpiry(emp.vehicleRegistrationExpiry),
        type: 'Vehicle Registration',
      });
    }
  });

  // Deduplicate allDocExpiries so no document is counted or shown multiple times
  const uniqueDocExpiries = useMemo(() => {
    const list: typeof allDocExpiries = [];
    const seen = new Set<string>();

    allDocExpiries.forEach((d) => {
      const key = `${(d.type || '').toLowerCase()}::${(d.holder || '').trim().toLowerCase()}::${d.expiryDate || ''}`;
      if (seen.has(key)) return;
      seen.add(key);
      list.push(d);
    });

    return list;
  }, [allDocExpiries]);

  const totalEmployees = employeesList.length;
  const activeDocuments = uniqueDocExpiries.filter((d) => d.daysLeft >= 0).length;
  const upcomingUnder30Count = uniqueDocExpiries.filter((d) => d.daysLeft >= 0 && d.daysLeft <= 30).length;
  const upcoming30To90Count = uniqueDocExpiries.filter((d) => d.daysLeft > 30 && d.daysLeft <= 90).length;
  const overdueDocumentsCount = uniqueDocExpiries.filter((d) => d.daysLeft < 0).length;
  const inProgressTasksCount = tasksList.filter((t) => getTaskStatus(t) === 'In Progress').length;
  const upcomingTasksCount = tasksList.filter((t) => getTaskStatus(t) === 'Upcoming').length;
  const overdueTasksCount = tasksList.filter((t) => getTaskStatus(t) === 'Overdue').length;
  const pendingTasksCount = inProgressTasksCount + upcomingTasksCount + overdueTasksCount;

  const upcomingExpiries = uniqueDocExpiries
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 8);

  // 30 Days Upcoming Document Expiries (including overdue <= 0 and expiring in <= 30 days)
  const thirtyDaysExpiries = useMemo(() => {
    return uniqueDocExpiries
      .filter((d) => d.daysLeft <= 30)
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [uniqueDocExpiries]);

  // Active / Pending Office Tasks (In Progress, Upcoming, Overdue)
  const pendingTasks = useMemo(() => {
    return tasksList
      .filter((t) => getTaskStatus(t) !== 'Completed')
      .map((t) => ({ ...t, status: getTaskStatus(t) }))
      .sort((a, b) => {
        const priorityOrder: Record<string, number> = { Urgent: 0, High: 1, Medium: 2, Low: 3 };
        const pA = a.priority || 'Low';
        const pB = b.priority || 'Low';
        return (priorityOrder[pA] ?? 4) - (priorityOrder[pB] ?? 4);
      });
  }, [tasksList]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {loginToast && (
        <div
          style={{
            position: 'fixed',
            top: '68px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1200,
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
          <span>{loginToast}</span>
        </div>
      )}

      {/* Page Title & Context Header */}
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
          <h1
            style={{
              fontSize: '24px',
              fontWeight: 700,
              color: '#172B4D',
              margin: '0 0 4px 0',
              lineHeight: 1.2,
            }}
          >
            Administration Dashboard
          </h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Button
            variant="secondary"
            size="md"
            onClick={() => setIsLoginPopupOpen(true)}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Bell size={15} style={{ color: thirtyDaysExpiries.length > 0 ? '#DC2626' : '#2563EB' }} />
            <span>Alerts ({thirtyDaysExpiries.length + pendingTasks.length})</span>
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => navigate('/calendar')}
          >
            Expiry Calendar
          </Button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '14px',
        }}
      >
        <KPICard
          title="Total Employees"
          value={totalEmployees}
          icon={<Users size={20} />}
          color="blue"
          onClick={() => navigate('/employees')}
        />
        <KPICard
          title="Active Documents"
          value={activeDocuments}
          icon={<FileText size={20} />}
          color="blue"
          onClick={() => navigate('/calendar')}
        />
        <KPICard
          title="Upcoming Expiries (< 30d)"
          value={upcomingUnder30Count}
          icon={<Clock size={20} />}
          color="amber"
          onClick={() => navigate('/calendar')}
        />
        <KPICard
          title="Upcoming Expiries (30-90d)"
          value={upcoming30To90Count}
          icon={<Clock size={20} />}
          color="amber"
          onClick={() => navigate('/calendar')}
        />
        <KPICard
          title="Overdue Documents"
          value={overdueDocumentsCount}
          icon={<AlertTriangle size={20} />}
          color="red"
          onClick={() => navigate('/calendar')}
        />
        <KPICard
          title="Pending Tasks"
          value={pendingTasksCount}
          icon={<CheckSquare size={20} />}
          color="amber"
          onClick={() => navigate('/tasks')}
        />
        <KPICard
          title="Upcoming Tasks"
          value={upcomingTasksCount}
          icon={<CheckCircle2 size={20} />}
          color="blue"
          onClick={() => navigate('/tasks')}
        />
      </div>

      {/* Main Two-Column Section: Expiries Table + Pending Tasks */}
      <div
        className="dashboard-main-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 460px), 1fr))',
          gap: '20px',
        }}
      >
        {/* Left: Upcoming Expiries Table */}
        <Card
          title="Upcoming Document Expiries"
          subtitle="Passports, visa records, licenses & contracts expiring soon"
          headerAction={
            <Link
              to="/calendar"
              style={{
                fontSize: '13px',
                fontWeight: 600,
                color: '#2563EB',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              View Calendar <ArrowRight size={13} />
            </Link>
          }
          padding="none"
        >
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                  <th style={{ padding: '10px 16px', fontSize: '11px', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>
                    Document
                  </th>
                  <th style={{ padding: '10px 16px', fontSize: '11px', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>
                    Holder / Entity
                  </th>
                  <th style={{ padding: '10px 16px', fontSize: '11px', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>
                    Type
                  </th>
                  <th style={{ padding: '10px 16px', fontSize: '11px', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>
                    Expiry Date
                  </th>
                  <th style={{ padding: '10px 16px', fontSize: '11px', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>
                    Days Left
                  </th>
                </tr>
              </thead>
              <tbody>
                {upcomingExpiries.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      style={{
                        padding: '36px 16px',
                        textAlign: 'center',
                        color: '#64748B',
                        fontSize: '13px',
                      }}
                    >
                      No upcoming document expiries. Documents added will appear here.
                    </td>
                  </tr>
                ) : (
                  upcomingExpiries.map((item) => (
                    <tr
                      key={item.id}
                      style={{
                        borderBottom: '1px solid #E2E8F0',
                        height: '42px',
                        transition: 'background-color 100ms ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F8FAFC')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                    >
                      <td style={{ padding: '8px 16px', fontSize: '13px', fontWeight: 600, color: '#172B4D' }}>
                        {item.document}
                      </td>
                      <td style={{ padding: '8px 16px', fontSize: '13px', color: '#64748B' }}>
                        {item.holder}
                      </td>
                      <td style={{ padding: '8px 16px', fontSize: '13px' }}>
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
                          {item.type}
                        </span>
                      </td>
                      <td style={{ padding: '8px 16px', fontSize: '13px', color: '#172B4D' }}>
                        {formatDate(item.expiryDate)}
                      </td>
                      <td style={{ padding: '8px 16px', fontSize: '13px', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            padding: '3px 8px',
                            borderRadius: '10px',
                            display: 'inline-block',
                            backgroundColor:
                              item.daysLeft < 0
                                ? '#FEF2F2'
                                : item.daysLeft <= 30
                                ? '#FEF2F2'
                                : item.daysLeft <= 90
                                ? '#FFFBEB'
                                : '#F0FDF4',
                            color:
                              item.daysLeft < 0
                                ? '#DC2626'
                                : item.daysLeft <= 30
                                ? '#DC2626'
                                : item.daysLeft <= 90
                                ? '#D97706'
                                : '#16A34A',
                          }}
                        >
                          {formatExpiryDuration(item.expiryDate, item.daysLeft)}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Right: Pending Office Tasks */}
        <Card
          title="Pending Tasks"
          subtitle="High priority administrative assignments"
          headerAction={
            <Link
              to="/tasks"
              style={{
                fontSize: '13px',
                fontWeight: 600,
                color: '#2563EB',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              View All <ArrowRight size={13} />
            </Link>
          }
          padding="none"
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {tasksList.length === 0 ? (
              <div
                style={{
                  padding: '36px 16px',
                  textAlign: 'center',
                  color: '#64748B',
                  fontSize: '13px',
                }}
              >
                No pending tasks or renewals recorded. Create tasks in the Tasks module.
              </div>
            ) : (
              tasksList.slice(0, 5).map((task) => (
                <div
                  key={task.id}
                  style={{
                    padding: '12px 16px',
                    borderBottom: '1px solid #E2E8F0',
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: '12px',
                    transition: 'background-color 100ms ease',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F8FAFC')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        fontSize: '13px',
                        fontWeight: 600,
                        color: '#172B4D',
                        marginBottom: '3px',
                      }}
                    >
                      {task.title}
                    </div>
                    <div
                      style={{
                        fontSize: '12px',
                        color: '#64748B',
                        marginBottom: '6px',
                        lineHeight: 1.4,
                      }}
                    >
                      {task.description}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11px', color: '#8993A4' }}>
                      <span>Due: <strong style={{ color: '#475569' }}>{formatDate(task.dueDate)}</strong></span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
                    <StatusBadge status={task.status} size="sm" />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* ============================================================ */}
      {/* LOGIN POPUP NOTIFICATION: 30-DAY EXPIRIES & PENDING TASKS   */}
      {/* ============================================================ */}
      <Modal
        isOpen={isLoginPopupOpen}
        onClose={handleCloseLoginPopup}
        title={
          <span>
            <span className="hide-on-mobile">🔔 Login Notification — Compliance & Task Alerts</span>
            <span className="hide-on-desktop">🔔 Compliance & Task Alerts</span>
          </span>
        }
        size="lg"
        footer={
          <div className="login-popup-footer" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', width: '100%' }}>
            <div className="login-popup-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  handleCloseLoginPopup();
                  navigate('/calendar');
                }}
              >
                Open Expiry Calendar
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  handleCloseLoginPopup();
                  navigate('/tasks');
                }}
              >
                Go to Tasks
              </Button>
            </div>
            <Button variant="primary" size="sm" onClick={handleCloseLoginPopup} className="login-popup-ack-btn">
              Acknowledge & Close
            </Button>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Welcome Alert Summary Banner */}
          <div
            className="login-popup-banner"
            style={{
              padding: '12px 14px',
              borderRadius: '8px',
              backgroundColor: thirtyDaysExpiries.length > 0 ? '#FEF2F2' : '#F0FDF4',
              border: `1px solid ${thirtyDaysExpiries.length > 0 ? '#FECACA' : '#BBF7D0'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: '1 1 200px' }}>
              <AlertCircle
                size={22}
                style={{
                  color: thirtyDaysExpiries.length > 0 ? '#DC2626' : '#16A34A',
                  flexShrink: 0,
                }}
              />
              <div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#172B4D', lineHeight: 1.3 }}>
                  {thirtyDaysExpiries.length > 0
                    ? `${thirtyDaysExpiries.length} document(s) expiring within 30 days or overdue!`
                    : 'All documents are currently valid (>30 days).'}
                </div>
                <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                  You have {pendingTasks.length} pending task(s) requiring attention.
                </div>
              </div>
            </div>

            {/* Segmented Filter Pills */}
            <div
              className="login-popup-pills"
              style={{
                display: 'flex',
                gap: '3px',
                backgroundColor: '#FFFFFF',
                padding: '3px',
                borderRadius: '6px',
                border: '1px solid #E2E8F0',
              }}
            >
              <button
                type="button"
                onClick={() => setActivePopupTab('all')}
                style={{
                  padding: '5px 10px',
                  borderRadius: '4px',
                  border: 'none',
                  backgroundColor: activePopupTab === 'all' ? '#2563EB' : 'transparent',
                  color: activePopupTab === 'all' ? '#FFFFFF' : '#475569',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 120ms ease',
                }}
              >
                All ({thirtyDaysExpiries.length + pendingTasks.length})
              </button>
              <button
                type="button"
                onClick={() => setActivePopupTab('expiries')}
                style={{
                  padding: '5px 10px',
                  borderRadius: '4px',
                  border: 'none',
                  backgroundColor: activePopupTab === 'expiries' ? '#2563EB' : 'transparent',
                  color: activePopupTab === 'expiries' ? '#FFFFFF' : '#475569',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 120ms ease',
                }}
              >
                Expiries ({thirtyDaysExpiries.length})
              </button>
              <button
                type="button"
                onClick={() => setActivePopupTab('tasks')}
                style={{
                  padding: '5px 10px',
                  borderRadius: '4px',
                  border: 'none',
                  backgroundColor: activePopupTab === 'tasks' ? '#2563EB' : 'transparent',
                  color: activePopupTab === 'tasks' ? '#FFFFFF' : '#475569',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 120ms ease',
                }}
              >
                Tasks ({pendingTasks.length})
              </button>
            </div>
          </div>

          {/* SECTION 1: 30-Day Upcoming Document Expiries */}
          {(activePopupTab === 'all' || activePopupTab === 'expiries') && (
            <div style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '4px',
                  marginBottom: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Clock size={15} style={{ color: '#D97706', flexShrink: 0 }} />
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#172B4D' }}>
                    30-Day Upcoming Document Expiries ({thirtyDaysExpiries.length})
                  </span>
                </div>
                <span style={{ fontSize: '11px', color: '#64748B' }}>
                  Expires within 30 days or overdue
                </span>
              </div>

              {thirtyDaysExpiries.length === 0 ? (
                <div
                  style={{
                    padding: '16px',
                    backgroundColor: '#F8FAFC',
                    borderRadius: '6px',
                    border: '1px solid #E2E8F0',
                    textAlign: 'center',
                    fontSize: '12px',
                    color: '#64748B',
                  }}
                >
                  ✅ No documents expiring within 30 days.
                </div>
              ) : (
                <>
                  {/* Mobile Card List View (Phones & Small Tablets <= 640px) */}
                  <div
                    className="hide-on-desktop"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      maxHeight: activePopupTab === 'expiries' ? '340px' : '220px',
                      overflowY: 'auto',
                      WebkitOverflowScrolling: 'touch',
                      width: '100%',
                      boxSizing: 'border-box',
                    }}
                  >
                    {thirtyDaysExpiries.map((item) => {
                      const isExpired = item.daysLeft < 0;
                      const isCritical = item.daysLeft <= 7;
                      return (
                        <div
                          key={item.id}
                          style={{
                            padding: '10px 12px',
                            backgroundColor: '#FFFFFF',
                            border: `1px solid ${isExpired || isCritical ? '#FECACA' : '#E2E8F0'}`,
                            borderRadius: '6px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '6px',
                            boxSizing: 'border-box',
                            width: '100%',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                            <div style={{ fontSize: '13px', fontWeight: 600, color: '#172B4D', lineHeight: 1.2 }}>
                              {item.document}
                            </div>
                            <span
                              style={{
                                fontSize: '10px',
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: '10px',
                                backgroundColor: isExpired || isCritical ? '#FEF2F2' : '#FFFBEB',
                                color: isExpired || isCritical ? '#DC2626' : '#D97706',
                                whiteSpace: 'nowrap',
                                flexShrink: 0,
                              }}
                            >
                              {formatExpiryDuration(item.expiryDate, item.daysLeft)}
                            </span>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', color: '#64748B', flexWrap: 'wrap', gap: '4px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span>{item.holder}</span>
                              <span style={{ padding: '1px 5px', borderRadius: '4px', backgroundColor: '#F1F5F9', color: '#475569', fontSize: '10px' }}>
                                {item.type}
                              </span>
                            </div>
                            <div style={{ fontFamily: 'monospace', color: '#172B4D', fontWeight: 500 }}>
                              {formatDate(item.expiryDate)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Table View (Desktop & Laptops > 640px) */}
                  <div
                    className="hide-on-mobile touch-scroll"
                    style={{
                      maxHeight: activePopupTab === 'expiries' ? '360px' : '200px',
                      overflowY: 'auto',
                      overflowX: 'auto',
                      WebkitOverflowScrolling: 'touch',
                      border: '1px solid #E2E8F0',
                      borderRadius: '6px',
                      width: '100%',
                      boxSizing: 'border-box',
                    }}
                  >
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12px' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B' }}>
                          <th style={{ padding: '8px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>Document</th>
                          <th style={{ padding: '8px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>Holder / Entity</th>
                          <th style={{ padding: '8px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>Type</th>
                          <th style={{ padding: '8px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>Expiry Date</th>
                          <th style={{ padding: '8px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>Status / Days Left</th>
                        </tr>
                      </thead>
                      <tbody>
                        {thirtyDaysExpiries.map((item) => {
                          const isExpired = item.daysLeft < 0;
                          const isCritical = item.daysLeft <= 7;
                          return (
                            <tr key={item.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                              <td style={{ padding: '8px 12px', fontWeight: 600, color: '#172B4D', whiteSpace: 'nowrap' }}>
                                {item.document}
                              </td>
                              <td style={{ padding: '8px 12px', color: '#64748B', whiteSpace: 'nowrap' }}>
                                {item.holder}
                              </td>
                              <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>
                                <span
                                  style={{
                                    fontSize: '10px',
                                    padding: '2px 6px',
                                    borderRadius: '4px',
                                    backgroundColor: '#F1F5F9',
                                    color: '#475569',
                                    fontWeight: 500,
                                  }}
                                >
                                  {item.type}
                                </span>
                              </td>
                              <td style={{ padding: '8px 12px', color: '#172B4D', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
                                {formatDate(item.expiryDate)}
                              </td>
                              <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>
                                <span
                                  style={{
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    padding: '2px 8px',
                                    borderRadius: '10px',
                                    backgroundColor: isExpired || isCritical ? '#FEF2F2' : '#FFFBEB',
                                    color: isExpired || isCritical ? '#DC2626' : '#D97706',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {formatExpiryDuration(item.expiryDate, item.daysLeft)}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {/* SECTION 2: Active / Pending Office Tasks */}
          {(activePopupTab === 'all' || activePopupTab === 'tasks') && (
            <div style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '4px',
                  marginBottom: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <CheckSquare size={15} style={{ color: '#2563EB' }} />
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#172B4D' }}>
                    Active Tasks ({pendingTasks.length})
                  </span>
                </div>
                <span style={{ fontSize: '11px', color: '#64748B' }}>
                  Pending renewal and administrative assignments
                </span>
              </div>

              {pendingTasks.length === 0 ? (
                <div
                  style={{
                    padding: '16px',
                    backgroundColor: '#F8FAFC',
                    borderRadius: '6px',
                    border: '1px solid #E2E8F0',
                    textAlign: 'center',
                    fontSize: '12px',
                    color: '#64748B',
                  }}
                >
                  ✅ No pending tasks at this moment.
                </div>
              ) : (
                <div
                  style={{
                    maxHeight: activePopupTab === 'tasks' ? '360px' : '200px',
                    overflowY: 'auto',
                    border: '1px solid #E2E8F0',
                    borderRadius: '6px',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  {pendingTasks.map((task) => (
                    <div
                      key={task.id}
                      style={{
                        padding: '10px 14px',
                        borderBottom: '1px solid #F1F5F9',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '13px', fontWeight: 600, color: '#172B4D' }}>
                            {task.title}
                          </span>
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                          Due: {formatDate(task.dueDate)}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                        <StatusBadge status={task.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default DashboardPage;
