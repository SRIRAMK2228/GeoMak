import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Check,
  Filter,
  Plus,
  Search,
  Eye,
  RefreshCw,
  FileText,
  ShieldCheck,
  Building,
  HeartPulse,
  User,
  ArrowUpRight,
  CheckSquare,
  Sparkles,
  CalendarRange,
  ListFilter,
  Layers,
  X,
  ExternalLink,
  Bell,
  BellRing,
  AlertCircle,
  CalendarCheck,
  CreditCard,
  Briefcase,
  Home,
  Car,
} from 'lucide-react';
import {
  format,
  parseISO,
  differenceInDays,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
} from 'date-fns';
import { KPICard, Card } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Input, SelectInput, TextArea } from '../../components/ui/Input';
import { loadFromStorage, saveToStorage } from '../../utils/storage';
import { api } from '../../services/api';
import { formatDate, formatExpiryDuration } from '../../utils';
import { Document, VisaRecord, InsurancePolicy, License, Employee, Task } from '../../types';
import { useNavigate } from 'react-router-dom';

export interface ExpiryItem {
  id: string;
  title: string;
  category:
    | 'Passport'
    | 'Visa'
    | 'Emirates ID'
    | 'Labour Card'
    | 'Trade License'
    | 'Health Insurance'
    | 'Tenancy Contract'
    | 'Vehicle Registration'
    | 'Task Due'
    | 'General Document'
    | 'Other';
  date: string; // YYYY-MM-DD
  holder: string;
  referenceNumber?: string;
  source: 'document' | 'visa' | 'insurance' | 'license' | 'employee' | 'task';
  sourceId: string;
  employeeField?: keyof Employee; // Link to exact field in Employee record
  daysLeft: number;
  urgency: 'expired' | 'critical' | 'warning' | 'valid';
  status: string;
  notes?: string;
}

export const CalendarPage: React.FC = () => {
  const navigate = useNavigate();

  // Current view date
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [viewMode, setViewMode] = useState<'month' | 'agenda'>('month');

  // Filter states
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [urgencyFilter, setUrgencyFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Reminder banner toggle
  const [isReminderOpen, setIsReminderOpen] = useState(true);

  // Selected Day & Detail Modal
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [isDayModalOpen, setIsDayModalOpen] = useState(false);

  // Inline date edit in modal
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [customNewDate, setCustomNewDate] = useState<string>('');

  // Quick Add Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedEmpId, setSelectedEmpId] = useState<string>('none');
  const [newDocData, setNewDocData] = useState({
    title: '',
    type: 'Passport',
    relatedTo: '',
    issueDate: new Date().toISOString().split('T')[0],
    expiryDate: new Date().toISOString().split('T')[0],
    referenceNumber: '',
    notes: '',
  });

  // Raw Storage Lists
  const [documents, setDocuments] = useState<Document[]>(() =>
    loadFromStorage<Document[]>('prodesk_documents', [])
  );
  const [visas, setVisas] = useState<VisaRecord[]>(() =>
    loadFromStorage<VisaRecord[]>('prodesk_visas', [])
  );
  const [insurance, setInsurance] = useState<InsurancePolicy[]>(() =>
    loadFromStorage<InsurancePolicy[]>('prodesk_insurance', [])
  );
  const [licenses, setLicenses] = useState<License[]>(() =>
    loadFromStorage<License[]>('prodesk_licenses', [])
  );
  const [employees, setEmployees] = useState<Employee[]>(() =>
    loadFromStorage<Employee[]>('prodesk_employees', [])
  );
  const [tasks, setTasks] = useState<Task[]>(() =>
    loadFromStorage<Task[]>('prodesk_tasks', [])
  );

  // Reload data from storage & API
  const refreshAllData = () => {
    setDocuments(loadFromStorage<Document[]>('prodesk_documents', []));
    setVisas(loadFromStorage<VisaRecord[]>('prodesk_visas', []));
    setInsurance(loadFromStorage<InsurancePolicy[]>('prodesk_insurance', []));
    setLicenses(loadFromStorage<License[]>('prodesk_licenses', []));
    setEmployees(loadFromStorage<Employee[]>('prodesk_employees', []));
    setTasks(loadFromStorage<Task[]>('prodesk_tasks', []));

    // Fetch live authoritative lists from PostgreSQL API
    api.getEmployees().then((data) => {
      if (data && Array.isArray(data)) {
        setEmployees(data);
        saveToStorage('prodesk_employees', data);
      }
    });
    api.getDocuments().then((data) => {
      if (data && Array.isArray(data)) {
        setDocuments(data);
        saveToStorage('prodesk_documents', data);
      }
    });
    api.getVisas().then((data) => {
      if (data && Array.isArray(data)) {
        setVisas(data);
        saveToStorage('prodesk_visas', data);
      }
    });
    api.getInsurance().then((data) => {
      if (data && Array.isArray(data)) {
        setInsurance(data);
        saveToStorage('prodesk_insurance', data);
      }
    });
    api.getLicenses().then((data) => {
      if (data && Array.isArray(data)) {
        setLicenses(data);
        saveToStorage('prodesk_licenses', data);
      }
    });
    api.getTasks().then((data) => {
      if (data && Array.isArray(data)) {
        setTasks(data);
        saveToStorage('prodesk_tasks', data);
      }
    });
  };

  useEffect(() => {
    refreshAllData();

    // Listen to local storage & custom events from Employees page
    const handleSync = () => {
      refreshAllData();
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

  // Compute Unified Expiry Items
  const allExpiryItems = useMemo<ExpiryItem[]>(() => {
    const items: ExpiryItem[] = [];
    const today = new Date();

    const getDaysLeft = (dateStr: string): number => {
      try {
        return differenceInDays(parseISO(dateStr), today);
      } catch {
        return 0;
      }
    };

    const getUrgency = (daysLeft: number): 'expired' | 'critical' | 'warning' | 'valid' => {
      if (daysLeft < 0) return 'expired';
      if (daysLeft <= 30) return 'critical';
      if (daysLeft <= 90) return 'warning';
      return 'valid';
    };

    // 1. Process Employee Documents (Linked directly to Employee Records)
    employees.forEach((emp) => {
      const empName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Employee';

      // 1.1 Passport
      if (emp.passportExpiry) {
        const days = getDaysLeft(emp.passportExpiry);
        items.push({
          id: `emp-pass-${emp.id}`,
          title: `Passport - ${empName}`,
          category: 'Passport',
          date: emp.passportExpiry,
          holder: empName,
          referenceNumber: emp.passportNumber,
          source: 'employee',
          sourceId: emp.id,
          employeeField: 'passportExpiry',
          daysLeft: days,
          urgency: getUrgency(days),
          status: days < 0 ? 'Expired' : days <= 30 ? 'Expiring Soon' : 'Valid',
          notes: `Passport issued in ${emp.passportIssueCountry || 'N/A'}`,
        });
      }

      // 1.2 Visa
      if (emp.visaExpiry) {
        const days = getDaysLeft(emp.visaExpiry);
        items.push({
          id: `emp-visa-${emp.id}`,
          title: `Visa - ${empName}`,
          category: 'Visa',
          date: emp.visaExpiry,
          holder: empName,
          referenceNumber: emp.visaNumber,
          source: 'employee',
          sourceId: emp.id,
          employeeField: 'visaExpiry',
          daysLeft: days,
          urgency: getUrgency(days),
          status: days < 0 ? 'Expired' : days <= 30 ? 'Expiring Soon' : emp.visaStatus || 'Active',
          notes: `Sponsor: ${emp.visaSponsor || 'Company'} | Type: ${emp.visaType || 'Employment'}`,
        });
      }

      // 1.3 Emirates ID
      if (emp.emiratesIdExpiry) {
        const days = getDaysLeft(emp.emiratesIdExpiry);
        items.push({
          id: `emp-eid-${emp.id}`,
          title: `Emirates ID - ${empName}`,
          category: 'Emirates ID',
          date: emp.emiratesIdExpiry,
          holder: empName,
          referenceNumber: emp.emiratesId,
          source: 'employee',
          sourceId: emp.id,
          employeeField: 'emiratesIdExpiry',
          daysLeft: days,
          urgency: getUrgency(days),
          status: days < 0 ? 'Expired' : days <= 30 ? 'Expiring Soon' : 'Valid',
        });
      }

      // 1.4 Labour Card
      if (emp.labourCardExpiry) {
        const days = getDaysLeft(emp.labourCardExpiry);
        items.push({
          id: `emp-lc-${emp.id}`,
          title: `Labour Card - ${empName}`,
          category: 'Labour Card',
          date: emp.labourCardExpiry,
          holder: empName,
          referenceNumber: emp.labourCardNumber,
          source: 'employee',
          sourceId: emp.id,
          employeeField: 'labourCardExpiry',
          daysLeft: days,
          urgency: getUrgency(days),
          status: days < 0 ? 'Expired' : days <= 30 ? 'Expiring Soon' : 'Valid',
          notes: `MOHRE Personal No: ${emp.labourCardPersonalNumber || 'N/A'}`,
        });
      }

      // 1.5 Trade License linked to employee
      if (emp.tradeLicenseExpiry) {
        const days = getDaysLeft(emp.tradeLicenseExpiry);
        items.push({
          id: `emp-tl-${emp.id}`,
          title: `Trade License - ${emp.tradeLicenseName || empName}`,
          category: 'Trade License',
          date: emp.tradeLicenseExpiry,
          holder: empName,
          referenceNumber: emp.tradeLicenseNumber,
          source: 'employee',
          sourceId: emp.id,
          employeeField: 'tradeLicenseExpiry',
          daysLeft: days,
          urgency: getUrgency(days),
          status: days < 0 ? 'Expired' : days <= 30 ? 'Expiring Soon' : 'Active',
          notes: `Authority: ${emp.tradeLicenseAuthority || 'DED'}`,
        });
      }

      // 1.6 Health Insurance linked to employee
      if (emp.healthInsuranceEndDate) {
        const days = getDaysLeft(emp.healthInsuranceEndDate);
        items.push({
          id: `emp-hi-${emp.id}`,
          title: `Health Insurance - ${emp.healthInsuranceProvider || empName}`,
          category: 'Health Insurance',
          date: emp.healthInsuranceEndDate,
          holder: empName,
          referenceNumber: emp.healthInsurancePolicyNumber,
          source: 'employee',
          sourceId: emp.id,
          employeeField: 'healthInsuranceEndDate',
          daysLeft: days,
          urgency: getUrgency(days),
          status: days < 0 ? 'Expired' : days <= 30 ? 'Expiring Soon' : 'Active',
          notes: `Plan: ${emp.healthInsurancePlanType || 'Basic'} | Card No: ${emp.healthInsuranceCardNumber || 'N/A'}`,
        });
      }

      // 1.7 Tenancy Contract linked to employee
      if (emp.tenancyEndDate) {
        const days = getDaysLeft(emp.tenancyEndDate);
        items.push({
          id: `emp-tc-${emp.id}`,
          title: `Tenancy Contract - ${empName}`,
          category: 'Tenancy Contract',
          date: emp.tenancyEndDate,
          holder: empName,
          referenceNumber: emp.tenancyContractNumber || emp.tenancyEjariNumber,
          source: 'employee',
          sourceId: emp.id,
          employeeField: 'tenancyEndDate',
          daysLeft: days,
          urgency: getUrgency(days),
          status: days < 0 ? 'Expired' : days <= 30 ? 'Expiring Soon' : 'Active',
          notes: `Landlord: ${emp.tenancyLandlordName || 'N/A'} | Ejari: ${emp.tenancyEjariNumber || 'N/A'}`,
        });
      }

      // 1.8 Vehicle Registration linked to employee
      if (emp.vehicleRegistrationExpiry) {
        const days = getDaysLeft(emp.vehicleRegistrationExpiry);
        items.push({
          id: `emp-vr-${emp.id}`,
          title: `Vehicle Mulkiya - ${emp.vehiclePlateNumber || empName}`,
          category: 'Vehicle Registration',
          date: emp.vehicleRegistrationExpiry,
          holder: empName,
          referenceNumber: emp.vehicleMulkiyaNumber || emp.vehiclePlateNumber,
          source: 'employee',
          sourceId: emp.id,
          employeeField: 'vehicleRegistrationExpiry',
          daysLeft: days,
          urgency: getUrgency(days),
          status: days < 0 ? 'Expired' : days <= 30 ? 'Expiring Soon' : 'Active',
          notes: `${emp.vehicleMake || ''} ${emp.vehicleModel || ''} (${emp.vehicleYear || ''})`,
        });
      }

      // 1.9 Vehicle Insurance linked to employee
      if (emp.vehicleInsuranceExpiry) {
        const days = getDaysLeft(emp.vehicleInsuranceExpiry);
        items.push({
          id: `emp-vi-${emp.id}`,
          title: `Vehicle Insurance - ${emp.vehiclePlateNumber || empName}`,
          category: 'Vehicle Registration',
          date: emp.vehicleInsuranceExpiry,
          holder: empName,
          referenceNumber: emp.vehiclePlateNumber,
          source: 'employee',
          sourceId: emp.id,
          employeeField: 'vehicleInsuranceExpiry',
          daysLeft: days,
          urgency: getUrgency(days),
          status: days < 0 ? 'Expired' : days <= 30 ? 'Expiring Soon' : 'Active',
        });
      }
    });

    // 2. Process Standalone Company Documents (avoid duplicate if same ref/title + date)
    documents.forEach((doc) => {
      if (doc.expiryDate) {
        const docRef = doc.referenceNumber?.trim().toLowerCase();
        const docTitle = doc.title?.trim().toLowerCase();

        const alreadyExists = items.some(
          (item) =>
            (docRef && item.referenceNumber && item.referenceNumber.trim().toLowerCase() === docRef && item.date === doc.expiryDate) ||
            (docTitle && item.title && item.title.trim().toLowerCase() === docTitle && item.date === doc.expiryDate)
        );
        if (alreadyExists) return;

        const days = getDaysLeft(doc.expiryDate);
        items.push({
          id: `doc-${doc.id}`,
          title: doc.title || `${doc.type} Document`,
          category: (doc.type as any) || 'General Document',
          date: doc.expiryDate,
          holder: doc.relatedTo || 'Corporate Document',
          referenceNumber: doc.referenceNumber,
          source: 'document',
          sourceId: doc.id,
          daysLeft: days,
          urgency: getUrgency(days),
          status: doc.status || (days < 0 ? 'Expired' : days <= 30 ? 'Expiring Soon' : 'Valid'),
          notes: doc.notes,
        });
      }
    });

    // 3. Process Visas (only standalone or not already added from employee profiles)
    visas.forEach((v) => {
      if (v.expiryDate) {
        const vNum = v.visaNumber?.trim().toLowerCase();
        const vEmpId = v.employeeId ? String(v.employeeId).trim() : '';
        const vName = v.employeeName?.trim().toLowerCase();

        // Check if already added by employee profile
        const existing = items.find(
          (item) =>
            item.category === 'Visa' &&
            ((vNum && item.referenceNumber && item.referenceNumber.trim().toLowerCase() === vNum) ||
              (vEmpId && String(item.sourceId).trim() === vEmpId) ||
              (vName && item.holder && item.holder.trim().toLowerCase() === vName && item.date === v.expiryDate))
        );

        if (existing) {
          // Augment notes or reference number if existing was missing them
          if (!existing.notes && (v.sponsorEntity || v.visaType)) {
            existing.notes = `Sponsor: ${v.sponsorEntity || 'GeoMak'} | Type: ${v.visaType || 'Employment'}`;
          }
          if ((!existing.referenceNumber || existing.referenceNumber === '—') && v.visaNumber) {
            existing.referenceNumber = v.visaNumber;
          }
          return;
        }

        const days = getDaysLeft(v.expiryDate);
        items.push({
          id: `visa-${v.id}`,
          title: `Visa - ${v.employeeName || 'Staff'}`,
          category: 'Visa',
          date: v.expiryDate,
          holder: v.employeeName || 'Staff Member',
          referenceNumber: v.visaNumber,
          source: 'visa',
          sourceId: v.id,
          daysLeft: days,
          urgency: getUrgency(days),
          status: v.status || (days < 0 ? 'Expired' : days <= 30 ? 'Expiring Soon' : 'Active'),
          notes: v.sponsorEntity || v.visaType ? `Sponsor: ${v.sponsorEntity || 'GeoMak'} | Type: ${v.visaType || 'Employment'}` : undefined,
        });
      }
    });

    // 4. Process Health Insurance (only standalone or not already added)
    insurance.forEach((ins) => {
      if (ins.endDate) {
        const insPolicy = ins.policyNumber?.trim().toLowerCase();
        const insEmpId = ins.employeeId ? String(ins.employeeId).trim() : '';
        const insEmpName = ins.employeeName?.trim().toLowerCase();

        const existing = items.find(
          (item) =>
            item.category === 'Health Insurance' &&
            ((insPolicy && item.referenceNumber && item.referenceNumber.trim().toLowerCase() === insPolicy) ||
              (insEmpId && String(item.sourceId).trim() === insEmpId) ||
              (insEmpName && item.holder && item.holder.trim().toLowerCase() === insEmpName && item.date === ins.endDate))
        );

        if (existing) {
          if ((!existing.referenceNumber || existing.referenceNumber === '—') && ins.policyNumber) {
            existing.referenceNumber = ins.policyNumber;
          }
          return;
        }

        const days = getDaysLeft(ins.endDate);
        items.push({
          id: `ins-${ins.id}`,
          title: `Health Insurance - ${ins.provider || 'Policy'}`,
          category: 'Health Insurance',
          date: ins.endDate,
          holder: ins.employeeName || 'Staff',
          referenceNumber: ins.policyNumber,
          source: 'insurance',
          sourceId: ins.id,
          daysLeft: days,
          urgency: getUrgency(days),
          status: ins.status || (days < 0 ? 'Expired' : days <= 30 ? 'Expiring Soon' : 'Active'),
        });
      }
    });

    // 5. Process Trade Licenses (only standalone or not already added)
    licenses.forEach((lic) => {
      if (lic.expiryDate) {
        const licNum = lic.licenseNumber?.trim().toLowerCase();
        const existing = items.find(
          (item) =>
            item.category === 'Trade License' &&
            licNum &&
            item.referenceNumber &&
            item.referenceNumber.trim().toLowerCase() === licNum
        );

        if (existing) return;

        const days = getDaysLeft(lic.expiryDate);
        items.push({
          id: `lic-${lic.id}`,
          title: `License - ${lic.licenseName || 'Corporate'}`,
          category: 'Trade License',
          date: lic.expiryDate,
          holder: lic.entity || 'Company',
          referenceNumber: lic.licenseNumber,
          source: 'license',
          sourceId: lic.id,
          daysLeft: days,
          urgency: getUrgency(days),
          status: lic.status || (days < 0 ? 'Expired' : days <= 30 ? 'Expiring Soon' : 'Active'),
        });
      }
    });

    // 6. Process Tasks
    tasks.forEach((task) => {
      if (task.dueDate && task.status !== 'Completed') {
        const days = getDaysLeft(task.dueDate);
        items.push({
          id: `task-${task.id}`,
          title: `Task: ${task.title}`,
          category: 'Task Due',
          date: task.dueDate,
          holder: task.employeeName || 'Office Task',
          source: 'task',
          sourceId: task.id,
          daysLeft: days,
          urgency: getUrgency(days),
          status: task.status,
          notes: task.description,
        });
      }
    });

    // 7. Comprehensive final deduplication to guarantee 100% uniqueness
    const uniqueItems: ExpiryItem[] = [];
    const seenMap = new Map<string, number>();

    items.forEach((item) => {
      // Key for tasks
      if (item.category === 'Task Due') {
        const taskKey = `task::${item.sourceId || item.id}`;
        if (seenMap.has(taskKey)) return;
        seenMap.set(taskKey, uniqueItems.length);
        uniqueItems.push(item);
        return;
      }

      // Key by category + reference number (if reference number is valid)
      const ref = item.referenceNumber?.trim().toLowerCase();
      const hasValidRef = Boolean(ref && ref !== '—' && ref !== 'n/a' && ref !== 'undefined');
      const refKey = hasValidRef ? `${(item.category || '').toLowerCase()}::ref::${ref}` : null;

      // Key by category + holder + date
      const holder = (item.holder || '').trim().toLowerCase();
      const holderKey = `${(item.category || '').toLowerCase()}::holder::${holder}::date::${item.date}`;

      const matchedIndex = (refKey && seenMap.has(refKey))
        ? seenMap.get(refKey!)
        : seenMap.get(holderKey);

      if (matchedIndex !== undefined) {
        // Duplicate found! Keep the richer version (notes, reference number, etc.)
        const target = uniqueItems[matchedIndex];
        if (!target.notes && item.notes) {
          target.notes = item.notes;
        }
        if ((!target.referenceNumber || target.referenceNumber === '—') && item.referenceNumber) {
          target.referenceNumber = item.referenceNumber;
        }
        return;
      }

      const newIdx = uniqueItems.length;
      if (refKey) seenMap.set(refKey, newIdx);
      seenMap.set(holderKey, newIdx);
      uniqueItems.push(item);
    });

    return uniqueItems;
  }, [documents, visas, insurance, licenses, employees, tasks]);

  // Filtered Expiry Items
  const filteredItems = useMemo(() => {
    return allExpiryItems.filter((item) => {
      // Category Filter
      if (categoryFilter !== 'all') {
        if (categoryFilter === 'passports' && item.category !== 'Passport') return false;
        if (categoryFilter === 'visas' && item.category !== 'Visa') return false;
        if (categoryFilter === 'emiratesId' && item.category !== 'Emirates ID') return false;
        if (categoryFilter === 'labourCards' && item.category !== 'Labour Card') return false;
        if (categoryFilter === 'licenses' && item.category !== 'Trade License') return false;
        if (categoryFilter === 'insurance' && item.category !== 'Health Insurance') return false;
        if (categoryFilter === 'tenancy' && item.category !== 'Tenancy Contract') return false;
        if (categoryFilter === 'vehicles' && item.category !== 'Vehicle Registration') return false;
        if (categoryFilter === 'tasks' && item.category !== 'Task Due') return false;
      }

      // Urgency Filter
      if (urgencyFilter !== 'all') {
        if (urgencyFilter === 'expired' && item.urgency !== 'expired') return false;
        if (urgencyFilter === 'critical' && item.urgency !== 'critical') return false;
        if (urgencyFilter === 'warning' && item.urgency !== 'warning') return false;
        if (urgencyFilter === 'valid' && item.urgency !== 'valid') return false;
      }

      // Search Filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = (item.title || '').toLowerCase().includes(q);
        const matchesHolder = (item.holder || '').toLowerCase().includes(q);
        const matchesRef = item.referenceNumber ? item.referenceNumber.toLowerCase().includes(q) : false;
        const matchesCat = (item.category || '').toLowerCase().includes(q);
        if (!matchesTitle && !matchesHolder && !matchesRef && !matchesCat) return false;
      }

      return true;
    });
  }, [allExpiryItems, categoryFilter, urgencyFilter, searchQuery]);

  // KPI Metrics & Reminders List
  const { stats, reminderList } = useMemo(() => {
    const total = allExpiryItems.length;
    const expiredItems = allExpiryItems.filter((i) => i.urgency === 'expired');
    const criticalItems = allExpiryItems.filter((i) => i.urgency === 'critical');
    const warningItems = allExpiryItems.filter((i) => i.urgency === 'warning');
    const valid = allExpiryItems.filter((i) => i.urgency === 'valid').length;

    // Prioritized reminder list (Overdue first, then Expiring soon <30d, then <90d)
    const reminders = [...expiredItems, ...criticalItems, ...warningItems].sort(
      (a, b) => a.daysLeft - b.daysLeft
    );

    return {
      stats: {
        total,
        expired: expiredItems.length,
        critical: criticalItems.length,
        warning: warningItems.length,
        valid,
      },
      reminderList: reminders,
    };
  }, [allExpiryItems]);

  // Calendar Month Grid Calculation
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 0 }); // Sunday start
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });

  // Map events to date strings (YYYY-MM-DD)
  const eventsByDate = useMemo(() => {
    const map = new Map<string, ExpiryItem[]>();
    filteredItems.forEach((item) => {
      const key = item.date;
      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key)!.push(item);
    });
    return map;
  }, [filteredItems]);

  // Month navigation handlers
  const handlePrevMonth = () => setCurrentDate((prev) => subMonths(prev, 1));
  const handleNextMonth = () => setCurrentDate((prev) => addMonths(prev, 1));
  const handleToday = () => setCurrentDate(new Date());

  // Handle Day Click
  const handleDayClick = (day: Date) => {
    setSelectedDay(day);
    setEditingItemId(null);
    setCustomNewDate('');
    setIsDayModalOpen(true);
  };

  // Selected Day Items
  const selectedDayItems = useMemo(() => {
    if (!selectedDay) return [];
    const dateStr = format(selectedDay, 'yyyy-MM-dd');
    return eventsByDate.get(dateStr) || [];
  }, [selectedDay, eventsByDate]);

  // Add Document Submit Handler
  const handleAddDocument = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newDocData.title || !newDocData.expiryDate) return;

    if (selectedEmpId !== 'none') {
      // Direct Link: Update selected employee's record directly!
      const targetEmp = employees.find((emp) => emp.id === selectedEmpId);
      if (targetEmp) {
        let fieldToUpdate: keyof Employee = 'passportExpiry';
        if (newDocData.type === 'Passport') fieldToUpdate = 'passportExpiry';
        else if (newDocData.type === 'Visa') fieldToUpdate = 'visaExpiry';
        else if (newDocData.type === 'Emirates ID') fieldToUpdate = 'emiratesIdExpiry';
        else if (newDocData.type === 'Labour Card') fieldToUpdate = 'labourCardExpiry';
        else if (newDocData.type === 'Trade License') fieldToUpdate = 'tradeLicenseExpiry';
        else if (newDocData.type === 'Health Insurance') fieldToUpdate = 'healthInsuranceEndDate';
        else if (newDocData.type === 'Tenancy Contract') fieldToUpdate = 'tenancyEndDate';
        else if (newDocData.type === 'Vehicle Registration') fieldToUpdate = 'vehicleRegistrationExpiry';

        const res = await api.updateEmployeeResult(selectedEmpId, { [fieldToUpdate]: newDocData.expiryDate });
        const updatedEmployees = employees.map((emp) =>
          emp.id === selectedEmpId
            ? (res.ok && res.data ? res.data : { ...emp, [fieldToUpdate]: newDocData.expiryDate })
            : emp
        );
        setEmployees(updatedEmployees);
        saveToStorage('prodesk_employees', updatedEmployees);
        window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_employees' } }));
      }
    } else {
      // Standalone Document
      const newDoc: Document = {
        id: `DOC-${Date.now().toString().slice(-6)}`,
        title: newDocData.title,
        type: newDocData.type as any,
        relatedTo: newDocData.relatedTo || 'General Corporate',
        relatedEntityId: '1',
        issueDate: newDocData.issueDate,
        expiryDate: newDocData.expiryDate,
        status: differenceInDays(parseISO(newDocData.expiryDate), new Date()) < 0 ? 'Expired' : 'Valid',
        referenceNumber: newDocData.referenceNumber,
        notes: newDocData.notes,
      };

      const res = await api.createDocumentResult(newDoc);
      const savedDoc = res.ok && res.data ? res.data : newDoc;
      const updated = [savedDoc, ...documents];
      setDocuments(updated);
      saveToStorage('prodesk_documents', updated);
      window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_documents' } }));
    }

    // Reset Form & Close Modal
    setNewDocData({
      title: '',
      type: 'Passport',
      relatedTo: '',
      issueDate: new Date().toISOString().split('T')[0],
      expiryDate: new Date().toISOString().split('T')[0],
      referenceNumber: '',
      notes: '',
    });
    setSelectedEmpId('none');
    setIsAddModalOpen(false);
  };

  // Two-Way Update: Quick Renew (+1 Year extension)
  const handleQuickRenew = async (item: ExpiryItem) => {
    try {
      const oldDate = parseISO(item.date);
      const newExpiry = format(addMonths(oldDate, 12), 'yyyy-MM-dd');

      if (item.source === 'employee') {
        const fieldName = item.employeeField;
        if (fieldName) {
          const res = await api.updateEmployeeResult(item.sourceId, { [fieldName]: newExpiry });
          const updated = employees.map((emp) =>
            emp.id === item.sourceId ? (res.ok && res.data ? res.data : { ...emp, [fieldName]: newExpiry }) : emp
          );
          setEmployees(updated);
          saveToStorage('prodesk_employees', updated);
          window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_employees' } }));
        }
      } else if (item.source === 'document') {
        await api.updateDocumentResult(item.sourceId, { expiryDate: newExpiry, status: 'Valid' });
        const updated = documents.map((d) =>
          d.id === item.sourceId ? { ...d, expiryDate: newExpiry, status: 'Valid' as const } : d
        );
        setDocuments(updated);
        saveToStorage('prodesk_documents', updated);
      } else if (item.source === 'visa') {
        await api.updateVisaResult(item.sourceId, { expiryDate: newExpiry, status: 'Active' });
        const updated = visas.map((v) =>
          v.id === item.sourceId ? { ...v, expiryDate: newExpiry, status: 'Active' as const } : v
        );
        setVisas(updated);
        saveToStorage('prodesk_visas', updated);
        window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_visas' } }));
      } else if (item.source === 'license') {
        await api.updateLicenseResult(item.sourceId, { expiryDate: newExpiry, status: 'Active' });
        const updated = licenses.map((l) =>
          l.id === item.sourceId ? { ...l, expiryDate: newExpiry, status: 'Active' as const } : l
        );
        setLicenses(updated);
        saveToStorage('prodesk_licenses', updated);
        window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_licenses' } }));
      } else if (item.source === 'insurance') {
        await api.updateInsuranceResult(item.sourceId, { endDate: newExpiry, status: 'Active' });
        const updated = insurance.map((i) =>
          i.id === item.sourceId ? { ...i, endDate: newExpiry, status: 'Active' as const } : i
        );
        setInsurance(updated);
        saveToStorage('prodesk_insurance', updated);
        window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_insurance' } }));
      }
      setIsDayModalOpen(false);
    } catch (err) {
      console.error('Failed to extend expiry', err);
    }
  };

  const handleCompleteTask = async (taskSourceId?: string) => {
    if (!taskSourceId) return;
    const cleanId = taskSourceId.replace(/^task-/, '');
    await api.updateTaskResult(cleanId, { status: 'Completed' as any });
    const updated = tasks.map((t) =>
      t.id === cleanId ? { ...t, status: 'Completed' as const } : t
    );
    setTasks(updated);
    saveToStorage('prodesk_tasks', updated);
    window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_tasks' } }));
    setIsDayModalOpen(false);
  };

  // Two-Way Update: Set Custom Expiry Date
  const handleSaveCustomDate = async (item: ExpiryItem) => {
    if (!customNewDate) return;
    try {
      if (item.source === 'employee') {
        const fieldName = item.employeeField;
        if (fieldName) {
          const res = await api.updateEmployeeResult(item.sourceId, { [fieldName]: customNewDate });
          const updated = employees.map((emp) =>
            emp.id === item.sourceId ? (res.ok && res.data ? res.data : { ...emp, [fieldName]: customNewDate }) : emp
          );
          setEmployees(updated);
          saveToStorage('prodesk_employees', updated);
          window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_employees' } }));
        }
      } else if (item.source === 'document') {
        await api.updateDocumentResult(item.sourceId, { expiryDate: customNewDate });
        const updated = documents.map((d) =>
          d.id === item.sourceId ? { ...d, expiryDate: customNewDate } : d
        );
        setDocuments(updated);
        saveToStorage('prodesk_documents', updated);
      } else if (item.source === 'visa') {
        await api.updateVisaResult(item.sourceId, { expiryDate: customNewDate });
        const updated = visas.map((v) =>
          v.id === item.sourceId ? { ...v, expiryDate: customNewDate } : v
        );
        setVisas(updated);
        saveToStorage('prodesk_visas', updated);
        window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_visas' } }));
      } else if (item.source === 'license') {
        await api.updateLicenseResult(item.sourceId, { expiryDate: customNewDate });
        const updated = licenses.map((l) =>
          l.id === item.sourceId ? { ...l, expiryDate: customNewDate } : l
        );
        setLicenses(updated);
        saveToStorage('prodesk_licenses', updated);
        window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_licenses' } }));
      } else if (item.source === 'insurance') {
        await api.updateInsuranceResult(item.sourceId, { endDate: customNewDate });
        const updated = insurance.map((i) =>
          i.id === item.sourceId ? { ...i, endDate: customNewDate } : i
        );
        setInsurance(updated);
        saveToStorage('prodesk_insurance', updated);
        window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_insurance' } }));
      }
      setEditingItemId(null);
      setCustomNewDate('');
      setIsDayModalOpen(false);
    } catch (err) {
      console.error('Failed to update custom expiry date', err);
    }
  };

  // Styling helper for category badge
  const getCategoryBadgeStyle = (category: string) => {
    switch (category) {
      case 'Passport':
        return { bg: '#EEF2FF', text: '#4F46E5', border: '#C7D2FE' };
      case 'Visa':
        return { bg: '#F5F3FF', text: '#7C3AED', border: '#DDD6FE' };
      case 'Trade License':
        return { bg: '#ECFEFF', text: '#0891B2', border: '#A5F3FC' };
      case 'Health Insurance':
        return { bg: '#FFF1F2', text: '#E11D48', border: '#FECDD3' };
      case 'Emirates ID':
        return { bg: '#F0FDFA', text: '#0D9488', border: '#99F6E4' };
      case 'Labour Card':
        return { bg: '#FFF7ED', text: '#EA580C', border: '#FFEDD5' };
      case 'Tenancy Contract':
        return { bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' };
      case 'Vehicle Registration':
        return { bg: '#F3E8FF', text: '#9333EA', border: '#E9D5FF' };
      case 'Task Due':
        return { bg: '#F0FDF4', text: '#16A34A', border: '#BBF7D0' };
      default:
        return { bg: '#EFF6FF', text: '#2563EB', border: '#BFDBFE' };
    }
  };

  // Helper for Urgency Badge & Dot
  const getUrgencyBadge = (urgency: ExpiryItem['urgency'], daysLeft: number, dateStr?: string, isTask?: boolean) => {
    const durationText = formatExpiryDuration(dateStr, daysLeft);

    if (isTask) {
      if (urgency === 'expired') {
        return {
          label: durationText.startsWith('Overdue') ? durationText : `Overdue (${durationText})`,
          bg: '#FEF2F2',
          color: '#DC2626',
          border: '#FECACA',
          dotColor: '#DC2626',
          reminderText: `Task Overdue: Deadline passed ${durationText}`,
        };
      }
      if (urgency === 'critical') {
        return {
          label: daysLeft === 0 ? 'Due Today' : `Due in ${durationText}`,
          bg: '#FFFBEB',
          color: '#D97706',
          border: '#FDE68A',
          dotColor: '#D97706',
          reminderText: `Urgent Task: Due in ${durationText}`,
        };
      }
      if (urgency === 'warning') {
        return {
          label: `Due in ${durationText}`,
          bg: '#FEFCE8',
          color: '#CA8A04',
          border: '#FEF08A',
          dotColor: '#CA8A04',
          reminderText: `Upcoming Task: Due in ${durationText}`,
        };
      }
      return {
        label: `Due in ${durationText}`,
        bg: '#F0FDF4',
        color: '#16A34A',
        border: '#BBF7D0',
        dotColor: '#16A34A',
        reminderText: `Task scheduled in ${durationText}`,
      };
    }

    if (urgency === 'expired') {
      return {
        label: durationText.startsWith('Expired') ? durationText : `Expired (${durationText} ago)`,
        bg: '#FEF2F2',
        color: '#DC2626',
        border: '#FECACA',
        dotColor: '#DC2626',
        reminderText: `Action Required: Expired ${durationText}. Immediate renewal filing required`,
      };
    }
    if (urgency === 'critical') {
      return {
        label: daysLeft === 0 ? 'Expires Today' : `Expires in ${durationText}`,
        bg: '#FFFBEB',
        color: '#D97706',
        border: '#FDE68A',
        dotColor: '#D97706',
        reminderText: `Urgent Reminder: Due in ${durationText}. Renewal window open`,
      };
    }
    if (urgency === 'warning') {
      return {
        label: `Expires in ${durationText}`,
        bg: '#FEFCE8',
        color: '#CA8A04',
        border: '#FEF08A',
        dotColor: '#CA8A04',
        reminderText: `Advance Reminder: Due in ${durationText}`,
      };
    }
    return {
      label: `Valid (${durationText} left)`,
      bg: '#F0FDF4',
      color: '#16A34A',
      border: '#BBF7D0',
      dotColor: '#16A34A',
      reminderText: `Regular tracking - ${durationText} remaining`,
    };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1
              style={{
                fontSize: '22px',
                fontWeight: 700,
                color: '#172B4D',
                margin: 0,
                letterSpacing: '-0.01em',
              }}
            >
              Document Expiry & Renewal Calendar
            </h1>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: '12px',
                backgroundColor: '#EFF6FF',
                color: '#2563EB',
                border: '1px solid #BFDBFE',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <BellRing size={12} />
              Live Reminders
            </span>
          </div>
        </div>


      </div>

      {/* Reminders Alert Notification Banner */}
      {reminderList.length > 0 && (
        <div
          style={{
            backgroundColor: stats.expired > 0 ? '#FEF2F2' : '#FFFBEB',
            border: `1px solid ${stats.expired > 0 ? '#FECACA' : '#FDE68A'}`,
            borderRadius: '8px',
            padding: '14px 18px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  backgroundColor: stats.expired > 0 ? '#DC2626' : '#D97706',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Bell size={16} />
              </div>
              <div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#172B4D' }}>
                  Document Expiry Reminders Active ({reminderList.length} Deadlines)
                </div>
                <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                  {stats.expired > 0 && (
                    <strong style={{ color: '#DC2626', marginRight: '8px' }}>
                      🔴 {stats.expired} Overdue / Expired
                    </strong>
                  )}
                  {stats.critical > 0 && (
                    <strong style={{ color: '#D97706', marginRight: '8px' }}>
                      🟠 {stats.critical} Expiring Within 30 Days
                    </strong>
                  )}
                  {stats.warning > 0 && (
                    <strong style={{ color: '#CA8A04' }}>
                      🟡 {stats.warning} Expiring Within 90 Days
                    </strong>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsReminderOpen(!isReminderOpen)}
              style={{
                fontSize: '12px',
                fontWeight: 600,
                color: stats.expired > 0 ? '#DC2626' : '#D97706',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                textDecoration: 'underline',
              }}
            >
              {isReminderOpen ? 'Hide Reminders' : 'Show Top Reminders'}
            </button>
          </div>

          {/* Expanded Top Reminders Digest */}
          {isReminderOpen && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '10px',
                marginTop: '12px',
                paddingTop: '12px',
                borderTop: `1px solid ${stats.expired > 0 ? '#FCA5A5' : '#FCD34D'}`,
              }}
            >
              {reminderList.slice(0, 4).map((item) => {
                const urgency = getUrgencyBadge(item.urgency, item.daysLeft, item.date, item.source === 'task');
                return (
                  <div
                    key={item.id}
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '6px',
                      padding: '10px 12px',
                      border: `1px solid ${urgency.border}`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: '#172B4D' }}>
                        {item.title}
                      </span>
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '10px',
                          backgroundColor: urgency.bg,
                          color: urgency.color,
                        }}
                      >
                        {urgency.label}
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748B' }}>
                      Holder: <strong style={{ color: '#334155' }}>{item.holder}</strong> • Due:{' '}
                      <strong>{formatDate(item.date)}</strong>
                    </div>
                    {item.source !== 'task' ? (
                      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleQuickRenew(item)}
                        >
                          Renew (+1 Year)
                        </Button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleCompleteTask(item.sourceId || item.id)}
                        >
                          <Check size={12} style={{ marginRight: '4px' }} /> Mark as Done
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* KPI Cards Row */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '14px',
        }}
      >
        <KPICard
          title="All Tracked Documents"
          value={stats.total}
          icon={<CalendarRange size={20} />}
          color="blue"
          onClick={() => {
            setCategoryFilter('all');
            setUrgencyFilter('all');
          }}
        />
        <KPICard
          title="Overdue Reminders"
          value={stats.expired}
          icon={<AlertTriangle size={20} />}
          color="red"
          onClick={() => setUrgencyFilter('expired')}
        />
        <KPICard
          title="Critical Reminders (<30d)"
          value={stats.critical}
          icon={<Clock size={20} />}
          color="amber"
          onClick={() => setUrgencyFilter('critical')}
        />
        <KPICard
          title="Upcoming Reminders (31-90d)"
          value={stats.warning}
          icon={<CalendarDays size={20} />}
          color="amber"
          onClick={() => setUrgencyFilter('warning')}
        />
        <KPICard
          title="Valid in Good Standing"
          value={stats.valid}
          icon={<CheckCircle2 size={20} />}
          color="green"
          onClick={() => setUrgencyFilter('valid')}
        />
      </div>

      {/* Main Calendar Card */}
      <Card padding="none">
        {/* Navigation & Controls Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1px solid #E2E8F0',
            flexWrap: 'wrap',
            gap: '12px',
            backgroundColor: '#FAFCFE',
            borderTopLeftRadius: '8px',
            borderTopRightRadius: '8px',
          }}
        >
          {/* Month Jump Controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Button variant="secondary" size="sm" onClick={handleToday}>
              Today
            </Button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Previous month"
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '6px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#FFFFFF',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#1E293B',
                }}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Next month"
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '6px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#FFFFFF',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#1E293B',
                }}
              >
                <ChevronRight size={16} />
              </button>
            </div>
            <h2
              style={{
                fontSize: '18px',
                fontWeight: 700,
                color: '#172B4D',
                margin: '0 0 0 6px',
                minWidth: '170px',
              }}
            >
              {format(currentDate, 'MMMM yyyy')}
            </h2>
          </div>

          {/* View Mode Switcher */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              backgroundColor: '#EDF2F7',
              borderRadius: '6px',
              padding: '2px',
              border: '1px solid #E2E8F0',
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode('month')}
              style={{
                padding: '5px 12px',
                fontSize: '12px',
                fontWeight: 600,
                borderRadius: '5px',
                border: 'none',
                cursor: 'pointer',
                backgroundColor: viewMode === 'month' ? '#FFFFFF' : 'transparent',
                color: viewMode === 'month' ? '#2563EB' : '#64748B',
                boxShadow: viewMode === 'month' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              Month Grid View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('agenda')}
              style={{
                padding: '5px 12px',
                fontSize: '12px',
                fontWeight: 600,
                borderRadius: '5px',
                border: 'none',
                cursor: 'pointer',
                backgroundColor: viewMode === 'agenda' ? '#FFFFFF' : 'transparent',
                color: viewMode === 'agenda' ? '#2563EB' : '#64748B',
                boxShadow: viewMode === 'agenda' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              Reminders Timeline ({filteredItems.length})
            </button>
          </div>
        </div>

        {/* Filter Controls Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 20px',
            borderBottom: '1px solid #E2E8F0',
            backgroundColor: '#FFFFFF',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          {/* Search input */}
          <div style={{ position: 'relative', width: '280px' }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94A3B8',
              }}
            />
            <input
              type="text"
              placeholder="Search employee, passport, visa..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                height: '32px',
                paddingLeft: '32px',
                paddingRight: '12px',
                fontSize: '13px',
                border: '1px solid #CBD5E1',
                borderRadius: '6px',
                outline: 'none',
                backgroundColor: '#F8FAFC',
              }}
            />
          </div>

          {/* Filter dropdowns */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '12px', color: '#64748B', fontWeight: 500 }}>Category:</span>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                style={{
                  height: '30px',
                  fontSize: '12px',
                  border: '1px solid #CBD5E1',
                  borderRadius: '6px',
                  padding: '0 8px',
                  backgroundColor: '#FFFFFF',
                  color: '#1E293B',
                  outline: 'none',
                }}
              >
                <option value="all">All Document Categories</option>
                <option value="passports">Passports</option>
                <option value="visas">UAE Visa & Permits</option>
                <option value="emiratesId">Emirates ID</option>
                <option value="labourCards">Labour Cards (MOHRE)</option>
                <option value="licenses">Trade Licenses</option>
                <option value="insurance">Health Insurance</option>
                <option value="tenancy">Tenancy Contracts</option>
                <option value="vehicles">Vehicle Fleet</option>
                <option value="tasks">Tasks</option>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '12px', color: '#64748B', fontWeight: 500 }}>Reminder Urgency:</span>
              <select
                value={urgencyFilter}
                onChange={(e) => setUrgencyFilter(e.target.value)}
                style={{
                  height: '30px',
                  fontSize: '12px',
                  border: '1px solid #CBD5E1',
                  borderRadius: '6px',
                  padding: '0 8px',
                  backgroundColor: '#FFFFFF',
                  color: '#1E293B',
                  outline: 'none',
                }}
              >
                <option value="all">All Reminders</option>
                <option value="expired">Overdue Only 🔴</option>
                <option value="critical">Within 30 Days 🟠</option>
                <option value="warning">Within 31-90 Days 🟡</option>
                <option value="valid">Valid (90+ Days) 🟢</option>
              </select>
            </div>

            {/* Quick Status Legend */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '4px 10px',
                backgroundColor: '#F8FAFC',
                borderRadius: '6px',
                border: '1px solid #E2E8F0',
                fontSize: '11px',
                color: '#475569',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <span
                  style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#DC2626' }}
                />
                Overdue
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <span
                  style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#D97706' }}
                />
                &lt; 30d
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <span
                  style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#CA8A04' }}
                />
                31-90d
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <span
                  style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#16A34A' }}
                />
                &gt; 90d
              </span>
            </div>
          </div>
        </div>

        {/* View Content: Month Grid or Agenda */}
        {viewMode === 'month' ? (
          <div className="touch-scroll" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <div style={{ minWidth: '720px' }}>
              {/* Days of week header */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, 1fr)',
                  borderBottom: '1px solid #E2E8F0',
                  backgroundColor: '#F1F5F9',
                  textAlign: 'center',
                }}
              >
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, idx) => (
                <div
                  key={d}
                  style={{
                    padding: '10px 0',
                    fontSize: '12px',
                    fontWeight: 700,
                    color: idx === 0 || idx === 6 ? '#94A3B8' : '#475569',
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                  }}
                >
                  {d}
                </div>
              ))}
            </div>

            {/* Calendar Cells Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, 1fr)',
                borderCollapse: 'collapse',
              }}
            >
              {calendarDays.map((day) => {
                const dateKey = format(day, 'yyyy-MM-dd');
                const isCurrentMonth = isSameMonth(day, currentDate);
                const isDayToday = isToday(day);
                const dayEvents = eventsByDate.get(dateKey) || [];

                return (
                  <div
                    key={dateKey}
                    onClick={() => handleDayClick(day)}
                    style={{
                      minHeight: '115px',
                      padding: '8px',
                      borderRight: '1px solid #E2E8F0',
                      borderBottom: '1px solid #E2E8F0',
                      backgroundColor: !isCurrentMonth
                        ? '#FBFBFC'
                        : isDayToday
                        ? '#F0F7FF'
                        : dayEvents.length > 0
                        ? '#FFFFFF'
                        : '#FAFAFA',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      transition: 'background-color 0.15s ease',
                      position: 'relative',
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLDivElement).style.backgroundColor = isDayToday
                        ? '#E6F0FF'
                        : '#F1F5F9';
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLDivElement).style.backgroundColor = !isCurrentMonth
                        ? '#FBFBFC'
                        : isDayToday
                        ? '#F0F7FF'
                        : dayEvents.length > 0
                        ? '#FFFFFF'
                        : '#FAFAFA';
                    }}
                  >
                    {/* Day Number Header */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '12px',
                          fontWeight: isDayToday ? 800 : isCurrentMonth ? 600 : 400,
                          color: isDayToday ? '#FFFFFF' : isCurrentMonth ? '#1E293B' : '#94A3B8',
                          width: '24px',
                          height: '24px',
                          borderRadius: '50%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: isDayToday ? '#2563EB' : 'transparent',
                        }}
                      >
                        {format(day, 'd')}
                      </span>

                      {/* Expiry count badge */}
                      {dayEvents.length > 0 && (
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            padding: '1px 5px',
                            borderRadius: '10px',
                            backgroundColor: '#1E293B',
                            color: '#FFFFFF',
                          }}
                        >
                          {dayEvents.length} {dayEvents.length === 1 ? 'doc' : 'docs'}
                        </span>
                      )}
                    </div>

                    {/* Expiry Events Chips */}
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '3px',
                        marginTop: '2px',
                        overflow: 'hidden',
                      }}
                    >
                      {dayEvents.slice(0, 3).map((item) => {
                        const urgencyInfo = getUrgencyBadge(item.urgency, item.daysLeft, item.date, item.source === 'task');
                        return (
                          <div
                            key={item.id}
                            title={`${item.title} (${item.holder}) - ${urgencyInfo.label}`}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '2px 5px',
                              borderRadius: '4px',
                              backgroundColor: urgencyInfo.bg,
                              border: `1px solid ${urgencyInfo.border}`,
                              color: urgencyInfo.color,
                              fontSize: '11px',
                              fontWeight: 500,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            <span
                              style={{
                                width: '6px',
                                height: '6px',
                                borderRadius: '50%',
                                backgroundColor: urgencyInfo.dotColor,
                                flexShrink: 0,
                              }}
                            />
                            <span
                              style={{
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {item.title}
                            </span>
                          </div>
                        );
                      })}

                      {dayEvents.length > 3 && (
                        <div
                          style={{
                            fontSize: '10px',
                            fontWeight: 600,
                            color: '#64748B',
                            padding: '1px 4px',
                            textAlign: 'center',
                            backgroundColor: '#E2E8F0',
                            borderRadius: '3px',
                          }}
                        >
                          +{dayEvents.length - 3} more
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            </div>
          </div>
        ) : (
          /* Upcoming Agenda / Timeline View */
          <div style={{ padding: '20px' }}>
            {filteredItems.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '48px 20px',
                  color: '#64748B',
                }}
              >
                <CalendarDays size={40} style={{ color: '#94A3B8', marginBottom: '12px' }} />
                <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#1E293B', margin: '0 0 6px 0' }}>
                  No Expiry Deadlines Found
                </h3>
                <p style={{ fontSize: '13px', margin: 0 }}>
                  Add employees with document dates or register a document to begin tracking.
                </p>
                <div style={{ marginTop: '16px' }}>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<Plus size={14} />}
                    onClick={() => setIsAddModalOpen(true)}
                  >
                    Add Document Expiry
                  </Button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '8px',
                  }}
                >
                  <span style={{ fontSize: '13px', fontWeight: 600, color: '#475569' }}>
                    Showing {filteredItems.length} Expiry Reminders (Sorted by Urgency & Deadline)
                  </span>
                </div>

                <div
                  style={{
                    border: '1px solid #E2E8F0',
                    borderRadius: '8px',
                    overflow: 'hidden',
                  }}
                >
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                      <tr
                        style={{
                          backgroundColor: '#F8FAFC',
                          borderBottom: '1px solid #E2E8F0',
                          fontSize: '12px',
                          color: '#475569',
                          fontWeight: 600,
                        }}
                      >
                        <th style={{ padding: '10px 16px' }}>Expiry Date</th>
                        <th style={{ padding: '10px 16px' }}>Document / Description</th>
                        <th style={{ padding: '10px 16px' }}>Category</th>
                        <th style={{ padding: '10px 16px' }}>Holder / Employee</th>
                        <th style={{ padding: '10px 16px' }}>Reference No</th>
                        <th style={{ padding: '10px 16px' }}>Reminder Status</th>
                        <th style={{ padding: '10px 16px', textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...filteredItems]
                        .sort((a, b) => a.daysLeft - b.daysLeft)
                        .map((item, index) => {
                          const urgency = getUrgencyBadge(item.urgency, item.daysLeft, item.date, item.source === 'task');
                          const catBadge = getCategoryBadgeStyle(item.category);
                          return (
                            <tr
                              key={item.id}
                              style={{
                                borderBottom:
                                  index < filteredItems.length - 1 ? '1px solid #F1F5F9' : 'none',
                                backgroundColor: index % 2 === 0 ? '#FFFFFF' : '#FAFAFA',
                                fontSize: '13px',
                              }}
                            >
                              <td style={{ padding: '12px 16px', fontWeight: 600, color: '#1E293B' }}>
                                {formatDate(item.date)}
                              </td>
                              <td style={{ padding: '12px 16px' }}>
                                <div style={{ fontWeight: 600, color: '#0F172A' }}>{item.title}</div>
                                {item.notes && (
                                  <div style={{ fontSize: '11px', color: '#64748B' }}>{item.notes}</div>
                                )}
                              </td>
                              <td style={{ padding: '12px 16px' }}>
                                <span
                                  style={{
                                    fontSize: '11px',
                                    fontWeight: 600,
                                    padding: '2px 8px',
                                    borderRadius: '12px',
                                    backgroundColor: catBadge.bg,
                                    color: catBadge.text,
                                    border: `1px solid ${catBadge.border}`,
                                  }}
                                >
                                  {item.category}
                                </span>
                              </td>
                              <td style={{ padding: '12px 16px', color: '#334155', fontWeight: 500 }}>
                                {item.holder}
                              </td>
                              <td style={{ padding: '12px 16px', color: '#64748B', fontFamily: 'monospace' }}>
                                {item.referenceNumber || '—'}
                              </td>
                              <td style={{ padding: '12px 16px' }}>
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    fontSize: '11px',
                                    fontWeight: 600,
                                    padding: '3px 9px',
                                    borderRadius: '12px',
                                    backgroundColor: urgency.bg,
                                    color: urgency.color,
                                    border: `1px solid ${urgency.border}`,
                                  }}
                                >
                                  <span
                                    style={{
                                      width: '6px',
                                      height: '6px',
                                      borderRadius: '50%',
                                      backgroundColor: urgency.dotColor,
                                    }}
                                  />
                                  {urgency.label}
                                </span>
                              </td>
                              <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                                <div
                                  style={{
                                    display: 'inline-flex',
                                    gap: '6px',
                                    justifyContent: 'flex-end',
                                  }}
                                >
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    icon={<ExternalLink size={12} />}
                                    onClick={() => navigate('/employees')}
                                  >
                                    Employee Profile
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Day Details Modal */}
      <Modal
        isOpen={isDayModalOpen}
        onClose={() => setIsDayModalOpen(false)}
        title={selectedDay ? `Expiry Records: ${format(selectedDay, 'EEEE, dd MMMM yyyy')}` : 'Day Expiries'}
        size="md"
        footer={
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
            <Button
              variant="outline"
              size="sm"
              icon={<Plus size={14} />}
              onClick={() => {
                if (selectedDay) {
                  setNewDocData((prev) => ({
                    ...prev,
                    expiryDate: format(selectedDay, 'yyyy-MM-dd'),
                  }));
                }
                setIsDayModalOpen(false);
                setIsAddModalOpen(true);
              }}
            >
              Add Document for this Date
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setIsDayModalOpen(false)}>
              Close
            </Button>
          </div>
        }
      >
        <div>
          {selectedDayItems.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '32px 16px',
                color: '#64748B',
              }}
            >
              <CheckCircle2 size={36} style={{ color: '#16A34A', marginBottom: '8px' }} />
              <h4 style={{ margin: '0 0 4px 0', color: '#1E293B', fontSize: '15px' }}>
                No Documents Expiring on this Date
              </h4>
              <p style={{ margin: 0, fontSize: '13px' }}>
                All clear! No employee documents, visa records, licenses, or tasks expire on this date.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div
                style={{
                  fontSize: '12px',
                  color: '#64748B',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                {selectedDayItems.length} {selectedDayItems.length === 1 ? 'Document' : 'Documents'}{' '}
                Expiring
              </div>

              {selectedDayItems.map((item) => {
                const urgency = getUrgencyBadge(item.urgency, item.daysLeft, item.date, item.source === 'task');
                const catBadge = getCategoryBadgeStyle(item.category);
                const isEditingThis = editingItemId === item.id;

                return (
                  <div
                    key={item.id}
                    style={{
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      padding: '14px',
                      backgroundColor: '#FFFFFF',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: '12px',
                            backgroundColor: catBadge.bg,
                            color: catBadge.text,
                            border: `1px solid ${catBadge.border}`,
                          }}
                        >
                          {item.category}
                        </span>
                        <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: '#1E293B' }}>
                          {item.title}
                        </h4>
                      </div>

                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 600,
                          padding: '2px 8px',
                          borderRadius: '12px',
                          backgroundColor: urgency.bg,
                          color: urgency.color,
                          border: `1px solid ${urgency.border}`,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <span
                          style={{
                            width: '6px',
                            height: '6px',
                            borderRadius: '50%',
                            backgroundColor: urgency.dotColor,
                          }}
                        />
                        {urgency.label}
                      </span>
                    </div>

                    {/* Reminder Alert Notice */}
                    <div
                      style={{
                        padding: '6px 10px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 500,
                        backgroundColor: urgency.bg,
                        color: urgency.color,
                        border: `1px solid ${urgency.border}`,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <Bell size={12} />
                      <span>{urgency.reminderText}</span>
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(2, 1fr)',
                        gap: '8px',
                        fontSize: '12px',
                        color: '#64748B',
                        backgroundColor: '#F8FAFC',
                        padding: '8px 10px',
                        borderRadius: '6px',
                      }}
                    >
                      <div>
                        <span style={{ fontWeight: 500, color: '#475569' }}>Holder / Employee: </span>
                        <span style={{ color: '#0F172A', fontWeight: 600 }}>{item.holder}</span>
                      </div>
                      <div>
                        <span style={{ fontWeight: 500, color: '#475569' }}>Reference No: </span>
                        <span style={{ color: '#0F172A', fontFamily: 'monospace' }}>
                          {item.referenceNumber || 'N/A'}
                        </span>
                      </div>
                      <div>
                        <span style={{ fontWeight: 500, color: '#475569' }}>Status: </span>
                        <span style={{ color: '#0F172A' }}>{item.status}</span>
                      </div>
                      <div>
                        <span style={{ fontWeight: 500, color: '#475569' }}>Linked Record: </span>
                        <span style={{ textTransform: 'capitalize', color: '#0F172A' }}>
                          {item.source === 'employee' ? 'Employee Profile' : item.source}
                        </span>
                      </div>
                    </div>

                    {/* Inline Date Editor */}
                    {isEditingThis ? (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          marginTop: '6px',
                          padding: '8px',
                          backgroundColor: '#F1F5F9',
                          borderRadius: '6px',
                        }}
                      >
                        <span style={{ fontSize: '12px', fontWeight: 600, color: '#172B4D' }}>
                          New Expiry:
                        </span>
                        <input
                          type="date"
                          min="1900-01-01"
                          max="9999-12-31"
                          value={customNewDate}
                          onChange={(e) => {
                            let val = e.target.value;
                            if (val) {
                              const parts = val.split('-');
                              if (parts[0] && parts[0].length > 4) {
                                parts[0] = parts[0].slice(0, 4);
                                val = parts.join('-');
                              }
                            }
                            setCustomNewDate(val);
                          }}
                          style={{
                            height: '28px',
                            padding: '0 6px',
                            fontSize: '12px',
                            border: '1px solid #CBD5E1',
                            borderRadius: '4px',
                            outline: 'none',
                          }}
                        />
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleSaveCustomDate(item)}
                        >
                          Save
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setEditingItemId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : null}

                    {/* Action buttons */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        gap: '8px',
                        marginTop: '4px',
                      }}
                    >
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditingItemId(item.id);
                          setCustomNewDate(item.date);
                        }}
                      >
                        Change Date
                      </Button>
                      {item.source !== 'task' ? (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleQuickRenew(item)}
                        >
                          Renew & Extend (+1 Year)
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleCompleteTask(item.sourceId || item.id)}
                        >
                          <Check size={12} style={{ marginRight: '4px' }} /> Mark as Done
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<ExternalLink size={12} />}
                        onClick={() => {
                          setIsDayModalOpen(false);
                          if (item.source === 'task') {
                            navigate('/tasks');
                          } else {
                            navigate('/employees');
                          }
                        }}
                      >
                        {item.source === 'task' ? 'Open Tasks' : 'Open Profile'}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Modal>

      {/* Quick Add / Update Document Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add or Update Document Expiry"
        size="md"
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <Button variant="secondary" size="sm" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={() => handleAddDocument()}>
              Save & Update Reminders
            </Button>
          </div>
        }
      >
        <form onSubmit={handleAddDocument} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Link to Employee Selector */}
          <div>
            <label style={{ fontSize: '13px', fontWeight: 500, color: '#172B4D', marginBottom: '4px', display: 'block' }}>
              Link to Employee Profile (Two-Way Sync)
            </label>
            <select
              value={selectedEmpId}
              onChange={(e) => {
                setSelectedEmpId(e.target.value);
                if (e.target.value !== 'none') {
                  const emp = employees.find((em) => em.id === e.target.value);
                  if (emp) {
                    const name = `${emp.firstName} ${emp.lastName}`.trim();
                    setNewDocData((prev) => ({
                      ...prev,
                      relatedTo: name,
                      title: `${prev.type} - ${name}`,
                    }));
                  }
                }
              }}
              style={{
                width: '100%',
                height: '36px',
                padding: '0 12px',
                fontSize: '14px',
                color: '#172B4D',
                backgroundColor: '#FFFFFF',
                border: '1px solid #CBD5E1',
                borderRadius: '6px',
                outline: 'none',
              }}
            >
              <option value="none">Standalone Corporate Document</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.firstName} {emp.lastName} ({emp.employeeId})
                </option>
              ))}
            </select>
          </div>

          <Input
            label="Document Title"
            value={newDocData.title}
            onChange={(e) => setNewDocData({ ...newDocData, title: e.target.value })}
            placeholder="e.g., UAE Residence Visa / Commercial Trade License"
            required
          />

          <div className="responsive-form-grid">
            <SelectInput
              label="Document Category"
              value={newDocData.type}
              onChange={(e) => setNewDocData({ ...newDocData, type: e.target.value })}
              options={[
                { value: 'Passport', label: 'Passport' },
                { value: 'Visa', label: 'UAE Visa' },
                { value: 'Emirates ID', label: 'Emirates ID' },
                { value: 'Labour Card', label: 'Labour Card (MOHRE)' },
                { value: 'Trade License', label: 'Trade License' },
                { value: 'Health Insurance', label: 'Health Insurance' },
                { value: 'Tenancy Contract', label: 'Tenancy Contract' },
                { value: 'Vehicle Registration', label: 'Vehicle Mulkiya' },
                { value: 'Other', label: 'Other Document' },
              ]}
            />

            <Input
              label="Holder / Employee Name"
              value={newDocData.relatedTo}
              onChange={(e) => setNewDocData({ ...newDocData, relatedTo: e.target.value })}
              placeholder="e.g., Tariq Al Hashemi"
              required
            />
          </div>

          <div className="responsive-form-grid">
            <Input
              label="Reference / Document Number"
              value={newDocData.referenceNumber}
              onChange={(e) => setNewDocData({ ...newDocData, referenceNumber: e.target.value })}
              placeholder="e.g. 784-1990-1234567-1 / CN-123456"
            />

            <Input
              label="Issue Date"
              type="date"
              value={newDocData.issueDate}
              onChange={(e) => setNewDocData({ ...newDocData, issueDate: e.target.value })}
            />
          </div>

          <Input
            label="Expiry Date (Will trigger Calendar Reminders)"
            type="date"
            value={newDocData.expiryDate}
            onChange={(e) => setNewDocData({ ...newDocData, expiryDate: e.target.value })}
            required
          />

          <TextArea
            label="Renewal Notes / Instructions"
            value={newDocData.notes}
            onChange={(e) => setNewDocData({ ...newDocData, notes: e.target.value })}
            placeholder="Add reminder details, required PRO documents, or fees..."
            rows={2}
          />
        </form>
      </Modal>
    </div>
  );
};

export default CalendarPage;
