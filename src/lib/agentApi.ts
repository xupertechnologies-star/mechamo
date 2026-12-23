import {
  AgentAttendanceRecord,
  AgentDutyStatus,
  AgentPayoutRecord,
  AttendanceStatus,
  FieldAgentRecord,
  FieldAgentType,
  VehicleSpecialty,
} from '../data/fieldAgents';
import { Booking, CostItem, PartDeliveryOrder } from '../data/seedData';
import { getFreshIdToken } from './firebase';

export class ApiHttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
  }
}

async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  explicitToken?: string | null,
  requireAuth = false
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  const token = explicitToken !== undefined ? explicitToken : requireAuth ? await getFreshIdToken() : null;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  } else if (requireAuth) {
    throw new ApiHttpError('Authentication required. Please sign in with Firebase Authentication.', 401);
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiHttpError(payload.error || `Request failed (${response.status})`, response.status);
  }
  return payload as T;
}

// =========================================================================
// RATE LIMITING HELPERS (BACKED BY SERVER SLIDING WINDOW)
// =========================================================================

export async function checkAuthRateLimit(
  scope: string,
  identifier?: string
): Promise<{ allowed: boolean; error?: string; retryAfterSec?: number }> {
  try {
    return await apiRequest<{ allowed: boolean; remaining?: number }>('/api/auth/check-limit', {
      method: 'POST',
      body: JSON.stringify({ scope, identifier }),
    });
  } catch (err) {
    if (err instanceof ApiHttpError && err.status === 429) {
      return { allowed: false, error: err.message };
    }
    return { allowed: true };
  }
}

export async function reportAuthAttempt(
  scope: string,
  identifier: string | undefined,
  success: boolean
): Promise<{ blocked: boolean; error?: string }> {
  try {
    return await apiRequest<{ blocked: boolean }>('/api/auth/report-attempt', {
      method: 'POST',
      body: JSON.stringify({ scope, identifier, success }),
    });
  } catch (err) {
    if (err instanceof ApiHttpError && err.status === 429) {
      return { blocked: true, error: err.message };
    }
    return { blocked: false };
  }
}

// =========================================================================
// ADMIN AUTHENTICATION APIs (FIREBASE ID TOKEN + REQUIRED ADMIN_PASSCODE)
// =========================================================================

export interface AdminAuthStatus {
  needsSetup: boolean;
  configuredViaEnv: boolean;
  setupLocked: boolean;
}

export interface AuthenticatedAdmin {
  id: string;
  uid: string;
  name: string;
  loginId: string;
  email: string;
}

export async function fetchAdminAuthStatus(): Promise<AdminAuthStatus> {
  return apiRequest<AdminAuthStatus>('/api/admin/auth-status');
}

export async function bootstrapAdminAccount(
  params: {
    adminName: string;
    adminPasscode: string;
  },
  idToken: string
): Promise<{ admin: AuthenticatedAdmin }> {
  return apiRequest<{ admin: AuthenticatedAdmin }>(
    '/api/admin/bootstrap',
    {
      method: 'POST',
      body: JSON.stringify(params),
    },
    idToken,
    true
  );
}

export async function startAdminSession(
  idToken?: string
): Promise<{ admin: AuthenticatedAdmin }> {
  return apiRequest<{ admin: AuthenticatedAdmin }>(
    '/api/admin/session',
    { method: 'POST' },
    idToken,
    true
  );
}

export async function logoutAdminServer(): Promise<void> {
  try {
    const token = await getFreshIdToken();
    if (!token) return;
    await apiRequest('/api/admin/logout', { method: 'POST' }, token, true);
  } catch {
    // Ignore network failures during sign-out
  }
}

// =========================================================================
// CUSTOMER BOOKINGS & PART ORDERS PERSISTENCE APIs
// =========================================================================

export async function createServerBookingApi(booking: Booking): Promise<{ booking: Booking }> {
  return apiRequest<{ booking: Booking }>(
    '/api/bookings',
    {
      method: 'POST',
      body: JSON.stringify(booking),
    },
    undefined,
    true
  );
}

export async function fetchBookingByIdApi(bookingId: string): Promise<{ booking: Booking }> {
  return apiRequest<{ booking: Booking }>(
    `/api/bookings/${encodeURIComponent(bookingId)}`,
    { method: 'GET' },
    undefined,
    true
  );
}

export async function approveBookingEstimateApi(bookingId: string): Promise<{ booking: Booking }> {
  return apiRequest<{ booking: Booking }>(
    `/api/bookings/${encodeURIComponent(bookingId)}/customer-approve`,
    { method: 'PATCH' },
    undefined,
    true
  );
}

export async function createServerPartOrderApi(
  order: PartDeliveryOrder,
  otpCode?: string
): Promise<{ order: PartDeliveryOrder }> {
  return apiRequest<{ order: PartDeliveryOrder }>(
    '/api/part-orders',
    {
      method: 'POST',
      body: JSON.stringify(otpCode ? { ...order, otpCode } : order),
    },
    undefined,
    true
  );
}

// =========================================================================
// ADMIN WORKFORCE, BOOKINGS, DELIVERIES, ATTENDANCE & PAYOUT APIs
// =========================================================================

export interface AdminWorkforceSnapshot {
  agents: FieldAgentRecord[];
  attendance: AgentAttendanceRecord[];
  payouts: AgentPayoutRecord[];
  bookings: Booking[];
  partOrders: PartDeliveryOrder[];
}

export async function fetchAdminWorkforce(): Promise<AdminWorkforceSnapshot> {
  return apiRequest<AdminWorkforceSnapshot>('/api/admin/workforce', { method: 'GET' }, undefined, true);
}

export async function createFieldAgentApi(input: {
  firebaseUid: string;
  name: string;
  email: string;
  loginId?: string;
  agentType: FieldAgentType;
  vehicleSpecialty?: VehicleSpecialty;
  specializations: string[];
  cityZone: string;
  bayUnit: string;
  phone: string;
  payoutRate: number;
}): Promise<{ agent: FieldAgentRecord; agents?: FieldAgentRecord[] }> {
  return apiRequest<{ agent: FieldAgentRecord; agents?: FieldAgentRecord[] }>(
    '/api/admin/agents',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    undefined,
    true
  );
}

export async function updateFieldAgentApi(
  agentId: string,
  updates: {
    name?: string;
    loginId?: string;
    email?: string;
    agentType?: FieldAgentType;
    vehicleSpecialty?: VehicleSpecialty;
    specializations?: string[];
    cityZone?: string;
    bayUnit?: string;
    phone?: string;
    payoutRate?: number;
    active?: boolean;
  }
): Promise<{
  agent: FieldAgentRecord;
  agents?: FieldAgentRecord[];
  attendance?: AgentAttendanceRecord[];
  payouts?: AgentPayoutRecord[];
  bookings?: Booking[];
  partOrders?: PartDeliveryOrder[];
}> {
  return apiRequest(
    `/api/admin/agents/${encodeURIComponent(agentId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(updates),
    },
    undefined,
    true
  );
}

export async function deleteFieldAgentApi(
  agentId: string
): Promise<{
  success: boolean;
  agents?: FieldAgentRecord[];
  bookings?: Booking[];
  partOrders?: PartDeliveryOrder[];
}> {
  return apiRequest(
    `/api/admin/agents/${encodeURIComponent(agentId)}`,
    { method: 'DELETE' },
    undefined,
    true
  );
}

export async function adminUpdateBookingApi(
  bookingId: string,
  updates: Partial<Booking>
): Promise<{ booking: Booking }> {
  return apiRequest<{ booking: Booking }>(
    `/api/admin/bookings/${encodeURIComponent(bookingId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(updates),
    },
    undefined,
    true
  );
}

export async function adminUpdatePartOrderApi(
  orderId: string,
  updates: Partial<PartDeliveryOrder>
): Promise<{ order: PartDeliveryOrder }> {
  return apiRequest<{ order: PartDeliveryOrder }>(
    `/api/admin/part-orders/${encodeURIComponent(orderId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(updates),
    },
    undefined,
    true
  );
}

export async function recordAttendanceApi(input: {
  agentId: string;
  date: string;
  status: AttendanceStatus;
  checkInTime?: string;
  checkOutTime?: string;
  notes?: string;
}): Promise<{ record: AgentAttendanceRecord; attendance?: AgentAttendanceRecord[] }> {
  return apiRequest<{ record: AgentAttendanceRecord; attendance?: AgentAttendanceRecord[] }>(
    '/api/admin/attendance',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    undefined,
    true
  );
}

export async function deleteAttendanceApi(
  attendanceId: string
): Promise<{ success: boolean; attendance?: AgentAttendanceRecord[] }> {
  return apiRequest(
    `/api/admin/attendance/${encodeURIComponent(attendanceId)}`,
    { method: 'DELETE' },
    undefined,
    true
  );
}

export async function recordPayoutApi(input: {
  agentId: string;
  amount: number;
  jobsCount: number;
  periodLabel: string;
  paymentMethod: 'UPI' | 'Bank Transfer' | 'Cash';
  status?: 'Paid' | 'Pending';
  referenceId?: string;
  notes?: string;
}): Promise<{ payout: AgentPayoutRecord; payouts?: AgentPayoutRecord[] }> {
  return apiRequest<{ payout: AgentPayoutRecord; payouts?: AgentPayoutRecord[] }>(
    '/api/admin/payouts',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    undefined,
    true
  );
}

export async function updatePayoutApi(
  payoutId: string,
  updates: {
    status?: 'Paid' | 'Pending';
    referenceId?: string;
    paymentMethod?: 'UPI' | 'Bank Transfer' | 'Cash';
    notes?: string;
  }
): Promise<{ payout: AgentPayoutRecord; payouts?: AgentPayoutRecord[] }> {
  return apiRequest(
    `/api/admin/payouts/${encodeURIComponent(payoutId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(updates),
    },
    undefined,
    true
  );
}

export async function deletePayoutApi(
  payoutId: string
): Promise<{ success: boolean; payouts?: AgentPayoutRecord[] }> {
  return apiRequest(
    `/api/admin/payouts/${encodeURIComponent(payoutId)}`,
    { method: 'DELETE' },
    undefined,
    true
  );
}

// =========================================================================
// FIELD AGENT APP AUTHENTICATION & STRICTLY SCOPED SELF-PORTAL APIs
// =========================================================================

export interface FieldAgentSessionPayload {
  agent: FieldAgentRecord;
  attendance: AgentAttendanceRecord[];
  payouts: AgentPayoutRecord[];
  bookings: Booking[];
  partOrders: PartDeliveryOrder[];
}

export async function startFieldAgentSession(
  idToken?: string
): Promise<FieldAgentSessionPayload> {
  return apiRequest<FieldAgentSessionPayload>(
    '/api/field-agent/session',
    { method: 'POST' },
    idToken,
    true
  );
}

export async function logoutFieldAgentApi(): Promise<void> {
  try {
    const token = await getFreshIdToken();
    if (!token) return;
    await apiRequest('/api/field-agent/logout', { method: 'POST' }, token, true);
  } catch {
    // Ignore network failures on logout
  }
}

export async function fetchFieldAgentPortalData(): Promise<FieldAgentSessionPayload> {
  return apiRequest<FieldAgentSessionPayload>(
    '/api/field-agent/me',
    { method: 'GET' },
    undefined,
    true
  );
}

export async function updateFieldAgentDutyStatusApi(
  dutyStatus: AgentDutyStatus
): Promise<{ agent: FieldAgentRecord }> {
  return apiRequest<{ agent: FieldAgentRecord }>(
    '/api/field-agent/duty-status',
    {
      method: 'PATCH',
      body: JSON.stringify({ dutyStatus }),
    },
    undefined,
    true
  );
}

export async function fieldAgentAcceptBookingApi(bookingId: string): Promise<{ booking: Booking }> {
  return apiRequest<{ booking: Booking }>(
    `/api/field-agent/bookings/${encodeURIComponent(bookingId)}/accept`,
    { method: 'PATCH' },
    undefined,
    true
  );
}

export async function fieldAgentCancelBookingApi(
  bookingId: string,
  reason: string
): Promise<{ booking: Booking }> {
  return apiRequest<{ booking: Booking }>(
    `/api/field-agent/bookings/${encodeURIComponent(bookingId)}/cancel`,
    {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    },
    undefined,
    true
  );
}

export async function fieldAgentUpdateEstimationApi(
  bookingId: string,
  costItems: CostItem[]
): Promise<{ booking: Booking }> {
  return apiRequest<{ booking: Booking }>(
    `/api/field-agent/bookings/${encodeURIComponent(bookingId)}/estimation`,
    {
      method: 'PATCH',
      body: JSON.stringify({ cost_items: costItems }),
    },
    undefined,
    true
  );
}

export async function fieldAgentUpdatePartOrderStatusApi(
  orderId: string,
  status: 'Out for Delivery' | 'Delivered',
  otpCode?: string
): Promise<{ order: PartDeliveryOrder }> {
  return apiRequest<{ order: PartDeliveryOrder }>(
    `/api/field-agent/part-orders/${encodeURIComponent(orderId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status, otpCode }),
    },
    undefined,
    true
  );
}
