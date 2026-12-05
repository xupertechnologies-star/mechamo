import {
  AgentAttendanceRecord,
  AgentDutyStatus,
  AgentPayoutRecord,
  AttendanceStatus,
  FieldAgentRecord,
  FieldAgentType,
  VehicleSpecialty,
} from '../data/fieldAgents';

// Session tokens stay strictly in JS memory (never localStorage or sessionStorage)
let adminBearerToken: string | null = null;
let fieldAgentBearerToken: string | null = null;

export function setAdminSessionToken(token: string | null) {
  adminBearerToken = token;
}

export function getAdminSessionToken(): string | null {
  return adminBearerToken;
}

export function setFieldAgentSessionToken(token: string | null) {
  fieldAgentBearerToken = token;
}

export function getFieldAgentSessionToken(): string | null {
  return fieldAgentBearerToken;
}

async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || `Request failed (${response.status})`);
  }
  return payload as T;
}

// =========================================================================
// ADMIN AUTHENTICATION APIs
// =========================================================================

export interface AdminAuthStatus {
  needsSetup: boolean;
  configuredViaEnv: boolean;
}

export async function fetchAdminAuthStatus(): Promise<AdminAuthStatus> {
  return apiRequest<AdminAuthStatus>('/api/admin/auth-status');
}

export async function bootstrapAdminAccount(params: {
  adminName: string;
  loginId: string;
  password: string;
}): Promise<{ token: string; admin: { id: string; name: string; loginId: string; email: string } }> {
  const res = await apiRequest<{
    token: string;
    admin: { id: string; name: string; loginId: string; email: string };
  }>('/api/admin/bootstrap', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  setAdminSessionToken(res.token);
  return res;
}

export async function loginAdminServer(params: {
  loginId: string;
  password: string;
}): Promise<{ token: string; admin: { id: string; name: string; loginId: string; email: string } }> {
  const res = await apiRequest<{
    token: string;
    admin: { id: string; name: string; loginId: string; email: string };
  }>('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  setAdminSessionToken(res.token);
  return res;
}

export async function logoutAdminServer(): Promise<void> {
  const token = getAdminSessionToken();
  setAdminSessionToken(null);
  if (!token) return;
  try {
    await apiRequest('/api/admin/logout', { method: 'POST' }, token);
  } catch {
    // Ignore network failures during sign-out
  }
}

// =========================================================================
// ADMIN AGENT, ATTENDANCE & PAYOUT MANAGEMENT APIs
// =========================================================================

export interface AdminWorkforceSnapshot {
  agents: FieldAgentRecord[];
  attendance: AgentAttendanceRecord[];
  payouts: AgentPayoutRecord[];
}

export async function fetchAdminWorkforce(): Promise<AdminWorkforceSnapshot> {
  return apiRequest<AdminWorkforceSnapshot>(
    '/api/admin/workforce',
    { method: 'GET' },
    getAdminSessionToken()
  );
}

export async function createFieldAgentApi(input: {
  name: string;
  loginId: string;
  password: string;
  agentType: FieldAgentType;
  vehicleSpecialty?: VehicleSpecialty;
  specializations: string[];
  cityZone: string;
  bayUnit: string;
  phone: string;
  email?: string;
  payoutRate: number;
}): Promise<{ agent: FieldAgentRecord }> {
  return apiRequest<{ agent: FieldAgentRecord }>(
    '/api/admin/agents',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    getAdminSessionToken()
  );
}

export async function updateFieldAgentApi(
  agentId: string,
  updates: {
    name?: string;
    loginId?: string;
    password?: string;
    agentType?: FieldAgentType;
    vehicleSpecialty?: VehicleSpecialty;
    specializations?: string[];
    cityZone?: string;
    bayUnit?: string;
    phone?: string;
    payoutRate?: number;
    active?: boolean;
  }
): Promise<{ agent: FieldAgentRecord }> {
  return apiRequest<{ agent: FieldAgentRecord }>(
    `/api/admin/agents/${encodeURIComponent(agentId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(updates),
    },
    getAdminSessionToken()
  );
}

export async function deleteFieldAgentApi(agentId: string): Promise<{ success: boolean }> {
  return apiRequest<{ success: boolean }>(
    `/api/admin/agents/${encodeURIComponent(agentId)}`,
    { method: 'DELETE' },
    getAdminSessionToken()
  );
}

export async function recordAttendanceApi(input: {
  agentId: string;
  date: string;
  status: AttendanceStatus;
  checkInTime?: string;
  checkOutTime?: string;
  notes?: string;
}): Promise<{ record: AgentAttendanceRecord }> {
  return apiRequest<{ record: AgentAttendanceRecord }>(
    '/api/admin/attendance',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    getAdminSessionToken()
  );
}

export async function recordPayoutApi(input: {
  agentId: string;
  amount: number;
  jobsCount: number;
  periodLabel: string;
  paymentMethod: 'UPI' | 'Bank Transfer' | 'Cash';
  referenceId?: string;
  notes?: string;
}): Promise<{ payout: AgentPayoutRecord }> {
  return apiRequest<{ payout: AgentPayoutRecord }>(
    '/api/admin/payouts',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    getAdminSessionToken()
  );
}

// =========================================================================
// FIELD AGENT APP AUTHENTICATION & SELF-PORTAL APIs
// =========================================================================

export async function loginFieldAgentApi(params: {
  loginId: string;
  password: string;
}): Promise<{
  token: string;
  agent: FieldAgentRecord;
  attendance: AgentAttendanceRecord[];
  payouts: AgentPayoutRecord[];
}> {
  const res = await apiRequest<{
    token: string;
    agent: FieldAgentRecord;
    attendance: AgentAttendanceRecord[];
    payouts: AgentPayoutRecord[];
  }>('/api/field-agent/login', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  setFieldAgentSessionToken(res.token);
  return res;
}

export async function logoutFieldAgentApi(): Promise<void> {
  const token = getFieldAgentSessionToken();
  setFieldAgentSessionToken(null);
  if (!token) return;
  try {
    await apiRequest('/api/field-agent/logout', { method: 'POST' }, token);
  } catch {
    // Ignore network failures on logout
  }
}

export async function fetchFieldAgentPortalData(): Promise<{
  agent: FieldAgentRecord;
  attendance: AgentAttendanceRecord[];
  payouts: AgentPayoutRecord[];
}> {
  return apiRequest<{
    agent: FieldAgentRecord;
    attendance: AgentAttendanceRecord[];
    payouts: AgentPayoutRecord[];
  }>('/api/field-agent/me', { method: 'GET' }, getFieldAgentSessionToken());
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
    getFieldAgentSessionToken()
  );
}
