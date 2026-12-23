/**
 * Mechamo Security Audit & Hardening Automated Test Suite
 *
 * Mirrors the hardened firestore.rules RBAC & schema invariants:
 * 1. Global default deny for unauthenticated users.
 * 2. Customer tenant isolation & zero self-elevation.
 * 3. DB-backed staff roles (admin / mechanic / delivery) with active flag enforcement.
 * 4. Suspended staff accounts denied access.
 * 5. Terminal state locks on Completed/Cancelled bookings and Delivered/Cancelled orders.
 * 6. Spare parts orders, attendance, payouts, and catalog RBAC.
 * 7. Schema validation: required fields, email format, shadow fields, oversized IDs, status enum.
 * 8. Legitimate customer, mechanic, delivery, and admin workflows succeed.
 */

import { Booking, BookingStatus, PartDeliveryOrder } from '../src/data/seedData';

type StaffRoleEntry = { role: 'admin' | 'mechanic' | 'delivery' | 'agent'; active: boolean };
type StaffRolesMap = Record<string, StaffRoleEntry>;
type AuthCtx = { uid: string } | null;

const VALID_ID = /^[a-zA-Z0-9_-]{1,128}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

class SecurityRulesEngine {
  private static isActiveStaff(auth: AuthCtx, staffRoles: StaffRolesMap): StaffRoleEntry | null {
    if (!auth) return null;
    const entry = staffRoles[auth.uid];
    if (!entry || entry.active !== true) return null;
    return entry;
  }

  static isAdmin(auth: AuthCtx, staffRoles: StaffRolesMap): boolean {
    return this.isActiveStaff(auth, staffRoles)?.role === 'admin';
  }

  static isMechanic(auth: AuthCtx, staffRoles: StaffRolesMap): boolean {
    const role = this.isActiveStaff(auth, staffRoles)?.role;
    return role === 'mechanic' || role === 'agent';
  }

  static isDelivery(auth: AuthCtx, staffRoles: StaffRolesMap): boolean {
    return this.isActiveStaff(auth, staffRoles)?.role === 'delivery';
  }

  static canReadBooking(
    auth: AuthCtx,
    doc: { customer_id?: string; assigned_agent_id?: string },
    staffRoles: StaffRolesMap = {}
  ): boolean {
    if (!auth) return false;
    if (this.isAdmin(auth, staffRoles)) return true;
    if (doc.customer_id && doc.customer_id === auth.uid) return true;
    if (this.isMechanic(auth, staffRoles) && doc.assigned_agent_id === auth.uid) return true;
    return false;
  }

  static canCreateBooking(
    auth: AuthCtx,
    incoming: Partial<Booking> & Record<string, unknown>,
    staffRoles: StaffRolesMap = {}
  ): { allowed: boolean; reason?: string } {
    if (!auth) return { allowed: false, reason: 'Unauthenticated' };
    if (!incoming.id || !VALID_ID.test(incoming.id) || incoming.id.length > 64) {
      return { allowed: false, reason: 'Invalid booking ID' };
    }
    if (!incoming.customer_name || incoming.customer_name.length > 120) {
      return { allowed: false, reason: 'Invalid customer name' };
    }
    if (!incoming.phone || incoming.phone.length > 40) {
      return { allowed: false, reason: 'Invalid phone' };
    }
    if (!incoming.vehicle || incoming.vehicle.length > 200) {
      return { allowed: false, reason: 'Invalid vehicle' };
    }
    const validStatuses: BookingStatus[] = [
      'Requested',
      'Inspection booked',
      'Estimate shared',
      'In progress',
      'Ready for delivery',
      'Completed',
      'Cancelled',
    ];
    if (!incoming.status || !validStatuses.includes(incoming.status)) {
      return { allowed: false, reason: 'Illegal lifecycle status' };
    }
    if ('isAdmin' in incoming || 'role' in incoming) {
      return { allowed: false, reason: 'Unexpected shadow field' };
    }

    if (this.isAdmin(auth, staffRoles)) return { allowed: true };

    if (incoming.customer_id !== auth.uid) {
      return { allowed: false, reason: 'Cannot create booking for another user' };
    }
    if (incoming.status !== 'Requested') {
      return { allowed: false, reason: 'Customers can only submit Requested bookings' };
    }
    if (incoming.customer_approved === true) {
      return { allowed: false, reason: 'Customer cannot pre-approve estimate' };
    }
    if (incoming.payment_method && incoming.payment_method !== 'CashOnDelivery') {
      return { allowed: false, reason: 'Only CashOnDelivery is allowed' };
    }
    if (incoming.payment_status && incoming.payment_status !== 'Pending') {
      return { allowed: false, reason: 'Payment status must start Pending' };
    }
    return { allowed: true };
  }

  static canUpdateBooking(
    auth: AuthCtx,
    existing: Booking,
    incoming: Booking,
    staffRoles: StaffRolesMap = {}
  ): { allowed: boolean; reason?: string } {
    if (!auth) return { allowed: false, reason: 'Unauthenticated' };
    if (incoming.id !== existing.id || incoming.customer_id !== existing.customer_id) {
      return { allowed: false, reason: 'Immutable identifiers modified' };
    }

    if (this.isAdmin(auth, staffRoles)) return { allowed: true };

    if (existing.status === 'Completed' || existing.status === 'Cancelled') {
      return { allowed: false, reason: 'Terminal state locked for non-admin users' };
    }

    const changedKeys = (Object.keys(incoming) as (keyof Booking)[]).filter(
      (k) => JSON.stringify(incoming[k]) !== JSON.stringify(existing[k])
    );

    if (this.isMechanic(auth, staffRoles) && existing.assigned_agent_id === auth.uid) {
      if (incoming.assigned_agent_id !== existing.assigned_agent_id) {
        return { allowed: false, reason: 'Mechanic cannot reassign job' };
      }
      if (
        changedKeys.every((k) => ['mechanic_accepted', 'status', 'updatedAt'].includes(k)) &&
        incoming.mechanic_accepted === true &&
        (incoming.status === 'Inspection booked' || incoming.status === existing.status)
      ) {
        return { allowed: true };
      }
      if (changedKeys.every((k) => ['cost_items', 'updatedAt'].includes(k))) {
        return { allowed: true };
      }
      if (
        changedKeys.every((k) =>
          ['status', 'mechanic_accepted', 'cancelled_by', 'cancellation_reason', 'updatedAt'].includes(k)
        ) &&
        incoming.status === 'Cancelled'
      ) {
        return { allowed: true };
      }
      return { allowed: false, reason: 'Mechanic attempted disallowed booking mutation' };
    }

    if (existing.customer_id === auth.uid) {
      if (
        existing.status === 'Estimate shared' &&
        incoming.customer_approved === true &&
        changedKeys.every((k) => ['customer_approved', 'updatedAt'].includes(k))
      ) {
        return { allowed: true };
      }
      if (
        incoming.status === 'Cancelled' &&
        changedKeys.every((k) =>
          ['status', 'cancellation_reason', 'cancelled_by', 'updatedAt'].includes(k)
        )
      ) {
        return { allowed: true };
      }
      return { allowed: false, reason: 'Customer attempted disallowed booking mutation' };
    }

    return { allowed: false, reason: 'Unauthorized booking update' };
  }

  static canCreateUserProfile(
    auth: AuthCtx,
    targetUid: string,
    incoming: { id: string; name: string; email: string; role: string },
    staffRoles: StaffRolesMap = {}
  ): { allowed: boolean; reason?: string } {
    if (!auth) return { allowed: false, reason: 'Unauthenticated' };
    if (!VALID_ID.test(targetUid) || incoming.id !== targetUid) {
      return { allowed: false, reason: 'Invalid or mismatched UID' };
    }
    if (!EMAIL_RE.test(incoming.email)) {
      return { allowed: false, reason: 'Invalid email format' };
    }
    if (this.isAdmin(auth, staffRoles)) return { allowed: true };
    if (auth.uid === targetUid && incoming.role === 'customer') return { allowed: true };
    return { allowed: false, reason: 'Self-elevation or cross-user creation denied' };
  }

  static canWriteStaffRole(auth: AuthCtx, staffRoles: StaffRolesMap = {}): boolean {
    return this.isAdmin(auth, staffRoles);
  }

  static canWriteCatalog(auth: AuthCtx, staffRoles: StaffRolesMap = {}): boolean {
    return this.isAdmin(auth, staffRoles);
  }

  static canUpdatePartOrder(
    auth: AuthCtx,
    existing: PartDeliveryOrder,
    incoming: PartDeliveryOrder,
    staffRoles: StaffRolesMap = {}
  ): { allowed: boolean; reason?: string } {
    if (!auth) return { allowed: false, reason: 'Unauthenticated' };
    if (this.isAdmin(auth, staffRoles)) return { allowed: true };
    if (existing.status === 'Delivered' || existing.status === 'Cancelled') {
      return { allowed: false, reason: 'Delivered/Cancelled order is terminal' };
    }
    if (this.isDelivery(auth, staffRoles) && existing.assigned_agent_id === auth.uid) {
      const changedKeys = (Object.keys(incoming) as (keyof PartDeliveryOrder)[]).filter(
        (k) => JSON.stringify(incoming[k]) !== JSON.stringify(existing[k])
      );
      if (
        (incoming.status === 'Out for Delivery' || incoming.status === 'Delivered') &&
        changedKeys.every((k) => ['status', 'currentStepIndex', 'updatedAt'].includes(k))
      ) {
        return { allowed: true };
      }
    }
    return { allowed: false, reason: 'Unauthorized part order update' };
  }

  static canWriteWorkforceRecords(auth: AuthCtx, staffRoles: StaffRolesMap = {}): boolean {
    return this.isAdmin(auth, staffRoles);
  }

  static canUpdateStaffSelf(
    auth: AuthCtx,
    targetUid: string,
    changedKeys: string[],
    staffRoles: StaffRolesMap = {}
  ): boolean {
    if (!auth) return false;
    if (this.isAdmin(auth, staffRoles)) return true;
    const active = this.isActiveStaff(auth, staffRoles);
    if (!active || auth.uid !== targetUid) return false;
    return changedKeys.every((k) =>
      ['isLoggedIn', 'dutyStatus', 'lastLoginAt', 'lastLogoutAt'].includes(k)
    );
  }

  static canCreateAttendance(
    auth: AuthCtx,
    incoming: { agentId: string; status: string },
    staffRoles: StaffRolesMap = {}
  ): boolean {
    if (!auth) return false;
    if (this.isAdmin(auth, staffRoles)) return true;
    const active = this.isActiveStaff(auth, staffRoles);
    return Boolean(active && incoming.agentId === auth.uid && incoming.status === 'Present');
  }

  static canCreatePartOrder(
    auth: AuthCtx,
    incoming: Partial<PartDeliveryOrder> & Record<string, unknown>,
    staffRoles: StaffRolesMap = {}
  ): boolean {
    if (!auth) return false;
    if ('otpCode' in incoming && incoming.otpCode !== undefined) return false;
    if (incoming.paymentMethod && incoming.paymentMethod !== 'Cash on Delivery') return false;
    if (incoming.paymentStatus && incoming.paymentStatus !== 'Pending') return false;
    if (this.isAdmin(auth, staffRoles)) return true;
    if (incoming.customer_id !== auth.uid) return false;
    if (incoming.status !== 'Order Placed') return false;
    if (incoming.assigned_agent_id && incoming.assigned_agent_id !== '') return false;
    return true;
  }

  static canReadOrderOtp(auth: AuthCtx, existing: { customer_id: string }): boolean {
    return Boolean(auth && existing.customer_id === auth.uid);
  }

  static canListOrderOtps(): boolean {
    return false;
  }

  static canCreateOrderOtp(
    auth: AuthCtx,
    orderId: string,
    incoming: { id: string; orderId: string; customer_id: string; otpCode: string }
  ): boolean {
    return Boolean(
      auth &&
        VALID_ID.test(orderId) &&
        incoming.id === orderId &&
        incoming.orderId === orderId &&
        incoming.customer_id === auth.uid &&
        /^[0-9]{4,6}$/.test(incoming.otpCode)
    );
  }
}

const staffRoles: StaffRolesMap = {
  admin_1: { role: 'admin', active: true },
  mech_1: { role: 'mechanic', active: true },
  mech_2: { role: 'mechanic', active: true },
  mech_suspended: { role: 'mechanic', active: false },
  del_1: { role: 'delivery', active: true },
};

const baseBooking: Booking = {
  id: 'MP-TEST-01',
  customer_id: 'cust_a',
  customer_name: 'Customer A',
  phone: '+91 90000 00001',
  address: 'Banjara Hills, Hyderabad',
  vehicle: '2022 Hyundai Creta',
  service_type: 'Regular service',
  preferred_date: 'Tomorrow',
  preferred_time: '10:00 AM',
  problem_description: 'Periodic service',
  status: 'Estimate shared',
  inspection_date: 'Tomorrow',
  inspection_time: '10:00 AM',
  estimated_completion: '5:00 PM',
  issue_note: 'Brake pad check complete',
  assigned_agent: 'Mechanic One',
  assigned_agent_id: 'mech_1',
  bay_unit: 'Mobile Bay 01',
  cost_items: [{ id: 'ci-1', label: 'Oil Service', amount: 3500, kind: 'Service' }],
  customer_approved: false,
  payment_status: 'Pending',
  delivery_confirmed: false,
  photos: [],
};

const baseOrder: PartDeliveryOrder = {
  id: 'MP-PRT-01',
  customer_id: 'cust_a',
  customer_name: 'Customer A',
  phone: '+91 90000 00001',
  delivery_address: 'Kondapur, Hyderabad',
  items: [],
  subtotal: 1200,
  deliveryFee: 0,
  totalAmount: 1200,
  paymentMethod: 'Cash on Delivery',
  paymentStatus: 'Pending',
  status: 'QC & Packing',
  orderDate: 'Today',
  estimatedDelivery: 'Today, 6 PM',
  assigned_agent: 'Delivery One',
  assigned_agent_id: 'del_1',
  bay_unit: 'Cargo 01',
  trackingNumber: 'TRK-01-HYD',
  currentStepIndex: 1,
};

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`  [PASS] ${testName}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${testName}${detail ? ` - ${detail}` : ''}`);
    failed++;
  }
}

console.log('====================================================');
console.log('Mechamo Hardened Firestore Rules & RBAC Tests');
console.log('====================================================\n');

console.log('Group 1: Unauthenticated & Default Deny');
assert(!SecurityRulesEngine.canReadBooking(null, baseBooking, staffRoles), 'Unauthenticated user cannot read bookings');
assert(!SecurityRulesEngine.canCreateBooking(null, { ...baseBooking, status: 'Requested' }, staffRoles).allowed, 'Unauthenticated user cannot create bookings');
assert(!SecurityRulesEngine.canWriteCatalog(null, staffRoles), 'Unauthenticated user cannot write catalog');
assert(!SecurityRulesEngine.canWriteStaffRole(null, staffRoles), 'Unauthenticated user cannot write staff_roles');

console.log('\nGroup 2: Customer Isolation & Self-Elevation Prevention');
assert(SecurityRulesEngine.canReadBooking({ uid: 'cust_a' }, baseBooking, staffRoles), 'Customer A can read own booking');
assert(!SecurityRulesEngine.canReadBooking({ uid: 'cust_b' }, baseBooking, staffRoles), 'Customer B cannot read Customer A booking');
assert(!SecurityRulesEngine.canCreateUserProfile({ uid: 'cust_a' }, 'cust_a', { id: 'cust_a', name: 'A', email: 'a@domain.test', role: 'admin' }, staffRoles).allowed, 'Customer cannot self-register as admin');
assert(!SecurityRulesEngine.canCreateUserProfile({ uid: 'cust_a' }, 'cust_a', { id: 'cust_a', name: 'A', email: 'not-an-email', role: 'customer' }, staffRoles).allowed, 'Invalid email format rejected');
assert(!SecurityRulesEngine.canUpdateBooking({ uid: 'cust_a' }, baseBooking, { ...baseBooking, cost_items: [{ id: 'ci-1', label: 'Oil', amount: 1, kind: 'Service' }] }, staffRoles).allowed, 'Customer cannot tamper with quoted price');
assert(!SecurityRulesEngine.canUpdateBooking({ uid: 'cust_a' }, baseBooking, { ...baseBooking, assigned_agent_id: 'fake' }, staffRoles).allowed, 'Customer cannot reassign mechanic');

console.log('\nGroup 3: Staff Role Isolation & Suspended Accounts');
assert(SecurityRulesEngine.canReadBooking({ uid: 'mech_1' }, baseBooking, staffRoles), 'Assigned active mechanic can read job');
assert(!SecurityRulesEngine.canReadBooking({ uid: 'mech_2' }, baseBooking, staffRoles), 'Other mechanic cannot read unassigned job');
assert(!SecurityRulesEngine.canReadBooking({ uid: 'mech_suspended' }, { ...baseBooking, assigned_agent_id: 'mech_suspended' }, staffRoles), 'Suspended mechanic denied read');
assert(!SecurityRulesEngine.canWriteCatalog({ uid: 'mech_1' }, staffRoles), 'Mechanic cannot modify public catalog');
assert(!SecurityRulesEngine.canWriteWorkforceRecords({ uid: 'mech_1' }, staffRoles), 'Mechanic cannot modify attendance or payouts');
assert(SecurityRulesEngine.canWriteCatalog({ uid: 'admin_1' }, staffRoles), 'Active admin can modify public catalog');
assert(SecurityRulesEngine.canWriteStaffRole({ uid: 'admin_1' }, staffRoles), 'Active admin can manage staff_roles');

console.log('\nGroup 4: Terminal Locks, Delivery Orders & Schema Checks');
assert(!SecurityRulesEngine.canUpdateBooking({ uid: 'cust_a' }, { ...baseBooking, status: 'Completed' }, { ...baseBooking, status: 'Cancelled' }, staffRoles).allowed, 'Completed booking locked for customer');
assert(!SecurityRulesEngine.canUpdateBooking({ uid: 'mech_1' }, { ...baseBooking, status: 'Completed' }, { ...baseBooking, status: 'In progress' }, staffRoles).allowed, 'Completed booking locked for mechanic');
assert(SecurityRulesEngine.canUpdateBooking({ uid: 'admin_1' }, { ...baseBooking, status: 'Completed' }, { ...baseBooking, status: 'In progress' }, staffRoles).allowed, 'Admin can override terminal booking');
assert(SecurityRulesEngine.canUpdatePartOrder({ uid: 'del_1' }, baseOrder, { ...baseOrder, status: 'Out for Delivery', currentStepIndex: 2 }, staffRoles).allowed, 'Assigned delivery agent can mark Out for Delivery');
assert(!SecurityRulesEngine.canUpdatePartOrder({ uid: 'del_1' }, baseOrder, { ...baseOrder, totalAmount: 0 }, staffRoles).allowed, 'Delivery agent cannot tamper with order total');
assert(!SecurityRulesEngine.canUpdatePartOrder({ uid: 'del_1' }, { ...baseOrder, status: 'Delivered' }, { ...baseOrder, status: 'Out for Delivery' }, staffRoles).allowed, 'Delivered order locked for delivery agent');
assert(!SecurityRulesEngine.canCreateBooking({ uid: 'cust_a' }, { ...baseBooking, id: 'X'.repeat(80), status: 'Requested', customer_approved: false }, staffRoles).allowed, 'Oversized booking ID rejected');
assert(!SecurityRulesEngine.canCreateBooking({ uid: 'cust_a' }, { ...baseBooking, status: 'Requested', customer_approved: false, isAdmin: true }, staffRoles).allowed, 'Shadow field rejected');

console.log('\nGroup 5: Legitimate Workflows');
assert(SecurityRulesEngine.canCreateUserProfile({ uid: 'cust_new' }, 'cust_new', { id: 'cust_new', name: 'New User', email: 'new@domain.test', role: 'customer' }, staffRoles).allowed, 'Customer registration with valid email succeeds');
assert(SecurityRulesEngine.canCreateBooking({ uid: 'cust_a' }, { ...baseBooking, status: 'Requested', customer_approved: false, payment_status: 'Pending' }, staffRoles).allowed, 'Customer Requested booking succeeds');
assert(SecurityRulesEngine.canUpdateBooking({ uid: 'cust_a' }, baseBooking, { ...baseBooking, customer_approved: true }, staffRoles).allowed, 'Customer estimate approval succeeds');
assert(SecurityRulesEngine.canUpdateBooking({ uid: 'mech_1' }, baseBooking, { ...baseBooking, mechanic_accepted: true, status: 'Inspection booked' }, staffRoles).allowed, 'Assigned mechanic accept succeeds');
assert(SecurityRulesEngine.canUpdateStaffSelf({ uid: 'mech_1' }, 'mech_1', ['dutyStatus', 'isLoggedIn', 'lastLoginAt'], staffRoles), 'Active staff can update own duty status');
assert(!SecurityRulesEngine.canUpdateStaffSelf({ uid: 'mech_1' }, 'mech_1', ['payoutRate'], staffRoles), 'Staff cannot modify own payout rate');
assert(!SecurityRulesEngine.canUpdateStaffSelf({ uid: 'mech_1' }, 'mech_1', ['role'], staffRoles), 'Staff cannot escalate own role');
assert(!SecurityRulesEngine.canUpdateStaffSelf({ uid: 'mech_suspended' }, 'mech_suspended', ['dutyStatus'], staffRoles), 'Suspended staff cannot update duty status');
assert(SecurityRulesEngine.canCreateAttendance({ uid: 'mech_1' }, { agentId: 'mech_1', status: 'Present' }, staffRoles), 'Active staff can self check-in Present');
assert(!SecurityRulesEngine.canCreateAttendance({ uid: 'mech_1' }, { agentId: 'mech_1', status: 'Absent' }, staffRoles), 'Staff cannot self-mark Absent');
assert(!SecurityRulesEngine.canCreateAttendance({ uid: 'mech_1' }, { agentId: 'mech_2', status: 'Present' }, staffRoles), 'Staff cannot check in another agent');
assert(!SecurityRulesEngine.canCreatePartOrder(null, { ...baseOrder, status: 'Order Placed', assigned_agent_id: '' }, staffRoles), 'Unauthenticated user cannot create part order');
assert(SecurityRulesEngine.canCreatePartOrder({ uid: 'cust_a' }, { ...baseOrder, status: 'Order Placed', assigned_agent_id: '' }, staffRoles), 'Signed-in customer can create unassigned part order');
assert(!SecurityRulesEngine.canCreatePartOrder({ uid: 'cust_a' }, { ...baseOrder, status: 'Order Placed', assigned_agent_id: 'del_1' }, staffRoles), 'Customer cannot pre-assign delivery agent');
assert(!SecurityRulesEngine.canCreatePartOrder({ uid: 'cust_b' }, { ...baseOrder, status: 'Order Placed', assigned_agent_id: '' }, staffRoles), 'Customer B cannot create order under Customer A');

console.log('\nGroup 6: Cash on Delivery Only, No Unpaid->Paid Tampering & OTP Isolation');
assert(!SecurityRulesEngine.canUpdateBooking({ uid: 'cust_a' }, baseBooking, { ...baseBooking, payment_status: 'Paid' }, staffRoles).allowed, 'Customer cannot self-mark booking Paid');
assert(!SecurityRulesEngine.canCreateBooking({ uid: 'cust_a' }, { ...baseBooking, status: 'Requested', payment_method: 'UPI' as never, payment_status: 'Pending' }, staffRoles).allowed, 'Booking rejects non-COD payment method');
assert(!SecurityRulesEngine.canCreatePartOrder({ uid: 'cust_a' }, { ...baseOrder, status: 'Order Placed', assigned_agent_id: '', paymentMethod: 'UPI / Online' as never }, staffRoles), 'Part order rejects UPI / Online');
assert(!SecurityRulesEngine.canCreatePartOrder({ uid: 'cust_a' }, { ...baseOrder, status: 'Order Placed', assigned_agent_id: '', paymentStatus: 'Paid' }, staffRoles), 'Part order cannot be created as Paid');
assert(!SecurityRulesEngine.canCreatePartOrder({ uid: 'cust_a' }, { ...baseOrder, status: 'Order Placed', assigned_agent_id: '', otpCode: '1234' }, staffRoles), 'Part order cannot store otpCode directly');
assert(!SecurityRulesEngine.canUpdatePartOrder({ uid: 'del_1' }, baseOrder, { ...baseOrder, status: 'Delivered', currentStepIndex: 3, paymentStatus: 'Paid' }, staffRoles).allowed, 'Delivery agent cannot mark order Paid');
assert(SecurityRulesEngine.canUpdatePartOrder({ uid: 'del_1' }, baseOrder, { ...baseOrder, status: 'Delivered', currentStepIndex: 3 }, staffRoles).allowed, 'Delivery agent can mark Delivered without flipping paymentStatus');
assert(SecurityRulesEngine.canCreateOrderOtp({ uid: 'cust_a' }, 'MP-PRT-01', { id: 'MP-PRT-01', orderId: 'MP-PRT-01', customer_id: 'cust_a', otpCode: '4829' }), 'Owning customer can create order OTP');
assert(SecurityRulesEngine.canReadOrderOtp({ uid: 'cust_a' }, { customer_id: 'cust_a' }), 'Owning customer can read own order OTP');
assert(!SecurityRulesEngine.canReadOrderOtp({ uid: 'cust_b' }, { customer_id: 'cust_a' }), 'Other customer cannot read order OTP');
assert(!SecurityRulesEngine.canReadOrderOtp({ uid: 'del_1' }, { customer_id: 'cust_a' }), 'Delivery agent cannot read order OTP');
assert(!SecurityRulesEngine.canReadOrderOtp({ uid: 'admin_1' }, { customer_id: 'cust_a' }), 'Admin cannot read customer order OTP');
assert(!SecurityRulesEngine.canListOrderOtps(), 'Listing /order_otps is denied');

console.log('\n----------------------------------------------------');
console.log(`Results: ${passed} Passed, ${failed} Failed`);
console.log('----------------------------------------------------');

if (failed > 0) {
  process.exit(1);
}
