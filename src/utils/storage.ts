import { Activity } from '../types';
import { api } from '../services/api';

export function loadFromStorage<T>(key: string, defaultValue: T): T {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch {
    return defaultValue;
  }
}

export function saveToStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error('Failed to save to localStorage', err);
  }
}

export function loadActivities(): Activity[] {
  const stored = loadFromStorage<Activity[]>('prodesk_activities', []);
  return Array.isArray(stored) ? stored : [];
}

export function logActivity(
  action: string,
  entity: string,
  entityType: string,
  user: string = 'Admin User'
): Activity {
  const current = loadActivities();
  const newActivity: Activity = {
    id: `act-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    action,
    entity,
    entityType,
    user,
    timestamp: new Date().toISOString(),
  };

  const updated = [newActivity, ...current].slice(0, 50);
  saveToStorage('prodesk_activities', updated);

  // Persist to PostgreSQL database if online
  api.logActivity(newActivity).catch(() => {});

  // Notify components
  window.dispatchEvent(new CustomEvent('prodesk_activity_logged', { detail: newActivity }));
  window.dispatchEvent(new CustomEvent('prodesk_data_updated', { detail: { key: 'prodesk_activities' } }));
  window.dispatchEvent(new Event('storage'));

  return newActivity;
}
