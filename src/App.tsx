import React, { useState, useEffect, useMemo } from 'react';
import {
  Bell,
  Clock,
  Download,
  LogOut,
  Package,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import {
  AGENT_AVATAR_PATH,
  Booking,
  BRAKE_IMAGE_PATH,
  CostItem,
  CustomerProfile,
  AgentProfile,
  NotificationItem,
  PartDeliveryOrder,
} from './data/seedData';
import { applyRemoteCatalogSnapshot } from './data/vehicleCatalog';
import { CustomerLanding } from './components/CustomerLanding';
import { AgentDashboard } from './components/AgentDashboard';
import { AgentLoginScreen } from './components/AgentLoginScreen';
import { FieldAgentLoginScreen } from './components/FieldAgentLoginScreen';
import { FieldAgentPortal } from './components/FieldAgentPortal';
import { CustomerAuthModal } from './components/CustomerAuthModal';
import { PWAInstallModal } from './components/PWAInstallModal';
import { MechaproChatbot } from './components/MechaproChatbot';
import { BrandLogo } from './components/BrandLogo';
import {
  AgentAttendanceRecord,
  AgentDutyStatus,
  AgentPayoutRecord,
  FieldAgentRecord,
} from './data/fieldAgents';
import {
  ApiHttpError,
  FieldAgentSessionPayload,
  adminUpdateBookingApi,
  adminUpdatePartOrderApi,
  approveBookingEstimateApi,
  createServerBookingApi,
  createServerPartOrderApi,
  fetchAdminWorkforce,
  fetchFieldAgentPortalData,
  fieldAgentAcceptBookingApi,
  fieldAgentCancelBookingApi,
  fieldAgentUpdateEstimationApi,
  fieldAgentUpdatePartOrderStatusApi,
  logoutAdminServer,
  logoutFieldAgentApi,
  startAdminSession,
  startFieldAgentSession,
  updateFieldAgentDutyStatusApi,
} from './lib/agentApi';
import {
  auth,
  getUserProfile,
  getFreshIdToken,
  signOutAuth,
} from './lib/firebase';
import {
  createBookingDoc,
  createPartOrderDoc,
  fetchCatalogFromFirestore,
  getStaffRecord,
  saveOrderOtpDoc,
  staffDocToFieldAgent,
  subscribeAllStaff,
  subscribeAttendanceByRole,
  subscribeBookingsByRole,
  subscribePartOrdersByRole,
  subscribePayoutsByRole,
  updateBookingDoc,
  updateOwnDutyStatus,
  updatePartOrderDoc,
} from './lib/firestoreStore';
import { onAuthStateChanged } from 'firebase/auth';

export type AppMode = 'customer' | 'admin' | 'field-agent';

export default function App() {
  // App Mode State: 'customer', 'admin', or 'field-agent'
  const [appMode, setAppMode] = useState<AppMode>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const appParam = params.get('app');
      if (appParam === 'field-agent' || window.location.hash === '#field-agent') {
        return 'field-agent';
      }
      if (
        appParam === 'admin' ||
        appParam === 'agent' ||
        window.location.hash === '#admin' ||
        window.location.hash === '#agent'
      ) {
        return 'admin';
      }
      const saved = localStorage.getItem('mechapro_app_mode');
      if (saved === 'admin' || saved === 'customer' || saved === 'field-agent') {
        return saved as AppMode;
      }
      if (saved === 'agent') {
        return 'admin';
      }
    }
    return 'customer';
  });

  // Authoritative Customer state (Firebase Auth), Admin Portal state (Server Bearer), and Field Agent state (Server Bearer)
  const [customerUser, setCustomerUser] = useState<CustomerProfile | null>(null);
  const [agentUser, setAgentUser] = useState<AgentProfile | null>(null);
  const [adminSessionNotice, setAdminSessionNotice] = useState<string>('');
  const [fieldAgents, setFieldAgents] = useState<FieldAgentRecord[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AgentAttendanceRecord[]>([]);
  const [payoutRecords, setPayoutRecords] = useState<AgentPayoutRecord[]>([]);
  const [fieldAgentSession, setFieldAgentSession] = useState<FieldAgentSessionPayload | null>(null);
  const [fieldAgentSessionNotice, setFieldAgentSessionNotice] = useState<string>('');
  const [, setAuthLoading] = useState<boolean>(true);

  const [customerTab, setCustomerTab] = useState<'booking' | 'parts' | 'history'>('booking');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [partOrders, setPartOrders] = useState<PartDeliveryOrder[]>([]);
  const [firestoreAdminNotice, setFirestoreAdminNotice] = useState<string>('');
  const [selectedBookingId, setSelectedBookingId] = useState<string>('');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState<boolean>(false);
  const [installModalOpen, setInstallModalOpen] = useState<boolean>(false);
  const [customerAuthModalOpen, setCustomerAuthModalOpen] = useState<boolean>(false);

  // Strict Customer Tenant Isolation:
  // Unauthenticated visitors see zero bookings/orders; signed-in customers see only their own UID records.
  const visibleCustomerBookings = useMemo(() => {
    if (!customerUser) return [];
    return bookings.filter((b) => b.customer_id === customerUser.id);
  }, [bookings, customerUser]);

  const visibleCustomerPartOrders = useMemo(() => {
    if (!customerUser) return [];
    return partOrders.filter((o) => o.customer_id === customerUser.id);
  }, [partOrders, customerUser]);

  // Synchronize active selected booking ID based on the active role and isolated list
  useEffect(() => {
    if (appMode === 'customer') {
      if (visibleCustomerBookings.length > 0) {
        if (!visibleCustomerBookings.some((b) => b.id === selectedBookingId)) {
          setSelectedBookingId(visibleCustomerBookings[0].id);
        }
      } else {
        setSelectedBookingId('');
      }
    } else if (appMode === 'admin') {
      if (bookings.length > 0 && !bookings.some((b) => b.id === selectedBookingId)) {
        setSelectedBookingId(bookings[0].id);
      }
    }
  }, [appMode, visibleCustomerBookings, bookings, selectedBookingId]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  // Authoritative session restoration via Firebase Authentication
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      setAuthLoading(true);
      if (firebaseUser) {
        try {
          const userProfile = await getUserProfile(firebaseUser.uid);
          const role = userProfile?.role || (appMode === 'customer' ? 'customer' : null);
          if (role === 'customer') {
            const verifiedCustomer: CustomerProfile = {
              id: firebaseUser.uid,
              name: userProfile?.name || firebaseUser.displayName || 'Customer',
              email: firebaseUser.email || '',
              phone: userProfile?.phone || '',
              default_address: userProfile?.default_address || 'Hyderabad Doorstep Service',
              default_vehicle: userProfile?.default_vehicle || 'Customer Vehicle',
              fuel_type: userProfile?.fuel_type || 'Petrol',
              membership_tier: userProfile?.membership_tier || 'Mechamo Priority Member',
              member_since: userProfile?.member_since || 'Active Member',
            };
            setCustomerUser(verifiedCustomer);
          } else {
            setCustomerUser(null);
          }

          // Silently restore Admin or Field Agent portal if the user refreshed while signed in
          if (!agentUser && appMode === 'admin') {
            try {
              const idToken = await firebaseUser.getIdToken();
              const res = await startAdminSession(idToken);
              setAgentUser({
                id: res.admin.uid || res.admin.id,
                staffId: 'ADMIN-01',
                name: res.admin.name,
                role: 'Operations Administrator',
                bay_unit: 'Central Dispatch Command',
                assigned_hub: 'Hyderabad Central HQ',
                phone: '+91 40 4719 2200',
                email: res.admin.email,
                avatarUrl: AGENT_AVATAR_PATH,
                certifications: ['Admin Portal Access', 'Workforce & Catalog Control'],
                status: 'On Duty',
              });
            } catch {
              // Not an admin account or setup incomplete — keep Admin login screen visible
            }
          } else if (!fieldAgentSession && appMode === 'field-agent') {
            try {
              const staffDoc = await getStaffRecord(firebaseUser.uid);
              if (staffDoc && staffDoc.active && ['mechanic', 'delivery', 'agent'].includes(staffDoc.role)) {
                setFieldAgentSession({
                  agent: staffDocToFieldAgent(staffDoc),
                  attendance: [],
                  payouts: [],
                  bookings: [],
                  partOrders: [],
                });
              } else {
                const idToken = await firebaseUser.getIdToken();
                const session = await startFieldAgentSession(idToken);
                setFieldAgentSession(session);
              }
            } catch {
              // Not a field agent account — keep Field Agent login screen visible
            }
          }
        } catch (err) {
          console.warn('Error loading verified user profile:', err);
        }
      } else {
        setCustomerUser(null);
        setAgentUser(null);
        setFieldAgentSession(null);
      }
      setAuthLoading(false);
    });

    return () => unsubscribeAuth();
  }, []);

  const handleAdminSessionExpired = (message?: string) => {
    setAgentUser(null);
    setFieldAgents([]);
    setAttendanceRecords([]);
    setPayoutRecords([]);
    setAdminSessionNotice(message || 'Your Admin Portal session expired. Please sign in again.');
  };

  // Fetch catalog models, parts, services & pricing from Firestore once on app boot (no auto-seeding)
  useEffect(() => {
    let active = true;
    fetchCatalogFromFirestore().then((res) => {
      if (!active || !res.success || !res.data) return;
      applyRemoteCatalogSnapshot(res.data);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load full Admin workforce & operations snapshot (best-effort server sync fallback)
  const handleRefreshWorkforce = async () => {
    if (!agentUser || !(await getFreshIdToken())) return;
    try {
      const snapshot = await fetchAdminWorkforce();
      if (snapshot.agents.length > 0) {
        setFieldAgents((prev) => (prev.length === 0 ? snapshot.agents : prev));
      }
      if (snapshot.attendance.length > 0) {
        setAttendanceRecords((prev) => (prev.length === 0 ? snapshot.attendance : prev));
      }
      if (snapshot.payouts.length > 0) {
        setPayoutRecords((prev) => (prev.length === 0 ? snapshot.payouts : prev));
      }
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        handleAdminSessionExpired();
      }
    }
  };

  const handleRefreshFieldAgent = async () => {
    if (!fieldAgentSession || !(await getFreshIdToken())) return;
    try {
      const sessionData = await fetchFieldAgentPortalData();
      setFieldAgentSession((prev) =>
        prev
          ? {
              ...prev,
              agent: prev.agent || sessionData.agent,
              bookings: prev.bookings.length > 0 ? prev.bookings : sessionData.bookings,
              partOrders: prev.partOrders.length > 0 ? prev.partOrders : sessionData.partOrders,
              attendance: prev.attendance.length > 0 ? prev.attendance : sessionData.attendance,
              payouts: prev.payouts.length > 0 ? prev.payouts : sessionData.payouts,
            }
          : sessionData
      );
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        // Keep active Firestore session if valid
        return;
      }
    }
  };

  // Real-time Firestore subscriptions strictly scoped by signed-in role
  const adminUid = agentUser?.id || '';
  const customerUid = customerUser?.id || '';
  const staffUid = fieldAgentSession?.agent.id || '';
  const staffRole = fieldAgentSession?.agent.agentType || 'mechanic';

  useEffect(() => {
    if (appMode !== 'admin' || !adminUid) return;
    setFirestoreAdminNotice('');

    const onPermErr = (err: string, permissionDenied: boolean) => {
      if (permissionDenied) {
        setFirestoreAdminNotice(
          `${err} Your Firebase Auth UID is: ${adminUid}`
        );
      }
    };

    const unsubBookings = subscribeBookingsByRole('admin', adminUid, setBookings, onPermErr);
    const unsubOrders = subscribePartOrdersByRole('admin', adminUid, setPartOrders, onPermErr);
    const unsubStaff = subscribeAllStaff(setFieldAgents, onPermErr);
    const unsubAtt = subscribeAttendanceByRole('admin', adminUid, setAttendanceRecords, onPermErr);
    const unsubPay = subscribePayoutsByRole('admin', adminUid, setPayoutRecords, onPermErr);

    return () => {
      unsubBookings();
      unsubOrders();
      unsubStaff();
      unsubAtt();
      unsubPay();
    };
  }, [appMode, adminUid]);

  useEffect(() => {
    if (appMode !== 'customer' || !customerUid) {
      if (appMode === 'customer' && !customerUid) {
        setBookings([]);
        setPartOrders([]);
      }
      return;
    }

    const unsubBookings = subscribeBookingsByRole('customer', customerUid, setBookings);
    const unsubOrders = subscribePartOrdersByRole('customer', customerUid, setPartOrders);

    return () => {
      unsubBookings();
      unsubOrders();
    };
  }, [appMode, customerUid]);

  useEffect(() => {
    if (appMode !== 'field-agent' || !staffUid) return;

    const unsubBookings = subscribeBookingsByRole(
      staffRole,
      staffUid,
      (assignedBookings) => {
        setFieldAgentSession((prev) =>
          prev ? { ...prev, bookings: assignedBookings } : prev
        );
      }
    );
    const unsubOrders = subscribePartOrdersByRole(
      staffRole,
      staffUid,
      (assignedOrders) => {
        setFieldAgentSession((prev) =>
          prev ? { ...prev, partOrders: assignedOrders } : prev
        );
      }
    );
    const unsubAtt = subscribeAttendanceByRole(
      staffRole,
      staffUid,
      (myAttendance) => {
        setFieldAgentSession((prev) =>
          prev ? { ...prev, attendance: myAttendance } : prev
        );
      }
    );
    const unsubPay = subscribePayoutsByRole(
      staffRole,
      staffUid,
      (myPayouts) => {
        setFieldAgentSession((prev) =>
          prev ? { ...prev, payouts: myPayouts } : prev
        );
      }
    );

    return () => {
      unsubBookings();
      unsubOrders();
      unsubAtt();
      unsubPay();
    };
  }, [appMode, staffUid, staffRole]);

  // Listen to hash / query changes for seamless deep linking
  useEffect(() => {
    const handleHashChange = () => {
      if (window.location.hash === '#field-agent') {
        setAppMode('field-agent');
      } else if (window.location.hash === '#admin' || window.location.hash === '#agent') {
        setAppMode('admin');
      } else if (window.location.hash === '#customer') {
        setAppMode('customer');
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const switchAppMode = (mode: AppMode) => {
    setAppMode(mode);
    localStorage.setItem('mechapro_app_mode', mode);
    window.location.hash = mode;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCustomerLogin = (customer: CustomerProfile) => {
    setCustomerUser(customer);
    pushNotification(
      'sys',
      `Welcome, ${customer.name}`,
      `Signed in to Mechamo Customer Portal. Your registered garage vehicle is ${customer.default_vehicle}.`
    );
  };

  const handleCustomerLogout = async () => {
    await signOutAuth();
    setCustomerUser(null);
  };

  const handleAgentLogin = (adminProfile: AgentProfile) => {
    setAdminSessionNotice('');
    setAgentUser(adminProfile);
    void handleRefreshWorkforce();
    pushNotification(
      'sys',
      `Admin Portal Authenticated`,
      `${adminProfile.name} signed into Mechamo Admin Portal.`
    );
  };

  const handleAgentLogout = async () => {
    await logoutAdminServer();
    await signOutAuth();
    setAgentUser(null);
    setAdminSessionNotice('');
    setFirestoreAdminNotice('');
    setFieldAgents([]);
    setAttendanceRecords([]);
    setPayoutRecords([]);
    setBookings([]);
    setPartOrders([]);
    setNotificationsOpen(false);
  };

  const handleFieldAgentLogin = (session: FieldAgentSessionPayload) => {
    setFieldAgentSessionNotice('');
    setFieldAgentSession(session);
    pushNotification(
      'sys',
      `${session.agent.agentType === 'mechanic' ? 'Mechanic' : 'Delivery Agent'} Online`,
      `${session.agent.name} (${session.agent.cityZone}) logged in and is eligible for dispatch.`
    );
  };

  const handleFieldAgentLogout = async () => {
    if (fieldAgentSession?.agent.id) {
      await updateOwnDutyStatus(fieldAgentSession.agent.id, 'Off Duty', false).catch(() => {});
    }
    await logoutFieldAgentApi();
    await signOutAuth();
    setFieldAgentSession(null);
    setFieldAgentSessionNotice('');
    setBookings([]);
    setPartOrders([]);
  };

  const handleFieldAgentDutyStatus = async (dutyStatus: AgentDutyStatus) => {
    if (fieldAgentSession?.agent.id) {
      await updateOwnDutyStatus(fieldAgentSession.agent.id, dutyStatus);
      setFieldAgentSession((prev) =>
        prev ? { ...prev, agent: { ...prev.agent, dutyStatus } } : null
      );
    }
    updateFieldAgentDutyStatusApi(dutyStatus).catch(() => {});
  };

  const handleAllocateBooking = async (bookingId: string, agent: FieldAgentRecord, zone: string) => {
    const target = bookings.find((b) => b.id === bookingId);
    const updates: Partial<Booking> = {
      assigned_agent: agent.name,
      assigned_agent_id: agent.id,
      bay_unit: agent.bayUnit,
      allocated_zone: zone,
      mechanic_accepted: false,
      status:
        !target || target.status === 'Requested' || target.status === 'Cancelled'
          ? 'Inspection booked'
          : target.status,
    };

    const fsRes = await updateBookingDoc(bookingId, updates);
    if (!fsRes.success) {
      setFirestoreAdminNotice(fsRes.error || 'Could not assign booking in Firestore.');
      throw new Error(fsRes.error || 'Could not assign booking in Firestore.');
    }

    adminUpdateBookingApi(bookingId, updates).catch(() => {});
    setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, ...updates } : b)));

    pushNotification(
      bookingId,
      `Allocated ${bookingId} to ${agent.name}`,
      `Assigned Type 1 Mechanic (${agent.vehicleSpecialty || '4-Wheeler'} · ${zone}).`
    );
  };

  const handleAllocatePartOrder = async (orderId: string, agent: FieldAgentRecord, zone: string) => {
    const target = partOrders.find((o) => o.id === orderId);
    const updates: Partial<PartDeliveryOrder> = {
      assigned_agent: agent.name,
      assigned_agent_id: agent.id,
      bay_unit: agent.bayUnit,
      delivery_zone: zone,
      status: !target || target.status === 'Order Placed' ? 'QC & Packing' : target.status,
      currentStepIndex: Math.max(target?.currentStepIndex ?? 0, 1),
    };

    const fsRes = await updatePartOrderDoc(orderId, updates);
    if (!fsRes.success) {
      setFirestoreAdminNotice(fsRes.error || 'Could not assign part order in Firestore.');
      throw new Error(fsRes.error || 'Could not assign part order in Firestore.');
    }

    adminUpdatePartOrderApi(orderId, updates).catch(() => {});
    setPartOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updates } : o)));

    pushNotification(
      orderId,
      `Parts Order ${orderId} Allocated`,
      `Assigned to Delivery Agent ${agent.name} for ${zone}.`
    );
  };

  // Dedicated role-scoped Field Agent mutations (persisted directly to Firestore)
  const syncBookingAcrossPortals = (updatedBooking: Booking) => {
    setBookings((prev) => {
      const exists = prev.some((b) => b.id === updatedBooking.id);
      return exists
        ? prev.map((b) => (b.id === updatedBooking.id ? updatedBooking : b))
        : [updatedBooking, ...prev];
    });
    setFieldAgentSession((prev) =>
      prev
        ? {
            ...prev,
            bookings: prev.bookings.map((b) =>
              b.id === updatedBooking.id ? updatedBooking : b
            ),
          }
        : null
    );
  };

  const syncPartOrderAcrossPortals = (updatedOrder: PartDeliveryOrder) => {
    setPartOrders((prev) => {
      const exists = prev.some((o) => o.id === updatedOrder.id);
      return exists
        ? prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o))
        : [updatedOrder, ...prev];
    });
    setFieldAgentSession((prev) =>
      prev
        ? {
            ...prev,
            partOrders: prev.partOrders.map((o) =>
              o.id === updatedOrder.id ? updatedOrder : o
            ),
          }
        : null
    );
  };

  const handleFieldAgentAcceptBooking = async (bookingId: string) => {
    const target = fieldAgentSession?.bookings.find((b) => b.id === bookingId);
    const updates: Partial<Booking> = {
      mechanic_accepted: true,
      status: target?.status === 'Requested' ? 'Inspection booked' : target?.status || 'Inspection booked',
    };
    const fsRes = await updateBookingDoc(bookingId, updates);
    if (!fsRes.success) {
      throw new Error(fsRes.error || 'Could not accept booking in Firestore.');
    }
    fieldAgentAcceptBookingApi(bookingId).catch(() => {});
    if (target) syncBookingAcrossPortals({ ...target, ...updates });
  };

  const handleFieldAgentCancelBooking = async (bookingId: string, reason: string) => {
    const target = fieldAgentSession?.bookings.find((b) => b.id === bookingId);
    const updates: Partial<Booking> = {
      status: 'Cancelled',
      mechanic_accepted: false,
      cancelled_by: fieldAgentSession?.agent.name || 'Assigned Mechanic',
      cancellation_reason: reason.trim() || 'Cancelled by mechanic',
    };
    const fsRes = await updateBookingDoc(bookingId, updates);
    if (!fsRes.success) {
      throw new Error(fsRes.error || 'Could not cancel booking in Firestore.');
    }
    fieldAgentCancelBookingApi(bookingId, reason).catch(() => {});
    if (target) syncBookingAcrossPortals({ ...target, ...updates });
  };

  const handleFieldAgentUpdateEstimation = async (bookingId: string, costItems: CostItem[]) => {
    const target = fieldAgentSession?.bookings.find((b) => b.id === bookingId);
    const fsRes = await updateBookingDoc(bookingId, { cost_items: costItems });
    if (!fsRes.success) {
      throw new Error(fsRes.error || 'Could not save estimation in Firestore.');
    }
    fieldAgentUpdateEstimationApi(bookingId, costItems).catch(() => {});
    if (target) syncBookingAcrossPortals({ ...target, cost_items: costItems });
  };

  const handleFieldAgentUpdateDeliveryStatus = async (
    orderId: string,
    status: 'Out for Delivery' | 'Delivered',
    otpCode?: string
  ) => {
    const target = fieldAgentSession?.partOrders.find((o) => o.id === orderId);
    if (status === 'Delivered') {
      // Verify the customer-held OTP server-side before marking Delivered.
      await fieldAgentUpdatePartOrderStatusApi(orderId, 'Delivered', otpCode);
    }
    const updates: Partial<PartDeliveryOrder> = {
      status,
      currentStepIndex: status === 'Delivered' ? 3 : 2,
    };
    const fsRes = await updatePartOrderDoc(orderId, updates);
    if (!fsRes.success) {
      throw new Error(fsRes.error || 'Could not update delivery status in Firestore.');
    }
    if (status !== 'Delivered') {
      fieldAgentUpdatePartOrderStatusApi(orderId, status, otpCode).catch(() => {});
    }
    if (target) syncPartOrderAcrossPortals({ ...target, ...updates });
  };

  const pushNotification = (bookingId: string, title: string, body: string) => {
    const item: NotificationItem = {
      id: `n-${Date.now()}`,
      bookingId,
      title,
      body,
      timestamp: 'Just now',
      read: false,
    };
    setNotifications((prev) => [item, ...prev]);
  };

  const handleCreatePartOrder = async (
    newOrderData: Omit<PartDeliveryOrder, 'id' | 'orderDate' | 'trackingNumber'>
  ): Promise<PartDeliveryOrder> => {
    if (!auth.currentUser) {
      if (appMode === 'customer') setCustomerAuthModalOpen(true);
      throw new Error('Please sign in before placing a spare parts order.');
    }

    const randomBytes = new Uint32Array(1);
    crypto.getRandomValues(randomBytes);
    const generatedOtp = String(1000 + (randomBytes[0] % 9000));

    const newId = `MP-PRT-${new Date().getFullYear().toString().substring(2)}${String(new Date().getMonth() + 1).padStart(2, '0')}-${Math.floor(1000 + (randomBytes[0] % 9000))}`;
    const newOrder: PartDeliveryOrder = {
      ...newOrderData,
      id: newId,
      customer_id: auth.currentUser.uid,
      paymentMethod: 'Cash on Delivery',
      paymentStatus: 'Pending',
      status: 'Order Placed',
      assigned_agent: 'Awaiting Allocation',
      assigned_agent_id: undefined,
      orderDate: new Date().toISOString().slice(0, 10),
      trackingNumber: `TRK-MP-${Math.floor(1000 + (randomBytes[0] % 9000))}-HYD`,
      currentStepIndex: 0,
    };

    const fsRes = await createPartOrderDoc(newOrder);
    if (!fsRes.success) {
      throw new Error(fsRes.error || 'Could not save your order to Firestore. Please try again.');
    }

    const savedOrder = fsRes.data || newOrder;
    await saveOrderOtpDoc(savedOrder.id, auth.currentUser.uid, generatedOtp).catch(() => {});
    createServerPartOrderApi(savedOrder, generatedOtp).catch(() => {});

    setPartOrders((prev) => [savedOrder, ...prev.filter((o) => o.id !== savedOrder.id)]);
    pushNotification(
      savedOrder.id,
      `Parts Order Confirmed (${savedOrder.id})`,
      `${savedOrder.items.length} item(s) ordered for ${savedOrder.vehicle_target || 'vehicle'}. Cash on Delivery · awaiting agent allocation.`
    );
    return savedOrder;
  };

  const handleUpdatePartOrder = async (id: string, updates: Partial<PartDeliveryOrder>) => {
    const fsRes = await updatePartOrderDoc(id, updates);
    if (!fsRes.success) {
      if (appMode === 'admin') {
        setFirestoreAdminNotice(fsRes.error || 'Failed to update spare parts order.');
      }
      pushNotification(id, 'Update Alert', fsRes.error || 'Failed to update spare parts order.');
      return;
    }

    if (agentUser) {
      adminUpdatePartOrderApi(id, updates).catch(() => {});
    }

    setPartOrders((prev) =>
      prev.map((order) => (order.id === id ? { ...order, ...updates } : order))
    );
  };

  const handleCreateBooking = async (data: {
    customer_name: string;
    phone: string;
    address: string;
    vehicle: string;
    vehicle_type?: '2-Wheeler' | '4-Wheeler';
    fuel_type?: Booking['fuel_type'];
    service_type: Booking['service_type'];
    preferred_date: string;
    preferred_time: string;
    problem_description: string;
    photoUrl?: string;
    cost_items?: CostItem[];
  }): Promise<Booking> => {
    if (!auth.currentUser) {
      if (appMode === 'customer') setCustomerAuthModalOpen(true);
      throw new Error('Please sign in before submitting a service booking.');
    }

    const newId = `MP-${new Date().getFullYear().toString().substring(2)}${String(new Date().getMonth() + 1).padStart(2, '0')}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const isBike =
      data.vehicle_type === '2-Wheeler' ||
      /bullet|classic|pulsar|activa|jupiter|ntorq|shine|splendor|duke|mt-15|r15|fz|bike|scooter|motorcycle/i.test(
        data.vehicle
      );

    const baseCost = isBike
      ? data.service_type === 'Wash & wipe'
        ? 499
        : data.service_type === 'Inspection only'
        ? 699
        : data.service_type === 'Regular service'
        ? 1299
        : data.service_type === 'Repair'
        ? 799
        : 2499
      : data.service_type === 'Inspection only' || data.service_type === 'Wash & wipe'
      ? 1499
      : data.service_type === 'Regular service'
      ? 4200
      : 5400;

    const resolvedVehicleType: '2-Wheeler' | '4-Wheeler' = isBike ? '2-Wheeler' : '4-Wheeler';

    const newBooking: Booking = {
      id: newId,
      customer_id: auth.currentUser.uid,
      customer_name: data.customer_name,
      phone: data.phone,
      address: data.address,
      vehicle: data.vehicle,
      vehicle_type: resolvedVehicleType,
      fuel_type: data.fuel_type || 'Petrol',
      service_type: data.service_type,
      preferred_date: data.preferred_date,
      preferred_time: data.preferred_time,
      problem_description: data.problem_description,
      status: 'Requested',
      inspection_date: data.preferred_date,
      inspection_time: data.preferred_time.split('–')[0].trim(),
      estimated_completion: `${data.preferred_date}, 6:00 PM`,
      issue_note:
        'Mechamo certified mobile service unit assigned. 50-point OBD-II & brake micrometer inspection scheduled.',
      assigned_agent: 'Awaiting Allocation',
      assigned_agent_id: undefined,
      bay_unit: 'Central Dispatch Queue',
      telemetry: {
        brakePadFrontMm: 8.5,
        brakePadRearMm: 8.5,
        brakeRotorMm: 24.5,
        rotorMinSpecMm: 22.4,
        batteryHealthCca: 580,
        batteryRatedCca: 600,
        batteryVoltage: 12.7,
        tyreTreadMm: 6.5,
        obdCodes: [],
        fluidMoisturePct: 1.0,
        statusSummary: 'Pre-service queue initialized. Dealer-grade telemetry ready.',
      },
      warranty: {
        certificateId: `MP-WRN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        status: 'Pending Activation',
        validity: '12 Months',
        coverageKm: '10,000 km',
        activatedAt: 'Activates upon post-service customer handover',
      },
      cost_items:
        data.cost_items && data.cost_items.length > 0
          ? data.cost_items
          : [
              {
                id: `c-${Date.now()}-1`,
                label: `${data.service_type} — Diagnostic & inspection`,
                amount: baseCost,
                kind: 'Service',
              },
            ],
      customer_approved: false,
      payment_status: 'Pending',
      delivery_confirmed: false,
      photos: data.photoUrl
        ? [
            {
              id: `p-${Date.now()}`,
              title: 'Customer Uploaded Vehicle Photo',
              caption: 'Pre-inspection photo submitted with request.',
              timestamp: 'Just now',
              url: data.photoUrl,
              tag: 'Before',
            },
          ]
        : [
            {
              id: `p-default-${Date.now()}`,
              title: 'Assigned Mobile Service Bay Check',
              caption: 'Standard brake & rotor micrometer audit queued.',
              timestamp: 'Scheduled',
              url: BRAKE_IMAGE_PATH,
              tag: 'Before',
            },
          ],
    };

    const fsRes = await createBookingDoc(newBooking);
    if (!fsRes.success) {
      throw new Error(fsRes.error || 'Could not save your booking to Firestore. Please try again.');
    }

    const savedBooking = fsRes.data || newBooking;
    createServerBookingApi(savedBooking).catch(() => {});

    setBookings((prev) => [savedBooking, ...prev.filter((b) => b.id !== savedBooking.id)]);
    setSelectedBookingId(savedBooking.id);

    pushNotification(
      savedBooking.id,
      `New service request · ${savedBooking.id}`,
      `${savedBooking.customer_name} booked ${savedBooking.service_type} for ${savedBooking.vehicle}.`
    );
    return savedBooking;
  };

  const handleUpdateBooking = async (id: string, updates: Partial<Booking>) => {
    const sanitizedUpdates = { ...updates };
    if (sanitizedUpdates.cost_items && Array.isArray(sanitizedUpdates.cost_items)) {
      const seen = new Set<string>();
      sanitizedUpdates.cost_items = sanitizedUpdates.cost_items.map((ci, idx) => {
        let cid = ci.id || `ci-${idx}`;
        if (seen.has(cid)) {
          cid = `${cid}-${idx}-${Math.random().toString(36).substring(2, 5)}`;
        }
        seen.add(cid);
        return { ...ci, id: cid };
      });
    }

    const fsRes = await updateBookingDoc(id, sanitizedUpdates);
    if (!fsRes.success) {
      if (appMode === 'admin') {
        setFirestoreAdminNotice(fsRes.error || 'Could not update booking in Firestore.');
      }
      pushNotification(id, 'Update Alert', fsRes.error || 'Could not update booking in Firestore.');
      return;
    }

    if (agentUser) {
      adminUpdateBookingApi(id, sanitizedUpdates).catch(() => {});
    }

    setBookings((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...sanitizedUpdates } : item))
    );

    if (updates.status) {
      pushNotification(
        id,
        `Status updated · ${id}`,
        `Moved service request ${id} to "${updates.status}".`
      );
    }
  };

  const handleApproveEstimate = async (bookingId: string) => {
    const fsRes = await updateBookingDoc(bookingId, { customer_approved: true });
    if (!fsRes.success) {
      pushNotification(bookingId, 'Approval Alert', fsRes.error || 'Could not approve estimate.');
      return;
    }
    approveBookingEstimateApi(bookingId).catch(() => {});
    setBookings((prev) =>
      prev.map((item) => (item.id === bookingId ? { ...item, customer_approved: true } : item))
    );
    pushNotification(
      bookingId,
      `Customer approved estimate · ${bookingId}`,
      `Work authorized by customer for booking ${bookingId}.`
    );
  };

  const scrollToSection = (sectionId: string) => {
    setCustomerTab('booking');
    if (appMode !== 'customer') {
      switchAppMode('customer');
    }
    setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 380, behavior: 'smooth' });
      }
    }, 80);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0C0E] text-[#F4F5F7]">
      {/* ============================================================== */}
      {/* 1. APP HEADER: CUSTOMER APP VIEW vs FIELD AGENT CONSOLE VIEW  */}
      {/* ============================================================== */}
      <header className="sticky top-0 z-40 border-b border-[#22262E] bg-[#0B0C0E]/95 backdrop-blur-md px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3 w-full">
        <div className="max-w-[1360px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-4">
          {/* Left: Branding & App Switcher */}
          <div className="flex flex-wrap items-center justify-between md:justify-start gap-2.5 sm:gap-5">
            <div className="flex items-center gap-2">
              <a
                href="#top"
                onClick={(e) => {
                  e.preventDefault();
                  switchAppMode('customer');
                }}
                aria-label="Mechamo Home"
                className="inline-flex items-center shrink-0 hover:opacity-90 transition-opacity"
              >
                <BrandLogo size="md" />
              </a>
            </div>

            <div className="hidden sm:block h-5 w-px bg-[#262B34]" />

            {/* Dedicated Three-Portal Switcher */}
            <div className="inline-flex w-full sm:w-auto rounded-lg border border-[#2C313C] bg-[#101216] p-1 gap-0.5">
              <button
                type="button"
                data-testid="nav-customer-app-button"
                onClick={() => switchAppMode('customer')}
                className={`flex-1 sm:flex-initial px-3.5 py-2 sm:py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[32px] ${
                  appMode === 'customer'
                    ? 'bg-[#F5A623] text-[#0B0C0E] font-semibold'
                    : 'text-[#9BA3B0] hover:text-white'
                }`}
              >
                <span>Customer Portal</span>
              </button>
              <button
                type="button"
                data-testid="nav-agent-app-button"
                onClick={() => switchAppMode('admin')}
                className={`flex-1 sm:flex-initial px-3.5 py-2 sm:py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[32px] ${
                  appMode === 'admin'
                    ? 'bg-[#F5A623] text-[#0B0C0E] font-semibold'
                    : 'text-[#9BA3B0] hover:text-white'
                }`}
              >
                <ShieldCheck size={13} />
                <span>Admin Portal</span>
                <span className="font-mono-tech text-[10px] opacity-80 tabular-nums">
                  ({bookings.length})
                </span>
              </button>
              <button
                type="button"
                data-testid="nav-field-agent-app-button"
                onClick={() => switchAppMode('field-agent')}
                className={`flex-1 sm:flex-initial px-3.5 py-2 sm:py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[32px] ${
                  appMode === 'field-agent'
                    ? 'bg-[#F5A623] text-[#0B0C0E] font-semibold'
                    : 'text-[#9BA3B0] hover:text-white'
                }`}
              >
                <Wrench size={13} />
                <span>Field Agent App</span>
              </button>
            </div>
          </div>

        {/* Center: Navigation Links (Customer App Mode only) */}
        {appMode === 'customer' && (
          <nav className="hidden xl:flex items-center gap-5 text-xs font-medium text-[#A6AEBA]">
            <button
              type="button"
              onClick={() => {
                setCustomerTab('booking');
                scrollToSection('reviews');
              }}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Reviews
            </button>
            <button
              type="button"
              onClick={() => {
                setCustomerTab('booking');
                scrollToSection('faq');
              }}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              FAQ
            </button>
            <button
              type="button"
              onClick={() => {
                setCustomerTab('booking');
                scrollToSection('book-visit');
              }}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 font-semibold text-[#F5A623]"
            >
              Book Service
            </button>
            <button
              type="button"
              onClick={() => {
                setCustomerTab('booking');
                scrollToSection('live-tracker');
              }}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Live Tracker
            </button>
            <button
              type="button"
              data-testid="top-parts-store-button"
              onClick={() => {
                setCustomerTab('parts');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                customerTab === 'parts'
                  ? 'text-white underline underline-offset-8 decoration-[#F5A623]'
                  : ''
              }`}
            >
              <Package size={12} className="text-[#F5A623]" />
              <span>
                Buy Spare Parts
                {visibleCustomerPartOrders.length > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.5 bg-[#F5A623] text-black text-[10px] font-bold rounded-xs">
                    {visibleCustomerPartOrders.length}
                  </span>
                )}
              </span>
            </button>
            <button
              type="button"
              data-testid="top-service-history-button"
              onClick={() => {
                setCustomerTab('history');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                customerTab === 'history'
                  ? 'text-white underline underline-offset-8 decoration-[#F5A623]'
                  : ''
              }`}
            >
              <Clock size={12} className="text-[#E5B85B]" />
              <span>
                Service History (
                {
                  customerUser
                    ? visibleCustomerBookings.filter((b) => b.status === 'Completed').length
                    : 0
                }
                )
              </span>
            </button>
          </nav>
        )}

        {/* Right Section: Separate Logins, Status, PWA & Activity */}
        <div className="flex items-center gap-3">
          {/* CUSTOMER MODE: Authenticated Customer Profile Badge */}
          {appMode === 'customer' && customerUser && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="customer-account-btn"
                onClick={() => setCustomerAuthModalOpen(true)}
                className="px-2.5 py-1 bg-[#181B21] hover:bg-[#21252E] border border-[#333946] hover:border-[#F5A623] text-xs text-white inline-flex items-center gap-2 cursor-pointer transition-colors"
                title="Manage Customer Profile & Saved Vehicles"
              >
                <div className="w-5 h-5 rounded-full bg-[#F5A623]/20 text-[#F5A623] grid place-items-center text-[11px] font-bold">
                  {customerUser.name.charAt(0)}
                </div>
                <span className="font-medium truncate max-w-[110px] sm:max-w-[140px]">
                  {customerUser.name}
                </span>
                <span className="hidden md:inline font-mono-tech text-[10px] text-[#E5B85B]">
                  {customerUser.membership_tier.split(' ')[0]}
                </span>
              </button>
              <button
                type="button"
                onClick={handleCustomerLogout}
                className="p-1.5 text-[#7C8594] hover:text-[#F5A623] transition-colors cursor-pointer"
                title="Sign Out of Customer Account"
              >
                <LogOut size={14} />
              </button>
            </div>
          )}

          {/* ADMIN MODE: Admin Authentication Badge */}
          {appMode === 'admin' && (
            <div className="flex items-center gap-2 sm:gap-3">
              {agentUser ? (
                <>
                  <div className="flex items-center gap-2.5">
                    <img
                      src={agentUser.avatarUrl || AGENT_AVATAR_PATH}
                      alt={agentUser.name}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-cover border border-[#E5B85B]"
                    />
                    <div className="hidden sm:block text-left">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-white">{agentUser.name}</span>
                        <span className="font-mono-tech text-[10px] text-[#E5B85B]">
                          #{agentUser.staffId}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono-tech text-[#8E96A4] block">
                        Admin Portal
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAgentLogout}
                    className="px-2.5 py-1 bg-[#1B1F26] hover:bg-[#252932] border border-[#363D4A] hover:border-[#F5A623] text-[11px] font-mono-tech text-[#B0B7C3] hover:text-white transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    title="Sign Out of Admin Portal"
                  >
                    <LogOut size={12} />
                    <span className="hidden sm:inline">Logout</span>
                  </button>
                </>
              ) : (
                <span className="font-mono-tech text-[11px] text-[#F5A623] bg-[#1E1208] border border-[#F5A623]/40 px-2.5 py-1 whitespace-nowrap shrink-0">
                  Admin Login Required
                </span>
              )}
            </div>
          )}

          {/* FIELD AGENT MODE: Logged-in Mechanic or Delivery Agent Badge */}
          {appMode === 'field-agent' && (
            <div className="flex items-center gap-2 sm:gap-3">
              {fieldAgentSession ? (
                <>
                  <div className="hidden sm:block text-left">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-white">
                        {fieldAgentSession.agent.name}
                      </span>
                      <span className="font-mono-tech text-[10px] text-[#E5B85B]">
                        {fieldAgentSession.agent.agentType === 'mechanic' ? 'TYPE 1' : 'TYPE 2'}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono-tech text-[#8E96A4] block">
                      {fieldAgentSession.agent.cityZone}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleFieldAgentLogout}
                    className="px-2.5 py-1 bg-[#1B1F26] hover:bg-[#252932] border border-[#363D4A] hover:border-[#F5A623] text-[11px] font-mono-tech text-[#B0B7C3] hover:text-white transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    title="End Shift & Sign Out"
                  >
                    <LogOut size={12} />
                    <span className="hidden sm:inline">Logout</span>
                  </button>
                </>
              ) : (
                <span className="font-mono-tech text-[11px] text-[#E5B85B] bg-[#131F0B] border border-[#2C4718] px-2.5 py-1 whitespace-nowrap shrink-0">
                  Field Agent Login
                </span>
              )}
            </div>
          )}

          {/* PWA Install & QR Share Button */}
          <button
            type="button"
            data-testid="pwa-install-nav-button"
            onClick={() => setInstallModalOpen(true)}
            className="px-2.5 py-1 border border-[#363D4A] hover:border-[#F5A623] bg-[#181B21] hover:bg-[#21252E] text-xs text-[#D1D6E0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors font-mono-tech"
            title="Install Mechamo to home screen or scan mobile QR code"
          >
            <Download size={13} className="text-[#F5A623]" />
            <span className="hidden lg:inline">Install App</span>
          </button>

          {/* Activity Center Bell — ONLY shown inside Admin Portal AFTER logged in */}
          {appMode === 'admin' && Boolean(agentUser) && (
            <div className="relative">
              <button
                type="button"
                data-testid="notifications-button"
                onClick={() => {
                  setNotificationsOpen((prev) => !prev);
                  if (!notificationsOpen) {
                    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                  }
                }}
                className="px-2.5 py-1 border border-[#2C313C] hover:border-[#F5A623] bg-[#181B21] text-xs text-[#D1D6E0] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                aria-label="View notifications activity center"
              >
                <Bell size={13} className="text-[#F5A623]" />
                <span className="font-mono-tech text-[11px] tabular-nums">
                  Activity ({unreadCount > 0 ? `${unreadCount} new` : notifications.length})
                </span>
              </button>

              {notificationsOpen && (
                <div
                  data-testid="notification-center"
                  className="absolute right-0 top-9 w-80 sm:w-96 bg-[#1A1D23] border border-[#3F4756] z-50 shadow-2xl p-4"
                >
                  <div className="flex items-center justify-between border-b border-[#2D323D] pb-2.5">
                    <div>
                      <span className="font-mono-tech text-[10px] text-[#E5B85B] uppercase block">
                        ACTIVITY CENTER
                      </span>
                      <strong className="font-display text-lg text-white">
                        Dispatch Notifications
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="text-xs text-[#8E96A4] hover:text-white cursor-pointer"
                    >
                      Close
                    </button>
                  </div>

                  <div className="divide-y divide-[#262B34] max-h-72 overflow-y-auto">
                    {notifications.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => {
                          setSelectedBookingId(item.bookingId);
                          setNotificationsOpen(false);
                        }}
                        className="py-3 flex items-start gap-3 cursor-pointer hover:bg-[#21252E] px-1 transition-colors"
                      >
                        <div className="w-6 h-6 bg-[#1F190E] text-[#F5A623] grid place-items-center shrink-0 mt-0.5">
                          <Wrench size={12} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-xs text-white truncate">{item.title}</strong>
                            <span className="font-mono-tech text-[10px] text-[#666666] shrink-0">
                              {item.timestamp}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#A1A7B3] mt-1 leading-relaxed">
                            {item.body}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>

      {/* ============================================================== */}
      {/* 2. MAIN VIEWPORT: CUSTOMER | ADMIN PORTAL | FIELD AGENT APP    */}
      {/* ============================================================== */}
      <main className="flex-1">
        {appMode === 'customer' ? (
          /* ================= MECHAMO CUSTOMER APP & WEBSITE ================= */
          <CustomerLanding
            bookings={visibleCustomerBookings}
            selectedBookingId={selectedBookingId}
            onSelectBookingId={setSelectedBookingId}
            onCreateBooking={handleCreateBooking}
            onApproveEstimate={handleApproveEstimate}
            currentTab={customerTab}
            onTabChange={setCustomerTab}
            partOrders={visibleCustomerPartOrders}
            onCreatePartOrder={handleCreatePartOrder}
            currentCustomer={customerUser}
            onOpenCustomerAuth={() => setCustomerAuthModalOpen(true)}
            onLogoutCustomer={handleCustomerLogout}
            onSwitchToOps={(bookingId) => {
              if (bookingId) setSelectedBookingId(bookingId);
              switchAppMode('admin');
            }}
          />
        ) : appMode === 'admin' ? (
          /* ================= MECHAMO ADMIN PORTAL ================= */
          <div>
            {!agentUser ? (
              <AgentLoginScreen
                onLogin={handleAgentLogin}
                onSwitchToCustomer={() => switchAppMode('customer')}
                sessionNotice={adminSessionNotice}
              />
            ) : (
              <div className="max-w-[1360px] mx-auto">
                {firestoreAdminNotice && (
                  <div className="mx-4 sm:mx-8 mt-4 p-3.5 border border-[#F5A623]/50 bg-[#1B160D] text-xs text-[#E5B85B] flex flex-wrap items-center justify-between gap-2">
                    <span>{firestoreAdminNotice}</span>
                    <button
                      type="button"
                      onClick={() => setFirestoreAdminNotice('')}
                      className="text-[11px] font-bold text-white underline cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
                <AgentDashboard
                  bookings={bookings}
                  selectedBookingId={selectedBookingId}
                  onSelectBookingId={setSelectedBookingId}
                  onUpdateBooking={handleUpdateBooking}
                  onCreateBooking={handleCreateBooking}
                  partOrders={partOrders}
                  onUpdatePartOrder={handleUpdatePartOrder}
                  currentAgent={agentUser}
                  onLogoutAgent={handleAgentLogout}
                  fieldAgents={fieldAgents}
                  attendanceRecords={attendanceRecords}
                  payoutRecords={payoutRecords}
                  onRefreshWorkforce={handleRefreshWorkforce}
                  onAgentsChange={setFieldAgents}
                  onAttendanceChange={setAttendanceRecords}
                  onPayoutsChange={setPayoutRecords}
                  onBookingsChange={setBookings}
                  onPartOrdersChange={setPartOrders}
                  onSessionExpired={handleAdminSessionExpired}
                  onSwitchToFieldAgent={() => switchAppMode('field-agent')}
                  onAllocateBooking={handleAllocateBooking}
                  onAllocatePartOrder={handleAllocatePartOrder}
                  onSwitchToCustomerBook={() => {
                    switchAppMode('customer');
                    setTimeout(() => {
                      document.getElementById('book-visit')?.scrollIntoView({ behavior: 'smooth' });
                    }, 80);
                  }}
                />
              </div>
            )}
          </div>
        ) : (
          /* ================= MECHAMO FIELD AGENT APP (TYPE 1 & TYPE 2) ================= */
          <div>
            {!fieldAgentSession ? (
              <FieldAgentLoginScreen
                onLogin={handleFieldAgentLogin}
                onSwitchToCustomer={() => switchAppMode('customer')}
                onSwitchToAdmin={() => switchAppMode('admin')}
                sessionNotice={fieldAgentSessionNotice}
              />
            ) : (
              <FieldAgentPortal
                agent={fieldAgentSession.agent}
                attendance={fieldAgentSession.attendance}
                payouts={fieldAgentSession.payouts}
                bookings={fieldAgentSession.bookings}
                partOrders={fieldAgentSession.partOrders}
                onAcceptBooking={handleFieldAgentAcceptBooking}
                onCancelBooking={handleFieldAgentCancelBooking}
                onUpdateEstimation={handleFieldAgentUpdateEstimation}
                onUpdateDeliveryStatus={handleFieldAgentUpdateDeliveryStatus}
                onRefreshPortal={handleRefreshFieldAgent}
                onChangeDutyStatus={handleFieldAgentDutyStatus}
                onLogout={handleFieldAgentLogout}
              />
            )}
          </div>
        )}
      </main>

      {/* ============================================================== */}
      {/* 3. APPLICATION FOOTER                                         */}
      {/* ============================================================== */}
      <footer className="border-t border-[#262B34] bg-[#0B0C0E] px-6 sm:px-10 py-10">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-3">
              <BrandLogo size="md" />
              <span className="font-mono-tech text-[10px] text-[#8E96A4]">
                {appMode === 'customer'
                  ? '/ CUSTOMER APP & PORTAL'
                  : appMode === 'admin'
                  ? '/ ADMIN PORTAL'
                  : '/ FIELD AGENT APP'}
              </span>
            </div>
            <p className="text-xs text-[#7C8594] mt-1">
              On-demand vehicle inspection, periodic maintenance &amp; transparent mobile repair bays with 12-month warranty.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-[#8E96A4]">
            <button
              type="button"
              onClick={() => switchAppMode('customer')}
              className={`cursor-pointer transition-colors ${
                appMode === 'customer' ? 'text-white font-semibold underline' : 'hover:text-white'
              }`}
            >
              Customer Portal
            </button>
            <button
              type="button"
              onClick={() => switchAppMode('admin')}
              className={`cursor-pointer transition-colors ${
                appMode === 'admin' ? 'text-[#E5B85B] font-semibold underline' : 'hover:text-white'
              }`}
            >
              Admin Portal
            </button>
            <button
              type="button"
              onClick={() => switchAppMode('field-agent')}
              className={`cursor-pointer transition-colors ${
                appMode === 'field-agent' ? 'text-[#F5A623] font-semibold underline' : 'hover:text-white'
              }`}
            >
              Field Agent App
            </button>
            <button
              type="button"
              onClick={() => setCustomerAuthModalOpen(true)}
              className="hover:text-white cursor-pointer"
            >
              {customerUser ? `Customer: ${customerUser.name}` : 'Customer Sign In'}
            </button>
            <span className="font-mono-tech text-[11px] text-[#E5B85B]">
              HELPLINE: +91 40 4719 2200
            </span>
          </div>
        </div>
      </footer>

      {/* ============================================================== */}
      {/* 4. MODALS & DRAWERS                                           */}
      {/* ============================================================== */}
      {/* Customer Login & Account Management Modal */}
      <CustomerAuthModal
        isOpen={customerAuthModalOpen}
        onClose={() => setCustomerAuthModalOpen(false)}
        currentCustomer={customerUser}
        onLogin={handleCustomerLogin}
        onLogout={handleCustomerLogout}
        onViewServiceHistory={() => {
          setCustomerTab('history');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onBookDoorstep={() => {
          setCustomerTab('booking');
          setTimeout(() => {
            document.getElementById('book-visit')?.scrollIntoView({ behavior: 'smooth' });
          }, 60);
        }}
      />

      {/* PWA Install & Mobile QR Access Modal */}
      <PWAInstallModal
        isOpen={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
      />

      {/* Multi-turn Gemini Assistant Chatbot */}
      <MechaproChatbot
        appMode={appMode === 'customer' ? 'customer' : 'agent'}
        activeTab={
          appMode === 'customer'
            ? customerTab
            : appMode === 'admin'
            ? 'admin-portal'
            : 'field-agent'
        }
        bookingsCount={bookings.length}
        customerSignedIn={Boolean(customerUser)}
        staffSignedIn={Boolean(agentUser || fieldAgentSession)}
        onRequireSignIn={() => {
          if (appMode === 'customer') {
            setCustomerAuthModalOpen(true);
          }
        }}
      />
    </div>
  );
}
