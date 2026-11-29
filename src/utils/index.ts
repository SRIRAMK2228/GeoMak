// GEOMAK UAE – Utility Functions

import {
  format,
  parseISO,
  differenceInDays,
  isAfter,
  isBefore,
  intervalToDuration,
  startOfDay,
  addDays,
} from 'date-fns';

// Helper to sanitize any date string and clamp years to 4 digits
export function sanitizeDate(dateStr: string): string {
  if (!dateStr || typeof dateStr !== 'string') return '';
  const trimmed = dateStr.trim();
  const match = trimmed.match(/^(\+?\d{4,6})[-/](\d{1,2})[-/](\d{1,2})/);
  if (match) {
    const year = match[1].replace('+', '').slice(0, 4);
    const month = match[2].padStart(2, '0');
    const day = match[3].padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return trimmed;
}

export function formatDate(date: string): string {
  if (!date || typeof date !== 'string') return '';
  const trimmed = date.trim();
  if (!trimmed) return '';

  try {
    // If it matches YYYY-MM-DD or YYYY/MM/DD (with optional time)
    const isoMatch = trimmed.match(/^(\+?\d{4,6})[-/](\d{1,2})[-/](\d{1,2})/);
    if (isoMatch) {
      const year = isoMatch[1].replace('+', '').slice(0, 4);
      const month = isoMatch[2].padStart(2, '0');
      const day = isoMatch[3].padStart(2, '0');
      return `${day} - ${month} - ${year}`;
    }

    // If it matches DD-MM-YYYY or DD/MM/YYYY
    const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (dmyMatch) {
      const day = dmyMatch[1].padStart(2, '0');
      const month = dmyMatch[2].padStart(2, '0');
      const year = dmyMatch[3];
      return `${day} - ${month} - ${year}`;
    }

    const parsed = parseISO(trimmed);
    if (!isNaN(parsed.getTime())) {
      return format(parsed, 'dd - MM - yyyy');
    }
    return trimmed;
  } catch {
    return trimmed;
  }
}

export function formatDateTime(date: string): string {
  if (!date || typeof date !== 'string') return '';
  const trimmed = date.trim();
  if (!trimmed) return '';

  try {
    const parsed = parseISO(trimmed);
    if (!isNaN(parsed.getTime())) {
      return format(parsed, 'dd - MM - yyyy, HH:mm');
    }
    return formatDate(trimmed);
  } catch {
    return formatDate(trimmed);
  }
}

export function daysUntilExpiry(expiryDate: string): number {
  try {
    const clean = sanitizeDate(expiryDate);
    return differenceInDays(parseISO(clean), new Date());
  } catch {
    return 0;
  }
}

/**
 * Formats an expiry date or days-left count into human-readable duration units:
 * 1. If < 30 days: e.g. "28 days", "29 days", "1 day", "Today"
 * 2. If >= 30 days: breaks down into months (e.g. "1 month", "2 months", "1 month, 5 days")
 * 3. If >= 12 months: breaks down into years (e.g. "1 year", "1 year, 2 months", "1 year, 2 months, 25 days")
 * 4. Past/Expired: "Expired (5 days ago)", "Expired (1 month ago)", "Expired (1 year, 2 months ago)"
 */
export function formatExpiryDuration(dateStr?: string, fallbackDays?: number): string {
  const today = startOfDay(new Date());
  let target: Date | null = null;

  if (dateStr && typeof dateStr === 'string' && dateStr.trim()) {
    const clean = sanitizeDate(dateStr);
    const parsed = parseISO(clean);
    if (!isNaN(parsed.getTime())) {
      target = startOfDay(parsed);
    }
  }

  if (!target && typeof fallbackDays === 'number' && !isNaN(fallbackDays)) {
    target = startOfDay(addDays(today, fallbackDays));
  }

  if (!target) return '';

  const diffDays = differenceInDays(target, today);
  if (diffDays === 0) {
    return 'Expires today';
  }

  const isPast = diffDays < 0;
  const start = isPast ? target : today;
  const end = isPast ? today : target;

  const duration = intervalToDuration({ start, end });
  const years = duration.years || 0;
  const months = duration.months || 0;
  const days = duration.days || 0;

  const parts: string[] = [];
  if (years > 0) {
    parts.push(years === 1 ? '1 year' : `${years} years`);
  }
  if (months > 0) {
    parts.push(months === 1 ? '1 month' : `${months} months`);
  }
  if (days > 0) {
    parts.push(days === 1 ? '1 day' : `${days} days`);
  }

  if (parts.length === 0) {
    return isPast ? 'Expired today' : 'Expires today';
  }

  const formatted = parts.join(', ');
  return isPast ? `Expired (${formatted} ago)` : formatted;
}

export function getExpiryStatus(expiryDate: string): 'Valid' | 'Expiring Soon' | 'Expired' {
  const days = daysUntilExpiry(expiryDate);
  if (days < 0) return 'Expired';
  if (days <= 30) return 'Expiring Soon';
  return 'Valid';
}

export function getStatusColor(status: string): string {
  const statusMap: Record<string, string> = {
    'Active': 'success',
    'Valid': 'success',
    'Completed': 'success',
    'Expiring Soon': 'warning',
    'In Progress': 'info',
    'In Process': 'info',
    'Upcoming': 'info',
    'Pending': 'warning',
    'Pending Renewal': 'warning',
    'On Leave': 'warning',
    'To Do': 'neutral',
    'Inactive': 'neutral',
    'Expired': 'danger',
    'Overdue': 'danger',
    'Over Due': 'danger',
    'Terminated': 'danger',
    'Cancelled': 'danger',
    'Urgent': 'danger',
    'High': 'warning',
    'Medium': 'info',
    'Low': 'neutral',
  };
  return statusMap[status] || 'neutral';
}

export function formatCurrency(amount: number, currency = 'AED'): string {
  return `${currency} ${amount.toLocaleString('en-AE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}

export function filterBySearch<T extends Record<string, any>>(
  items: T[],
  searchTerm: string,
  fields: (keyof T)[]
): T[] {
  if (!Array.isArray(items)) return [];
  if (!searchTerm || !searchTerm.trim()) return items;
  const term = searchTerm.toLowerCase();
  return items.filter((item) =>
    item && fields.some((field) => {
      const value = item[field];
      return value != null && String(value).toLowerCase().includes(term);
    })
  );
}

export function sortItems<T>(
  items: T[],
  key: keyof T,
  direction: 'asc' | 'desc'
): T[] {
  if (!Array.isArray(items)) return [];
  return [...items].sort((a, b) => {
    if (!a && !b) return 0;
    if (!a) return 1;
    if (!b) return -1;
    const aVal = a[key];
    const bVal = b[key];
    if (aVal == null) return 1;
    if (bVal == null) return -1;
    const comparison = String(aVal).localeCompare(String(bVal), undefined, { numeric: true });
    return direction === 'asc' ? comparison : -comparison;
  });
}

export function paginate<T>(items: T[], page: number, pageSize: number): T[] {
  if (!Array.isArray(items)) return [];
  const start = (page - 1) * pageSize;
  return items.slice(start, start + pageSize);
}

export function classNames(...classes: (string | false | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}
