import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  inMemoryPersistence,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  collection,
  query,
  where,
  limit,
  onSnapshot,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { Booking, CustomerProfile } from '../data/seedData';

// Initialize primary Firebase app
const app = getApps().some((a) => a.name === '[DEFAULT]') ? getApp() : initializeApp(firebaseConfig);

// Connect to the specific provisioned Firestore database instance
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Secondary in-memory Firebase app so Admin creating staff accounts never signs out the Admin
function getStaffProvisioningAuth() {
  const name = 'staff-provisioning';
  const existing = getApps().find((a) => a.name === name);
  if (existing) {
    return getAuth(existing);
  }
  const secondaryApp = initializeApp(firebaseConfig, name);
  try {
    return initializeAuth(secondaryApp, { persistence: inMemoryPersistence });
  } catch {
    return getAuth(secondaryApp);
  }
}

export const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

export async function getFreshIdToken(forceRefresh = false): Promise<string | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken(forceRefresh);
  } catch (err) {
    console.warn('Failed to fetch Firebase ID token:', err);
    return null;
  }
}

export function getCurrentFirebaseUser(): FirebaseUser | null {
  return auth.currentUser;
}

// Connection test on boot
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase client is offline or connecting...');
    }
    return false;
  }
}

testConnection();

// Error Handling Specification
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// -------------------------------------------------------------
// USER & STAFF ROLE MODELS
// -------------------------------------------------------------
export type AppRole = 'customer' | 'mechanic' | 'delivery' | 'agent' | 'admin';

export interface UserProfileDoc {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: AppRole;
  default_address?: string;
  default_vehicle?: string;
  fuel_type?: 'Petrol' | 'Diesel' | 'CNG' | 'Hybrid' | 'Electric';
  membership_tier?: string;
  member_since?: string;
  createdAt?: string;
}

export interface StaffRoleDoc {
  id: string;
  staffId: string;
  role: 'mechanic' | 'delivery' | 'agent' | 'admin';
  active: boolean;
  name: string;
  email: string;
  bay_unit?: string;
  assigned_hub?: string;
}

// -------------------------------------------------------------
// USER PROFILE FIRESTORE QUERIES
// -------------------------------------------------------------
export async function getUserProfile(uid: string): Promise<UserProfileDoc | null> {
  try {
    const docRef = doc(db, 'users', uid);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data() as UserProfileDoc;
    }
    return null;
  } catch (err) {
    console.warn(`Could not fetch profile for user ${uid}:`, err);
    return null;
  }
}

export async function getStaffRole(uid: string): Promise<StaffRoleDoc | null> {
  try {
    const docRef = doc(db, 'staff_roles', uid);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data() as StaffRoleDoc;
    }
    return null;
  } catch (err) {
    console.warn(`Could not fetch staff role for user ${uid}:`, err);
    return null;
  }
}

// -------------------------------------------------------------
// REAL FIREBASE AUTHENTICATION FLOWS
// -------------------------------------------------------------

export function formatAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';
  const msg = err instanceof Error ? err.message : String(err || '');

  if (code === 'auth/operation-not-allowed' || msg.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not enabled yet. Enable it in Firebase Console → Authentication → Sign-in method → Email/Password.';
  }
  if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
    return 'This domain is not authorized in Firebase. Add it under Firebase Console → Authentication → Settings → Authorized domains.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    msg.includes('auth/invalid-credential') ||
    msg.includes('auth/wrong-password') ||
    msg.includes('auth/user-not-found')
  ) {
    return 'Invalid email or password. Please verify your credentials and try again.';
  }
  if (code === 'auth/email-already-in-use' || msg.includes('auth/email-already-in-use')) {
    return 'An account with this email address already exists. Please sign in instead.';
  }
  if (code === 'auth/weak-password' || msg.includes('auth/weak-password')) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  }
  if (code === 'auth/too-many-requests' || msg.includes('auth/too-many-requests')) {
    return 'Too many failed attempts. Please wait a few minutes before trying again.';
  }
  if (code === 'auth/invalid-email' || msg.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/user-disabled' || msg.includes('auth/user-disabled')) {
    return 'This account has been disabled. Contact the Admin Portal for assistance.';
  }
  return msg || 'Authentication failed. Please check your connection and try again.';
}

/**
 * Sign in any Firebase Auth account (Customer, Admin, Mechanic, or Delivery Agent).
 */
export async function signInWithFirebaseEmail(
  email: string,
  password: string
): Promise<{ success: boolean; user?: FirebaseUser; idToken?: string; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    return { success: false, error: 'Please enter a valid email address.' };
  }
  if (!password || password.length < 1) {
    return { success: false, error: 'Please enter your password.' };
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    const idToken = await cred.user.getIdToken(true);
    return { success: true, user: cred.user, idToken };
  } catch (err) {
    return { success: false, error: formatAuthError(err) };
  }
}

/**
 * Create (or sign in to an existing) Firebase Auth account for first-admin bootstrap.
 * Requires ADMIN_PASSCODE verification on the server immediately after.
 */
export async function registerOrSignInAdminFirebaseUser(
  email: string,
  password: string
): Promise<{ success: boolean; user?: FirebaseUser; idToken?: string; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    return { success: false, error: 'Please enter a valid admin email address.' };
  }
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    return {
      success: false,
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
    };
  }

  try {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    sendEmailVerification(cred.user).catch(() => {});
    const idToken = await cred.user.getIdToken(true);
    return { success: true, user: cred.user, idToken };
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string'
        ? (err as { code: string }).code
        : '';
    if (code === 'auth/email-already-in-use') {
      try {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        const idToken = await cred.user.getIdToken(true);
        return { success: true, user: cred.user, idToken };
      } catch (signInErr) {
        return { success: false, error: formatAuthError(signInErr) };
      }
    }
    return { success: false, error: formatAuthError(err) };
  }
}

/**
 * Create a new staff account in Firebase Authentication using an isolated secondary app
 * so the Admin stays signed in. Immediately signs out the secondary app.
 */
export async function createStaffFirebaseUser(
  email: string,
  password: string
): Promise<{ success: boolean; uid?: string; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    return { success: false, error: 'Please enter a valid staff email address.' };
  }
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    return {
      success: false,
      error: `Staff password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
    };
  }

  const secondaryAuth = getStaffProvisioningAuth();
  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, password);
    const uid = cred.user.uid;
    await signOut(secondaryAuth).catch(() => {});
    return { success: true, uid };
  } catch (err) {
    await signOut(secondaryAuth).catch(() => {});
    return { success: false, error: formatAuthError(err) };
  }
}

/**
 * Write Firestore role + profile documents for a newly created staff user.
 * Requires the current Admin user to have /staff_roles/{adminUid} with role == 'admin' and active == true.
 * Returns a non-fatal warning if Firestore rules block the write until admin role doc is created.
 */
export async function writeStaffRoleDocs(
  uid: string,
  data: {
    staffId: string;
    role: 'mechanic' | 'delivery';
    active: boolean;
    name: string;
    email: string;
    phone: string;
    bayUnit?: string;
    cityZone?: string;
  }
): Promise<{ success: boolean; warning?: string }> {
  try {
    await setDoc(doc(db, 'staff_roles', uid), {
      id: uid,
      staffId: data.staffId,
      role: data.role,
      active: data.active,
      name: data.name,
      email: data.email.trim().toLowerCase(),
      bay_unit: data.bayUnit || '',
      assigned_hub: data.cityZone || '',
    });
    await setDoc(doc(db, 'users', uid), {
      id: uid,
      name: data.name,
      email: data.email.trim().toLowerCase(),
      phone: data.phone,
      role: data.role,
      default_address: data.cityZone || '',
      default_vehicle: data.bayUnit || '',
      createdAt: new Date().toISOString(),
    });
    return { success: true };
  } catch {
    return {
      success: false,
      warning:
        'Staff account created, but Firestore role sync needs your Admin UID added at staff_roles/<ADMIN_UID> in Firestore Console.',
    };
  }
}

/**
 * Send a Firebase Authentication password reset email.
 */
export async function sendPasswordResetForEmail(
  email: string
): Promise<{ success: boolean; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    return { success: false, error: 'Please enter a valid email address.' };
  }
  try {
    await sendPasswordResetEmail(auth, cleanEmail);
    return { success: true };
  } catch (err) {
    return { success: false, error: formatAuthError(err) };
  }
}

/**
 * Register a new customer via Firebase Auth and create their Firestore profile.
 * Requires a real email address and a password of at least 8 characters.
 */
export async function registerCustomerAuth(params: {
  name: string;
  email: string;
  phone: string;
  password: string;
  default_vehicle: string;
  default_address: string;
  fuel_type?: 'Petrol' | 'Diesel' | 'CNG' | 'Hybrid' | 'Electric';
}): Promise<{ success: boolean; customer?: CustomerProfile; error?: string }> {
  const cleanEmail = params.email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    return { success: false, error: 'Please enter a valid email address.' };
  }
  if (!params.password || params.password.length < MIN_PASSWORD_LENGTH) {
    return {
      success: false,
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
    };
  }

  try {
    const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, params.password);
    const uid = userCredential.user.uid;
    sendEmailVerification(userCredential.user).catch(() => {});

    const profileDoc: UserProfileDoc = {
      id: uid,
      name: params.name.trim(),
      email: cleanEmail,
      phone: params.phone.trim(),
      role: 'customer',
      default_address: params.default_address.trim() || 'Hyderabad Doorstep Service',
      default_vehicle: params.default_vehicle.trim(),
      fuel_type: params.fuel_type || 'Petrol',
      membership_tier: 'Mechamo Priority Member',
      member_since: 'Today',
      createdAt: new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, 'users', uid), profileDoc);
    } catch (docErr) {
      console.warn('Could not persist customer profile doc to Firestore:', docErr);
    }

    const customer: CustomerProfile = {
      id: uid,
      name: profileDoc.name,
      email: profileDoc.email,
      phone: profileDoc.phone,
      default_address: profileDoc.default_address || '',
      default_vehicle: profileDoc.default_vehicle || '',
      fuel_type: profileDoc.fuel_type,
      membership_tier: profileDoc.membership_tier || 'Mechamo Priority Member',
      member_since: profileDoc.member_since || 'Today',
      savedVehicles: [
        {
          vehicle: profileDoc.default_vehicle || '',
          fuel_type: profileDoc.fuel_type || 'Petrol',
          regPlate: (profileDoc.default_vehicle || '').split('·')[1]?.trim() || 'TS 09 AB 1234',
        },
      ],
    };

    return { success: true, customer };
  } catch (err) {
    return { success: false, error: formatAuthError(err) };
  }
}

/**
 * Sign in an existing customer using Firebase Auth email + password.
 */
export async function signInCustomerAuth(
  email: string,
  password: string
): Promise<{ success: boolean; customer?: CustomerProfile; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    return { success: false, error: 'Please enter a valid email address.' };
  }
  if (!password) {
    return { success: false, error: 'Please enter your password.' };
  }

  try {
    const userCredential = await signInWithEmailAndPassword(auth, cleanEmail, password);
    const uid = userCredential.user.uid;

    let profile = await getUserProfile(uid);

    if (!profile) {
      profile = {
        id: uid,
        name: cleanEmail.split('@')[0],
        email: cleanEmail,
        phone: '',
        role: 'customer',
        default_address: 'Hyderabad Doorstep Service',
        default_vehicle: 'Customer Vehicle',
        fuel_type: 'Petrol',
        membership_tier: 'Mechamo Priority Member',
        member_since: 'Today',
        createdAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'users', uid), profile);
      } catch (docErr) {
        console.warn('Could not initialize customer profile doc:', docErr);
      }
    }

    const customer: CustomerProfile = {
      id: uid,
      name: profile.name,
      email: profile.email,
      phone: profile.phone,
      default_address: profile.default_address || 'Hyderabad Doorstep Service',
      default_vehicle: profile.default_vehicle || 'Customer Vehicle',
      fuel_type: profile.fuel_type,
      membership_tier: profile.membership_tier || 'Mechamo Priority Member',
      member_since: profile.member_since || 'Today',
    };

    return { success: true, customer };
  } catch (err) {
    return { success: false, error: formatAuthError(err) };
  }
}

/**
 * Sign out of Firebase Auth
 */
export async function signOutAuth(): Promise<void> {
  try {
    await signOut(auth);
  } catch (err) {
    console.warn('Sign out error:', err);
  }
}

// -------------------------------------------------------------
// SECURE REAL-TIME BOOKINGS SYNCHRONIZATION
// -------------------------------------------------------------

export function subscribeBookings(
  callback: (bookings: Booking[]) => void,
  fallbackInitial: Booking[],
  userRole?: AppRole | null
): () => void {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    callback(fallbackInitial);
    return () => {};
  }

  try {
    let q;
    if (userRole === 'customer') {
      q = query(
        collection(db, 'bookings'),
        where('customer_id', '==', currentUser.uid),
        limit(100)
      );
    } else if (userRole === 'agent' || userRole === 'mechanic' || userRole === 'delivery') {
      q = query(
        collection(db, 'bookings'),
        where('assigned_agent_id', '==', currentUser.uid),
        limit(100)
      );
    } else {
      q = query(collection(db, 'bookings'), limit(100));
    }

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          callback([]);
        } else {
          const loaded: Booking[] = [];
          snapshot.forEach((docSnap) => {
            const b = docSnap.data() as Booking;
            if (b.cost_items && Array.isArray(b.cost_items)) {
              const seenIds = new Set<string>();
              b.cost_items = b.cost_items.map((ci, idx) => {
                let id = ci.id || `ci-${idx}`;
                if (seenIds.has(id)) {
                  id = `${id}-${idx}-${Math.random().toString(36).substring(2, 5)}`;
                }
                seenIds.add(id);
                return { ...ci, id };
              });
            }
            loaded.push(b);
          });
          callback(loaded);
        }
      },
      (error) => {
        console.warn('Real-time bookings sync notice (enforcing security rules):', error?.message || error);
        callback(fallbackInitial);
      }
    );

    return unsubscribe;
  } catch (err) {
    console.warn('Could not initialize snapshot listener:', err);
    callback(fallbackInitial);
    return () => {};
  }
}

// -------------------------------------------------------------
// SECURE AUTHORITATIVE BOOKING OPERATIONS
// -------------------------------------------------------------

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

export async function saveBookingToFirestore(
  booking: Booking
): Promise<{ success: boolean; error?: string }> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return {
      success: false,
      error: 'Authentication required. Please sign in before submitting a service booking.',
    };
  }

  const payload: Booking = {
    ...booking,
    customer_id: booking.customer_id || currentUser.uid,
    createdAt: booking.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  try {
    const cleanPayload = stripUndefined(payload);
    await setDoc(doc(db, 'bookings', booking.id), cleanPayload);
    return { success: true };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Failed to save booking to Firestore';
    console.error('Firestore saveBooking error:', errorMsg);
    return { success: false, error: errorMsg };
  }
}

export async function updateBookingInFirestore(
  bookingId: string,
  updates: Partial<Booking>
): Promise<{ success: boolean; error?: string }> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return {
      success: false,
      error: 'Authentication required to update booking record.',
    };
  }

  const payload = {
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  try {
    const cleanPayload = stripUndefined(payload);
    await updateDoc(doc(db, 'bookings', bookingId), cleanPayload);
    return { success: true };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Failed to update booking in Firestore';
    console.error('Firestore updateBooking error:', errorMsg);
    return { success: false, error: errorMsg };
  }
}
