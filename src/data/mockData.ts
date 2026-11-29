// Geomak – Initial Clean State
// All mock content cleared for manual data entry

import {
  Employee,
  Document,
  Task,
  VisaRecord,
  InsurancePolicy,
  License,
  Activity,
  NotificationItem,
  DashboardStats,
} from '../types';

export const dashboardStats: DashboardStats = {
  totalEmployees: 0,
  activeDocuments: 0,
  upcomingExpiries: 0,
  overdueDocuments: 0,
  pendingRenewals: 0,
  pendingTasks: 0,
  upcomingTasks: 0,
};

export const employees: Employee[] = [];

export const documents: Document[] = [];

export const tasks: Task[] = [];

export const visaRecords: VisaRecord[] = [];

export const insurancePolicies: InsurancePolicy[] = [];

export const licenses: License[] = [];

export const recentActivities: Activity[] = [];

export const notifications: NotificationItem[] = [];

export interface UpcomingExpiryItem {
  id: string;
  document: string;
  holder: string;
  expiryDate: string;
  daysLeft: number;
  type: string;
}

export const upcomingExpiries: UpcomingExpiryItem[] = [];
