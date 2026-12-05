import crypto from 'crypto';
import type { Express, Request, Response, NextFunction } from 'express';

export type FieldAgentType = 'mechanic' | 'delivery';
export type VehicleSpecialty = '2-Wheeler' | '4-Wheeler' | 'Both';
export type AgentDutyStatus = 'On Duty' | 'En Route' | 'On Break' | 'Off Duty';
export type AttendanceStatus = 'Present' | 'Half Day' | 'Absent' | 'On Leave';

interface StoredFieldAgent {
  id: string;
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

interface SessionPayload {
  sub: string;
  role: 'admin' | 'field-agent';
  name: string;
  agentType?: FieldAgentType;
  jti: string;
  exp: number;
}

// Per-process signing key (env var if provided, otherwise strong ephemeral secret)
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

const revokedJtis = new Set<string>();
const activeAgentTokens = new Map<string, Set<string>>();

let claimedAdmin: {
  id: string;
  name: string;
  loginId: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
} | null = null;

function hashPassword(password: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

function verifyPassword(password: string, storedHash: string, storedSalt: string): boolean {
  const derived = crypto.scryptSync(password, storedSalt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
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
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return { token: `${body}.${sig}`, jti };
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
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
    hasPassword: Boolean(agent.passwordHash && agent.passwordSalt),
    lastLoginAt: agent.lastLoginAt,
    lastLogoutAt: agent.lastLogoutAt,
    createdAt: agent.createdAt,
  };
}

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

// Initial workforce directory (no hardcoded passwords; Admin sets/resets credentials or adds agents)
const agentsStore: StoredFieldAgent[] = [
  {
    id: 'agent-arjun-kapoor',
    staffId: 'MP-M01',
    loginId: 'arjun.mech',
    name: 'Arjun Kapoor',
    agentType: 'mechanic',
    vehicleSpecialty: '4-Wheeler',
    specializations: ['Periodic & Major Service', 'Brakes & Suspension', 'OBD-II & ECU Diagnostics'],
    cityZone: 'HSR & Koramangala',
    bayUnit: 'Van Unit 04 · HSR South',
    phone: '+91 98800 12340',
    email: 'arjun.kapoor@mechapro.internal',
    payoutRate: 650,
    active: true,
    isLoggedIn: false,
    dutyStatus: 'Off Duty',
    passwordHash: null,
    passwordSalt: null,
    createdAt: '2026-01-10T09:00:00.000Z',
  },
  {
    id: 'agent-rohan-desai',
    staffId: 'MP-M02',
    loginId: 'rohan.2w',
    name: 'Rohan Desai',
    agentType: 'mechanic',
    vehicleSpecialty: '2-Wheeler',
    specializations: ['2-Wheeler Engine & Gearbox', 'Chain, Clutch & Scooters', 'Periodic & Major Service'],
    cityZone: 'Indiranagar & CBD',
    bayUnit: 'Rapid Bike Unit 02 · Indiranagar',
    phone: '+91 98800 33190',
    email: 'rohan.desai@mechapro.internal',
    payoutRate: 350,
    active: true,
    isLoggedIn: false,
    dutyStatus: 'Off Duty',
    passwordHash: null,
    passwordSalt: null,
    createdAt: '2026-02-04T09:00:00.000Z',
  },
  {
    id: 'agent-sneha-patil',
    staffId: 'MP-M03',
    loginId: 'sneha.ev',
    name: 'Sneha Patil',
    agentType: 'mechanic',
    vehicleSpecialty: '4-Wheeler',
    specializations: ['EV & High-Voltage Battery', 'AC & Electrical', 'OBD-II & ECU Diagnostics'],
    cityZone: 'Whitefield & Mahadevapura',
    bayUnit: 'Van Unit 07 · High-Voltage Bay',
    phone: '+91 98800 78912',
    email: 'sneha.patil@mechapro.internal',
    payoutRate: 750,
    active: true,
    isLoggedIn: false,
    dutyStatus: 'Off Duty',
    passwordHash: null,
    passwordSalt: null,
    createdAt: '2026-02-18T09:00:00.000Z',
  },
  {
    id: 'agent-karthik-nair',
    staffId: 'MP-D01',
    loginId: 'karthik.del',
    name: 'Karthik Nair',
    agentType: 'delivery',
    specializations: ['OEM Spare Parts Express', 'Fragile Glass & Battery Handling'],
    cityZone: 'HSR & Koramangala',
    bayUnit: 'Parts Cargo EV-01 · HSR Hub',
    phone: '+91 98800 66210',
    email: 'karthik.nair@mechapro.internal',
    payoutRate: 180,
    active: true,
    isLoggedIn: false,
    dutyStatus: 'Off Duty',
    passwordHash: null,
    passwordSalt: null,
    createdAt: '2026-03-01T09:00:00.000Z',
  },
  {
    id: 'agent-deepak-verma',
    staffId: 'MP-D02',
    loginId: 'deepak.del',
    name: 'Deepak Verma',
    agentType: 'delivery',
    specializations: ['Express Spare Parts Delivery', 'Indiranagar & Rajajinagar Corridors'],
    cityZone: 'Indiranagar & CBD',
    bayUnit: 'Parts Cargo EV-03 · Indiranagar Hub',
    phone: '+91 98800 91442',
    email: 'deepak.verma@mechapro.internal',
    payoutRate: 180,
    active: true,
    isLoggedIn: false,
    dutyStatus: 'Off Duty',
    passwordHash: null,
    passwordSalt: null,
    createdAt: '2026-03-14T09:00:00.000Z',
  },
];

const attendanceStore: StoredAttendance[] = [
  {
    id: 'att-seed-1',
    agentId: 'agent-arjun-kapoor',
    agentName: 'Arjun Kapoor',
    agentType: 'mechanic',
    cityZone: 'HSR & Koramangala',
    date: todayDateKey(),
    checkInTime: '08:45 AM',
    checkOutTime: '06:15 PM',
    status: 'Present',
    notes: 'Completed HSR Sector 2 periodic service shift.',
  },
  {
    id: 'att-seed-2',
    agentId: 'agent-rohan-desai',
    agentName: 'Rohan Desai',
    agentType: 'mechanic',
    cityZone: 'Indiranagar & CBD',
    date: todayDateKey(),
    checkInTime: '09:00 AM',
    status: 'Present',
    notes: '2-Wheeler morning dispatch roster.',
  },
  {
    id: 'att-seed-3',
    agentId: 'agent-karthik-nair',
    agentName: 'Karthik Nair',
    agentType: 'delivery',
    cityZone: 'HSR & Koramangala',
    date: todayDateKey(),
    checkInTime: '09:10 AM',
    status: 'Present',
    notes: 'OEM spare parts hub pickup verified.',
  },
];

const payoutsStore: StoredPayout[] = [
  {
    id: 'pay-seed-1',
    agentId: 'agent-arjun-kapoor',
    agentName: 'Arjun Kapoor',
    agentType: 'mechanic',
    amount: 5200,
    jobsCount: 8,
    periodLabel: 'Last Week Settlement',
    paymentMethod: 'UPI',
    referenceId: 'UTR-MP-882410',
    paidAt: '2 days ago',
    status: 'Paid',
    notes: '8 completed 4-wheeler service bookings.',
  },
  {
    id: 'pay-seed-2',
    agentId: 'agent-karthik-nair',
    agentName: 'Karthik Nair',
    agentType: 'delivery',
    amount: 2160,
    jobsCount: 12,
    periodLabel: 'Last Week Settlement',
    paymentMethod: 'Bank Transfer',
    referenceId: 'NEFT-MP-441092',
    paidAt: '2 days ago',
    status: 'Paid',
    notes: '12 on-time spare parts deliveries.',
  },
];

interface AuthedRequest extends Request {
  session?: SessionPayload;
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const session = verifyToken(token);
  if (!session || session.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden. Admin portal privileges required.' });
    return;
  }
  req.session = session;
  next();
}

function requireFieldAgent(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Field agent authentication required.' });
    return;
  }
  const session = verifyToken(token);
  if (!session || session.role !== 'field-agent') {
    res.status(403).json({ error: 'Forbidden. Field agent session required.' });
    return;
  }
  const agent = agentsStore.find((a) => a.id === session.sub && a.active);
  if (!agent) {
    res.status(401).json({ error: 'Agent account is no longer active.' });
    return;
  }
  req.session = session;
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

export function registerWorkforceRoutes(app: Express) {
  // =========================================================================
  // ADMIN AUTHENTICATION ROUTES
  // =========================================================================

  app.get('/api/admin/auth-status', (_req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const configuredViaEnv = envPasscode.length > 0;
    const needsSetup = !configuredViaEnv && claimedAdmin === null;
    res.json({ needsSetup, configuredViaEnv });
  });

  app.post('/api/admin/bootstrap', (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode.length > 0 || claimedAdmin !== null) {
      res.status(409).json({
        error: 'Admin portal is already configured. Please sign in with your admin credentials.',
      });
      return;
    }

    const { adminName, loginId, password } = req.body as {
      adminName?: unknown;
      loginId?: unknown;
      password?: unknown;
    };

    const cleanName = typeof adminName === 'string' && adminName.trim() ? adminName.trim().slice(0, 80) : 'Operations Admin';
    const cleanLogin = typeof loginId === 'string' && loginId.trim() ? loginId.trim().slice(0, 80) : 'admin';

    if (typeof password !== 'string' || password.trim().length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Please choose an admin password of at least 6 characters.' });
      return;
    }

    const { hash, salt } = hashPassword(password.trim());
    claimedAdmin = {
      id: 'admin-owner-01',
      name: cleanName,
      loginId: cleanLogin,
      email: cleanLogin.includes('@') ? cleanLogin : 'pranayarjun@gmail.com',
      passwordHash: hash,
      passwordSalt: salt,
    };

    const { token } = signToken({
      sub: claimedAdmin.id,
      role: 'admin',
      name: claimedAdmin.name,
    });

    res.status(201).json({
      token,
      admin: {
        id: claimedAdmin.id,
        name: claimedAdmin.name,
        loginId: claimedAdmin.loginId,
        email: claimedAdmin.email,
      },
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const { loginId, password } = req.body as {
      loginId?: unknown;
      password?: unknown;
    };

    if (typeof password !== 'string' || !password.trim()) {
      res.status(400).json({ error: 'Admin password is required.' });
      return;
    }

    const cleanPassword = password.trim();
    const cleanLogin = typeof loginId === 'string' ? loginId.trim() : 'admin';
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();

    if (envPasscode.length > 0) {
      if (!constantTimeStringEqual(cleanPassword, envPasscode)) {
        res.status(401).json({ error: 'Invalid Admin Portal credentials.' });
        return;
      }
      const adminProfile = {
        id: 'admin-owner-env',
        name: cleanLogin || 'Operations Admin',
        loginId: cleanLogin || 'admin',
        email: cleanLogin.includes('@') ? cleanLogin : 'pranayarjun@gmail.com',
      };
      const { token } = signToken({
        sub: adminProfile.id,
        role: 'admin',
        name: adminProfile.name,
      });
      res.json({ token, admin: adminProfile });
      return;
    }

    if (!claimedAdmin) {
      res.status(400).json({
        error: 'Admin portal has not been initialized yet. Please complete first-run setup.',
      });
      return;
    }

    const loginMatches =
      !cleanLogin ||
      cleanLogin.toLowerCase() === claimedAdmin.loginId.toLowerCase() ||
      cleanLogin.toLowerCase() === claimedAdmin.email.toLowerCase() ||
      cleanLogin.toLowerCase() === 'admin';

    if (!loginMatches || !verifyPassword(cleanPassword, claimedAdmin.passwordHash, claimedAdmin.passwordSalt)) {
      res.status(401).json({ error: 'Invalid Admin Login ID or password.' });
      return;
    }

    const { token } = signToken({
      sub: claimedAdmin.id,
      role: 'admin',
      name: claimedAdmin.name,
    });

    res.json({
      token,
      admin: {
        id: claimedAdmin.id,
        name: claimedAdmin.name,
        loginId: claimedAdmin.loginId,
        email: claimedAdmin.email,
      },
    });
  });

  app.post('/api/admin/logout', requireAdmin, (req: AuthedRequest, res) => {
    if (req.session) {
      revokedJtis.add(req.session.jti);
    }
    res.json({ success: true });
  });

  // =========================================================================
  // ADMIN-ONLY WORKFORCE, ATTENDANCE & PAYOUT ROUTES
  // =========================================================================

  app.get('/api/admin/workforce', requireAdmin, (_req, res) => {
    res.json({
      agents: agentsStore.map(sanitizeAgent),
      attendance: attendanceStore,
      payouts: payoutsStore,
    });
  });

  app.post('/api/admin/agents', requireAdmin, (req, res) => {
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
      email?: unknown;
      payoutRate?: unknown;
    };

    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '';
    const loginId = typeof body.loginId === 'string' ? body.loginId.trim().slice(0, 60) : '';
    const password = typeof body.password === 'string' ? body.password.trim() : '';
    const agentType: FieldAgentType | null =
      body.agentType === 'mechanic' || body.agentType === 'delivery' ? body.agentType : null;
    const cityZone = typeof body.cityZone === 'string' ? body.cityZone.trim().slice(0, 80) : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : '';

    if (!name || !loginId || !agentType || !cityZone || !phone) {
      res.status(400).json({
        error: 'Name, classification, city zone, phone, and Login ID are required.',
      });
      return;
    }

    if (!/^[a-zA-Z0-9._@-]{3,60}$/.test(loginId)) {
      res.status(400).json({
        error: 'Login ID must be 3–60 characters using letters, numbers, dots, underscores, or hyphens.',
      });
      return;
    }

    if (password.length < 4 || password.length > 128) {
      res.status(400).json({
        error: 'Password must be between 4 and 128 characters.',
      });
      return;
    }

    const duplicate = agentsStore.some(
      (a) => a.loginId.toLowerCase() === loginId.toLowerCase()
    );
    if (duplicate) {
      res.status(409).json({
        error: `Login ID "${loginId}" is already assigned to another field agent.`,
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

    const payoutRate =
      typeof body.payoutRate === 'number' && Number.isFinite(body.payoutRate) && body.payoutRate >= 0
        ? Math.round(body.payoutRate)
        : agentType === 'mechanic'
        ? 500
        : 180;

    const bayUnit =
      typeof body.bayUnit === 'string' && body.bayUnit.trim()
        ? body.bayUnit.trim().slice(0, 80)
        : agentType === 'mechanic'
        ? `Mobile Bay · ${cityZone.split('&')[0].trim()}`
        : `Parts Cargo · ${cityZone.split('&')[0].trim()}`;

    const email =
      typeof body.email === 'string' && body.email.trim()
        ? body.email.trim().slice(0, 120)
        : `${loginId.toLowerCase().replace(/[^a-z0-9]/g, '')}@mechapro.internal`;

    const { hash, salt } = hashPassword(password);
    const prefix = agentType === 'mechanic' ? 'MP-M' : 'MP-D';
    const staffNumber = String(agentsStore.length + 1).padStart(2, '0');

    const newAgent: StoredFieldAgent = {
      id: `agent-${crypto.randomBytes(4).toString('hex')}`,
      staffId: `${prefix}${staffNumber}`,
      loginId,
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
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
    };

    agentsStore.unshift(newAgent);
    res.status(201).json({ agent: sanitizeAgent(newAgent) });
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
      const nextLogin = body.loginId.trim().slice(0, 60);
      if (!/^[a-zA-Z0-9._@-]{3,60}$/.test(nextLogin)) {
        res.status(400).json({ error: 'Invalid Login ID format.' });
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
      if (nextPassword.length < 4 || nextPassword.length > 128) {
        res.status(400).json({ error: 'Password must be between 4 and 128 characters.' });
        return;
      }
      const { hash, salt } = hashPassword(nextPassword);
      agent.passwordHash = hash;
      agent.passwordSalt = salt;
    }

    if (body.agentType === 'mechanic' || body.agentType === 'delivery') {
      agent.agentType = body.agentType;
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

    if (typeof body.payoutRate === 'number' && Number.isFinite(body.payoutRate) && body.payoutRate >= 0) {
      agent.payoutRate = Math.round(body.payoutRate);
    }

    if (typeof body.active === 'boolean') {
      agent.active = body.active;
      if (!body.active) {
        agent.isLoggedIn = false;
        agent.dutyStatus = 'Off Duty';
        revokeAllTokensForAgent(agent.id);
      }
    }

    res.json({ agent: sanitizeAgent(agent) });
  });

  app.delete('/api/admin/agents/:id', requireAdmin, (req, res) => {
    const idx = agentsStore.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Field agent not found.' });
      return;
    }
    const [removed] = agentsStore.splice(idx, 1);
    revokeAllTokensForAgent(removed.id);
    res.json({ success: true });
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
      res.json({ record: existing });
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
    res.status(201).json({ record });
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

    const amount =
      typeof body.amount === 'number' && Number.isFinite(body.amount) && body.amount > 0
        ? Math.round(body.amount)
        : 0;
    if (amount <= 0) {
      res.status(400).json({ error: 'Payout amount must be greater than ₹0.' });
      return;
    }

    const jobsCount =
      typeof body.jobsCount === 'number' && Number.isFinite(body.jobsCount) && body.jobsCount >= 0
        ? Math.floor(body.jobsCount)
        : 0;

    const paymentMethod: 'UPI' | 'Bank Transfer' | 'Cash' =
      body.paymentMethod === 'Bank Transfer' || body.paymentMethod === 'Cash'
        ? body.paymentMethod
        : 'UPI';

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
      status: 'Paid',
      notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 200) : undefined,
    };

    payoutsStore.unshift(payout);
    res.status(201).json({ payout });
  });

  // =========================================================================
  // FIELD AGENT APP AUTHENTICATION & SELF-PORTAL ROUTES
  // =========================================================================

  app.post('/api/field-agent/login', (req, res) => {
    const { loginId, password } = req.body as {
      loginId?: unknown;
      password?: unknown;
    };

    if (typeof loginId !== 'string' || !loginId.trim() || typeof password !== 'string' || !password.trim()) {
      res.status(400).json({ error: 'Please enter both your Login ID and Password.' });
      return;
    }

    const cleanLogin = loginId.trim().toLowerCase();
    const cleanPass = password.trim();

    const agent = agentsStore.find(
      (a) =>
        a.loginId.toLowerCase() === cleanLogin ||
        a.staffId.toLowerCase() === cleanLogin
    );

    if (!agent || !agent.active) {
      res.status(401).json({
        error: 'Invalid Login ID or password. Contact the Admin Portal to confirm your credentials.',
      });
      return;
    }

    if (!agent.passwordHash || !agent.passwordSalt) {
      res.status(401).json({
        error: 'Password not yet configured for this agent. Ask your Admin to set your password in the Admin Portal.',
      });
      return;
    }

    if (!verifyPassword(cleanPass, agent.passwordHash, agent.passwordSalt)) {
      res.status(401).json({ error: 'Invalid Login ID or password.' });
      return;
    }

    agent.isLoggedIn = true;
    agent.dutyStatus = 'On Duty';
    agent.lastLoginAt = new Date().toISOString();

    // Auto-record attendance Check-In for today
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
        notes: 'Logged into Field Agent App.',
      });
    } else if (existingAtt.status === 'Absent') {
      existingAtt.status = 'Present';
      existingAtt.checkInTime = nowTimeLabel();
    }

    const { token, jti } = signToken({
      sub: agent.id,
      role: 'field-agent',
      name: agent.name,
      agentType: agent.agentType,
    });

    if (!activeAgentTokens.has(agent.id)) {
      activeAgentTokens.set(agent.id, new Set());
    }
    activeAgentTokens.get(agent.id)!.add(jti);

    res.json({
      token,
      agent: sanitizeAgent(agent),
      attendance: attendanceStore.filter((r) => r.agentId === agent.id),
      payouts: payoutsStore.filter((p) => p.agentId === agent.id),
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

    res.json({
      agent: sanitizeAgent(agent),
      attendance: attendanceStore.filter((r) => r.agentId === agent.id),
      payouts: payoutsStore.filter((p) => p.agentId === agent.id),
    });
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
    res.json({ agent: sanitizeAgent(agent) });
  });
}
