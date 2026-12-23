import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Query,
  type DocumentData,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import type { Booking, PartDeliveryOrder } from '../data/seedData';
import type {
  AgentAttendanceRecord,
  AgentDutyStatus,
  AgentPayoutRecord,
  FieldAgentRecord,
  FieldAgentType,
  VehicleSpecialty,
} from '../data/fieldAgents';
import type {
  CatalogPart,
  CatalogService,
  VehicleModel,
} from '../data/vehicleCatalog';

export interface FirestoreOpResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
  permissionDenied?: boolean;
}

const ADMIN_UID_HINT =
  'Firestore denied write access. Ensure your Admin UID document exists at staff_roles/<ADMIN_UID> with role: "admin" and active: true in Firestore Console.';

function isPermissionDeniedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  const code =
    err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';
  return (
    code === 'permission-denied' ||
    msg.toLowerCase().includes('missing or insufficient permissions') ||
    msg.toLowerCase().includes('permission-denied')
  );
}

function formatFsError(err: unknown, context: string): { error: string; permissionDenied: boolean } {
  const denied = isPermissionDeniedError(err);
  if (denied) {
    return { error: ADMIN_UID_HINT, permissionDenied: true };
  }
  const msg = err instanceof Error ? err.message : String(err || '');
  return { error: msg || `Failed to ${context}.`, permissionDenied: false };
}

function stripUndefined<T>(val: T): T {
  if (val === null || val === undefined) return val;
  if (Array.isArray(val)) {
    return val.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (typeof val === 'object' && !(val instanceof Date)) {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        cleaned[k] = stripUndefined(v);
      }
    }
    return cleaned as T;
  }
  return val;
}

function clampStr(val: string | undefined, max: number): string | undefined {
  if (val === undefined) return undefined;
  return val.trim().slice(0, max);
}

function sanitizeId(raw: string, max = 64): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  return (cleaned || `item_${Date.now()}`).slice(0, max);
}

// =========================================================================
// BOOKINGS
// =========================================================================

const ALLOWED_BOOKING_KEYS = [
  'id',
  'customer_id',
  'customer_name',
  'phone',
  'address',
  'vehicle',
  'vehicle_type',
  'fuel_type',
  'service_type',
  'preferred_date',
  'preferred_time',
  'problem_description',
  'status',
  'inspection_date',
  'inspection_time',
  'estimated_completion',
  'issue_note',
  'assigned_agent_id',
  'assigned_agent',
  'bay_unit',
  'allocated_zone',
  'cost_items',
  'photos',
  'telemetry',
  'warranty',
  'payment_method',
  'signoff_signature',
  'customer_approved',
  'mechanic_accepted',
  'payment_status',
  'delivery_confirmed',
  'cancelled_by',
  'cancellation_reason',
  'createdAt',
  'updatedAt',
] as const;

function sanitizeBookingPayload(booking: Booking): Record<string, unknown> {
  const raw = booking as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of ALLOWED_BOOKING_KEYS) {
    if (raw[key] !== undefined) {
      out[key] = raw[key];
    }
  }
  out.id = sanitizeId(String(booking.id || `MP-${Date.now()}`), 64);
  out.customer_id = String(booking.customer_id || auth.currentUser?.uid || '').slice(0, 128);
  out.customer_name = clampStr(booking.customer_name, 120) || 'Customer';
  out.phone = clampStr(booking.phone, 40) || 'N/A';
  out.vehicle = clampStr(booking.vehicle, 200) || 'Vehicle';
  out.address = clampStr(booking.address, 300);
  out.service_type = clampStr(booking.service_type, 60);
  out.preferred_date = clampStr(booking.preferred_date, 60);
  out.preferred_time = clampStr(booking.preferred_time, 60);
  out.problem_description = clampStr(booking.problem_description, 1000);
  out.inspection_date = clampStr(booking.inspection_date, 60);
  out.inspection_time = clampStr(booking.inspection_time, 60);
  out.estimated_completion = clampStr(booking.estimated_completion, 100);
  out.issue_note = clampStr(booking.issue_note, 1000);
  out.assigned_agent_id = booking.assigned_agent_id ? String(booking.assigned_agent_id).slice(0, 128) : undefined;
  out.assigned_agent = clampStr(booking.assigned_agent, 120);
  out.bay_unit = clampStr(booking.bay_unit, 120);
  out.allocated_zone = clampStr(booking.allocated_zone, 100);
  out.cancelled_by = clampStr(booking.cancelled_by, 120);
  out.cancellation_reason = clampStr(booking.cancellation_reason, 300);
  out.signoff_signature = clampStr(booking.signoff_signature, 200);
  if (Array.isArray(booking.cost_items)) {
    out.cost_items = booking.cost_items.slice(0, 60);
  }
  if (Array.isArray(booking.photos)) {
    out.photos = booking.photos.slice(0, 20);
  }
  out.createdAt = booking.createdAt || new Date().toISOString();
  out.updatedAt = new Date().toISOString();
  return stripUndefined(out);
}

export function subscribeBookingsByRole(
  role: 'admin' | 'customer' | 'mechanic' | 'delivery' | 'agent',
  uid: string,
  onData: (bookings: Booking[]) => void,
  onError?: (error: string, permissionDenied: boolean) => void
): () => void {
  if (!uid) {
    onData([]);
    return () => {};
  }
  let q: Query<DocumentData>;
  if (role === 'admin') {
    q = query(collection(db, 'bookings'), limit(200));
  } else if (role === 'customer') {
    q = query(collection(db, 'bookings'), where('customer_id', '==', uid), limit(100));
  } else {
    q = query(collection(db, 'bookings'), where('assigned_agent_id', '==', uid), limit(100));
  }

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Booking[] = [];
      snapshot.forEach((docSnap) => {
        const b = docSnap.data() as Booking;
        if (b.cost_items && Array.isArray(b.cost_items)) {
          const seen = new Set<string>();
          b.cost_items = b.cost_items.map((ci, idx) => {
            let id = ci.id || `ci-${idx}`;
            if (seen.has(id)) id = `${id}-${idx}`;
            seen.add(id);
            return { ...ci, id };
          });
        }
        items.push({ ...b, id: b.id || docSnap.id });
      });
      items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onData(items);
    },
    (err) => {
      const info = formatFsError(err, 'subscribe bookings');
      onError?.(info.error, info.permissionDenied);
    }
  );
}

export async function createBookingDoc(booking: Booking): Promise<FirestoreOpResult<Booking>> {
  if (!auth.currentUser) {
    return { success: false, error: 'Please sign in before submitting a booking.' };
  }
  try {
    const clean = sanitizeBookingPayload(booking);
    const id = String(clean.id);
    await setDoc(doc(db, 'bookings', id), clean);
    return { success: true, data: clean as unknown as Booking };
  } catch (err) {
    const info = formatFsError(err, 'save booking');
    return { success: false, ...info };
  }
}

export async function updateBookingDoc(
  bookingId: string,
  updates: Partial<Booking>
): Promise<FirestoreOpResult> {
  if (!auth.currentUser) {
    return { success: false, error: 'Please sign in to update this booking.' };
  }
  try {
    const filtered: Record<string, unknown> = {};
    const raw = updates as Record<string, unknown>;
    for (const key of ALLOWED_BOOKING_KEYS) {
      if (key !== 'id' && key !== 'customer_id' && raw[key] !== undefined) {
        filtered[key] = raw[key];
      }
    }
    if (Array.isArray(filtered.cost_items)) {
      filtered.cost_items = (filtered.cost_items as unknown[]).slice(0, 60);
    }
    if (Array.isArray(filtered.photos)) {
      filtered.photos = (filtered.photos as unknown[]).slice(0, 20);
    }
    filtered.updatedAt = new Date().toISOString();
    await updateDoc(doc(db, 'bookings', bookingId), stripUndefined(filtered));
    return { success: true };
  } catch (err) {
    const info = formatFsError(err, 'update booking');
    return { success: false, ...info };
  }
}

// =========================================================================
// PART DELIVERY ORDERS
// =========================================================================

const ALLOWED_ORDER_KEYS = [
  'id',
  'customer_id',
  'customer_name',
  'phone',
  'delivery_address',
  'delivery_zone',
  'vehicle_target',
  'items',
  'subtotal',
  'deliveryFee',
  'totalAmount',
  'paymentMethod',
  'paymentStatus',
  'status',
  'orderDate',
  'estimatedDelivery',
  'assigned_agent',
  'assigned_agent_id',
  'bay_unit',
  'trackingNumber',
  'currentStepIndex',
  'deliveryNotes',
  'updatedAt',
] as const;

function sanitizePartOrderPayload(order: PartDeliveryOrder): Record<string, unknown> {
  const raw = order as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of ALLOWED_ORDER_KEYS) {
    if (raw[key] !== undefined) {
      out[key] = raw[key];
    }
  }
  out.id = sanitizeId(String(order.id || `MP-PRT-${Date.now()}`), 64);
  out.customer_id = String(order.customer_id || auth.currentUser?.uid || '').slice(0, 128);
  out.customer_name = clampStr(order.customer_name, 120) || 'Customer';
  out.phone = clampStr(order.phone, 40);
  out.delivery_address = clampStr(order.delivery_address, 300);
  out.delivery_zone = clampStr(order.delivery_zone, 100);
  out.vehicle_target = clampStr(order.vehicle_target, 160);
  out.orderDate = clampStr(order.orderDate, 60);
  out.estimatedDelivery = clampStr(order.estimatedDelivery, 100);
  out.assigned_agent = clampStr(order.assigned_agent, 120);
  out.assigned_agent_id = order.assigned_agent_id ? String(order.assigned_agent_id).slice(0, 128) : undefined;
  out.bay_unit = clampStr(order.bay_unit, 120);
  out.trackingNumber = clampStr(order.trackingNumber, 60);
  out.deliveryNotes = clampStr(order.deliveryNotes, 300);
  out.paymentMethod = 'Cash on Delivery';
  out.subtotal = Math.max(0, Number(order.subtotal) || 0);
  out.deliveryFee = Math.max(0, Number(order.deliveryFee) || 0);
  out.totalAmount = Math.max(0, Number(order.totalAmount) || 0);
  if (Array.isArray(order.items)) {
    out.items = order.items.slice(0, 30);
  }
  if (order.currentStepIndex !== undefined) {
    out.currentStepIndex = Math.min(5, Math.max(0, Number(order.currentStepIndex) || 0));
  }
  out.updatedAt = new Date().toISOString();
  return stripUndefined(out);
}

export function subscribePartOrdersByRole(
  role: 'admin' | 'customer' | 'mechanic' | 'delivery' | 'agent',
  uid: string,
  onData: (orders: PartDeliveryOrder[]) => void,
  onError?: (error: string, permissionDenied: boolean) => void
): () => void {
  if (!uid) {
    onData([]);
    return () => {};
  }
  let q: Query<DocumentData>;
  if (role === 'admin') {
    q = query(collection(db, 'part_orders'), limit(200));
  } else if (role === 'customer') {
    q = query(collection(db, 'part_orders'), where('customer_id', '==', uid), limit(100));
  } else {
    q = query(collection(db, 'part_orders'), where('assigned_agent_id', '==', uid), limit(100));
  }

  return onSnapshot(
    q,
    (snapshot) => {
      const items: PartDeliveryOrder[] = [];
      snapshot.forEach((docSnap) => {
        const o = docSnap.data() as PartDeliveryOrder;
        items.push({ ...o, id: o.id || docSnap.id });
      });
      items.sort((a, b) => ((b as unknown as { updatedAt?: string }).updatedAt || '').localeCompare((a as unknown as { updatedAt?: string }).updatedAt || ''));
      onData(items);
    },
    (err) => {
      const info = formatFsError(err, 'subscribe part orders');
      onError?.(info.error, info.permissionDenied);
    }
  );
}

export async function createPartOrderDoc(
  order: PartDeliveryOrder
): Promise<FirestoreOpResult<PartDeliveryOrder>> {
  if (!auth.currentUser) {
    return { success: false, error: 'Please sign in before placing a spare parts order.' };
  }
  try {
    const clean = sanitizePartOrderPayload(order);
    clean.paymentMethod = 'Cash on Delivery';
    clean.paymentStatus = 'Pending';
    await setDoc(doc(db, 'part_orders', String(clean.id)), clean);
    return { success: true, data: clean as unknown as PartDeliveryOrder };
  } catch (err) {
    const info = formatFsError(err, 'save part order');
    return { success: false, ...info };
  }
}

export async function saveOrderOtpDoc(
  orderId: string,
  customerId: string,
  otpCode: string
): Promise<FirestoreOpResult> {
  if (!auth.currentUser || auth.currentUser.uid !== customerId) {
    return { success: false, error: 'Only the owning customer can store a handover OTP.' };
  }
  const safeOrderId = sanitizeId(orderId, 64);
  const cleanOtp = otpCode.replace(/\D/g, '').slice(0, 6);
  if (cleanOtp.length < 4) {
    return { success: false, error: 'Invalid OTP format.' };
  }
  try {
    await setDoc(doc(db, 'order_otps', safeOrderId), {
      id: safeOrderId,
      orderId: safeOrderId,
      customer_id: customerId,
      otpCode: cleanOtp,
      createdAt: new Date().toISOString(),
    });
    return { success: true };
  } catch (err) {
    const info = formatFsError(err, 'save handover OTP');
    return { success: false, ...info };
  }
}

export async function getOrderOtpDoc(orderId: string): Promise<string | null> {
  if (!auth.currentUser || !orderId) return null;
  try {
    const snap = await getDoc(doc(db, 'order_otps', sanitizeId(orderId, 64)));
    if (!snap.exists()) return null;
    const data = snap.data() as { customer_id?: string; otpCode?: string };
    if (data.customer_id !== auth.currentUser.uid) return null;
    return typeof data.otpCode === 'string' ? data.otpCode : null;
  } catch {
    return null;
  }
}

export async function updatePartOrderDoc(
  orderId: string,
  updates: Partial<PartDeliveryOrder>
): Promise<FirestoreOpResult> {
  if (!auth.currentUser) {
    return { success: false, error: 'Please sign in to update this order.' };
  }
  try {
    const filtered: Record<string, unknown> = {};
    const raw = updates as Record<string, unknown>;
    for (const key of ALLOWED_ORDER_KEYS) {
      if (key !== 'id' && key !== 'customer_id' && raw[key] !== undefined) {
        filtered[key] = raw[key];
      }
    }
    filtered.updatedAt = new Date().toISOString();
    await updateDoc(doc(db, 'part_orders', orderId), stripUndefined(filtered));
    return { success: true };
  } catch (err) {
    const info = formatFsError(err, 'update part order');
    return { success: false, ...info };
  }
}

// =========================================================================
// STAFF PROFILES & ROLES (/staff_roles/{uid})
// =========================================================================

export interface StoredStaffRoleDoc {
  id: string;
  staffId: string;
  loginId?: string;
  role: 'admin' | 'mechanic' | 'delivery' | 'agent';
  active: boolean;
  name?: string;
  email?: string;
  phone?: string;
  vehicleSpecialty?: VehicleSpecialty;
  specializations?: string[];
  cityZone?: string;
  bay_unit?: string;
  assigned_hub?: string;
  payoutRate?: number;
  isLoggedIn?: boolean;
  dutyStatus?: AgentDutyStatus;
  lastLoginAt?: string;
  lastLogoutAt?: string;
  createdAt?: string;
}

export function staffDocToFieldAgent(docData: StoredStaffRoleDoc): FieldAgentRecord {
  const agentType: FieldAgentType = docData.role === 'delivery' ? 'delivery' : 'mechanic';
  return {
    id: docData.id,
    staffId: docData.staffId || docData.id.slice(0, 8),
    loginId: (docData.loginId || docData.email || '').toLowerCase(),
    name: docData.name || 'Field Agent',
    agentType,
    vehicleSpecialty: agentType === 'mechanic' ? docData.vehicleSpecialty || 'Both' : undefined,
    specializations: Array.isArray(docData.specializations) ? docData.specializations : [],
    cityZone: docData.cityZone || docData.assigned_hub || 'Banjara Hills & Jubilee Hills',
    bayUnit: docData.bay_unit || (agentType === 'delivery' ? 'Cargo Unit' : 'Mobile Bay'),
    phone: docData.phone || '',
    email: (docData.email || '').toLowerCase(),
    payoutRate: typeof docData.payoutRate === 'number' ? docData.payoutRate : agentType === 'delivery' ? 120 : 450,
    active: docData.active !== false,
    isLoggedIn: Boolean(docData.isLoggedIn),
    dutyStatus: docData.dutyStatus || 'Off Duty',
    hasPassword: true,
    lastLoginAt: docData.lastLoginAt,
    lastLogoutAt: docData.lastLogoutAt,
    createdAt: docData.createdAt || new Date().toISOString(),
  };
}

export function fieldAgentToStaffDoc(agent: FieldAgentRecord): StoredStaffRoleDoc {
  return stripUndefined({
    id: agent.id,
    staffId: clampStr(agent.staffId, 40) || `STF-${Date.now().toString().slice(-4)}`,
    loginId: clampStr(agent.loginId || agent.email, 160)?.toLowerCase(),
    role: agent.agentType,
    active: Boolean(agent.active),
    name: clampStr(agent.name, 120),
    email: clampStr(agent.email, 160)?.toLowerCase(),
    phone: clampStr(agent.phone, 40),
    vehicleSpecialty: agent.agentType === 'mechanic' ? agent.vehicleSpecialty || 'Both' : undefined,
    specializations: Array.isArray(agent.specializations)
      ? agent.specializations.slice(0, 15).map((s) => s.slice(0, 80))
      : [],
    cityZone: clampStr(agent.cityZone, 120),
    bay_unit: clampStr(agent.bayUnit, 120),
    assigned_hub: clampStr(agent.cityZone, 120),
    payoutRate: Math.max(0, Number(agent.payoutRate) || 0),
    isLoggedIn: Boolean(agent.isLoggedIn),
    dutyStatus: agent.dutyStatus || 'Off Duty',
    lastLoginAt: agent.lastLoginAt,
    lastLogoutAt: agent.lastLogoutAt,
    createdAt: agent.createdAt || new Date().toISOString(),
  });
}

export function subscribeAllStaff(
  onData: (agents: FieldAgentRecord[]) => void,
  onError?: (error: string, permissionDenied: boolean) => void
): () => void {
  const q = query(collection(db, 'staff_roles'), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      const agents: FieldAgentRecord[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as StoredStaffRoleDoc;
        if (data.role === 'admin') return; // Admin role docs stay out of field-agent dispatch roster
        agents.push(staffDocToFieldAgent({ ...data, id: data.id || docSnap.id }));
      });
      agents.sort((a, b) => a.name.localeCompare(b.name));
      onData(agents);
    },
    (err) => {
      const info = formatFsError(err, 'subscribe staff');
      onError?.(info.error, info.permissionDenied);
    }
  );
}

export async function getStaffRecord(uid: string): Promise<StoredStaffRoleDoc | null> {
  try {
    const snap = await getDoc(doc(db, 'staff_roles', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as StoredStaffRoleDoc;
    return { ...data, id: data.id || snap.id };
  } catch {
    return null;
  }
}

export async function saveStaffDoc(agent: FieldAgentRecord): Promise<FirestoreOpResult<FieldAgentRecord>> {
  try {
    const payload = fieldAgentToStaffDoc(agent);
    await setDoc(doc(db, 'staff_roles', payload.id), payload);
    await setDoc(
      doc(db, 'users', payload.id),
      stripUndefined({
        id: payload.id,
        name: payload.name || 'Field Agent',
        email: payload.email || '',
        phone: payload.phone || '',
        role: payload.role,
        default_address: payload.cityZone || '',
        default_vehicle: payload.bay_unit || '',
        createdAt: payload.createdAt || new Date().toISOString(),
      }),
      { merge: true }
    );
    return { success: true, data: staffDocToFieldAgent(payload) };
  } catch (err) {
    const info = formatFsError(err, 'save staff record');
    return { success: false, ...info };
  }
}

export async function updateStaffDoc(
  uid: string,
  updates: Partial<FieldAgentRecord>
): Promise<FirestoreOpResult> {
  try {
    const payload: Record<string, unknown> = {};
    if (updates.staffId !== undefined) payload.staffId = clampStr(updates.staffId, 40);
    if (updates.loginId !== undefined) payload.loginId = clampStr(updates.loginId, 160)?.toLowerCase();
    if (updates.name !== undefined) payload.name = clampStr(updates.name, 120);
    if (updates.email !== undefined) payload.email = clampStr(updates.email, 160)?.toLowerCase();
    if (updates.phone !== undefined) payload.phone = clampStr(updates.phone, 40);
    if (updates.agentType !== undefined) payload.role = updates.agentType;
    if (updates.vehicleSpecialty !== undefined) payload.vehicleSpecialty = updates.vehicleSpecialty;
    if (updates.specializations !== undefined) {
      payload.specializations = updates.specializations.slice(0, 15);
    }
    if (updates.cityZone !== undefined) {
      payload.cityZone = clampStr(updates.cityZone, 120);
      payload.assigned_hub = clampStr(updates.cityZone, 120);
    }
    if (updates.bayUnit !== undefined) payload.bay_unit = clampStr(updates.bayUnit, 120);
    if (updates.payoutRate !== undefined) payload.payoutRate = Math.max(0, Number(updates.payoutRate) || 0);
    if (updates.active !== undefined) payload.active = Boolean(updates.active);
    if (updates.isLoggedIn !== undefined) payload.isLoggedIn = Boolean(updates.isLoggedIn);
    if (updates.dutyStatus !== undefined) payload.dutyStatus = updates.dutyStatus;
    if (updates.lastLoginAt !== undefined) payload.lastLoginAt = updates.lastLoginAt;
    if (updates.lastLogoutAt !== undefined) payload.lastLogoutAt = updates.lastLogoutAt;

    await updateDoc(doc(db, 'staff_roles', uid), stripUndefined(payload));
    return { success: true };
  } catch (err) {
    const info = formatFsError(err, 'update staff record');
    return { success: false, ...info };
  }
}

export async function updateOwnDutyStatus(
  uid: string,
  dutyStatus: AgentDutyStatus,
  isLoggedIn?: boolean
): Promise<FirestoreOpResult> {
  try {
    const now = new Date().toISOString();
    const payload: Record<string, unknown> = { dutyStatus };
    if (typeof isLoggedIn === 'boolean') {
      payload.isLoggedIn = isLoggedIn;
      if (isLoggedIn) payload.lastLoginAt = now;
      else payload.lastLogoutAt = now;
    }
    await updateDoc(doc(db, 'staff_roles', uid), payload);
    return { success: true };
  } catch (err) {
    const info = formatFsError(err, 'update duty status');
    return { success: false, ...info };
  }
}

export async function deleteStaffDoc(uid: string): Promise<FirestoreOpResult> {
  try {
    await deleteDoc(doc(db, 'staff_roles', uid));
    return { success: true };
  } catch (err) {
    const info = formatFsError(err, 'delete staff record');
    return { success: false, ...info };
  }
}

// =========================================================================
// ATTENDANCE (/attendance/{attendanceId})
// =========================================================================

export function subscribeAttendanceByRole(
  role: 'admin' | 'mechanic' | 'delivery' | 'agent',
  uid: string,
  onData: (records: AgentAttendanceRecord[]) => void,
  onError?: (error: string, permissionDenied: boolean) => void
): () => void {
  if (!uid) {
    onData([]);
    return () => {};
  }
  const q =
    role === 'admin'
      ? query(collection(db, 'attendance'), limit(200))
      : query(collection(db, 'attendance'), where('agentId', '==', uid), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: AgentAttendanceRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as AgentAttendanceRecord;
        items.push({ ...d, id: d.id || docSnap.id });
      });
      items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      onData(items);
    },
    (err) => {
      const info = formatFsError(err, 'subscribe attendance');
      onError?.(info.error, info.permissionDenied);
    }
  );
}

export async function saveAttendanceDoc(
  record: AgentAttendanceRecord
): Promise<FirestoreOpResult<AgentAttendanceRecord>> {
  try {
    const id = sanitizeId(record.id || `ATT-${record.agentId.slice(0, 8)}-${record.date}`, 64);
    const clean: AgentAttendanceRecord = stripUndefined({
      id,
      agentId: record.agentId.slice(0, 128),
      agentName: clampStr(record.agentName, 120) || 'Field Agent',
      agentType: record.agentType,
      cityZone: clampStr(record.cityZone, 100) || '',
      date: clampStr(record.date, 20) || new Date().toISOString().slice(0, 10),
      checkInTime: clampStr(record.checkInTime, 30) || '',
      checkOutTime: clampStr(record.checkOutTime, 30),
      status: record.status,
      notes: clampStr(record.notes, 250),
    });
    await setDoc(doc(db, 'attendance', id), clean);
    return { success: true, data: clean };
  } catch (err) {
    const info = formatFsError(err, 'save attendance');
    return { success: false, ...info };
  }
}

export async function checkInStaffAttendance(agent: FieldAgentRecord): Promise<FirestoreOpResult<AgentAttendanceRecord>> {
  const today = new Date().toISOString().slice(0, 10);
  const checkInTime = new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const id = sanitizeId(`ATT-${agent.id.slice(0, 12)}-${today}`, 64);
  try {
    const existing = await getDoc(doc(db, 'attendance', id));
    if (existing.exists()) {
      return { success: true, data: existing.data() as AgentAttendanceRecord };
    }
  } catch {
    // Proceed to attempt create if permitted
  }
  return saveAttendanceDoc({
    id,
    agentId: agent.id,
    agentName: agent.name,
    agentType: agent.agentType,
    cityZone: agent.cityZone,
    date: today,
    checkInTime,
    status: 'Present',
    notes: 'Shift check-in via Field Agent portal',
  });
}

export async function deleteAttendanceDoc(attendanceId: string): Promise<FirestoreOpResult> {
  try {
    await deleteDoc(doc(db, 'attendance', attendanceId));
    return { success: true };
  } catch (err) {
    const info = formatFsError(err, 'delete attendance record');
    return { success: false, ...info };
  }
}

// =========================================================================
// PAYOUTS (/payouts/{payoutId})
// =========================================================================

export function subscribePayoutsByRole(
  role: 'admin' | 'mechanic' | 'delivery' | 'agent',
  uid: string,
  onData: (records: AgentPayoutRecord[]) => void,
  onError?: (error: string, permissionDenied: boolean) => void
): () => void {
  if (!uid) {
    onData([]);
    return () => {};
  }
  const q =
    role === 'admin'
      ? query(collection(db, 'payouts'), limit(200))
      : query(collection(db, 'payouts'), where('agentId', '==', uid), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: AgentPayoutRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as AgentPayoutRecord;
        items.push({ ...d, id: d.id || docSnap.id });
      });
      items.sort((a, b) => (b.paidAt || '').localeCompare(a.paidAt || ''));
      onData(items);
    },
    (err) => {
      const info = formatFsError(err, 'subscribe payouts');
      onError?.(info.error, info.permissionDenied);
    }
  );
}

export async function savePayoutDoc(
  record: AgentPayoutRecord
): Promise<FirestoreOpResult<AgentPayoutRecord>> {
  try {
    const id = sanitizeId(record.id || `PAY-${Date.now()}`, 64);
    const clean: AgentPayoutRecord = stripUndefined({
      id,
      agentId: record.agentId.slice(0, 128),
      agentName: clampStr(record.agentName, 120) || 'Field Agent',
      agentType: record.agentType,
      amount: Math.max(0, Number(record.amount) || 0),
      jobsCount: Math.max(0, Number(record.jobsCount) || 0),
      periodLabel: clampStr(record.periodLabel, 80) || '',
      paymentMethod: record.paymentMethod,
      referenceId: clampStr(record.referenceId, 80) || '',
      paidAt: clampStr(record.paidAt, 60) || new Date().toISOString(),
      status: record.status,
      notes: clampStr(record.notes, 250),
    });
    await setDoc(doc(db, 'payouts', id), clean);
    return { success: true, data: clean };
  } catch (err) {
    const info = formatFsError(err, 'save payout');
    return { success: false, ...info };
  }
}

export async function updatePayoutDoc(
  payoutId: string,
  updates: Partial<AgentPayoutRecord>
): Promise<FirestoreOpResult> {
  try {
    const clean: Record<string, unknown> = {};
    if (updates.status !== undefined) clean.status = updates.status;
    if (updates.referenceId !== undefined) clean.referenceId = clampStr(updates.referenceId, 80);
    if (updates.paymentMethod !== undefined) clean.paymentMethod = updates.paymentMethod;
    if (updates.notes !== undefined) clean.notes = clampStr(updates.notes, 250);
    if (updates.paidAt !== undefined) clean.paidAt = clampStr(updates.paidAt, 60);
    await updateDoc(doc(db, 'payouts', payoutId), stripUndefined(clean));
    return { success: true };
  } catch (err) {
    const info = formatFsError(err, 'update payout');
    return { success: false, ...info };
  }
}

export async function deletePayoutDoc(payoutId: string): Promise<FirestoreOpResult> {
  try {
    await deleteDoc(doc(db, 'payouts', payoutId));
    return { success: true };
  } catch (err) {
    const info = formatFsError(err, 'delete payout');
    return { success: false, ...info };
  }
}

// =========================================================================
// CATALOGS & PRICING (/catalog_models, /catalog_parts, /catalog_services)
// =========================================================================

export function getCatalogModelDocId(brand: string, model: string): string {
  return sanitizeId(`${brand.toLowerCase()}__${model.toLowerCase()}`, 120);
}

function sanitizeCatalogModel(model: VehicleModel): Record<string, unknown> {
  const id = getCatalogModelDocId(model.brand, model.model);
  return stripUndefined({
    id,
    brand: clampStr(model.brand, 100) || 'Brand',
    model: clampStr(model.model, 100) || 'Model',
    years: Array.isArray(model.years) ? model.years.filter((y) => typeof y === 'number').slice(0, 40) : [],
    segment: clampStr(model.segment, 50) || 'Compact Standard',
    vehicleType: model.vehicleType === '2-Wheeler' ? '2-Wheeler' : '4-Wheeler',
    defaultRegPrefix: clampStr(model.defaultRegPrefix, 30),
    updatedAt: new Date().toISOString(),
  });
}

function sanitizeCatalogPart(part: CatalogPart): Record<string, unknown> {
  const id = sanitizeId(part.id || `prt-${Date.now()}`, 64);
  return stripUndefined({
    id,
    name: clampStr(part.name, 150) || 'Part',
    category: clampStr(part.category, 100) || 'Filters',
    partNumberPattern: clampStr(part.partNumberPattern, 80),
    pricesBySegment: part.pricesBySegment || {},
    description: clampStr(part.description, 500),
    vehicleType: part.vehicleType || 'All',
    specificBrand: clampStr(part.specificBrand, 100),
    specificModel: clampStr(part.specificModel, 100),
    specificYear: typeof part.specificYear === 'number' ? part.specificYear : undefined,
    specificSegment: clampStr(part.specificSegment, 50),
    customPrice: typeof part.customPrice === 'number' && part.customPrice >= 0 ? part.customPrice : undefined,
    updatedAt: new Date().toISOString(),
  });
}

function sanitizeCatalogService(service: CatalogService): Record<string, unknown> {
  const id = sanitizeId(service.id || `srv-${Date.now()}`, 64);
  return stripUndefined({
    id,
    name: clampStr(service.name, 150) || 'Service',
    category: clampStr(service.category, 100) || 'Scheduled Maintenance',
    laborHours: Math.min(100, Math.max(0, Number(service.laborHours) || 1)),
    serviceCode: clampStr(service.serviceCode, 80),
    pricesBySegment: service.pricesBySegment || {},
    description: clampStr(service.description, 500),
    vehicleType: service.vehicleType || 'All',
    specificBrand: clampStr(service.specificBrand, 100),
    specificModel: clampStr(service.specificModel, 100),
    specificYear: typeof service.specificYear === 'number' ? service.specificYear : undefined,
    specificSegment: clampStr(service.specificSegment, 50),
    customPrice: typeof service.customPrice === 'number' && service.customPrice >= 0 ? service.customPrice : undefined,
    updatedAt: new Date().toISOString(),
  });
}

export interface RemoteCatalogSnapshot {
  models: VehicleModel[];
  parts: CatalogPart[];
  services: CatalogService[];
}

export async function fetchCatalogFromFirestore(): Promise<FirestoreOpResult<RemoteCatalogSnapshot>> {
  try {
    const [modelsSnap, partsSnap, servicesSnap] = await Promise.all([
      getDocs(query(collection(db, 'catalog_models'), limit(250))),
      getDocs(query(collection(db, 'catalog_parts'), limit(250))),
      getDocs(query(collection(db, 'catalog_services'), limit(250))),
    ]);

    const models: VehicleModel[] = [];
    modelsSnap.forEach((d) => {
      const data = d.data() as Partial<VehicleModel>;
      if (data.brand && data.model && data.segment) {
        models.push({
          brand: data.brand,
          model: data.model,
          years: Array.isArray(data.years) && data.years.length > 0 ? data.years : [2024],
          segment: data.segment as VehicleModel['segment'],
          vehicleType: data.vehicleType === '2-Wheeler' ? '2-Wheeler' : '4-Wheeler',
          defaultRegPrefix: data.defaultRegPrefix || 'TS 09',
        });
      }
    });

    const parts: CatalogPart[] = [];
    partsSnap.forEach((d) => {
      const data = d.data() as CatalogPart;
      if (data.id && data.name && data.category) {
        parts.push({
          ...data,
          partNumberPattern: data.partNumberPattern || 'OEM-SPEC',
          pricesBySegment: data.pricesBySegment || ({} as CatalogPart['pricesBySegment']),
          description: data.description || '',
        });
      }
    });

    const services: CatalogService[] = [];
    servicesSnap.forEach((d) => {
      const data = d.data() as CatalogService;
      if (data.id && data.name && data.category) {
        services.push({
          ...data,
          laborHours: typeof data.laborHours === 'number' ? data.laborHours : 1,
          pricesBySegment: data.pricesBySegment || ({} as CatalogService['pricesBySegment']),
          description: data.description || '',
        });
      }
    });

    return { success: true, data: { models, parts, services } };
  } catch (err) {
    const info = formatFsError(err, 'load catalog');
    return { success: false, ...info };
  }
}

export async function saveCatalogModelDoc(model: VehicleModel): Promise<FirestoreOpResult> {
  try {
    const clean = sanitizeCatalogModel(model);
    await setDoc(doc(db, 'catalog_models', String(clean.id)), clean);
    return { success: true };
  } catch (err) {
    const info = formatFsError(err, 'save vehicle model');
    return { success: false, ...info };
  }
}

export async function deleteCatalogModelDoc(model: Pick<VehicleModel, 'brand' | 'model'>): Promise<FirestoreOpResult> {
  try {
    await deleteDoc(doc(db, 'catalog_models', getCatalogModelDocId(model.brand, model.model)));
    return { success: true };
  } catch (err) {
    const info = formatFsError(err, 'delete vehicle model');
    return { success: false, ...info };
  }
}

export async function saveCatalogPartDoc(part: CatalogPart): Promise<FirestoreOpResult> {
  try {
    const clean = sanitizeCatalogPart(part);
    await setDoc(doc(db, 'catalog_parts', String(clean.id)), clean);
    return { success: true };
  } catch (err) {
    const info = formatFsError(err, 'save catalog part');
    return { success: false, ...info };
  }
}

export async function deleteCatalogPartDoc(partId: string): Promise<FirestoreOpResult> {
  try {
    await deleteDoc(doc(db, 'catalog_parts', sanitizeId(partId, 64)));
    return { success: true };
  } catch (err) {
    const info = formatFsError(err, 'delete catalog part');
    return { success: false, ...info };
  }
}

export async function saveCatalogServiceDoc(service: CatalogService): Promise<FirestoreOpResult> {
  try {
    const clean = sanitizeCatalogService(service);
    await setDoc(doc(db, 'catalog_services', String(clean.id)), clean);
    return { success: true };
  } catch (err) {
    const info = formatFsError(err, 'save catalog service');
    return { success: false, ...info };
  }
}

export async function deleteCatalogServiceDoc(serviceId: string): Promise<FirestoreOpResult> {
  try {
    await deleteDoc(doc(db, 'catalog_services', sanitizeId(serviceId, 64)));
    return { success: true };
  } catch (err) {
    const info = formatFsError(err, 'delete catalog service');
    return { success: false, ...info };
  }
}

export async function syncFullCatalogToFirestore(
  models: VehicleModel[],
  parts: CatalogPart[],
  services: CatalogService[]
): Promise<FirestoreOpResult<{ count: number }>> {
  try {
    const ops: { col: string; id: string; data: Record<string, unknown> }[] = [];
    for (const m of models) {
      const data = sanitizeCatalogModel(m);
      ops.push({ col: 'catalog_models', id: String(data.id), data });
    }
    for (const p of parts) {
      const data = sanitizeCatalogPart(p);
      ops.push({ col: 'catalog_parts', id: String(data.id), data });
    }
    for (const s of services) {
      const data = sanitizeCatalogService(s);
      ops.push({ col: 'catalog_services', id: String(data.id), data });
    }

    const CHUNK = 350;
    for (let i = 0; i < ops.length; i += CHUNK) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + CHUNK)) {
        batch.set(doc(db, op.col, op.id), op.data);
      }
      await batch.commit();
    }

    return { success: true, data: { count: ops.length } };
  } catch (err) {
    const info = formatFsError(err, 'sync catalog to Firestore');
    return { success: false, ...info };
  }
}
