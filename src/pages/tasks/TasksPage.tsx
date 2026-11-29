import React, { useState, useMemo, useEffect } from 'react';
import {
  CheckCircle2,
  Plus,
  Eye,
  Edit2,
  Trash2,
  Clock,
  AlertTriangle,
  ListTodo,
  CheckSquare,
  Calendar,
  Check,
  RotateCw,
  User,
} from 'lucide-react';
import { Task, Employee } from '../../types';
import DataTable from '../../components/ui/DataTable';
import StatusBadge from '../../components/ui/StatusBadge';
import { Card, KPICard } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { Modal, ConfirmDialog } from '../../components/ui/Modal';
import { Input, SelectInput, TextArea } from '../../components/ui/Input';
import { formatDate } from '../../utils';
import { loadFromStorage, saveToStorage, logActivity } from '../../utils/storage';
import { api } from '../../services/api';

const DOCUMENT_TYPES = [
  'Civil Defence certificate',
  'Emirates ID',
  'Establishment card',
  'Fire safety AMC',
  'Health insurance',
  'ILOE',
  'Labour card / work permit',
  'Other',
  'Passport',
  'Tenancy / Tawtheeq',
  'Trade license',
  'Visa',
];

const EMPLOYEE_DOC_TYPES = [
  'Visa',
  'Emirates ID',
  'Health insurance',
  'Labour card / work permit',
  'Passport',
  'ILOE',
];

// Helper to calculate status based on start date and deadline rules:
// 1. before start date -- Upcoming
// 2. between start date to deadline -- In Progress
// 3. after deadline if task done -- Completed
// 4. after deadline if task not done --- Overdue
export const computeDateStatus = (
  startDate?: string,
  dueDate?: string
): 'Upcoming' | 'In Progress' | 'Overdue' => {
  const today = new Date().toISOString().split('T')[0];
  const start = startDate ? startDate.trim() : '';
  const deadline = dueDate ? dueDate.trim() : '';

  // 1. before start date -- Upcoming
  if (start && today < start) {
    return 'Upcoming';
  }

  // 4. after deadline if task not done --- Overdue
  if (deadline && today > deadline) {
    return 'Overdue';
  }

  // 2. between start date to deadline -- In Progress
  return 'In Progress';
};

export const getTaskStatus = (task: {
  startDate?: string;
  dueDate?: string;
  status?: string;
}): 'Upcoming' | 'In Progress' | 'Completed' | 'Overdue' => {
  // 3. if task done -- Completed
  if (task.status === 'Completed') {
    return 'Completed';
  }
  return computeDateStatus(task.startDate, task.dueDate);
};

/* ------------------------------------------------------------------ */
/*  Deduplication Helper                                               */
/* ------------------------------------------------------------------ */
const deduplicateTasks = (list: Task[]): Task[] => {
  const seenKeys = new Set<string>();
  const result: Task[] = [];
  for (const t of list) {
    if (!t) continue;
    const key = `${(t.title || '').trim().toLowerCase()}|${t.dueDate || ''}`;
    if (key && seenKeys.has(key)) continue;
    if (key) seenKeys.add(key);
    result.push(t);
  }
  return result;
};

export const TasksPage: React.FC = () => {
  const [taskList, setTaskList] = useState<Task[]>(() => {
    const loaded = loadFromStorage<Task[]>('prodesk_tasks', []);
    return deduplicateTasks(loaded.map((t) => ({ ...t, status: getTaskStatus(t) })));
  });

  const [selectedDocType, setSelectedDocType] = useState<string>('');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
  const [customTitle, setCustomTitle] = useState<string>('');
  const [isDone, setIsDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const [employees, setEmployees] = useState<Employee[]>(() =>
    loadFromStorage<Employee[]>('prodesk_employees', [])
  );

  useEffect(() => {
    let mounted = true;
    api.getTasks().then((data) => {
      if (mounted && data !== null && Array.isArray(data)) {
        const synced = deduplicateTasks(data.map((t) => ({ ...t, status: getTaskStatus(t) })));
        setTaskList(synced);
        saveToStorage('prodesk_tasks', synced);
      }
    });

    api.getEmployees().then((data) => {
      if (mounted && data !== null && Array.isArray(data)) {
        setEmployees(data);
        saveToStorage('prodesk_employees', data);
      }
    });

    const handleSync = (e: any) => {
      if (!e.detail || e.detail.key === 'prodesk_employees') {
        setEmployees(loadFromStorage<Employee[]>('prodesk_employees', []));
      }
      if (!e.detail || e.detail.key === 'prodesk_tasks') {
        const reloaded = loadFromStorage<Task[]>('prodesk_tasks', []);
        setTaskList(deduplicateTasks(reloaded.map((t) => ({ ...t, status: getTaskStatus(t) }))));
      }
    };
    window.addEventListener('prodesk_data_updated', handleSync);

    return () => {
      mounted = false;
      window.removeEventListener('prodesk_data_updated', handleSync);
    };
  }, []);
  const [activeTab, setActiveTab] = useState<string>('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);

  // Form State
  const [formData, setFormData] = useState<Partial<Task>>({
    title: '',
    description: '',
    startDate: new Date().toISOString().split('T')[0],
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
  });

  const tabItems = useMemo(() => {
    return [
      { key: 'all', label: 'All', count: taskList.length },
      { key: 'Upcoming', label: 'Upcoming', count: taskList.filter((t) => t.status === 'Upcoming').length },
      { key: 'In Progress', label: 'In Progress', count: taskList.filter((t) => t.status === 'In Progress').length },
      { key: 'Completed', label: 'Completed', count: taskList.filter((t) => t.status === 'Completed').length },
      { key: 'Overdue', label: 'Overdue', count: taskList.filter((t) => t.status === 'Overdue' || (t.status as any) === 'Over Due').length },
    ];
  }, [taskList]);

  const filteredTasks = useMemo(() => {
    if (activeTab === 'all') return taskList;
    if (activeTab === 'Overdue') {
      return taskList.filter((t) => t.status === 'Overdue' || (t.status as any) === 'Over Due');
    }
    return taskList.filter((t) => t.status === activeTab);
  }, [taskList, activeTab]);

  const upcomingCount = taskList.filter((t) => t.status === 'Upcoming').length;
  const inProgressCount = taskList.filter((t) => t.status === 'In Progress').length;
  const completedCount = taskList.filter((t) => t.status === 'Completed').length;
  const overdueCount = taskList.filter((t) => t.status === 'Overdue' || (t.status as any) === 'Over Due').length;

  const handleOpenAdd = () => {
    setIsEditing(false);
    setSelectedTask(null);
    setFormError(null);
    setSelectedDocType('');
    setSelectedEmployeeId('');
    setCustomTitle('');
    setIsDone(false);
    setFormData({
      title: '',
      description: '',
      startDate: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
    });
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (task: Task) => {
    setIsEditing(true);
    setSelectedTask(task);
    setFormError(null);
    setSelectedEmployeeId(task.employeeId || '');
    if (task.documentType && DOCUMENT_TYPES.includes(task.documentType)) {
      setSelectedDocType(task.documentType);
      setCustomTitle('');
    } else if (task.title && DOCUMENT_TYPES.includes(task.title)) {
      setSelectedDocType(task.title);
      setCustomTitle('');
    } else {
      const matchDoc = DOCUMENT_TYPES.find((d) => d !== 'Other' && task.title?.startsWith(d));
      if (matchDoc) {
        setSelectedDocType(matchDoc);
        setCustomTitle('');
      } else {
        setSelectedDocType('Other');
        setCustomTitle(task.title || '');
      }
    }
    setIsDone(task.status === 'Completed');
    setFormData({
      ...task,
      startDate: task.startDate || task.createdDate || new Date().toISOString().split('T')[0],
      dueDate: task.dueDate || new Date().toISOString().split('T')[0],
    });
    setIsAddModalOpen(true);
  };

  const handleOpenView = (task: Task) => {
    setSelectedTask(task);
    setIsViewModalOpen(true);
  };

  const toggleTaskDone = async (task: Task) => {
    const isCurrentlyDone = task.status === 'Completed';
    const nextStatus: Task['status'] = isCurrentlyDone
      ? computeDateStatus(task.startDate, task.dueDate)
      : 'Completed';

    const res = await api.updateTaskResult(task.id, { status: nextStatus as any });
    if (!res.ok && !res.offline && res.status !== 404) {
      alert(res.error || 'Failed to update task status in database.');
      return;
    }
    const updatedTask: Task = res.ok && res.data ? { ...task, ...res.data, status: nextStatus } : { ...task, status: nextStatus };
    const updated = taskList.map((t) => (t.id === task.id ? updatedTask : t));
    setTaskList(updated);
    saveToStorage('prodesk_tasks', updated);
    window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_tasks' } }));
    logActivity(
      nextStatus === 'Completed' ? 'Completed' : 'Reopened',
      task.title,
      'Task'
    );
  };

  const handleSave = async () => {
    setFormError(null);
    const isEmpDoc = EMPLOYEE_DOC_TYPES.includes(selectedDocType);
    if (isEmpDoc && !selectedEmployeeId) {
      const msg = `Please select an employee for this ${selectedDocType} task.`;
      setFormError(msg);
      alert(msg);
      return;
    }

    const selectedEmp = employees.find((e) => e.id === selectedEmployeeId);
    const empName = selectedEmp ? `${selectedEmp.firstName} ${selectedEmp.lastName}`.trim() : '';
    const baseDoc = (selectedDocType === 'Other' ? customTitle.trim() : selectedDocType) || formData.title?.trim();

    if (!baseDoc) {
      const msg = 'Please select or enter a task title.';
      setFormError(msg);
      alert(msg);
      return;
    }

    const finalTitle = empName ? `${baseDoc} - ${empName}` : baseDoc;
    const taskStartDate = formData.startDate || new Date().toISOString().split('T')[0];
    const taskDueDate = formData.dueDate || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

    const cleanTitle = finalTitle.trim().toLowerCase();
    const cleanEmpId = selectedEmp?.id || '';

    // Strict duplicate check against all existing tasks
    const duplicateTask = taskList.find((t) => {
      if (isEditing && selectedTask && t.id === selectedTask.id) return false;
      const existingTitle = (t.title || '').trim().toLowerCase();
      const existingDueDate = t.dueDate || '';
      const existingEmpId = t.employeeId || '';

      if (existingTitle === cleanTitle && existingDueDate === taskDueDate) return true;
      if (cleanEmpId && existingEmpId === cleanEmpId && existingTitle === cleanTitle) return true;
      return false;
    });

    if (duplicateTask) {
      const msg = `Duplicate Task Rejected! A task titled "${finalTitle}" with due date "${taskDueDate}" already exists. Duplicate task entries are strictly not allowed.`;
      setFormError(msg);
      alert(msg);
      return;
    }

    const calculatedStatus: Task['status'] = isDone ? 'Completed' : computeDateStatus(taskStartDate, taskDueDate);

    if (isEditing && selectedTask) {
      const updatedData: Task = {
        ...selectedTask,
        ...formData,
        title: finalTitle,
        documentType: selectedDocType,
        employeeId: selectedEmp?.id || selectedTask.employeeId,
        employeeName: empName || selectedTask.employeeName,
        assignedTo: empName || selectedTask.employeeName || '',
        startDate: taskStartDate,
        dueDate: taskDueDate,
        status: calculatedStatus,
      };
      const res = await api.updateTaskResult(selectedTask.id, updatedData);
      if (!res.ok && !res.offline) {
        const msg = res.error || 'Failed to update task in database.';
        setFormError(msg);
        alert(msg);
        return;
      }
      const savedTask = res.ok && res.data ? { ...res.data, status: getTaskStatus(res.data) } : updatedData;
      setTaskList((prev) => {
        const updated = prev.map((t) =>
          t.id === selectedTask.id ? savedTask : t
        );
        saveToStorage('prodesk_tasks', updated);
        return updated;
      });
      window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_tasks' } }));
      logActivity('Updated', finalTitle, 'Task');
    } else {
      const newTask: Task = {
        id: String(Date.now()),
        title: finalTitle,
        documentType: selectedDocType,
        employeeId: selectedEmp?.id,
        employeeName: empName || undefined,
        assignedTo: empName || '',
        description: formData.description || '',
        startDate: taskStartDate,
        dueDate: taskDueDate,
        status: calculatedStatus,
        createdDate: taskStartDate,
      };
      const res = await api.createTaskResult(newTask);
      if (!res.ok && !res.offline) {
        const msg = res.error || 'Failed to save task to database.';
        setFormError(msg);
        alert(msg);
        return;
      }
      const savedTask = res.ok && res.data ? { ...res.data, status: getTaskStatus(res.data) } : newTask;
      const updated = [savedTask, ...taskList];
      setTaskList(updated);
      saveToStorage('prodesk_tasks', updated);
      window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_tasks' } }));
      logActivity('Created', finalTitle, 'Task');
      showToast('Succesfully create Task');
    }

    setIsAddModalOpen(false);
  };

  const handleDelete = async () => {
    if (deleteTarget) {
      const res = await api.deleteTaskResult(deleteTarget.id);
      if (!res.ok && !res.offline && res.status !== 404) {
        alert(res.error || 'Failed to delete task from database.');
        return;
      }
      const updated = taskList.filter((t) => t.id !== deleteTarget.id);
      setTaskList(updated);
      saveToStorage('prodesk_tasks', updated);
      logActivity('Deleted', deleteTarget.title, 'Task');
      setDeleteTarget(null);
    }
  };

  const columns = [
    {
      key: 'title',
      label: 'Task',
      render: (_: any, row: Task) => {
        const isDone = row.status === 'Completed';
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleTaskDone(row);
              }}
              title={isDone ? 'Mark as Incomplete' : 'Click to complete task'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 9px',
                borderRadius: '6px',
                border: isDone ? '1px solid #86EFAC' : '1px solid #CBD5E1',
                backgroundColor: isDone ? '#F0FDF4' : '#FFFFFF',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  width: '15px',
                  height: '15px',
                  borderRadius: '3px',
                  border: isDone ? '1.5px solid #16845B' : '1.5px solid #475569',
                  backgroundColor: isDone ? '#16845B' : '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {isDone && <Check size={11} color="#FFFFFF" strokeWidth={3} />}
              </div>
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  color: isDone ? '#16845B' : '#0F172A',
                }}
              >
                Done
              </span>
            </button>
            <div>
              <div
                style={{
                  fontWeight: 600,
                  color: isDone ? '#64748B' : '#172B4D',
                  textDecoration: isDone ? 'line-through' : 'none',
                }}
              >
                {row.title}
              </div>
              {row.employeeName && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#1D4ED8', backgroundColor: '#EFF6FF', border: '1px solid #DBEAFE', padding: '1px 6px', borderRadius: '4px', marginTop: '3px', fontWeight: 500 }}>
                  <User size={11} />
                  <span>{row.employeeName}</span>
                </div>
              )}
              {row.description && (
                <div style={{ fontSize: '11px', color: '#64748B', maxWidth: '380px', marginTop: '2px' }}>
                  {row.description}
                </div>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'dueDate',
      label: 'Deadline',
      render: (_: any, row: Task) => (
        <div>
          <span style={{ fontWeight: 500, color: '#172B4D' }}>{formatDate(row.dueDate)}</span>
          {row.startDate && (
            <div style={{ fontSize: '11px', color: '#64748B' }}>
              Start: {formatDate(row.startDate)}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Progress',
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
            Tasks Workflows
          </h1>
        </div>
        <Button variant="primary" icon={<Plus size={16} />} onClick={handleOpenAdd}>
          Create Task
        </Button>
      </div>

      {/* KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '14px',
        }}
      >
        <KPICard
          title="Total Tasks"
          value={taskList.length}
          icon={<ListTodo size={18} />}
          color="blue"
        />
        <KPICard
          title="Upcoming"
          value={upcomingCount}
          icon={<Clock size={18} />}
          color="blue"
        />
        <KPICard
          title="In Progress"
          value={inProgressCount}
          icon={<RotateCw size={18} />}
          color="amber"
        />
        <KPICard
          title="Completed"
          value={completedCount}
          icon={<CheckCircle2 size={18} />}
          color="green"
        />
        <KPICard
          title="Overdue Tasks"
          value={overdueCount}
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
        {tabItems.map((tab) => {
          const isSelected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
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

      {/* Tasks DataTable */}
      <DataTable
        columns={columns}
        data={filteredTasks}
        searchPlaceholder="Search tasks by title, description..."
        searchFields={['title', 'description']}
        onRowClick={handleOpenView}
        actions={(task) => (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px' }}>
            <button
              onClick={() => handleOpenView(task)}
              title="View Task"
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
              onClick={() => handleOpenEdit(task)}
              title="Edit Task"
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
              onClick={() => setDeleteTarget(task)}
              title="Delete Task"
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
        title={isEditing ? 'Edit Task' : 'Create Task'}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSave}>
              {isEditing ? 'Save Changes' : 'Create Task'}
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
          <SelectInput
            label="Task Type / Document"
            required
            value={selectedDocType}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedDocType(val);
              if (val !== 'Other') {
                setFormData((prev) => ({ ...prev, title: val }));
              } else {
                setFormData((prev) => ({ ...prev, title: customTitle || '' }));
              }
              if (selectedEmployeeId) {
                const emp = employees.find((x) => x.id === selectedEmployeeId);
                if (emp) {
                  let expiryDate = '';
                  if (val === 'Visa') expiryDate = emp.visaExpiry || '';
                  else if (val === 'Emirates ID') expiryDate = emp.emiratesIdExpiry || '';
                  else if (val === 'Health insurance') expiryDate = emp.healthInsuranceEndDate || '';
                  else if (val === 'Labour card / work permit') expiryDate = emp.labourCardExpiry || '';
                  else if (val === 'Passport') expiryDate = emp.passportExpiry || '';
                  else if (val === 'ILOE') expiryDate = emp.iloeExpiry || '';

                  if (expiryDate) {
                    setFormData((prev) => ({ ...prev, dueDate: expiryDate }));
                  }
                }
              }
            }}
            options={[
              { value: '', label: 'Select Document Type' },
              ...DOCUMENT_TYPES.map((doc) => ({ value: doc, label: doc })),
            ]}
          />

          {/* Employee Selection dropdown for Employee-related documents */}
          {EMPLOYEE_DOC_TYPES.includes(selectedDocType) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <SelectInput
                label="Select Employee"
                required
                value={selectedEmployeeId}
                onChange={(e) => {
                  const empId = e.target.value;
                  setSelectedEmployeeId(empId);
                  const emp = employees.find((x) => x.id === empId);
                  if (emp) {
                    let expiryDate = '';
                    if (selectedDocType === 'Visa') expiryDate = emp.visaExpiry || '';
                    else if (selectedDocType === 'Emirates ID') expiryDate = emp.emiratesIdExpiry || '';
                    else if (selectedDocType === 'Health insurance') expiryDate = emp.healthInsuranceEndDate || '';
                    else if (selectedDocType === 'Labour card / work permit') expiryDate = emp.labourCardExpiry || '';
                    else if (selectedDocType === 'Passport') expiryDate = emp.passportExpiry || '';
                    else if (selectedDocType === 'ILOE') expiryDate = emp.iloeExpiry || '';

                    if (expiryDate) {
                      setFormData((prev) => ({ ...prev, dueDate: expiryDate }));
                    }
                  }
                }}
                options={[
                  { value: '', label: 'Select Employee...' },
                  ...employees.map((emp) => ({
                    value: emp.id,
                    label: `${emp.firstName} ${emp.lastName} (${emp.employeeId || emp.id})`,
                  })),
                ]}
              />

              {/* Live Employee Document Details Preview */}
              {selectedEmployeeId && (() => {
                const emp = employees.find((x) => x.id === selectedEmployeeId);
                if (!emp) return null;
                return (
                  <div
                    style={{
                      backgroundColor: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      padding: '10px 14px',
                      fontSize: '12px',
                    }}
                  >
                    <div style={{ fontWeight: 600, color: '#172B4D', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <User size={13} style={{ color: '#2563EB' }} />
                      {emp.firstName} {emp.lastName} ({emp.employeeId}) • {emp.designation || 'Staff'}
                    </div>
                    {selectedDocType === 'Visa' && (
                      <div style={{ color: '#475569' }}>
                        Visa No: <strong style={{ color: '#0F172A' }}>{emp.visaNumber || 'N/A'}</strong> • Expiry: <strong style={{ color: '#0F172A' }}>{emp.visaExpiry ? formatDate(emp.visaExpiry) : 'N/A'}</strong> • Sponsor: {emp.visaSponsor || 'GeoMak'}
                      </div>
                    )}
                    {selectedDocType === 'Emirates ID' && (
                      <div style={{ color: '#475569' }}>
                        Emirates ID: <strong style={{ color: '#0F172A' }}>{emp.emiratesId || 'N/A'}</strong> • Expiry: <strong style={{ color: '#0F172A' }}>{emp.emiratesIdExpiry ? formatDate(emp.emiratesIdExpiry) : 'N/A'}</strong>
                      </div>
                    )}
                    {selectedDocType === 'Health insurance' && (
                      <div style={{ color: '#475569' }}>
                        Policy: <strong style={{ color: '#0F172A' }}>{emp.healthInsurancePolicyNumber || 'N/A'}</strong> • Provider: <strong style={{ color: '#0F172A' }}>{emp.healthInsuranceProvider || 'N/A'}</strong> • Expiry: <strong style={{ color: '#0F172A' }}>{emp.healthInsuranceEndDate ? formatDate(emp.healthInsuranceEndDate) : 'N/A'}</strong>
                      </div>
                    )}
                    {selectedDocType === 'Labour card / work permit' && (
                      <div style={{ color: '#475569' }}>
                        Labour Card: <strong style={{ color: '#0F172A' }}>{emp.labourCardNumber || 'N/A'}</strong> • Expiry: <strong style={{ color: '#0F172A' }}>{emp.labourCardExpiry ? formatDate(emp.labourCardExpiry) : 'N/A'}</strong>
                      </div>
                    )}
                    {selectedDocType === 'Passport' && (
                      <div style={{ color: '#475569' }}>
                        Passport No: <strong style={{ color: '#0F172A' }}>{emp.passportNumber || 'N/A'}</strong> • Expiry: <strong style={{ color: '#0F172A' }}>{emp.passportExpiry ? formatDate(emp.passportExpiry) : 'N/A'}</strong>
                      </div>
                    )}
                    {selectedDocType === 'ILOE' && (
                      <div style={{ color: '#475569' }}>
                        ILOE Expiry: <strong style={{ color: '#0F172A' }}>{emp.iloeExpiry ? formatDate(emp.iloeExpiry) : 'N/A'}</strong>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
          {selectedDocType === 'Other' && (
            <Input
              label="Custom Task Title"
              required
              value={customTitle}
              onChange={(e) => {
                setCustomTitle(e.target.value);
                setFormData((prev) => ({ ...prev, title: e.target.value }));
              }}
              placeholder="e.g. Renew commercial tenancy agreement"
            />
          )}
          <TextArea
            label="Description & Instructions"
            rows={3}
            value={formData.description || ''}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Detail steps required, contacts, reference files..."
          />

          <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="Start Date"
              type="date"
              required
              value={formData.startDate || ''}
              onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
            />
            <Input
              label="Deadline"
              type="date"
              required
              value={formData.dueDate || ''}
              onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
            />
          </div>

          {/* Live Auto-Calculated Status based on Start Date and Deadline */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 14px',
              backgroundColor: '#F8FAFC',
              borderRadius: '6px',
              border: '1px solid #E2E8F0',
            }}
          >
            <div>
              <div style={{ fontSize: '11px', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>
                Current Status
              </div>
              <div style={{ marginTop: '3px' }}>
                <StatusBadge
                  status={isDone ? 'Completed' : computeDateStatus(formData.startDate, formData.dueDate)}
                  size="md"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsDone(!isDone)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 12px',
                borderRadius: '6px',
                border: isDone ? '1px solid #86EFAC' : '1px solid #CBD5E1',
                backgroundColor: isDone ? '#F0FDF4' : '#FFFFFF',
                cursor: 'pointer',
              }}
            >
              <div
                style={{
                  width: '15px',
                  height: '15px',
                  borderRadius: '3px',
                  border: isDone ? '1.5px solid #16845B' : '1.5px solid #475569',
                  backgroundColor: isDone ? '#16845B' : '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {isDone && <Check size={11} color="#FFFFFF" strokeWidth={3} />}
              </div>
              <span style={{ fontSize: '12px', fontWeight: 600, color: isDone ? '#16845B' : '#0F172A' }}>
                Done
              </span>
            </button>
          </div>
        </div>
      </Modal>

      {/* View Modal */}
      {selectedTask && (
        <Modal
          isOpen={isViewModalOpen}
          onClose={() => setIsViewModalOpen(false)}
          title={`Task: ${selectedTask.title}`}
          size="md"
          footer={
            <div style={{ display: 'flex', gap: '8px' }}>
              <Button
                variant={selectedTask.status === 'Completed' ? 'secondary' : 'primary'}
                onClick={() => {
                  toggleTaskDone(selectedTask);
                  setIsViewModalOpen(false);
                }}
              >
                {selectedTask.status === 'Completed' ? 'Mark as Incomplete' : 'Mark as Completed'}
              </Button>
              <Button variant="secondary" onClick={() => setIsViewModalOpen(false)}>
                Close
              </Button>
            </div>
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
                <span style={{ fontSize: '11px', color: '#64748B', textTransform: 'uppercase' }}>Current Status</span>
                <div style={{ marginTop: '4px' }}>
                  <StatusBadge status={selectedTask.status} size="md" />
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  toggleTaskDone(selectedTask);
                  setSelectedTask((prev) =>
                    prev
                      ? {
                          ...prev,
                          status:
                            prev.status === 'Completed'
                              ? computeDateStatus(prev.startDate, prev.dueDate)
                              : 'Completed',
                        }
                      : null
                  );
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 14px',
                  borderRadius: '6px',
                  border: selectedTask.status === 'Completed' ? '1px solid #86EFAC' : '1px solid #CBD5E1',
                  backgroundColor: selectedTask.status === 'Completed' ? '#F0FDF4' : '#FFFFFF',
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    width: '15px',
                    height: '15px',
                    borderRadius: '3px',
                    border: selectedTask.status === 'Completed' ? '1.5px solid #16845B' : '1.5px solid #475569',
                    backgroundColor: selectedTask.status === 'Completed' ? '#16845B' : '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {selectedTask.status === 'Completed' && <Check size={11} color="#FFFFFF" strokeWidth={3} />}
                </div>
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 600,
                    color: selectedTask.status === 'Completed' ? '#16845B' : '#0F172A',
                  }}
                >
                  Done
                </span>
              </button>
            </div>

            {selectedTask.employeeName && (
              <div style={{ padding: '8px 12px', backgroundColor: '#EFF6FF', border: '1px solid #DBEAFE', borderRadius: '6px' }}>
                <span style={{ fontSize: '11px', color: '#1E40AF', fontWeight: 600 }}>Linked Employee:</span>
                <div style={{ fontWeight: 600, color: '#1E3A8A', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <User size={14} style={{ color: '#2563EB' }} />
                  {selectedTask.employeeName}
                </div>
              </div>
            )}

            <div>
              <span style={{ color: '#64748B' }}>Task Details:</span>
              <p style={{ margin: '6px 0 0 0', color: '#172B4D', lineHeight: 1.5 }}>
                {selectedTask.description || 'No detailed instructions provided.'}
              </p>
            </div>

            <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', borderTop: '1px solid #E2E8F0', paddingTop: '12px' }}>
              <div>
                <span style={{ color: '#64748B' }}>Start Date:</span>
                <div style={{ fontWeight: 600, color: '#172B4D', marginTop: '2px' }}>
                  {formatDate(selectedTask.startDate || selectedTask.createdDate)}
                </div>
              </div>
              <div>
                <span style={{ color: '#64748B' }}>Deadline:</span>
                <div style={{ fontWeight: 600, color: '#172B4D', marginTop: '2px' }}>
                  {formatDate(selectedTask.dueDate)}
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
        title="Confirm Task Deletion"
        message={`Are you sure you want to delete task "${deleteTarget?.title}"?`}
        confirmText="Delete Task"
        variant="danger"
      />
    </div>
  );
};

export default TasksPage;
