import {
  Employee,
  Document,
  VisaRecord,
  InsurancePolicy,
  License,
  Task,
  Activity,
  DashboardStats,
} from '../types';
import { loadFromStorage, saveToStorage } from '../utils/storage';

const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
export const API_BASE = rawApiUrl
  ? rawApiUrl.endsWith('/api')
    ? rawApiUrl
    : `${rawApiUrl}/api`
  : '/api';

export interface ApiResult<T> {
  ok: boolean;
  data: T | null;
  error?: string;
  offline?: boolean;
  status?: number;
}

const DELETED_IDS_KEY = 'prodesk_deleted_ids';
const UNSYNCED_IDS_KEY = 'prodesk_unsynced_ids';
const DB_CONNECTED_ONCE_KEY = 'prodesk_db_connected_once';
export const AUTH_TOKEN_KEY = 'prodesk_access_token';
export const AUTH_TOKEN_EXP_KEY = 'prodesk_access_token_exp';

export function getStoredAuthToken(): string | null {
  try {
    const token = sessionStorage.getItem(AUTH_TOKEN_KEY) || localStorage.getItem(AUTH_TOKEN_KEY);
    const expStr = sessionStorage.getItem(AUTH_TOKEN_EXP_KEY) || localStorage.getItem(AUTH_TOKEN_EXP_KEY);
    if (!token) return null;
    if (expStr) {
      const exp = parseInt(expStr, 10);
      if (!isNaN(exp) && exp <= Math.floor(Date.now() / 1000)) {
        clearStoredAuthSession();
        return null;
      }
    }
    return token;
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string, expiresAt?: number): void {
  try {
    sessionStorage.setItem(AUTH_TOKEN_KEY, token);
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    if (expiresAt) {
      sessionStorage.setItem(AUTH_TOKEN_EXP_KEY, String(expiresAt));
      localStorage.setItem(AUTH_TOKEN_EXP_KEY, String(expiresAt));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredAuthSession(clearCachedData: boolean = false): void {
  try {
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
    sessionStorage.removeItem(AUTH_TOKEN_EXP_KEY);
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_TOKEN_EXP_KEY);
    localStorage.removeItem('prodesk_auth_user');
    localStorage.removeItem('prodesk_admin_password');
    if (clearCachedData) {
      localStorage.removeItem('prodesk_employees');
      localStorage.removeItem('prodesk_visas');
      localStorage.removeItem('prodesk_insurance');
      localStorage.removeItem('prodesk_licenses');
      localStorage.removeItem('prodesk_tasks');
      localStorage.removeItem('prodesk_documents');
      localStorage.removeItem('prodesk_activities');
    }
  } catch {
    // Ignore storage errors
  }
}

export function markIdDeleted(id?: string | null): void {
  if (!id) return;
  const strId = String(id);
  const current = loadFromStorage<string[]>(DELETED_IDS_KEY, []);
  if (!current.includes(strId)) {
    saveToStorage(DELETED_IDS_KEY, [...current.slice(-500), strId]);
  }
  clearIdUnsynced(strId);
}

export function getDeletedIdsSet(): Set<string> {
  return new Set(loadFromStorage<string[]>(DELETED_IDS_KEY, []).map(String));
}

export function markIdUnsynced(id?: string | null): void {
  if (!id) return;
  const strId = String(id);
  const current = loadFromStorage<string[]>(UNSYNCED_IDS_KEY, []);
  if (!current.includes(strId)) {
    saveToStorage(UNSYNCED_IDS_KEY, [...current.slice(-500), strId]);
  }
}

export function clearIdUnsynced(id?: string | null): void {
  if (!id) return;
  const strId = String(id);
  const current = loadFromStorage<string[]>(UNSYNCED_IDS_KEY, []);
  if (current.includes(strId)) {
    saveToStorage(
      UNSYNCED_IDS_KEY,
      current.filter((x) => x !== strId)
    );
  }
}

export function getUnsyncedIdsSet(): Set<string> {
  return new Set(loadFromStorage<string[]>(UNSYNCED_IDS_KEY, []).map(String));
}

/**
 * Synchronizes remote database records with browser localStorage so that:
 * 1. When connected to Cloud PostgreSQL, records created/edited/deleted on Mobile
 *    immediately reflect on Laptop (and vice versa).
 * 2. Any record created while offline (tracked in prodesk_unsynced_ids, or initial seed
 *    before the database has ever connected) is preserved and automatically pushed to PostgreSQL.
 */
function mergeRemoteWithLocal<T extends { id?: string }>(
  storageKey: string,
  remoteItems: T[],
  naturalKeyFn?: (item: T) => string
): T[] {
  const deletedIds = getDeletedIdsSet();
  const unsyncedIds = getUnsyncedIdsSet();
  const hasConnectedBefore = localStorage.getItem(DB_CONNECTED_ONCE_KEY) === 'true';
  const localItems = loadFromStorage<T[]>(storageKey, []);

  const cleanRemote = (Array.isArray(remoteItems) ? remoteItems : []).filter(
    (item) => item && (!item.id || !deletedIds.has(String(item.id)))
  );

  if (cleanRemote.length > 0) {
    localStorage.setItem(DB_CONNECTED_ONCE_KEY, 'true');
  }

  if (!Array.isArray(localItems) || localItems.length === 0) {
    saveToStorage(storageKey, cleanRemote);
    return cleanRemote;
  }

  const remoteIds = new Set(cleanRemote.map((r) => String(r.id || '')));
  const remoteNaturalKeys = new Set(
    naturalKeyFn ? cleanRemote.map((r) => naturalKeyFn(r)).filter(Boolean) : []
  );

  // If remote DB is brand new (0 items) and this browser has never synced before,
  // treat existing local items as unsynced seed data so nothing is lost.
  const treatAllLocalAsUnsynced = !hasConnectedBefore && cleanRemote.length === 0;

  const unsyncedLocal: T[] = [];
  for (const loc of localItems) {
    if (!loc) continue;
    const locId = String(loc.id || '');
    if (locId && deletedIds.has(locId)) continue;

    const isPendingOfflineItem = treatAllLocalAsUnsynced || (locId && unsyncedIds.has(locId));
    if (!isPendingOfflineItem) {
      continue;
    }

    const natKey = naturalKeyFn ? naturalKeyFn(loc) : '';
    const existsInRemote =
      (locId && remoteIds.has(locId)) || (Boolean(natKey) && remoteNaturalKeys.has(natKey));
    if (!existsInRemote) {
      unsyncedLocal.push(loc);
    } else if (locId) {
      clearIdUnsynced(locId);
    }
  }

  const merged = [...unsyncedLocal, ...cleanRemote];
  saveToStorage(storageKey, merged);

  if (unsyncedLocal.length > 0) {
    setTimeout(() => {
      api.syncBrowserDataToDatabase().catch(() => {});
    }, 250);
  }

  return merged;
}

export async function requestResult<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResult<T>> {
  try {
    const token = getStoredAuthToken();
    const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

    const res = await fetch(`${API_BASE}${endpoint}`, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...(options.headers as Record<string, string> | undefined),
      },
      ...options,
    });
    if ((options.method || 'GET').toUpperCase() !== 'GET' && res.ok) {
      invalidateApiGetCache();
    }

    if (res.status === 204) {
      return { ok: true, data: null, status: 204 };
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();

    if (!res.ok) {
      let detail = `Server returned HTTP ${res.status}`;
      let hasJsonDetail = false;
      if (contentType.includes('application/json')) {
        try {
          const errBody = await res.json();
          if (errBody && errBody.detail) {
            hasJsonDetail = true;
            detail = typeof errBody.detail === 'string'
              ? errBody.detail
              : JSON.stringify(errBody.detail);
          }
        } catch {
          // Ignore parse error on non-JSON error body
        }
      }

      if (res.status === 401 && !endpoint.startsWith('/auth/')) {
        clearStoredAuthSession(false);
        window.dispatchEvent(new CustomEvent('prodesk_auth_expired'));
      }

      const isDbConnectionError =
        /connection to server|operationalerror|connection refused|server database error|db_disconnected|not configured/i.test(
          detail
        );
      const isStaticOrOfflineHost =
        res.status === 405 ||
        (res.status === 404 && !hasJsonDetail) ||
        (res.status >= 500 && res.status <= 504) ||
        isDbConnectionError;

      console.warn(`API [${endpoint}] HTTP ${res.status}: ${detail}`);
      return {
        ok: false,
        data: null,
        error: detail,
        offline: isStaticOrOfflineHost,
        status: res.status,
      };
    }

    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        data: null,
        error: 'API returned non-JSON response (static host mode).',
        offline: true,
        status: res.status,
      };
    }

    const data = (await res.json()) as T;
    return { ok: true, data, status: res.status };
  } catch (err: any) {
    console.debug(`API endpoint ${endpoint} unreachable or offline.`, err);
    return {
      ok: false,
      data: null,
      error: err?.message || 'Backend server or database unreachable.',
      offline: true,
    };
  }
}

const inFlightGetRequests = new Map<string, Promise<any>>();
const recentGetCache = new Map<string, { timestamp: number; data: any }>();
const GET_CACHE_TTL_MS = 2500; // Reuse identical GET results within 2.5s window during page transitions

export function invalidateApiGetCache(): void {
  recentGetCache.clear();
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T | null> {
  const method = (options.method || 'GET').toUpperCase();
  if (method !== 'GET') {
    invalidateApiGetCache();
    const result = await requestResult<T>(endpoint, options);
    return result.ok ? result.data : null;
  }

  const now = Date.now();
  const cached = recentGetCache.get(endpoint);
  if (cached && now - cached.timestamp < GET_CACHE_TTL_MS) {
    return cached.data as T;
  }

  const existingPromise = inFlightGetRequests.get(endpoint);
  if (existingPromise) {
    return existingPromise as Promise<T | null>;
  }

  const fetchPromise = requestResult<T>(endpoint, options)
    .then((result) => {
      if (result.ok && result.data !== null) {
        recentGetCache.set(endpoint, { timestamp: Date.now(), data: result.data });
        return result.data;
      }
      return null;
    })
    .finally(() => {
      inFlightGetRequests.delete(endpoint);
    });

  inFlightGetRequests.set(endpoint, fetchPromise);
  return fetchPromise;
}

export function normalizeEmployee(emp: any, localMatch?: Employee): Employee {
  return {
    ...(localMatch || {}),
    ...emp,
    id: String(emp.id || localMatch?.id || Date.now()),
    employeeId: emp.employeeId ?? emp.employee_id ?? localMatch?.employeeId ?? 'EMP-001',
    firstName: emp.firstName ?? emp.first_name ?? localMatch?.firstName ?? '',
    lastName: emp.lastName ?? emp.last_name ?? localMatch?.lastName ?? '',
    email: emp.email ?? localMatch?.email ?? '',
    phone: emp.phone ?? localMatch?.phone ?? '',
    department: emp.department ?? localMatch?.department ?? 'Administration',
    designation: emp.designation ?? localMatch?.designation ?? 'Staff',
    nationality: emp.nationality ?? localMatch?.nationality ?? 'UAE',
    joinDate: emp.joinDate ?? emp.join_date ?? localMatch?.joinDate ?? new Date().toISOString().split('T')[0],
    status: emp.status ?? localMatch?.status ?? 'Active',
    dateOfBirth: emp.dateOfBirth ?? emp.date_of_birth ?? localMatch?.dateOfBirth ?? '',
    gender: emp.gender ?? localMatch?.gender ?? 'Male',
    maritalStatus: emp.maritalStatus ?? emp.marital_status ?? localMatch?.maritalStatus ?? 'Single',
    emergencyContactName: emp.emergencyContactName ?? emp.emergency_contact_name ?? localMatch?.emergencyContactName ?? '',
    emergencyContactPhone: emp.emergencyContactPhone ?? emp.emergency_contact_phone ?? localMatch?.emergencyContactPhone ?? '',
    passportNumber: emp.passportNumber ?? emp.passport_number ?? localMatch?.passportNumber ?? '',
    passportExpiry: emp.passportExpiry ?? emp.passport_expiry ?? localMatch?.passportExpiry ?? '',
    passportIssueDate: emp.passportIssueDate ?? emp.passport_issue_date ?? localMatch?.passportIssueDate ?? '',
    passportIssueCountry: emp.passportIssueCountry ?? emp.passport_issue_country ?? localMatch?.passportIssueCountry ?? '',
    passportPlaceOfBirth: emp.passportPlaceOfBirth ?? emp.passport_place_of_birth ?? localMatch?.passportPlaceOfBirth ?? '',
    visaNumber: emp.visaNumber ?? emp.visa_number ?? localMatch?.visaNumber ?? '',
    visaExpiry: emp.visaExpiry ?? emp.visa_expiry ?? localMatch?.visaExpiry ?? '',
    visaType: emp.visaType ?? emp.visa_type ?? localMatch?.visaType ?? '',
    visaIssueDate: emp.visaIssueDate ?? emp.visa_issue_date ?? localMatch?.visaIssueDate ?? '',
    visaSponsor: emp.visaSponsor ?? emp.visa_sponsor ?? localMatch?.visaSponsor ?? '',
    visaUidNumber: emp.visaUidNumber ?? emp.visa_uid_number ?? localMatch?.visaUidNumber ?? '',
    visaFileNumber: emp.visaFileNumber ?? emp.visa_file_number ?? localMatch?.visaFileNumber ?? '',
    visaStatus: emp.visaStatus ?? emp.visa_status ?? localMatch?.visaStatus ?? '',
    emiratesId: emp.emiratesId ?? emp.emirates_id ?? localMatch?.emiratesId ?? '',
    emiratesIdExpiry: emp.emiratesIdExpiry ?? emp.emirates_id_expiry ?? localMatch?.emiratesIdExpiry ?? '',
    emiratesIdIssueDate: emp.emiratesIdIssueDate ?? emp.emirates_id_issue_date ?? localMatch?.emiratesIdIssueDate ?? '',
    labourCardNumber: emp.labourCardNumber ?? emp.labourCard_number ?? emp.labour_card_number ?? localMatch?.labourCardNumber ?? '',
    labourCardExpiry: emp.labourCardExpiry ?? emp.labour_card_expiry ?? localMatch?.labourCardExpiry ?? '',
    labourCardIssueDate: emp.labourCardIssueDate ?? emp.labour_card_issue_date ?? localMatch?.labourCardIssueDate ?? '',
    labourCardPersonalNumber: emp.labourCardPersonalNumber ?? emp.labour_card_personal_number ?? localMatch?.labourCardPersonalNumber ?? '',
    tradeLicenseNumber: emp.tradeLicenseNumber ?? emp.trade_license_number ?? localMatch?.tradeLicenseNumber ?? '',
    tradeLicenseName: emp.tradeLicenseName ?? emp.trade_license_name ?? localMatch?.tradeLicenseName ?? '',
    tradeLicenseAuthority: emp.tradeLicenseAuthority ?? emp.trade_license_authority ?? localMatch?.tradeLicenseAuthority ?? '',
    tradeLicenseIssueDate: emp.tradeLicenseIssueDate ?? emp.trade_license_issue_date ?? localMatch?.tradeLicenseIssueDate ?? '',
    tradeLicenseExpiry: emp.tradeLicenseExpiry ?? emp.trade_license_expiry ?? localMatch?.tradeLicenseExpiry ?? '',
    tradeLicenseType: emp.tradeLicenseType ?? emp.trade_license_type ?? localMatch?.tradeLicenseType ?? '',
    healthInsuranceProvider: emp.healthInsuranceProvider ?? emp.health_insurance_provider ?? localMatch?.healthInsuranceProvider ?? '',
    healthInsurancePolicyNumber: emp.healthInsurancePolicyNumber ?? emp.health_insurance_policy_number ?? localMatch?.healthInsurancePolicyNumber ?? '',
    healthInsurancePlanType: emp.healthInsurancePlanType ?? emp.health_insurance_plan_type ?? localMatch?.healthInsurancePlanType ?? '',
    healthInsuranceStartDate: emp.healthInsuranceStartDate ?? emp.health_insurance_start_date ?? localMatch?.healthInsuranceStartDate ?? '',
    healthInsuranceEndDate: emp.healthInsuranceEndDate ?? emp.health_insurance_end_date ?? localMatch?.healthInsuranceEndDate ?? '',
    healthInsuranceCardNumber: emp.healthInsuranceCardNumber ?? emp.health_insurance_card_number ?? localMatch?.healthInsuranceCardNumber ?? '',
    healthInsuranceMembers: emp.healthInsuranceMembers ?? emp.health_insurance_members ?? localMatch?.healthInsuranceMembers ?? 1,
    tenancyContractNumber: emp.tenancyContractNumber ?? emp.tenancy_contract_number ?? localMatch?.tenancyContractNumber ?? '',
    tenancyLandlordName: emp.tenancyLandlordName ?? emp.tenancy_landlord_name ?? localMatch?.tenancyLandlordName ?? '',
    tenancyPropertyAddress: emp.tenancyPropertyAddress ?? emp.tenancy_property_address ?? localMatch?.tenancyPropertyAddress ?? '',
    tenancyStartDate: emp.tenancyStartDate ?? emp.tenancy_start_date ?? localMatch?.tenancyStartDate ?? '',
    tenancyEndDate: emp.tenancyEndDate ?? emp.tenancy_end_date ?? localMatch?.tenancyEndDate ?? '',
    tenancyEjariNumber: emp.tenancyEjariNumber ?? emp.tenancy_ejari_number ?? localMatch?.tenancyEjariNumber ?? '',
    tenancyAnnualRent: emp.tenancyAnnualRent ?? emp.tenancy_annual_rent ?? localMatch?.tenancyAnnualRent ?? '',
    vehiclePlateNumber: emp.vehiclePlateNumber ?? emp.vehicle_plate_number ?? localMatch?.vehiclePlateNumber ?? '',
    vehicleMake: emp.vehicleMake ?? emp.vehicle_make ?? localMatch?.vehicleMake ?? '',
    vehicleModel: emp.vehicleModel ?? emp.vehicle_model ?? localMatch?.vehicleModel ?? '',
    vehicleYear: emp.vehicleYear ?? emp.vehicle_year ?? localMatch?.vehicleYear ?? '',
    vehicleColor: emp.vehicleColor ?? emp.vehicle_color ?? localMatch?.vehicleColor ?? '',
    vehicleChassisNumber: emp.vehicleChassisNumber ?? emp.vehicle_chassis_number ?? localMatch?.vehicleChassisNumber ?? '',
    vehicleRegistrationExpiry: emp.vehicleRegistrationExpiry ?? emp.vehicle_registration_expiry ?? localMatch?.vehicleRegistrationExpiry ?? '',
    vehicleInsuranceExpiry: emp.vehicleInsuranceExpiry ?? emp.vehicle_insurance_expiry ?? localMatch?.vehicleInsuranceExpiry ?? '',
    vehicleMulkiyaNumber: emp.vehicleMulkiyaNumber ?? emp.vehicle_mulkiya_number ?? localMatch?.vehicleMulkiyaNumber ?? '',
    iloeExpiry: emp.iloeExpiry ?? emp.iloe_expiry ?? localMatch?.iloeExpiry ?? '',
    avatar: emp.avatar ?? localMatch?.avatar ?? '',
  };
}

let isSyncingToDb = false;
let lastFullRefreshTimestamp = 0;
let activeRefreshPromise: Promise<void> | null = null;

export const api = {
  // Authentication & Session Management
  login: async (username: string, password: string) => {
    return requestResult<{
      status: string;
      accessToken: string;
      tokenType: string;
      expiresAt: number;
      user: any;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },
  logout: async () => {
    return requestResult<{ status: string }>('/auth/logout', {
      method: 'POST',
    });
  },
  getCurrentUser: async () => {
    return requestResult<{ authenticated: boolean; user: any; expiresAt?: number }>('/auth/me');
  },
  changePassword: async (currentPassword: string, newPassword: string) => {
    return requestResult<{ status: string; accessToken: string; expiresAt: number }>(
      '/auth/change-password',
      {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      }
    );
  },

  // System Health
  checkHealth: async () => {
    return request<{
      status: string;
      system: string;
      database: string;
      database_name?: string;
      connected?: boolean;
      environment?: string;
      counts?: Record<string, number>;
      error?: string | null;
      version: string;
    }>('/health');
  },

  // Dashboard Stats
  getStats: async (): Promise<DashboardStats | null> => {
    return request<DashboardStats>('/stats');
  },

  // Employees
  getEmployees: async (): Promise<Employee[] | null> => {
    const res = await request<any[]>('/employees');
    if (!res) return null;
    const normalized = res.map((e) => normalizeEmployee(e));
    return mergeRemoteWithLocal<Employee>(
      'prodesk_employees',
      normalized,
      (e) => `${(e.firstName || '').trim().toLowerCase()}|${(e.lastName || '').trim().toLowerCase()}`
    );
  },
  createEmployeeResult: async (data: Partial<Employee>): Promise<ApiResult<Employee>> => {
    const res = await requestResult<any>('/employees', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res.ok && res.data) {
      localStorage.setItem(DB_CONNECTED_ONCE_KEY, 'true');
      clearIdUnsynced(data.id);
      clearIdUnsynced(res.data.id);
      return { ...res, data: normalizeEmployee(res.data) };
    }
    if (res.offline && data.id) {
      markIdUnsynced(data.id);
    }
    return res;
  },
  createEmployee: async (data: Partial<Employee>): Promise<Employee | null> => {
    const res = await api.createEmployeeResult(data);
    return res.ok ? res.data : null;
  },
  updateEmployeeResult: async (id: string, data: Partial<Employee>): Promise<ApiResult<Employee>> => {
    const res = await requestResult<any>(`/employees/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    if (res.ok && res.data) {
      localStorage.setItem(DB_CONNECTED_ONCE_KEY, 'true');
      clearIdUnsynced(id);
      return { ...res, data: normalizeEmployee(res.data) };
    }
    if (res.offline) {
      markIdUnsynced(id);
    }
    return res;
  },
  updateEmployee: async (id: string, data: Partial<Employee>): Promise<Employee | null> => {
    const res = await api.updateEmployeeResult(id, data);
    return res.ok ? res.data : null;
  },
  deleteEmployeeResult: async (id: string): Promise<ApiResult<null>> => {
    markIdDeleted(id);
    return requestResult<null>(`/employees/${id}`, { method: 'DELETE' });
  },
  deleteEmployee: async (id: string): Promise<boolean> => {
    const res = await api.deleteEmployeeResult(id);
    return res.ok || Boolean(res.offline);
  },

  // Documents
  getDocuments: async (): Promise<Document[] | null> => {
    const res = await request<Document[]>('/documents');
    if (!res) return null;
    return mergeRemoteWithLocal<Document>(
      'prodesk_documents',
      res,
      (d) => `${(d.title || '').trim().toLowerCase()}|${d.expiryDate || ''}`
    );
  },
  createDocumentResult: async (data: Partial<Document>): Promise<ApiResult<Document>> => {
    const res = await requestResult<Document>('/documents', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res.ok && res.data) {
      localStorage.setItem(DB_CONNECTED_ONCE_KEY, 'true');
      clearIdUnsynced(data.id);
      clearIdUnsynced(res.data.id);
    } else if (res.offline && data.id) {
      markIdUnsynced(data.id);
    }
    return res;
  },
  createDocument: async (data: Partial<Document>): Promise<Document | null> => {
    const res = await api.createDocumentResult(data);
    return res.ok ? res.data : null;
  },
  updateDocumentResult: async (id: string, data: Partial<Document>): Promise<ApiResult<Document>> => {
    const res = await requestResult<Document>(`/documents/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    if (res.ok) clearIdUnsynced(id);
    else if (res.offline) markIdUnsynced(id);
    return res;
  },
  updateDocument: async (id: string, data: Partial<Document>): Promise<Document | null> => {
    const res = await api.updateDocumentResult(id, data);
    return res.ok ? res.data : null;
  },
  deleteDocument: async (id: string): Promise<boolean> => {
    markIdDeleted(id);
    const res = await requestResult(`/documents/${id}`, { method: 'DELETE' });
    return res.ok || Boolean(res.offline);
  },

  // Visa Records
  getVisas: async (): Promise<VisaRecord[] | null> => {
    const res = await request<VisaRecord[]>('/visas');
    if (!res) return null;
    return mergeRemoteWithLocal<VisaRecord>(
      'prodesk_visas',
      res,
      (v) => `${(v.visaNumber || '').trim().toLowerCase()}|${(v.employeeName || '').trim().toLowerCase()}`
    );
  },
  createVisaResult: async (data: Partial<VisaRecord>): Promise<ApiResult<VisaRecord>> => {
    const res = await requestResult<VisaRecord>('/visas', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res.ok && res.data) {
      localStorage.setItem(DB_CONNECTED_ONCE_KEY, 'true');
      clearIdUnsynced(data.id);
      clearIdUnsynced(res.data.id);
    } else if (res.offline && data.id) {
      markIdUnsynced(data.id);
    }
    return res;
  },
  createVisa: async (data: Partial<VisaRecord>): Promise<VisaRecord | null> => {
    const res = await api.createVisaResult(data);
    return res.ok ? res.data : null;
  },
  updateVisaResult: async (id: string, data: Partial<VisaRecord>): Promise<ApiResult<VisaRecord>> => {
    const res = await requestResult<VisaRecord>(`/visas/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    if (res.ok) clearIdUnsynced(id);
    else if (res.offline) markIdUnsynced(id);
    return res;
  },
  updateVisa: async (id: string, data: Partial<VisaRecord>): Promise<VisaRecord | null> => {
    const res = await api.updateVisaResult(id, data);
    return res.ok ? res.data : null;
  },
  deleteVisaResult: async (id: string): Promise<ApiResult<null>> => {
    markIdDeleted(id);
    return requestResult<null>(`/visas/${id}`, { method: 'DELETE' });
  },
  deleteVisa: async (id: string): Promise<boolean> => {
    const res = await api.deleteVisaResult(id);
    return res.ok || Boolean(res.offline);
  },

  // Health Insurance
  getInsurance: async (): Promise<InsurancePolicy[] | null> => {
    const res = await request<InsurancePolicy[]>('/insurance');
    if (!res) return null;
    return mergeRemoteWithLocal<InsurancePolicy>(
      'prodesk_insurance',
      res,
      (p) => `${(p.policyNumber || '').trim().toLowerCase()}|${(p.employeeName || '').trim().toLowerCase()}`
    );
  },
  createInsuranceResult: async (data: Partial<InsurancePolicy>): Promise<ApiResult<InsurancePolicy>> => {
    const res = await requestResult<InsurancePolicy>('/insurance', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res.ok && res.data) {
      localStorage.setItem(DB_CONNECTED_ONCE_KEY, 'true');
      clearIdUnsynced(data.id);
      clearIdUnsynced(res.data.id);
    } else if (res.offline && data.id) {
      markIdUnsynced(data.id);
    }
    return res;
  },
  createInsurance: async (data: Partial<InsurancePolicy>): Promise<InsurancePolicy | null> => {
    const res = await api.createInsuranceResult(data);
    return res.ok ? res.data : null;
  },
  updateInsuranceResult: async (id: string, data: Partial<InsurancePolicy>): Promise<ApiResult<InsurancePolicy>> => {
    const res = await requestResult<InsurancePolicy>(`/insurance/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    if (res.ok) clearIdUnsynced(id);
    else if (res.offline) markIdUnsynced(id);
    return res;
  },
  updateInsurance: async (id: string, data: Partial<InsurancePolicy>): Promise<InsurancePolicy | null> => {
    const res = await api.updateInsuranceResult(id, data);
    return res.ok ? res.data : null;
  },
  deleteInsuranceResult: async (id: string): Promise<ApiResult<null>> => {
    markIdDeleted(id);
    return requestResult<null>(`/insurance/${id}`, { method: 'DELETE' });
  },
  deleteInsurance: async (id: string): Promise<boolean> => {
    const res = await api.deleteInsuranceResult(id);
    return res.ok || Boolean(res.offline);
  },

  // Trade Licenses
  getLicenses: async (): Promise<License[] | null> => {
    const res = await request<License[]>('/licenses');
    if (!res) return null;
    return mergeRemoteWithLocal<License>(
      'prodesk_licenses',
      res,
      (l) => `${(l.licenseNumber || '').trim().toLowerCase()}|${(l.licenseName || '').trim().toLowerCase()}`
    );
  },
  createLicenseResult: async (data: Partial<License>): Promise<ApiResult<License>> => {
    const res = await requestResult<License>('/licenses', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res.ok && res.data) {
      localStorage.setItem(DB_CONNECTED_ONCE_KEY, 'true');
      clearIdUnsynced(data.id);
      clearIdUnsynced(res.data.id);
    } else if (res.offline && data.id) {
      markIdUnsynced(data.id);
    }
    return res;
  },
  createLicense: async (data: Partial<License>): Promise<License | null> => {
    const res = await api.createLicenseResult(data);
    return res.ok ? res.data : null;
  },
  updateLicenseResult: async (id: string, data: Partial<License>): Promise<ApiResult<License>> => {
    const res = await requestResult<License>(`/licenses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    if (res.ok) clearIdUnsynced(id);
    else if (res.offline) markIdUnsynced(id);
    return res;
  },
  updateLicense: async (id: string, data: Partial<License>): Promise<License | null> => {
    const res = await api.updateLicenseResult(id, data);
    return res.ok ? res.data : null;
  },
  deleteLicenseResult: async (id: string): Promise<ApiResult<null>> => {
    markIdDeleted(id);
    return requestResult<null>(`/licenses/${id}`, { method: 'DELETE' });
  },
  deleteLicense: async (id: string): Promise<boolean> => {
    const res = await api.deleteLicenseResult(id);
    return res.ok || Boolean(res.offline);
  },

  // Office Tasks
  getTasks: async (): Promise<Task[] | null> => {
    const res = await request<Task[]>('/tasks');
    if (!res) return null;
    return mergeRemoteWithLocal<Task>(
      'prodesk_tasks',
      res,
      (t) => `${(t.title || '').trim().toLowerCase()}|${t.dueDate || ''}`
    );
  },
  createTaskResult: async (data: Partial<Task>): Promise<ApiResult<Task>> => {
    const res = await requestResult<Task>('/tasks', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res.ok && res.data) {
      localStorage.setItem(DB_CONNECTED_ONCE_KEY, 'true');
      clearIdUnsynced(data.id);
      clearIdUnsynced(res.data.id);
    } else if (res.offline && data.id) {
      markIdUnsynced(data.id);
    }
    return res;
  },
  createTask: async (data: Partial<Task>): Promise<Task | null> => {
    const res = await api.createTaskResult(data);
    return res.ok ? res.data : null;
  },
  updateTaskResult: async (id: string, data: Partial<Task>): Promise<ApiResult<Task>> => {
    const res = await requestResult<Task>(`/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    if (res.ok) clearIdUnsynced(id);
    else if (res.offline) markIdUnsynced(id);
    return res;
  },
  updateTask: async (id: string, data: Partial<Task>): Promise<Task | null> => {
    const res = await api.updateTaskResult(id, data);
    return res.ok ? res.data : null;
  },
  deleteTaskResult: async (id: string): Promise<ApiResult<null>> => {
    markIdDeleted(id);
    return requestResult<null>(`/tasks/${id}`, { method: 'DELETE' });
  },
  deleteTask: async (id: string): Promise<boolean> => {
    const res = await api.deleteTaskResult(id);
    return res.ok || Boolean(res.offline);
  },

  // Activities
  getActivities: async (): Promise<Activity[] | null> => {
    return request<Activity[]>('/activities');
  },
  logActivity: async (data: Partial<Activity>): Promise<Activity | null> => {
    return request<Activity>('/activities', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Persistent App Settings (Auth, Profile, Notification Preferences)
  getSettings: async () => {
    return request<{ settings: Record<string, any> }>('/settings');
  },
  updateSettings: async (settings: Record<string, any>) => {
    return requestResult<{ status: string; settings: Record<string, any> }>('/settings', {
      method: 'PUT',
      body: JSON.stringify({ settings }),
    });
  },

  // Full Database Backup & Restore
  exportBackup: async () => {
    return requestResult<any>('/backup/export');
  },
  importBackup: async (payload: any) => {
    return requestResult<{ status: string; summary: Record<string, any>; counts: Record<string, number> }>(
      '/backup/import',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  syncBrowserDataToDatabase: async () => {
    if (isSyncingToDb) {
      return { ok: false, data: null, offline: true };
    }
    isSyncingToDb = true;
    try {
      const settingsPayload: Record<string, any> = {};
      const adminProf = loadFromStorage<any>('prodesk_admin_profile', null);
      const notif = loadFromStorage<any>('prodesk_notif_settings', null);
      if (adminProf && Object.keys(adminProf).length > 0) settingsPayload.admin_profile = adminProf;
      if (notif && Object.keys(notif).length > 0) settingsPayload.notif_settings = notif;

      const payload = {
        employees: loadFromStorage<Employee[]>('prodesk_employees', []),
        visas: loadFromStorage<VisaRecord[]>('prodesk_visas', []),
        insurance: loadFromStorage<InsurancePolicy[]>('prodesk_insurance', []),
        licenses: loadFromStorage<License[]>('prodesk_licenses', []),
        tasks: loadFromStorage<Task[]>('prodesk_tasks', []),
        documents: loadFromStorage<Document[]>('prodesk_documents', []),
        activities: loadFromStorage<Activity[]>('prodesk_activities', []),
        settings: settingsPayload,
      };

      const res = await api.importBackup(payload);
      if (res.ok) {
        localStorage.setItem(DB_CONNECTED_ONCE_KEY, 'true');
        saveToStorage(UNSYNCED_IDS_KEY, []);
      }
      return res;
    } finally {
      isSyncingToDb = false;
    }
  },

  /**
   * Pulls latest data from Cloud PostgreSQL across all modules in a SINGLE HTTP request
   * (/api/sync/snapshot) instead of 6 separate requests, with automatic throttle & deduplication.
   */
  refreshAllFromServer: async (force: boolean = false) => {
    try {
      const now = Date.now();
      if (!force && now - lastFullRefreshTimestamp < 4000) {
        return;
      }
      if (activeRefreshPromise) {
        return activeRefreshPromise;
      }
      lastFullRefreshTimestamp = now;

      activeRefreshPromise = (async () => {
        const snapshot = await request<{
          employees: any[];
          visas: VisaRecord[];
          insurance: InsurancePolicy[];
          licenses: License[];
          tasks: Task[];
          documents: Document[];
        }>('/sync/snapshot');

        if (snapshot) {
          const normalizedEmps = (snapshot.employees || []).map((e) => normalizeEmployee(e));
          const emps = mergeRemoteWithLocal<Employee>(
            'prodesk_employees',
            normalizedEmps,
            (e) => `${(e.firstName || '').trim().toLowerCase()}|${(e.lastName || '').trim().toLowerCase()}`
          );
          const visas = mergeRemoteWithLocal<VisaRecord>(
            'prodesk_visas',
            snapshot.visas || [],
            (v) => `${(v.visaNumber || '').trim().toLowerCase()}|${(v.employeeName || '').trim().toLowerCase()}`
          );
          const ins = mergeRemoteWithLocal<InsurancePolicy>(
            'prodesk_insurance',
            snapshot.insurance || [],
            (p) => `${(p.policyNumber || '').trim().toLowerCase()}|${(p.employeeName || '').trim().toLowerCase()}`
          );
          const lics = mergeRemoteWithLocal<License>(
            'prodesk_licenses',
            snapshot.licenses || [],
            (l) => `${(l.licenseNumber || '').trim().toLowerCase()}|${(l.licenseName || '').trim().toLowerCase()}`
          );
          const tasks = mergeRemoteWithLocal<Task>(
            'prodesk_tasks',
            snapshot.tasks || [],
            (t) => `${(t.title || '').trim().toLowerCase()}|${t.dueDate || ''}`
          );
          const docs = mergeRemoteWithLocal<Document>(
            'prodesk_documents',
            snapshot.documents || [],
            (d) => `${(d.title || '').trim().toLowerCase()}|${d.expiryDate || ''}`
          );

          // Populate short-lived GET cache so individual page mounts resolve in 0ms without re-fetching
          const ts = Date.now();
          recentGetCache.set('/employees', { timestamp: ts, data: emps });
          recentGetCache.set('/visas', { timestamp: ts, data: visas });
          recentGetCache.set('/insurance', { timestamp: ts, data: ins });
          recentGetCache.set('/licenses', { timestamp: ts, data: lics });
          recentGetCache.set('/tasks', { timestamp: ts, data: tasks });
          recentGetCache.set('/documents', { timestamp: ts, data: docs });

          window.dispatchEvent(new CustomEvent('prodesk_data_updated'));
          return;
        }

        // Fallback if backend is on an older version without /sync/snapshot
        const [emps, visas, ins, lics, tasks, docs] = await Promise.all([
          api.getEmployees(),
          api.getVisas(),
          api.getInsurance(),
          api.getLicenses(),
          api.getTasks(),
          api.getDocuments(),
        ]);
        if (emps || visas || ins || lics || tasks || docs) {
          window.dispatchEvent(new CustomEvent('prodesk_data_updated'));
        }
      })().finally(() => {
        activeRefreshPromise = null;
      });

      await activeRefreshPromise;
    } catch {
      // Offline - silently skip
    }
  },

  // Reports
  getReportsSummary: async () => {
    return request<any>('/reports/summary');
  },
};
