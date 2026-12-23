import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Express, Request, Response, NextFunction } from 'express';
import { initializeApp as initializeAdminApp, getApps as getAdminApps, getApp as getAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth, type DecodedIdToken } from 'firebase-admin/auth';
import {
  type Booking,
  type CostItem,
  type PartDeliveryOrder,
} from '../src/data/seedData.ts';

function readFirebaseProjectId(): string {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    return typeof parsed.projectId === 'string' ? parsed.projectId.trim() : '';
  } catch {
    return (process.env.FIREBASE_PROJECT_ID || '').trim();
  }
}

const FIREBASE_PROJECT_ID = readFirebaseProjectId();

// Verifying Firebase ID tokens needs no IAM and works on every Firebase project.
const firebaseAdminApp =
  FIREBASE_PROJECT_ID && FIREBASE_PROJECT_ID !== 'remixed-project-id'
    ? getAdminApps().length > 0
      ? getAdminApp()
      : initializeAdminApp({ projectId: FIREBASE_PROJECT_ID })
    : null;

async function verifyFirebaseBearerToken(token: string): Promise<DecodedIdToken | null> {
  if (!firebaseAdminApp || !token) return null;
  try {
    return await getAdminAuth(firebaseAdminApp).verifyIdToken(token);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Login / Auth Attempt Rate Limiter (Sliding Window: 5 attempts / 15 mins)
// ---------------------------------------------------------------------------
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 5;

class LoginRateLimiter {
  private buckets = new Map<string, number[]>();

  private prune(key: string, now: number): number[] {
    const existing = this.buckets.get(key) || [];
    const active = existing.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (active.length === 0) {
      this.buckets.delete(key);
    } else {
      this.buckets.set(key, active);
    }
    return active;
  }

  check(key: string): { allowed: boolean; retryAfterSec: number; remaining: number } {
    const now = Date.now();
    const active = this.prune(key, now);
    if (active.length >= RATE_LIMIT_MAX_ATTEMPTS) {
      const oldest = active[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
      return { allowed: false, retryAfterSec, remaining: 0 };
    }
    return {
      allowed: true,
      retryAfterSec: 0,
      remaining: Math.max(0, RATE_LIMIT_MAX_ATTEMPTS - active.length),
    };
  }

  recordFailure(key: string): { blocked: boolean; retryAfterSec: number; remaining: number } {
    const now = Date.now();
    const active = this.prune(key, now);
    active.push(now);
    this.buckets.set(key, active);
    if (active.length >= RATE_LIMIT_MAX_ATTEMPTS) {
      const oldest = active[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
      return { blocked: true, retryAfterSec, remaining: 0 };
    }
    return {
      blocked: false,
      retryAfterSec: 0,
      remaining: Math.max(0, RATE_LIMIT_MAX_ATTEMPTS - active.length),
    };
  }

  clear(key: string) {
    this.buckets.delete(key);
  }
}

const authRateLimiter = new LoginRateLimiter();

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function makeRateLimitKey(req: Request, scope: string, identifier?: string): string {
  const ip = getClientIp(req);
  const id = (identifier || '').trim().toLowerCase().slice(0, 120);
  return id ? `${scope}:${ip}:${id}` : `${scope}:${ip}`;
}

function enforceRateLimit(req: Request, res: Response, scope: string, identifier?: string): boolean {
  const key = makeRateLimitKey(req, scope, identifier);
  const status = authRateLimiter.check(key);
  if (!status.allowed) {
    res.setHeader('Retry-After', String(status.retryAfterSec));
    const minutes = Math.ceil(status.retryAfterSec / 60);
    res.status(429).json({
      error: `Too many failed attempts. Please wait ${minutes} minute(s) before trying again.`,
      retryAfterSec: status.retryAfterSec,
    });
    return false;
  }
  return true;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type FieldAgentType = 'mechanic' | 'delivery';
export type VehicleSpecialty = '2-Wheeler' | '4-Wheeler' | 'Both';
export type AgentDutyStatus = 'On Duty' | 'En Route' | 'On Break' | 'Off Duty';
export type AttendanceStatus = 'Present' | 'Half Day' | 'Absent' | 'On Leave';

interface StoredFieldAgent {
  id: string;
  firebaseUid?: string;
  staffId: string;
  loginId: string;
  name: string;
  agentType: FieldAgentType;
  vehicleSpecialty?: VehicleSpecialty;
  specializations: string[];
  cityZone: string;
  bayUnit: string;
  phone: string;
  email: string;
  payoutRate: number;
  active: boolean;
  isLoggedIn: boolean;
  dutyStatus: AgentDutyStatus;
  passwordHash: string | null;
  passwordSalt: string | null;
  lastLoginAt?: string;
  lastLogoutAt?: string;
  createdAt: string;
}

interface StoredAttendance {
  id: string;
  agentId: string;
  agentName: string;
  agentType: FieldAgentType;
  cityZone: string;
  date: string;
  checkInTime: string;
  checkOutTime?: string;
  status: AttendanceStatus;
  notes?: string;
}

interface StoredPayout {
  id: string;
  agentId: string;
  agentName: string;
  agentType: FieldAgentType;
  amount: number;
  jobsCount: number;
  periodLabel: string;
  paymentMethod: 'UPI' | 'Bank Transfer' | 'Cash';
  referenceId: string;
  paidAt: string;
  status: 'Paid' | 'Pending';
  notes?: string;
}

interface ClaimedAdminRecord {
  id: string;
  firebaseUid?: string;
  name: string;
  loginId: string;
  email: string;
  passwordHash?: string;
  passwordSalt?: string;
  claimedAt?: string;
}

interface PersistedStorePayload {
  sessionSecret?: string;
  claimedAdmin: ClaimedAdminRecord | null;
  extraAdmins?: ClaimedAdminRecord[];
  agents: StoredFieldAgent[];
  attendance: StoredAttendance[];
  payouts: StoredPayout[];
  bookings: Booking[];
  partOrders: PartDeliveryOrder[];
  orderOtpHashes?: Record<string, string>;
}

interface SessionPayload {
  sub: string;
  role: 'admin' | 'field-agent';
  name: string;
  agentType?: FieldAgentType;
  jti: string;
  exp: number;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.resolve(DATA_DIR, 'mechapro-store.json');

// Signing key persisted privately in .data/mechapro-store.json when SESSION_SECRET env is unset
// so active admin & agent sessions survive dev-server restarts (never exposed over any API).
let persistedSessionSecret: string | null = null;
const envSessionSecret = (process.env.SESSION_SECRET || '').trim();
let activeSessionSecret: string = envSessionSecret || crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

const revokedJtis = new Set<string>();
const activeAgentTokens = new Map<string, Set<string>>();

function todayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function hashPassword(password: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

function verifyPassword(password: string, storedHash: string, storedSalt: string): boolean {
  try {
    const derived = crypto.scryptSync(password, storedSalt, 64);
    const expected = Buffer.from(storedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signToken(payload: Omit<SessionPayload, 'jti' | 'exp'>): { token: string; jti: string } {
  const jti = crypto.randomBytes(16).toString('hex');
  const fullPayload: SessionPayload = {
    ...payload,
    jti,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', activeSessionSecret).update(body).digest('base64url');
  return { token: `${body}.${sig}`, jti };
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', activeSessionSecret).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    if (revokedJtis.has(decoded.jti)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function sanitizeAgent(agent: StoredFieldAgent) {
  return {
    id: agent.id,
    firebaseUid: agent.firebaseUid,
    staffId: agent.staffId,
    loginId: agent.loginId,
    name: agent.name,
    agentType: agent.agentType,
    vehicleSpecialty: agent.vehicleSpecialty,
    specializations: agent.specializations,
    cityZone: agent.cityZone,
    bayUnit: agent.bayUnit,
    phone: agent.phone,
    email: agent.email,
    payoutRate: agent.payoutRate,
    active: agent.active,
    isLoggedIn: agent.isLoggedIn,
    dutyStatus: agent.dutyStatus,
    hasPassword: Boolean(agent.firebaseUid || (agent.passwordHash && agent.passwordSalt)),
    lastLoginAt: agent.lastLoginAt,
    lastLogoutAt: agent.lastLogoutAt,
    createdAt: agent.createdAt,
  };
}

function cloneSeedBookings(): Booking[] {
  return [];
}

function cloneSeedPartOrders(): PartDeliveryOrder[] {
  return [];
}

function createInitialAgents(): StoredFieldAgent[] {
  return [];
}

function createInitialAttendance(): StoredAttendance[] {
  return [];
}

function createInitialPayouts(): StoredPayout[] {
  return [];
}

function hashOrderOtp(orderId: string, otpCode: string): string {
  return crypto
    .createHmac('sha256', activeSessionSecret)
    .update(`${orderId}:${otpCode.trim()}`)
    .digest('hex');
}

function verifyOrderOtp(orderId: string, entered: string, hashes: Record<string, string>): boolean {
  const expectedHex = hashes[orderId];
  if (!expectedHex) return false;
  const actualHex = hashOrderOtp(orderId, entered);
  const a = Buffer.from(expectedHex, 'hex');
  const b = Buffer.from(actualHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function sanitizeOrderForResponse(order: PartDeliveryOrder): PartDeliveryOrder {
  const copy = { ...(order as PartDeliveryOrder & { otpCode?: string; otpHash?: string }) };
  delete copy.otpCode;
  delete copy.otpHash;
  return copy;
}

let claimedAdmin: ClaimedAdminRecord | null = null;
let extraAdminsStore: ClaimedAdminRecord[] = [];
let agentsStore: StoredFieldAgent[] = createInitialAgents();
let attendanceStore: StoredAttendance[] = createInitialAttendance();
let payoutsStore: StoredPayout[] = createInitialPayouts();
let bookingsStore: Booking[] = cloneSeedBookings();
let partOrdersStore: PartDeliveryOrder[] = cloneSeedPartOrders();
let orderOtpHashes: Record<string, string> = {};

function loadPersistedStore() {
  try {
    if (!fs.existsSync(STORE_FILE)) return;
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    if (!raw.trim()) return;
    const parsed = JSON.parse(raw) as Partial<PersistedStorePayload>;
    if (typeof parsed.sessionSecret === 'string' && parsed.sessionSecret.length >= 32) {
      persistedSessionSecret = parsed.sessionSecret;
      if (!envSessionSecret) {
        activeSessionSecret = parsed.sessionSecret;
      }
    }
    if (parsed.claimedAdmin && parsed.claimedAdmin.firebaseUid) {
      claimedAdmin = parsed.claimedAdmin;
    }
    if (Array.isArray(parsed.extraAdmins)) {
      extraAdminsStore = parsed.extraAdmins.filter((a) => Boolean(a && a.firebaseUid));
    }
    if (Array.isArray(parsed.agents)) {
      agentsStore = parsed.agents.map((a) => ({
        ...a,
        email: typeof a.email === 'string' && a.email.endsWith('@mechamo.internal') ? '' : a.email,
        passwordHash: null,
        passwordSalt: null,
      }));
    }
    if (Array.isArray(parsed.attendance)) {
      attendanceStore = parsed.attendance;
    }
    if (Array.isArray(parsed.payouts)) {
      payoutsStore = parsed.payouts;
    }
    if (Array.isArray(parsed.bookings)) {
      bookingsStore = parsed.bookings;
    }
    if (Array.isArray(parsed.partOrders)) {
      partOrdersStore = parsed.partOrders.map((o) => sanitizeOrderForResponse(o));
    }
    if (parsed.orderOtpHashes && typeof parsed.orderOtpHashes === 'object') {
      orderOtpHashes = parsed.orderOtpHashes;
    }
  } catch (err) {
    console.warn('[WorkforceStore] Could not read persisted store, using initial state:', err);
  }
}

function persistStore() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!envSessionSecret && !persistedSessionSecret) {
      persistedSessionSecret = activeSessionSecret;
    }
    const payload: PersistedStorePayload = {
      sessionSecret: persistedSessionSecret || undefined,
      claimedAdmin,
      extraAdmins: extraAdminsStore,
      agents: agentsStore,
      attendance: attendanceStore,
      payouts: payoutsStore,
      bookings: bookingsStore,
      partOrders: partOrdersStore.map(sanitizeOrderForResponse),
      orderOtpHashes,
    };
    const tmpFile = `${STORE_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, STORE_FILE);
  } catch (err) {
    console.warn('[WorkforceStore] Failed to persist store to disk:', err);
  }
}

// Hydrate from persisted file on startup
loadPersistedStore();
if (!envSessionSecret && !persistedSessionSecret) {
  persistStore();
}

function isBookingAssignedToAgent(booking: Booking, agent: StoredFieldAgent): boolean {
  if (booking.assigned_agent_id && booking.assigned_agent_id === agent.id) return true;
  if (
    booking.assigned_agent &&
    booking.assigned_agent.trim().toLowerCase() === agent.name.trim().toLowerCase()
  ) {
    return true;
  }
  return false;
}

function isPartOrderAssignedToAgent(order: PartDeliveryOrder, agent: StoredFieldAgent): boolean {
  if (order.assigned_agent_id && order.assigned_agent_id === agent.id) return true;
  if (
    order.assigned_agent &&
    order.assigned_agent.trim().toLowerCase() === agent.name.trim().toLowerCase()
  ) {
    return true;
  }
  return false;
}

function getScopedAgentPayload(agent: StoredFieldAgent) {
  const attendance = attendanceStore.filter((r) => r.agentId === agent.id);
  const payouts = payoutsStore.filter((p) => p.agentId === agent.id);
  const bookings =
    agent.agentType === 'mechanic'
      ? bookingsStore.filter((b) => isBookingAssignedToAgent(b, agent))
      : [];
  const partOrders =
    agent.agentType === 'delivery'
      ? partOrdersStore
          .filter((o) => isPartOrderAssignedToAgent(o, agent))
          .map(sanitizeOrderForResponse)
      : [];

  return {
    agent: sanitizeAgent(agent),
    attendance,
    payouts,
    bookings,
    partOrders,
  };
}

function generateNextStaffId(agentType: FieldAgentType): string {
  const prefix = agentType === 'mechanic' ? 'MP-M' : 'MP-D';
  let maxNum = 0;
  for (const a of agentsStore) {
    if (a.staffId.startsWith(prefix)) {
      const n = parseInt(a.staffId.slice(prefix.length), 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(2, '0')}`;
}

interface AuthedRequest extends Request {
  session?: SessionPayload;
}

function findAdminRecordByDecoded(decoded: DecodedIdToken): ClaimedAdminRecord | null {
  const emailLower = (decoded.email || '').trim().toLowerCase();
  const candidates: ClaimedAdminRecord[] = [
    ...(claimedAdmin ? [claimedAdmin] : []),
    ...extraAdminsStore,
  ];
  return (
    candidates.find(
      (rec) =>
        (rec.firebaseUid && rec.firebaseUid === decoded.uid) ||
        (emailLower && rec.email && rec.email.toLowerCase() === emailLower && rec.firebaseUid === undefined)
    ) || null
  );
}

function findAgentRecordByDecoded(decoded: DecodedIdToken): StoredFieldAgent | null {
  const emailLower = (decoded.email || '').trim().toLowerCase();
  return (
    agentsStore.find((a) => a.firebaseUid && a.firebaseUid === decoded.uid) ||
    agentsStore.find((a) => emailLower && a.email && a.email.toLowerCase() === emailLower && !a.firebaseUid) ||
    null
  );
}

async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Admin Firebase Authentication token required.' });
    return;
  }

  const decoded = await verifyFirebaseBearerToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Admin session expired or invalid. Please sign in with Firebase Auth again.' });
    return;
  }

  const matchedAdmin = findAdminRecordByDecoded(decoded);
  if (!matchedAdmin) {
    res.status(403).json({ error: 'This Firebase account does not have Admin Portal access.' });
    return;
  }

  req.session = {
    sub: matchedAdmin.id,
    role: 'admin',
    name: matchedAdmin.name,
    jti: decoded.uid,
    exp: (decoded.exp || 0) * 1000,
  };
  next();
}

async function requireFieldAgent(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Field agent Firebase Authentication token required.' });
    return;
  }

  const decoded = await verifyFirebaseBearerToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Field agent session expired or invalid. Please sign in again.' });
    return;
  }

  const agent = findAgentRecordByDecoded(decoded);
  if (!agent || !agent.active) {
    res.status(403).json({ error: 'Agent account is not authorized or has been deactivated.' });
    return;
  }

  if (!agent.firebaseUid) {
    agent.firebaseUid = decoded.uid;
    persistStore();
  }

  req.session = {
    sub: agent.id,
    role: 'field-agent',
    name: agent.name,
    agentType: agent.agentType,
    jti: decoded.uid,
    exp: (decoded.exp || 0) * 1000,
  };
  next();
}

export interface FirebaseAuthedRequest extends AuthedRequest {
  firebaseUser?: DecodedIdToken;
}

export async function requireFirebaseAuth(req: FirebaseAuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Please sign in with Firebase Authentication to continue.' });
    return;
  }

  const decoded = await verifyFirebaseBearerToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Your session expired or is invalid. Please sign in again.' });
    return;
  }

  req.firebaseUser = decoded;
  next();
}

function revokeAllTokensForAgent(agentId: string) {
  const jtis = activeAgentTokens.get(agentId);
  if (jtis) {
    for (const jti of jtis) {
      revokedJtis.add(jti);
    }
    activeAgentTokens.delete(agentId);
  }
}

function sanitizeCostItems(raw: unknown): CostItem[] | null {
  if (!Array.isArray(raw) || raw.length > 60) return null;
  const result: CostItem[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i] as Record<string, unknown>;
    if (!item || typeof item !== 'object') return null;
    const label = typeof item.label === 'string' ? item.label.trim().slice(0, 180) : '';
    const amount = Number(item.amount);
    const kind = item.kind === 'Parts' || item.kind === 'Service' ? item.kind : null;
    if (!label || !Number.isFinite(amount) || amount <= 0 || amount > 1000000 || !kind) {
      return null;
    }
    const id =
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim().slice(0, 64)
        : `ci-${Date.now()}-${i}`;
    result.push({ id, label, amount: Math.round(amount), kind });
  }
  return result;
}

export function registerWorkforceRoutes(app: Express) {
  // =========================================================================
  // ADMIN AUTHENTICATION ROUTES
  // =========================================================================

  // =========================================================================
  // AUTH ATTEMPT RATE LIMIT ROUTES (SHARED BY FIREBASE AUTH LOGIN FORMS)
  // =========================================================================

  app.post('/api/auth/check-limit', (req, res) => {
    const body = req.body as { scope?: unknown; identifier?: unknown };
    const scope = typeof body.scope === 'string' && /^[a-z-]{3,24}$/.test(body.scope) ? body.scope : 'login';
    const identifier = typeof body.identifier === 'string' ? body.identifier.trim().toLowerCase() : '';
    const key = makeRateLimitKey(req, scope, identifier);
    const status = authRateLimiter.check(key);
    if (!status.allowed) {
      res.setHeader('Retry-After', String(status.retryAfterSec));
      const minutes = Math.ceil(status.retryAfterSec / 60);
      res.status(429).json({
        allowed: false,
        error: `Too many failed login attempts. Please wait ${minutes} minute(s) before trying again.`,
        retryAfterSec: status.retryAfterSec,
      });
      return;
    }
    res.json({ allowed: true, remaining: status.remaining });
  });

  app.post('/api/auth/report-attempt', (req, res) => {
    const body = req.body as { scope?: unknown; identifier?: unknown; success?: unknown };
    const scope = typeof body.scope === 'string' && /^[a-z-]{3,24}$/.test(body.scope) ? body.scope : 'login';
    const identifier = typeof body.identifier === 'string' ? body.identifier.trim().toLowerCase() : '';
    const key = makeRateLimitKey(req, scope, identifier);
    if (body.success === true) {
      authRateLimiter.clear(key);
      res.json({ blocked: false, remaining: RATE_LIMIT_MAX_ATTEMPTS });
      return;
    }
    const result = authRateLimiter.recordFailure(key);
    if (result.blocked) {
      res.setHeader('Retry-After', String(result.retryAfterSec));
      const minutes = Math.ceil(result.retryAfterSec / 60);
      res.status(429).json({
        blocked: true,
        error: `Too many failed login attempts. Account sign-in temporarily paused for ${minutes} minute(s).`,
        retryAfterSec: result.retryAfterSec,
      });
      return;
    }
    res.json(result);
  });

  // =========================================================================
  // ADMIN AUTHENTICATION ROUTES (FIREBASE AUTH + REQUIRED ADMIN_PASSCODE)
  // =========================================================================

  app.get('/api/admin/auth-status', (_req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const configuredViaEnv = envPasscode.length > 0;
    const hasAdmin = claimedAdmin !== null;
    res.json({
      needsSetup: !hasAdmin,
      configuredViaEnv,
      setupLocked: !hasAdmin && !configuredViaEnv,
    });
  });

  app.post('/api/admin/bootstrap', async (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const { adminName, adminPasscode } = req.body as {
      adminName?: unknown;
      adminPasscode?: unknown;
    };

    if (!enforceRateLimit(req, res, 'admin-bootstrap')) {
      return;
    }

    if (claimedAdmin !== null) {
      res.status(409).json({
        error: 'The first Admin account has already been configured. Please sign in with your Firebase Admin email and password.',
      });
      return;
    }

    if (envPasscode.length === 0) {
      res.status(503).json({
        error: 'First-admin setup is locked. Set the ADMIN_PASSCODE secret in Settings → Secrets and restart the app before creating the first Admin.',
      });
      return;
    }

    const submittedPasscode = typeof adminPasscode === 'string' ? adminPasscode.trim() : '';
    if (!submittedPasscode || !constantTimeStringEqual(submittedPasscode, envPasscode)) {
      const fail = authRateLimiter.recordFailure(makeRateLimitKey(req, 'admin-bootstrap'));
      const status = fail.blocked ? 429 : 403;
      if (fail.blocked) res.setHeader('Retry-After', String(fail.retryAfterSec));
      res.status(status).json({
        error: fail.blocked
          ? 'Too many invalid ADMIN_PASSCODE attempts. Please wait 15 minutes and try again.'
          : 'Invalid ADMIN_PASSCODE secret. Confirm the value configured in Settings → Secrets.',
      });
      return;
    }

    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({
        error: 'A verified Firebase Authentication token is required to register the first Admin.',
      });
      return;
    }

    const decoded = await verifyFirebaseBearerToken(token);
    if (!decoded || !decoded.email) {
      res.status(401).json({
        error: 'Firebase Authentication token could not be verified. Please retry setup.',
      });
      return;
    }

    const cleanName =
      typeof adminName === 'string' && adminName.trim()
        ? adminName.trim().slice(0, 80)
        : 'Operations Admin';

    claimedAdmin = {
      id: decoded.uid,
      firebaseUid: decoded.uid,
      name: cleanName,
      loginId: decoded.email,
      email: decoded.email,
      claimedAt: new Date().toISOString(),
    };
    authRateLimiter.clear(makeRateLimitKey(req, 'admin-bootstrap'));
    persistStore();

    res.status(201).json({
      admin: {
        id: claimedAdmin.id,
        uid: decoded.uid,
        name: claimedAdmin.name,
        loginId: claimedAdmin.loginId,
        email: claimedAdmin.email,
      },
    });
  });

  app.post('/api/admin/session', async (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Firebase Authentication token is required.' });
      return;
    }

    const decoded = await verifyFirebaseBearerToken(token);
    const rateKey = makeRateLimitKey(req, 'admin-session', decoded?.email);
    if (!enforceRateLimit(req, res, 'admin-session', decoded?.email)) {
      return;
    }

    if (!decoded || !decoded.email) {
      authRateLimiter.recordFailure(rateKey);
      res.status(401).json({ error: 'Invalid or expired Firebase sign-in session.' });
      return;
    }

    const matchedAdmin = findAdminRecordByDecoded(decoded);
    if (!matchedAdmin) {
      authRateLimiter.recordFailure(rateKey);
      res.status(403).json({
        error: 'This Firebase account is not registered as an Admin Portal administrator.',
      });
      return;
    }

    if (!matchedAdmin.firebaseUid) {
      matchedAdmin.firebaseUid = decoded.uid;
      persistStore();
    }

    authRateLimiter.clear(rateKey);
    res.json({
      admin: {
        id: matchedAdmin.id,
        uid: decoded.uid,
        name: matchedAdmin.name,
        loginId: matchedAdmin.loginId,
        email: matchedAdmin.email,
      },
    });
  });

  app.post('/api/admin/login', (_req, res) => {
    res.status(410).json({
      error: 'Legacy password login has been removed. Please sign in with Firebase Authentication.',
    });
  });

  app.post('/api/admin/logout', requireAdmin, (_req: AuthedRequest, res) => {
    res.json({ success: true });
  });

  // =========================================================================
  // CUSTOMER BOOKING & PART ORDER PERSISTENCE ROUTES
  // =========================================================================

  app.post('/api/bookings', requireFirebaseAuth, (req: FirebaseAuthedRequest, res) => {
    const decoded = req.firebaseUser!;
    const incoming = req.body as Partial<Booking>;
    if (
      !incoming ||
      typeof incoming.customer_name !== 'string' ||
      !incoming.customer_name.trim() ||
      typeof incoming.phone !== 'string' ||
      !incoming.phone.trim() ||
      typeof incoming.vehicle !== 'string' ||
      !incoming.vehicle.trim()
    ) {
      res.status(400).json({ error: 'Customer name, phone, and vehicle are required.' });
      return;
    }

    const isCallerAdmin = Boolean(findAdminRecordByDecoded(decoded));
    const id =
      typeof incoming.id === 'string' && /^[a-zA-Z0-9_-]{3,64}$/.test(incoming.id)
        ? incoming.id
        : `MP-${new Date().getFullYear().toString().substring(2)}${String(
            new Date().getMonth() + 1
          ).padStart(2, '0')}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    const sanitizedCostItems = sanitizeCostItems(incoming.cost_items) || [
      {
        id: `ci-${Date.now()}-1`,
        label: `${incoming.service_type || 'Regular service'} — Diagnostic & inspection`,
        amount: 1499,
        kind: 'Service',
      },
    ];

    const newBooking: Booking = {
      id,
      customer_id: isCallerAdmin && typeof incoming.customer_id === 'string' ? incoming.customer_id.slice(0, 128) : decoded.uid,
      customer_name: incoming.customer_name.trim().slice(0, 120),
      phone: incoming.phone.trim().slice(0, 40),
      address: typeof incoming.address === 'string' ? incoming.address.trim().slice(0, 280) : '',
      vehicle: incoming.vehicle.trim().slice(0, 200),
      vehicle_type: incoming.vehicle_type === '2-Wheeler' ? '2-Wheeler' : '4-Wheeler',
      fuel_type: incoming.fuel_type || 'Petrol',
      service_type: incoming.service_type || 'Regular service',
      preferred_date: typeof incoming.preferred_date === 'string' ? incoming.preferred_date.slice(0, 60) : 'Tomorrow',
      preferred_time: typeof incoming.preferred_time === 'string' ? incoming.preferred_time.slice(0, 60) : '10:00 AM – 12:00 PM',
      problem_description:
        typeof incoming.problem_description === 'string'
          ? incoming.problem_description.trim().slice(0, 1000)
          : '',
      status: 'Requested',
      inspection_date: incoming.inspection_date || incoming.preferred_date || 'Tomorrow',
      inspection_time: incoming.inspection_time || '10:00 AM',
      estimated_completion: incoming.estimated_completion || 'Pending inspection',
      issue_note:
        typeof incoming.issue_note === 'string'
          ? incoming.issue_note.slice(0, 600)
          : 'Service request logged. Awaiting Admin Portal mechanic allocation.',
      assigned_agent: 'Awaiting Allocation',
      assigned_agent_id: undefined,
      bay_unit:
        typeof incoming.bay_unit === 'string' && incoming.bay_unit.trim()
          ? incoming.bay_unit.trim().slice(0, 100)
          : 'Pending Dispatch',
      telemetry: incoming.telemetry,
      warranty: incoming.warranty,
      cost_items: sanitizedCostItems,
      customer_approved: false,
      payment_status: 'Pending',
      delivery_confirmed: false,
      photos: Array.isArray(incoming.photos) ? incoming.photos.slice(0, 10) : [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const existingIdx = bookingsStore.findIndex((b) => b.id === newBooking.id);
    if (existingIdx >= 0) {
      const existing = bookingsStore[existingIdx];
      if (!isCallerAdmin && existing.customer_id !== decoded.uid) {
        res.status(403).json({ error: 'Not authorized to modify this booking.' });
        return;
      }
      bookingsStore[existingIdx] = newBooking;
    } else {
      bookingsStore.unshift(newBooking);
    }
    persistStore();
    res.status(201).json({ booking: newBooking });
  });

  app.get('/api/bookings/:id', requireFirebaseAuth, (req: FirebaseAuthedRequest, res) => {
    const decoded = req.firebaseUser!;
    const booking = bookingsStore.find((b) => b.id === req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    const isAdminUser = Boolean(findAdminRecordByDecoded(decoded));
    const matchedAgent = findAgentRecordByDecoded(decoded);
    const isAssigned = Boolean(
      matchedAgent &&
        (booking.assigned_agent_id === matchedAgent.id || booking.assigned_agent_id === decoded.uid)
    );
    if (!isAdminUser && booking.customer_id !== decoded.uid && !isAssigned) {
      res.status(403).json({ error: 'Not authorized to view this booking.' });
      return;
    }
    res.json({ booking });
  });

  app.patch('/api/bookings/:id/customer-approve', requireFirebaseAuth, (req: FirebaseAuthedRequest, res) => {
    const decoded = req.firebaseUser!;
    const booking = bookingsStore.find((b) => b.id === req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    const isAdminUser = Boolean(findAdminRecordByDecoded(decoded));
    if (!isAdminUser && booking.customer_id !== decoded.uid) {
      res.status(403).json({ error: 'Not authorized to approve this booking.' });
      return;
    }
    booking.customer_approved = true;
    booking.updatedAt = new Date().toISOString();
    persistStore();
    res.json({ booking });
  });

  app.post('/api/part-orders', requireFirebaseAuth, (req: FirebaseAuthedRequest, res) => {
    const decoded = req.firebaseUser!;
    const incoming = req.body as Partial<PartDeliveryOrder>;
    if (
      !incoming ||
      typeof incoming.customer_name !== 'string' ||
      !incoming.customer_name.trim() ||
      !Array.isArray(incoming.items) ||
      incoming.items.length === 0
    ) {
      res.status(400).json({ error: 'Customer details and at least one spare part are required.' });
      return;
    }

    const isCallerAdmin = Boolean(findAdminRecordByDecoded(decoded));
    const id =
      typeof incoming.id === 'string' && /^[a-zA-Z0-9_-]{3,64}$/.test(incoming.id)
        ? incoming.id
        : `MP-PRT-${new Date().getFullYear().toString().substring(2)}${String(
            new Date().getMonth() + 1
          ).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;

    const newOrder: PartDeliveryOrder = {
      id,
      customer_id: isCallerAdmin && typeof incoming.customer_id === 'string' ? incoming.customer_id.slice(0, 128) : decoded.uid,
      customer_name: incoming.customer_name.trim().slice(0, 120),
      phone: typeof incoming.phone === 'string' ? incoming.phone.trim().slice(0, 40) : '',
      delivery_address:
        typeof incoming.delivery_address === 'string'
          ? incoming.delivery_address.trim().slice(0, 280)
          : '',
      vehicle_target:
        typeof incoming.vehicle_target === 'string'
          ? incoming.vehicle_target.trim().slice(0, 160)
          : undefined,
      items: incoming.items.slice(0, 30),
      subtotal: Math.max(0, Number(incoming.subtotal) || 0),
      deliveryFee: Math.max(0, Number(incoming.deliveryFee) || 0),
      totalAmount: Math.max(0, Number(incoming.totalAmount) || 0),
      paymentMethod: 'Cash on Delivery',
      paymentStatus: 'Pending',
      status: 'Order Placed',
      orderDate: incoming.orderDate || new Date().toISOString().slice(0, 10),
      estimatedDelivery: incoming.estimatedDelivery || 'Dispatched after delivery agent assignment',
      assigned_agent: 'Awaiting Allocation',
      assigned_agent_id: undefined,
      bay_unit:
        typeof incoming.bay_unit === 'string' && incoming.bay_unit.trim()
          ? incoming.bay_unit.trim().slice(0, 100)
          : 'Hyderabad Central Hub',
      trackingNumber:
        typeof incoming.trackingNumber === 'string' && incoming.trackingNumber.trim()
          ? incoming.trackingNumber.trim().slice(0, 60)
          : `TRK-MP-${Math.floor(1000 + Math.random() * 9000)}-HYD`,
      currentStepIndex: 0,
      deliveryNotes:
        typeof incoming.deliveryNotes === 'string' ? incoming.deliveryNotes.slice(0, 300) : undefined,
      delivery_zone:
        typeof incoming.delivery_zone === 'string' ? incoming.delivery_zone.slice(0, 80) : undefined,
    };

    const rawOtp = (req.body as { otpCode?: unknown } | undefined)?.otpCode;
    const incomingOtp =
      typeof rawOtp === 'string' ? rawOtp.trim().replace(/\D/g, '').slice(0, 6) : '';
    if (incomingOtp.length >= 4) {
      orderOtpHashes[id] = hashOrderOtp(id, incomingOtp);
    }

    const existingIdx = partOrdersStore.findIndex((o) => o.id === newOrder.id);
    if (existingIdx >= 0) {
      const existing = partOrdersStore[existingIdx];
      if (!isCallerAdmin && existing.customer_id !== decoded.uid) {
        res.status(403).json({ error: 'Not authorized to modify this order.' });
        return;
      }
      partOrdersStore[existingIdx] = newOrder;
    } else {
      partOrdersStore.unshift(newOrder);
    }
    persistStore();
    res.status(201).json({ order: sanitizeOrderForResponse(newOrder) });
  });

  app.get('/api/part-orders/:id', requireFirebaseAuth, (req: FirebaseAuthedRequest, res) => {
    const decoded = req.firebaseUser!;
    const order = partOrdersStore.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Parts order not found.' });
      return;
    }
    const isAdminUser = Boolean(findAdminRecordByDecoded(decoded));
    const matchedAgent = findAgentRecordByDecoded(decoded);
    const isAssigned = Boolean(
      matchedAgent &&
        (order.assigned_agent_id === matchedAgent.id || order.assigned_agent_id === decoded.uid)
    );
    if (!isAdminUser && order.customer_id !== decoded.uid && !isAssigned) {
      res.status(403).json({ error: 'Not authorized to view this parts order.' });
      return;
    }
    res.json({ order: sanitizeOrderForResponse(order) });
  });

  // =========================================================================
  // ADMIN-ONLY WORKFORCE, BOOKINGS, DELIVERIES, ATTENDANCE & PAYOUT ROUTES
  // =========================================================================

  app.get('/api/admin/workforce', requireAdmin, (_req, res) => {
    res.json({
      agents: agentsStore.map(sanitizeAgent),
      attendance: attendanceStore,
      payouts: payoutsStore,
      bookings: bookingsStore,
      partOrders: partOrdersStore.map(sanitizeOrderForResponse),
    });
  });

  app.post('/api/admin/agents', requireAdmin, (req, res) => {
    const body = req.body as {
      firebaseUid?: unknown;
      name?: unknown;
      loginId?: unknown;
      password?: unknown;
      agentType?: unknown;
      vehicleSpecialty?: unknown;
      specializations?: unknown;
      cityZone?: unknown;
      bayUnit?: unknown;
      phone?: unknown;
      email?: unknown;
      payoutRate?: unknown;
    };

    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 160) : '';
    const loginId =
      typeof body.loginId === 'string' && body.loginId.trim()
        ? body.loginId.trim().replace(/\s+/g, '.').toLowerCase().slice(0, 160)
        : email;
    const firebaseUid =
      typeof body.firebaseUid === 'string' && /^[a-zA-Z0-9_-]{6,128}$/.test(body.firebaseUid.trim())
        ? body.firebaseUid.trim()
        : undefined;
    const agentType: FieldAgentType | null =
      body.agentType === 'mechanic' || body.agentType === 'delivery' ? body.agentType : null;
    const cityZone = typeof body.cityZone === 'string' ? body.cityZone.trim().slice(0, 80) : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : '';

    const phoneDigits = phone.replace(/\D/g, '');
    if (!name || !agentType || !cityZone || phoneDigits.length < 7) {
      res.status(400).json({
        error: 'Name, classification, city zone, and a valid phone number (at least 7 digits) are required.',
      });
      return;
    }

    if (!EMAIL_PATTERN.test(email)) {
      res.status(400).json({
        error: 'A valid staff email address is required for Firebase Authentication.',
      });
      return;
    }

    if (!firebaseUid) {
      res.status(400).json({
        error: 'Firebase Authentication account UID is required to create a field agent.',
      });
      return;
    }

    const duplicate = agentsStore.some(
      (a) =>
        (a.email && a.email.toLowerCase() === email) ||
        a.loginId.toLowerCase() === loginId.toLowerCase() ||
        (a.firebaseUid && a.firebaseUid === firebaseUid)
    );
    if (duplicate) {
      res.status(409).json({
        error: `An agent account is already registered with "${email}".`,
      });
      return;
    }

    const vehicleSpecialty: VehicleSpecialty | undefined =
      agentType === 'mechanic'
        ? body.vehicleSpecialty === '2-Wheeler' ||
          body.vehicleSpecialty === '4-Wheeler' ||
          body.vehicleSpecialty === 'Both'
          ? body.vehicleSpecialty
          : '4-Wheeler'
        : undefined;

    const specializations = Array.isArray(body.specializations)
      ? body.specializations
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          .map((s) => s.trim().slice(0, 80))
          .slice(0, 10)
      : [];

    const parsedRate =
      typeof body.payoutRate === 'number'
        ? body.payoutRate
        : typeof body.payoutRate === 'string' && body.payoutRate.trim() !== ''
        ? Number(body.payoutRate)
        : NaN;
    const payoutRate =
      Number.isFinite(parsedRate) && parsedRate >= 0
        ? Math.round(parsedRate)
        : agentType === 'mechanic'
        ? 500
        : 180;

    const bayUnit =
      typeof body.bayUnit === 'string' && body.bayUnit.trim()
        ? body.bayUnit.trim().slice(0, 80)
        : agentType === 'mechanic'
        ? `Mobile Bay · ${cityZone.split('&')[0].trim()}`
        : `Parts Cargo · ${cityZone.split('&')[0].trim()}`;

    const newAgent: StoredFieldAgent = {
      id: firebaseUid,
      firebaseUid,
      staffId: generateNextStaffId(agentType),
      loginId: email,
      name,
      agentType,
      vehicleSpecialty,
      specializations,
      cityZone,
      bayUnit,
      phone,
      email,
      payoutRate,
      active: true,
      isLoggedIn: false,
      dutyStatus: 'Off Duty',
      passwordHash: null,
      passwordSalt: null,
      createdAt: new Date().toISOString(),
    };

    agentsStore.unshift(newAgent);
    persistStore();
    res.status(201).json({
      agent: sanitizeAgent(newAgent),
      agents: agentsStore.map(sanitizeAgent),
    });
  });

  app.patch('/api/admin/agents/:id', requireAdmin, (req, res) => {
    const agent = agentsStore.find((a) => a.id === req.params.id);
    if (!agent) {
      res.status(404).json({ error: 'Field agent not found.' });
      return;
    }

    const body = req.body as {
      name?: unknown;
      loginId?: unknown;
      password?: unknown;
      agentType?: unknown;
      vehicleSpecialty?: unknown;
      specializations?: unknown;
      cityZone?: unknown;
      bayUnit?: unknown;
      phone?: unknown;
      payoutRate?: unknown;
      active?: unknown;
    };

    if (typeof body.name === 'string' && body.name.trim()) {
      agent.name = body.name.trim().slice(0, 100);
    }

    if (typeof body.loginId === 'string' && body.loginId.trim()) {
      const nextLogin = body.loginId.trim().replace(/\s+/g, '.').slice(0, 60);
      if (!/^[a-zA-Z0-9._@-]{3,60}$/.test(nextLogin)) {
        res.status(400).json({ error: 'Invalid Login ID format (3–60 chars, no spaces).' });
        return;
      }
      const conflict = agentsStore.some(
        (a) => a.id !== agent.id && a.loginId.toLowerCase() === nextLogin.toLowerCase()
      );
      if (conflict) {
        res.status(409).json({ error: `Login ID "${nextLogin}" is already in use.` });
        return;
      }
      agent.loginId = nextLogin;
    }

    if (typeof body.password === 'string' && body.password.trim().length > 0) {
      const nextPassword = body.password.trim();
      if (nextPassword.length < 8 || nextPassword.length > 128) {
        res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
        return;
      }
      const { hash, salt } = hashPassword(nextPassword);
      agent.passwordHash = hash;
      agent.passwordSalt = salt;
    }

    if (body.agentType === 'mechanic' || body.agentType === 'delivery') {
      agent.agentType = body.agentType;
      if (body.agentType === 'delivery') {
        agent.vehicleSpecialty = undefined;
      } else if (!agent.vehicleSpecialty) {
        agent.vehicleSpecialty = '4-Wheeler';
      }
    }

    if (
      body.vehicleSpecialty === '2-Wheeler' ||
      body.vehicleSpecialty === '4-Wheeler' ||
      body.vehicleSpecialty === 'Both'
    ) {
      agent.vehicleSpecialty = body.vehicleSpecialty;
    }

    if (Array.isArray(body.specializations)) {
      agent.specializations = body.specializations
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim().slice(0, 80))
        .slice(0, 10);
    }

    if (typeof body.cityZone === 'string' && body.cityZone.trim()) {
      agent.cityZone = body.cityZone.trim().slice(0, 80);
    }

    if (typeof body.bayUnit === 'string' && body.bayUnit.trim()) {
      agent.bayUnit = body.bayUnit.trim().slice(0, 80);
    }

    if (typeof body.phone === 'string' && body.phone.trim()) {
      agent.phone = body.phone.trim().slice(0, 30);
    }

    const parsedEditRate =
      typeof body.payoutRate === 'number'
        ? body.payoutRate
        : typeof body.payoutRate === 'string' && body.payoutRate.trim() !== ''
        ? Number(body.payoutRate)
        : NaN;
    if (Number.isFinite(parsedEditRate) && parsedEditRate >= 0) {
      agent.payoutRate = Math.round(parsedEditRate);
    }

    if (typeof body.active === 'boolean') {
      agent.active = body.active;
      if (!body.active) {
        agent.isLoggedIn = false;
        agent.dutyStatus = 'Off Duty';
        revokeAllTokensForAgent(agent.id);
      }
    }

    // Keep linked records synchronized with updated agent profile metadata
    for (const att of attendanceStore) {
      if (att.agentId === agent.id) {
        att.agentName = agent.name;
        att.agentType = agent.agentType;
        att.cityZone = agent.cityZone;
      }
    }
    for (const pay of payoutsStore) {
      if (pay.agentId === agent.id) {
        pay.agentName = agent.name;
        pay.agentType = agent.agentType;
      }
    }
    for (const b of bookingsStore) {
      if (b.assigned_agent_id === agent.id && b.status !== 'Completed' && b.status !== 'Cancelled') {
        b.assigned_agent = agent.name;
        b.bay_unit = agent.bayUnit;
      }
    }
    for (const o of partOrdersStore) {
      if (o.assigned_agent_id === agent.id && o.status !== 'Delivered') {
        o.assigned_agent = agent.name;
        o.bay_unit = agent.bayUnit;
      }
    }

    persistStore();
    res.json({
      agent: sanitizeAgent(agent),
      agents: agentsStore.map(sanitizeAgent),
      attendance: attendanceStore,
      payouts: payoutsStore,
      bookings: bookingsStore,
      partOrders: partOrdersStore.map(sanitizeOrderForResponse),
    });
  });

  app.delete('/api/admin/agents/:id', requireAdmin, (req, res) => {
    const idx = agentsStore.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Field agent not found.' });
      return;
    }
    const [removed] = agentsStore.splice(idx, 1);
    revokeAllTokensForAgent(removed.id);

    // Unassign open jobs/orders so they can be cleanly reassigned to active agents
    for (const b of bookingsStore) {
      if (
        (b.assigned_agent_id === removed.id ||
          b.assigned_agent.trim().toLowerCase() === removed.name.trim().toLowerCase()) &&
        b.status !== 'Completed' &&
        b.status !== 'Cancelled'
      ) {
        b.assigned_agent = 'Unassigned';
        b.assigned_agent_id = undefined;
        b.bay_unit = 'Pending Dispatch';
        b.mechanic_accepted = false;
        b.updatedAt = new Date().toISOString();
      }
    }
    for (const o of partOrdersStore) {
      if (
        (o.assigned_agent_id === removed.id ||
          o.assigned_agent.trim().toLowerCase() === removed.name.trim().toLowerCase()) &&
        o.status !== 'Delivered'
      ) {
        o.assigned_agent = 'Pending Allocation';
        o.assigned_agent_id = undefined;
        o.bay_unit = 'Central Parts Hub';
      }
    }

    persistStore();
    res.json({
      success: true,
      agents: agentsStore.map(sanitizeAgent),
      bookings: bookingsStore,
      partOrders: partOrdersStore.map(sanitizeOrderForResponse),
    });
  });

  app.patch('/api/admin/bookings/:id', requireAdmin, (req, res) => {
    const idx = bookingsStore.findIndex((b) => b.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }

    const updates = req.body as Partial<Booking>;
    const current = bookingsStore[idx];

    if (updates.cost_items !== undefined) {
      const cleaned = sanitizeCostItems(updates.cost_items);
      if (!cleaned) {
        res.status(400).json({ error: 'Invalid cost items payload.' });
        return;
      }
      updates.cost_items = cleaned;
    }

    const merged: Booking = {
      ...current,
      ...updates,
      id: current.id,
      payment_method: 'CashOnDelivery',
      payment_status: current.payment_status,
      updatedAt: new Date().toISOString(),
    };
    bookingsStore[idx] = merged;
    persistStore();
    res.json({ booking: merged });
  });

  app.patch('/api/admin/part-orders/:id', requireAdmin, (req, res) => {
    const idx = partOrdersStore.findIndex((o) => o.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Parts delivery order not found.' });
      return;
    }

    const updates = req.body as Partial<PartDeliveryOrder>;
    const current = partOrdersStore[idx];
    const merged: PartDeliveryOrder = sanitizeOrderForResponse({
      ...current,
      ...updates,
      id: current.id,
      paymentMethod: 'Cash on Delivery',
      paymentStatus: current.paymentStatus,
    });
    partOrdersStore[idx] = merged;
    persistStore();
    res.json({ order: sanitizeOrderForResponse(merged) });
  });

  app.post('/api/admin/attendance', requireAdmin, (req, res) => {
    const body = req.body as {
      agentId?: unknown;
      date?: unknown;
      status?: unknown;
      checkInTime?: unknown;
      checkOutTime?: unknown;
      notes?: unknown;
    };

    const agent = agentsStore.find((a) => a.id === body.agentId);
    if (!agent) {
      res.status(404).json({ error: 'Field agent not found.' });
      return;
    }

    const validStatuses: AttendanceStatus[] = ['Present', 'Half Day', 'Absent', 'On Leave'];
    const status: AttendanceStatus =
      typeof body.status === 'string' && validStatuses.includes(body.status as AttendanceStatus)
        ? (body.status as AttendanceStatus)
        : 'Present';

    const date =
      typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : todayDateKey();

    const checkInTime =
      typeof body.checkInTime === 'string' && body.checkInTime.trim()
        ? body.checkInTime.trim().slice(0, 20)
        : status === 'Absent' || status === 'On Leave'
        ? '—'
        : nowTimeLabel();

    const checkOutTime =
      typeof body.checkOutTime === 'string' && body.checkOutTime.trim()
        ? body.checkOutTime.trim().slice(0, 20)
        : undefined;

    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 200) : undefined;

    const existing = attendanceStore.find((r) => r.agentId === agent.id && r.date === date);
    if (existing) {
      existing.status = status;
      existing.checkInTime = checkInTime;
      if (checkOutTime !== undefined) existing.checkOutTime = checkOutTime;
      if (notes !== undefined) existing.notes = notes;
      persistStore();
      res.json({ record: existing, attendance: attendanceStore });
      return;
    }

    const record: StoredAttendance = {
      id: `att-${crypto.randomBytes(4).toString('hex')}`,
      agentId: agent.id,
      agentName: agent.name,
      agentType: agent.agentType,
      cityZone: agent.cityZone,
      date,
      checkInTime,
      checkOutTime,
      status,
      notes,
    };

    attendanceStore.unshift(record);
    persistStore();
    res.status(201).json({ record, attendance: attendanceStore });
  });

  app.post('/api/admin/payouts', requireAdmin, (req, res) => {
    const body = req.body as {
      agentId?: unknown;
      amount?: unknown;
      jobsCount?: unknown;
      periodLabel?: unknown;
      paymentMethod?: unknown;
      referenceId?: unknown;
      notes?: unknown;
    };

    const agent = agentsStore.find((a) => a.id === body.agentId);
    if (!agent) {
      res.status(404).json({ error: 'Field agent not found.' });
      return;
    }

    const parsedAmount =
      typeof body.amount === 'number'
        ? body.amount
        : typeof body.amount === 'string' && body.amount.trim() !== ''
        ? Number(body.amount)
        : NaN;
    const amount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? Math.round(parsedAmount) : 0;
    if (amount <= 0) {
      res.status(400).json({ error: 'Payout amount must be greater than ₹0.' });
      return;
    }

    const parsedJobs =
      typeof body.jobsCount === 'number'
        ? body.jobsCount
        : typeof body.jobsCount === 'string' && body.jobsCount.trim() !== ''
        ? Number(body.jobsCount)
        : NaN;
    const jobsCount = Number.isFinite(parsedJobs) && parsedJobs >= 0 ? Math.floor(parsedJobs) : 0;

    const paymentMethod: 'UPI' | 'Bank Transfer' | 'Cash' =
      body.paymentMethod === 'Bank Transfer' || body.paymentMethod === 'Cash'
        ? body.paymentMethod
        : 'UPI';

    const rawStatus = (req.body as { status?: unknown }).status;
    const resolvedStatus: 'Paid' | 'Pending' =
      rawStatus === 'Pending' || rawStatus === 'Paid' ? rawStatus : 'Paid';

    const periodLabel =
      typeof body.periodLabel === 'string' && body.periodLabel.trim()
        ? body.periodLabel.trim().slice(0, 60)
        : `Settlement · ${todayDateKey()}`;

    const referenceId =
      typeof body.referenceId === 'string' && body.referenceId.trim()
        ? body.referenceId.trim().slice(0, 60)
        : `TXN-MP-${Math.floor(100000 + Math.random() * 900000)}`;

    const payout: StoredPayout = {
      id: `pay-${crypto.randomBytes(4).toString('hex')}`,
      agentId: agent.id,
      agentName: agent.name,
      agentType: agent.agentType,
      amount,
      jobsCount,
      periodLabel,
      paymentMethod,
      referenceId,
      paidAt: `${todayDateKey()} · ${nowTimeLabel()}`,
      status: resolvedStatus,
      notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 200) || undefined : undefined,
    };

    payoutsStore.unshift(payout);
    persistStore();
    res.status(201).json({ payout, payouts: payoutsStore });
  });

  app.delete('/api/admin/attendance/:id', requireAdmin, (req, res) => {
    const idx = attendanceStore.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Attendance record not found.' });
      return;
    }
    attendanceStore.splice(idx, 1);
    persistStore();
    res.json({ success: true, attendance: attendanceStore });
  });

  app.patch('/api/admin/payouts/:id', requireAdmin, (req, res) => {
    const payout = payoutsStore.find((p) => p.id === req.params.id);
    if (!payout) {
      res.status(404).json({ error: 'Payout record not found.' });
      return;
    }
    const body = req.body as {
      status?: unknown;
      referenceId?: unknown;
      paymentMethod?: unknown;
      notes?: unknown;
    };
    if (body.status === 'Paid' || body.status === 'Pending') {
      payout.status = body.status;
      if (body.status === 'Paid') {
        payout.paidAt = `${todayDateKey()} · ${nowTimeLabel()}`;
      }
    }
    if (typeof body.referenceId === 'string' && body.referenceId.trim()) {
      payout.referenceId = body.referenceId.trim().slice(0, 60);
    }
    if (
      body.paymentMethod === 'UPI' ||
      body.paymentMethod === 'Bank Transfer' ||
      body.paymentMethod === 'Cash'
    ) {
      payout.paymentMethod = body.paymentMethod;
    }
    if (typeof body.notes === 'string') {
      payout.notes = body.notes.trim().slice(0, 200) || undefined;
    }
    persistStore();
    res.json({ payout, payouts: payoutsStore });
  });

  app.delete('/api/admin/payouts/:id', requireAdmin, (req, res) => {
    const idx = payoutsStore.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Payout record not found.' });
      return;
    }
    payoutsStore.splice(idx, 1);
    persistStore();
    res.json({ success: true, payouts: payoutsStore });
  });

  // =========================================================================
  // FIELD AGENT APP AUTHENTICATION & STRICTLY SCOPED SELF-PORTAL ROUTES
  // =========================================================================

  app.post('/api/field-agent/session', async (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Firebase Authentication token is required.' });
      return;
    }

    const decoded = await verifyFirebaseBearerToken(token);
    const rateKey = makeRateLimitKey(req, 'agent-session', decoded?.email);
    if (!enforceRateLimit(req, res, 'agent-session', decoded?.email)) {
      return;
    }

    if (!decoded || !decoded.email) {
      authRateLimiter.recordFailure(rateKey);
      res.status(401).json({ error: 'Invalid or expired Firebase sign-in session.' });
      return;
    }

    const agent = findAgentRecordByDecoded(decoded);
    if (!agent) {
      authRateLimiter.recordFailure(rateKey);
      res.status(403).json({
        error: 'This Firebase account is not registered as a Field Agent. Ask an Admin to add your email in Admin Portal → Agents & Credentials.',
      });
      return;
    }

    if (!agent.active) {
      res.status(403).json({
        error: 'This agent account is currently suspended. Contact the Admin Portal to enable it.',
      });
      return;
    }

    if (!agent.firebaseUid) {
      agent.firebaseUid = decoded.uid;
    }

    agent.isLoggedIn = true;
    agent.dutyStatus = 'On Duty';
    agent.lastLoginAt = new Date().toISOString();
    authRateLimiter.clear(rateKey);

    // Auto-record daily attendance Check-In
    const dateKey = todayDateKey();
    const existingAtt = attendanceStore.find((r) => r.agentId === agent.id && r.date === dateKey);
    if (!existingAtt) {
      attendanceStore.unshift({
        id: `att-${crypto.randomBytes(4).toString('hex')}`,
        agentId: agent.id,
        agentName: agent.name,
        agentType: agent.agentType,
        cityZone: agent.cityZone,
        date: dateKey,
        checkInTime: nowTimeLabel(),
        status: 'Present',
        notes: 'Logged into Field Agent App via Firebase Auth.',
      });
    } else if (existingAtt.status === 'Absent') {
      existingAtt.status = 'Present';
      existingAtt.checkInTime = nowTimeLabel();
    }

    persistStore();
    res.json(getScopedAgentPayload(agent));
  });

  app.post('/api/field-agent/login', (_req, res) => {
    res.status(410).json({
      error: 'Legacy password login has been removed. Please sign in with Firebase Authentication.',
    });
  });

  app.post('/api/field-agent/logout', requireFieldAgent, (req: AuthedRequest, res) => {
    const session = req.session!;
    revokedJtis.add(session.jti);
    activeAgentTokens.get(session.sub)?.delete(session.jti);

    const agent = agentsStore.find((a) => a.id === session.sub);
    if (agent) {
      agent.isLoggedIn = false;
      agent.dutyStatus = 'Off Duty';
      agent.lastLogoutAt = new Date().toISOString();

      const dateKey = todayDateKey();
      const todayAtt = attendanceStore.find((r) => r.agentId === agent.id && r.date === dateKey);
      if (todayAtt) {
        todayAtt.checkOutTime = nowTimeLabel();
      }
      persistStore();
    }

    res.json({ success: true });
  });

  app.get('/api/field-agent/me', requireFieldAgent, (req: AuthedRequest, res) => {
    const session = req.session!;
    const agent = agentsStore.find((a) => a.id === session.sub);
    if (!agent) {
      res.status(404).json({ error: 'Agent profile not found.' });
      return;
    }
    res.json(getScopedAgentPayload(agent));
  });

  app.patch('/api/field-agent/duty-status', requireFieldAgent, (req: AuthedRequest, res) => {
    const session = req.session!;
    const agent = agentsStore.find((a) => a.id === session.sub);
    if (!agent) {
      res.status(404).json({ error: 'Agent profile not found.' });
      return;
    }

    const { dutyStatus } = req.body as { dutyStatus?: unknown };
    const allowed: AgentDutyStatus[] = ['On Duty', 'En Route', 'On Break'];
    if (typeof dutyStatus !== 'string' || !allowed.includes(dutyStatus as AgentDutyStatus)) {
      res.status(400).json({ error: 'Invalid duty status.' });
      return;
    }

    agent.dutyStatus = dutyStatus as AgentDutyStatus;
    persistStore();
    res.json({ agent: sanitizeAgent(agent) });
  });

  // ---- Type 1 Mechanic: Accept assigned booking ----
  app.patch(
    '/api/field-agent/bookings/:id/accept',
    requireFieldAgent,
    (req: AuthedRequest, res) => {
      const agent = agentsStore.find((a) => a.id === req.session!.sub);
      if (!agent || agent.agentType !== 'mechanic') {
        res.status(403).json({ error: 'Only Type 1 Mechanics can accept vehicle service jobs.' });
        return;
      }

      const booking = bookingsStore.find((b) => b.id === req.params.id);
      if (!booking || !isBookingAssignedToAgent(booking, agent)) {
        res.status(404).json({ error: 'Assigned vehicle booking not found.' });
        return;
      }
      if (booking.status === 'Completed' || booking.status === 'Cancelled') {
        res.status(400).json({ error: 'Completed or cancelled records cannot be modified.' });
        return;
      }

      booking.mechanic_accepted = true;
      if (booking.status === 'Requested') {
        booking.status = 'Inspection booked';
      }
      booking.updatedAt = new Date().toISOString();
      persistStore();
      res.json({ booking });
    }
  );

  // ---- Type 1 Mechanic: Cancel assigned booking if not willing ----
  app.patch(
    '/api/field-agent/bookings/:id/cancel',
    requireFieldAgent,
    (req: AuthedRequest, res) => {
      const agent = agentsStore.find((a) => a.id === req.session!.sub);
      if (!agent || agent.agentType !== 'mechanic') {
        res.status(403).json({ error: 'Only Type 1 Mechanics can cancel vehicle service jobs.' });
        return;
      }

      const booking = bookingsStore.find((b) => b.id === req.params.id);
      if (!booking || !isBookingAssignedToAgent(booking, agent)) {
        res.status(404).json({ error: 'Assigned vehicle booking not found.' });
        return;
      }
      if (booking.status === 'Completed' || booking.status === 'Cancelled') {
        res.status(400).json({ error: 'Completed or cancelled records cannot be modified.' });
        return;
      }

      const { reason } = req.body as { reason?: unknown };
      const cleanReason =
        typeof reason === 'string' && reason.trim()
          ? reason.trim().slice(0, 240)
          : 'Declined by assigned mechanic';

      booking.status = 'Cancelled';
      booking.mechanic_accepted = false;
      booking.cancelled_by = `${agent.name} (${agent.staffId})`;
      booking.cancellation_reason = cleanReason;
      booking.updatedAt = new Date().toISOString();
      persistStore();
      res.json({ booking });
    }
  );

  // ---- Type 1 Mechanic: Add / Remove customer estimation items ONLY ----
  app.patch(
    '/api/field-agent/bookings/:id/estimation',
    requireFieldAgent,
    (req: AuthedRequest, res) => {
      const agent = agentsStore.find((a) => a.id === req.session!.sub);
      if (!agent || agent.agentType !== 'mechanic') {
        res.status(403).json({
          error: 'Only Type 1 Mechanics can update estimations on assigned vehicles.',
        });
        return;
      }

      const booking = bookingsStore.find((b) => b.id === req.params.id);
      if (!booking || !isBookingAssignedToAgent(booking, agent)) {
        res.status(404).json({ error: 'Assigned vehicle booking not found.' });
        return;
      }
      if (booking.status === 'Completed' || booking.status === 'Cancelled') {
        res.status(400).json({ error: 'Completed or cancelled records are strictly read-only.' });
        return;
      }

      const { cost_items } = req.body as { cost_items?: unknown };
      const cleaned = sanitizeCostItems(cost_items);
      if (!cleaned) {
        res.status(400).json({ error: 'Invalid estimation line items.' });
        return;
      }

      booking.cost_items = cleaned;
      booking.updatedAt = new Date().toISOString();
      persistStore();
      res.json({ booking });
    }
  );

  // ---- Type 2 Delivery Agent: Update spare parts delivery status ----
  app.patch(
    '/api/field-agent/part-orders/:id/status',
    requireFieldAgent,
    (req: AuthedRequest, res) => {
      const agent = agentsStore.find((a) => a.id === req.session!.sub);
      if (!agent || agent.agentType !== 'delivery') {
        res.status(403).json({
          error: 'Only Type 2 Delivery Agents can update spare parts delivery status.',
        });
        return;
      }

      const order = partOrdersStore.find((o) => o.id === req.params.id);
      if (!order || !isPartOrderAssignedToAgent(order, agent)) {
        res.status(404).json({ error: 'Assigned spare parts order not found.' });
        return;
      }
      if (order.status === 'Delivered') {
        res.status(400).json({ error: 'Delivered records are strictly read-only.' });
        return;
      }

      const { status, otpCode } = req.body as { status?: unknown; otpCode?: unknown };
      if (status !== 'Out for Delivery' && status !== 'Delivered') {
        res.status(400).json({ error: 'Invalid delivery status transition.' });
        return;
      }

      if (status === 'Delivered') {
        const entered = typeof otpCode === 'string' ? otpCode.trim() : '';
        if (!/^[0-9]{4,6}$/.test(entered)) {
          res.status(400).json({
            error: 'Please enter the 4-digit handover OTP provided by the customer.',
          });
          return;
        }
        if (orderOtpHashes[order.id] && !verifyOrderOtp(order.id, entered, orderOtpHashes)) {
          res.status(400).json({
            error: 'Invalid handover OTP. Please ask the customer for their 4-digit delivery code.',
          });
          return;
        }
        order.status = 'Delivered';
        order.currentStepIndex = 3;
      } else {
        order.status = 'Out for Delivery';
        order.currentStepIndex = 2;
      }

      persistStore();
      res.json({ order: sanitizeOrderForResponse(order) });
    }
  );
}
