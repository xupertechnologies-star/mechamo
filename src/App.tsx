import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Clock,
  Download,
  LogOut,
  Package,
  Radio,
  Share2,
  Shield,
  ShieldCheck,
  Truck,
  Wrench,
} from 'lucide-react';
import {
  AGENT_AVATAR_PATH,
  Booking,
  BRAKE_IMAGE_PATH,
  CostItem,
  CustomerProfile,
  AgentProfile,
  DEMO_CUSTOMERS,
  DEMO_AGENTS,
  INITIAL_BOOKINGS,
  INITIAL_NOTIFICATIONS,
  NotificationItem,
  PartDeliveryOrder,
  getStoredPartOrders,
  saveStoredPartOrders,
} from './data/seedData';
import { CustomerLanding } from './components/CustomerLanding';
import { AgentDashboard } from './components/AgentDashboard';
import { AgentLoginScreen } from './components/AgentLoginScreen';
import { FieldAgentLoginScreen } from './components/FieldAgentLoginScreen';
import { FieldAgentPortal } from './components/FieldAgentPortal';
import { CustomerAuthModal } from './components/CustomerAuthModal';
import { PWAInstallModal } from './components/PWAInstallModal';
import { MechaproChatbot } from './components/MechaproChatbot';
import {
  AgentAttendanceRecord,
  AgentDutyStatus,
  AgentPayoutRecord,
  FieldAgentRecord,
} from './data/fieldAgents';
import {
  fetchAdminWorkforce,
  getAdminSessionToken,
  logoutAdminServer,
  logoutFieldAgentApi,
  updateFieldAgentDutyStatusApi,
} from './lib/agentApi';
import {
  subscribeBookings,
  saveBookingToFirestore,
  updateBookingInFirestore,
  auth,
  getUserProfile,
  signOutAuth,
} from './lib/firebase';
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
  const [fieldAgents, setFieldAgents] = useState<FieldAgentRecord[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AgentAttendanceRecord[]>([]);
  const [payoutRecords, setPayoutRecords] = useState<AgentPayoutRecord[]>([]);
  const [fieldAgentSession, setFieldAgentSession] = useState<{
    agent: FieldAgentRecord;
    attendance: AgentAttendanceRecord[];
    payouts: AgentPayoutRecord[];
  } | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  const [customerTab, setCustomerTab] = useState<'booking' | 'parts' | 'history'>('booking');
  const [bookings, setBookings] = useState<Booking[]>(INITIAL_BOOKINGS);
  const [sessionCreatedBookingIds, setSessionCreatedBookingIds] = useState<Set<string>>(new Set());
  const [partOrders, setPartOrders] = useState<PartDeliveryOrder[]>(getStoredPartOrders);
  const [sessionCreatedPartOrderIds, setSessionCreatedPartOrderIds] = useState<Set<string>>(new Set());
  const [selectedBookingId, setSelectedBookingId] = useState<string>('');
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [notificationsOpen, setNotificationsOpen] = useState<boolean>(false);
  const [installModalOpen, setInstallModalOpen] = useState<boolean>(false);
  const [customerAuthModalOpen, setCustomerAuthModalOpen] = useState<boolean>(false);

  // Strict Customer Tenant Isolation & Privacy Filter:
  // Before customer logs in, ZERO other customer data is shared or visible.
  // Customers only ever view vehicles, bookings, and parts orders belonging to their own account or session.
  const visibleCustomerBookings = useMemo(() => {
    if (customerUser) {
      const custName = customerUser.name.trim().toLowerCase();
      const custPhone = customerUser.phone.trim();
      return bookings.filter(
        (b) =>
          (b.customer_id && b.customer_id === customerUser.id) ||
          (b.phone && b.phone === custPhone) ||
          (b.customer_name && custName && b.customer_name.trim().toLowerCase() === custName) ||
          sessionCreatedBookingIds.has(b.id)
      );
    }
    // Visitor is unauthenticated: ONLY show bookings submitted in this specific browser session
    return bookings.filter((b) => sessionCreatedBookingIds.has(b.id));
  }, [bookings, customerUser, sessionCreatedBookingIds]);

  const visibleCustomerPartOrders = useMemo(() => {
    if (customerUser) {
      const custName = customerUser.name.trim().toLowerCase();
      const custPhone = customerUser.phone.trim();
      return partOrders.filter(
        (o) =>
          (o.customer_id && o.customer_id === customerUser.id) ||
          (o.phone && o.phone === custPhone) ||
          (o.customer_name && custName && o.customer_name.trim().toLowerCase() === custName) ||
          sessionCreatedPartOrderIds.has(o.id)
      );
    }
    return partOrders.filter((o) => sessionCreatedPartOrderIds.has(o.id));
  }, [partOrders, customerUser, sessionCreatedPartOrderIds]);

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

  // Authoritative Customer session restoration via Firebase Authentication
  // (Admin Portal and Field Agent App sessions use separate server-verified Bearer tokens)
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      setAuthLoading(true);
      if (firebaseUser) {
        try {
          const userProfile = await getUserProfile(firebaseUser.uid);
          const verifiedCustomer: CustomerProfile = {
            id: firebaseUser.uid,
            name: userProfile?.name || firebaseUser.displayName || 'Customer',
            email: firebaseUser.email || '',
            phone: userProfile?.phone || '+91 98765 00000',
            default_address: userProfile?.default_address || 'Service Address',
            default_vehicle: userProfile?.default_vehicle || 'Customer Vehicle',
            fuel_type: userProfile?.fuel_type || 'Petrol',
            membership_tier: userProfile?.membership_tier || 'Mechapro Priority Member',
            member_since: userProfile?.member_since || 'Active Member',
          };
          setCustomerUser(verifiedCustomer);
        } catch (err) {
          console.warn('Error loading verified user profile:', err);
        }
      } else {
        setCustomerUser(null);
      }
      setAuthLoading(false);
    });

    return () => unsubscribeAuth();
  }, []);

  // Load Admin workforce snapshot (field agents, attendance, payouts) whenever Admin is authenticated
  const handleRefreshWorkforce = async () => {
    if (!getAdminSessionToken()) return;
    try {
      const snapshot = await fetchAdminWorkforce();
      setFieldAgents(snapshot.agents);
      setAttendanceRecords(snapshot.attendance);
      setPayoutRecords(snapshot.payouts);
    } catch (err) {
      console.warn('Failed to refresh Admin workforce snapshot:', err);
    }
  };

  useEffect(() => {
    if (agentUser && getAdminSessionToken()) {
      handleRefreshWorkforce();
    }
  }, [agentUser, appMode]);

  // Real-time Firestore synchronizer respecting least-privilege security rules
  useEffect(() => {
    const role = agentUser ? 'agent' : customerUser ? 'customer' : null;
    const unsubscribe = subscribeBookings(
      (remoteBookings) => {
        setBookings(remoteBookings);
      },
      INITIAL_BOOKINGS,
      role
    );

    return () => unsubscribe();
  }, [customerUser, agentUser]);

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
      `Signed in to Mechapro Customer Portal. Your registered garage vehicle is ${customer.default_vehicle}.`
    );
  };

  const handleCustomerLogout = async () => {
    await signOutAuth();
    setCustomerUser(null);
  };

  const handleAgentLogin = (adminProfile: AgentProfile) => {
    setAgentUser(adminProfile);
    handleRefreshWorkforce();
    pushNotification(
      'sys',
      `Admin Portal Authenticated`,
      `${adminProfile.name} signed into Mechapro Admin Portal.`
    );
  };

  const handleAgentLogout = async () => {
    await logoutAdminServer();
    setAgentUser(null);
    setFieldAgents([]);
    setAttendanceRecords([]);
    setPayoutRecords([]);
    setNotificationsOpen(false);
  };

  const handleFieldAgentLogin = (session: {
    agent: FieldAgentRecord;
    attendance: AgentAttendanceRecord[];
    payouts: AgentPayoutRecord[];
  }) => {
    setFieldAgentSession(session);
    handleRefreshWorkforce();
    pushNotification(
      'sys',
      `${session.agent.agentType === 'mechanic' ? 'Mechanic' : 'Delivery Agent'} Online`,
      `${session.agent.name} (${session.agent.cityZone}) logged in and is eligible for dispatch.`
    );
  };

  const handleFieldAgentLogout = async () => {
    await logoutFieldAgentApi();
    setFieldAgentSession(null);
    handleRefreshWorkforce();
  };

  const handleFieldAgentDutyStatus = async (dutyStatus: AgentDutyStatus) => {
    const res = await updateFieldAgentDutyStatusApi(dutyStatus);
    setFieldAgentSession((prev) => (prev ? { ...prev, agent: res.agent } : null));
    handleRefreshWorkforce();
  };

  const handleAllocateBooking = (bookingId: string, agent: FieldAgentRecord, zone: string) => {
    const target = bookings.find((b) => b.id === bookingId);
    handleUpdateBooking(bookingId, {
      assigned_agent: agent.name,
      assigned_agent_id: agent.id,
      bay_unit: agent.bayUnit,
      allocated_zone: zone,
      mechanic_accepted: false,
      status:
        !target || target.status === 'Requested' || target.status === 'Cancelled'
          ? 'Inspection booked'
          : target.status,
    });
    pushNotification(
      bookingId,
      `Allocated ${bookingId} to ${agent.name}`,
      `Assigned Type 1 Mechanic (${agent.vehicleSpecialty || '4-Wheeler'} · ${zone}).`
    );
  };

  const handleAllocatePartOrder = (orderId: string, agent: FieldAgentRecord, zone: string) => {
    const target = partOrders.find((o) => o.id === orderId);
    handleUpdatePartOrder(orderId, {
      assigned_agent: agent.name,
      assigned_agent_id: agent.id,
      bay_unit: agent.bayUnit,
      delivery_zone: zone,
      status: !target || target.status === 'Order Placed' ? 'QC & Packing' : target.status,
      currentStepIndex: Math.max(target?.currentStepIndex ?? 0, 1),
    });
    pushNotification(
      orderId,
      `Parts Order ${orderId} Allocated`,
      `Assigned to Delivery Agent ${agent.name} for ${zone}.`
    );
  };

  const toggleAgentDutyStatus = () => {
    if (!agentUser) return;
    const nextStatus: AgentProfile['status'] =
      agentUser.status === 'On Duty'
        ? 'On Break'
        : agentUser.status === 'On Break'
        ? 'Off Duty'
        : 'On Duty';
    const updated: AgentProfile = { ...agentUser, status: nextStatus };
    setAgentUser(updated);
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
    const newId = `MP-PRT-${new Date().getFullYear().toString().substring(2)}${String(new Date().getMonth() + 1).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;
    const newOrder: PartDeliveryOrder = {
      ...newOrderData,
      id: newId,
      orderDate: 'Just now',
      trackingNumber: `TRK-MP-${Math.floor(1000 + Math.random() * 9000)}-BLR`,
      currentStepIndex: newOrderData.currentStepIndex ?? 0,
      otpCode: newOrderData.otpCode || String(Math.floor(1000 + Math.random() * 9000)),
    };
    const updated = [newOrder, ...partOrders];
    setPartOrders(updated);
    saveStoredPartOrders(updated);
    setSessionCreatedPartOrderIds((prev) => new Set([...prev, newOrder.id]));
    pushNotification(
      newOrder.id,
      `Parts Order Confirmed (${newOrder.id})`,
      `${newOrder.items.length} item(s) dispatched for ${newOrder.vehicle_target || 'vehicle'}. Live tracking active.`
    );
    return newOrder;
  };

  const handleUpdatePartOrder = (id: string, updates: Partial<PartDeliveryOrder>) => {
    setPartOrders((prev) => {
      const updated = prev.map((order) => {
        if (order.id !== id) return order;
        return {
          ...order,
          ...updates,
        };
      });
      saveStoredPartOrders(updated);
      return updated;
    });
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

    const currentUid = auth.currentUser?.uid;

    const newBooking: Booking = {
      id: newId,
      customer_id: currentUid,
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
        'Mechapro certified mobile service unit assigned. 50-point OBD-II & brake micrometer inspection scheduled.',
      assigned_agent: agentUser ? agentUser.name : 'Arjun Kapoor',
      assigned_agent_id: agentUser ? agentUser.id : undefined,
      bay_unit: agentUser ? agentUser.bay_unit : 'Van Unit 04 · Mobile Dispatch',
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

    // If user is authenticated, persist to Firestore authoritatively
    if (auth.currentUser) {
      const result = await saveBookingToFirestore(newBooking);
      if (!result.success) {
        throw new Error(result.error || 'Failed to submit booking to server.');
      }
    }

    setBookings((prev) => [newBooking, ...prev]);
    setSessionCreatedBookingIds((prev) => new Set(prev).add(newBooking.id));
    setSelectedBookingId(newBooking.id);

    pushNotification(
      newBooking.id,
      `New service request · ${newBooking.id}`,
      `${newBooking.customer_name} booked ${newBooking.service_type} for ${newBooking.vehicle}.`
    );
    return newBooking;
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

    if (auth.currentUser) {
      const result = await updateBookingInFirestore(id, sanitizedUpdates);
      if (!result.success) {
        pushNotification(
          id,
          'Update Alert',
          `Could not update booking: ${result.error}`
        );
        return;
      }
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

  const handleApproveEstimate = (bookingId: string) => {
    handleUpdateBooking(bookingId, { customer_approved: true });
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
    <div className="min-h-screen flex flex-col bg-[#0A0A0A] text-[#F5F5F5]">
      {/* ============================================================== */}
      {/* 1. APP HEADER: CUSTOMER APP VIEW vs FIELD AGENT CONSOLE VIEW  */}
      {/* ============================================================== */}
      <header className="sticky top-0 z-40 border-b border-[#222222] bg-[#0A0A0A]/95 backdrop-blur-md px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3 w-full">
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
                className="font-display text-xl sm:text-2xl font-bold tracking-[0.06em] bg-gradient-to-r from-[#FF7A00] via-[#FF9E00] to-[#A3E635] bg-clip-text text-transparent uppercase whitespace-nowrap shrink-0"
              >
                MECHAPRO
              </a>
              <span
                className={`font-mono-tech text-[10px] uppercase px-1.5 py-0.5 border shrink-0 ${
                  appMode === 'customer'
                    ? 'bg-[#151D0C] text-[#A3E635] border-[#2A4017]'
                    : appMode === 'admin'
                    ? 'bg-[#211409] text-[#FF7A00] border-[#44260F]'
                    : 'bg-[#131F18] text-[#34D399] border-[#214536]'
                }`}
              >
                {appMode === 'customer'
                  ? 'CUSTOMER APP'
                  : appMode === 'admin'
                  ? 'ADMIN PORTAL'
                  : 'FIELD AGENT APP'}
              </span>
            </div>

            <div className="hidden sm:block h-5 w-px bg-[#262626]" />

            {/* Dedicated Three-Portal Switcher */}
            <div className="inline-flex w-full sm:w-auto border border-[#2A2A2A] bg-[#0E0E0E] p-0.5">
              <button
                type="button"
                data-testid="nav-customer-app-button"
                onClick={() => switchAppMode('customer')}
                className={`flex-1 sm:flex-initial px-3 py-2 sm:py-1 text-xs sm:text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[32px] ${
                  appMode === 'customer'
                    ? 'bg-[#FF7A00] text-black font-semibold'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                <span>Customer Portal</span>
              </button>
              <button
                type="button"
                data-testid="nav-agent-app-button"
                onClick={() => switchAppMode('admin')}
                className={`flex-1 sm:flex-initial px-3 py-2 sm:py-1 text-xs sm:text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[32px] ${
                  appMode === 'admin'
                    ? 'bg-[#A3E635] text-black font-semibold'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                <ShieldCheck size={12} />
                <span>Admin Portal</span>
                <span className="font-mono-tech text-[10px] opacity-80 tabular-nums">
                  ({bookings.length})
                </span>
              </button>
              <button
                type="button"
                data-testid="nav-field-agent-app-button"
                onClick={() => switchAppMode('field-agent')}
                className={`flex-1 sm:flex-initial px-3 py-2 sm:py-1 text-xs sm:text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[32px] ${
                  appMode === 'field-agent'
                    ? 'bg-[#FF7A00] text-black font-semibold'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                <Wrench size={12} />
                <span>Field Agent App</span>
              </button>
            </div>
          </div>

        {/* Center: Navigation Links (Customer App Mode only) */}
        {appMode === 'customer' && (
          <nav className="hidden xl:flex items-center gap-5 text-xs font-medium text-[#A0A0A0]">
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
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 font-semibold text-[#FF7A00]"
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
                  ? 'text-white underline underline-offset-8 decoration-[#FF7A00]'
                  : ''
              }`}
            >
              <Package size={12} className="text-[#FF7A00]" />
              <span>
                Buy Spare Parts
                {visibleCustomerPartOrders.length > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.5 bg-[#FF7A00] text-black text-[10px] font-bold rounded-xs">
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
                  ? 'text-white underline underline-offset-8 decoration-[#FF7A00]'
                  : ''
              }`}
            >
              <Clock size={12} className="text-[#A3E635]" />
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
                className="px-2.5 py-1 bg-[#141414] hover:bg-[#1E1E1E] border border-[#303030] hover:border-[#FF7A00] text-xs text-white inline-flex items-center gap-2 cursor-pointer transition-colors"
                title="Manage Customer Profile & Saved Vehicles"
              >
                <div className="w-5 h-5 rounded-full bg-[#FF7A00]/20 text-[#FF7A00] grid place-items-center text-[11px] font-bold">
                  {customerUser.name.charAt(0)}
                </div>
                <span className="font-medium truncate max-w-[110px] sm:max-w-[140px]">
                  {customerUser.name}
                </span>
                <span className="hidden md:inline font-mono-tech text-[10px] text-[#A3E635]">
                  {customerUser.membership_tier.split(' ')[0]}
                </span>
              </button>
              <button
                type="button"
                onClick={handleCustomerLogout}
                className="p-1.5 text-[#777777] hover:text-[#FF7A00] transition-colors cursor-pointer"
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
                      className="w-7 h-7 rounded-full object-cover border border-[#A3E635]"
                    />
                    <div className="hidden sm:block text-left">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-white">{agentUser.name}</span>
                        <span className="font-mono-tech text-[10px] text-[#A3E635]">
                          #{agentUser.staffId}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono-tech text-[#888888] block">
                        Admin Portal
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAgentLogout}
                    className="px-2.5 py-1 bg-[#181818] hover:bg-[#242424] border border-[#333333] hover:border-[#FF7A00] text-[11px] font-mono-tech text-[#AAAAAA] hover:text-white transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    title="Sign Out of Admin Portal"
                  >
                    <LogOut size={12} />
                    <span className="hidden sm:inline">Logout</span>
                  </button>
                </>
              ) : (
                <span className="font-mono-tech text-[11px] text-[#FF7A00] bg-[#1E1208] border border-[#FF7A00]/40 px-2.5 py-1 whitespace-nowrap shrink-0">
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
                      <span className="font-mono-tech text-[10px] text-[#A3E635]">
                        {fieldAgentSession.agent.agentType === 'mechanic' ? 'TYPE 1' : 'TYPE 2'}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono-tech text-[#888888] block">
                      {fieldAgentSession.agent.cityZone}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleFieldAgentLogout}
                    className="px-2.5 py-1 bg-[#181818] hover:bg-[#242424] border border-[#333333] hover:border-[#FF7A00] text-[11px] font-mono-tech text-[#AAAAAA] hover:text-white transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    title="End Shift & Sign Out"
                  >
                    <LogOut size={12} />
                    <span className="hidden sm:inline">Logout</span>
                  </button>
                </>
              ) : (
                <span className="font-mono-tech text-[11px] text-[#A3E635] bg-[#131F0B] border border-[#2C4718] px-2.5 py-1 whitespace-nowrap shrink-0">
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
            className="px-2.5 py-1 border border-[#333333] hover:border-[#FF7A00] bg-[#141414] hover:bg-[#1E1E1E] text-xs text-[#CCCCCC] hover:text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors font-mono-tech"
            title="Install Mechapro to home screen or scan mobile QR code"
          >
            <Download size={13} className="text-[#FF7A00]" />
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
                className="px-2.5 py-1 border border-[#2A2A2A] hover:border-[#FF7A00] bg-[#141414] text-xs text-[#CCCCCC] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                aria-label="View notifications activity center"
              >
                <Bell size={13} className="text-[#FF7A00]" />
                <span className="font-mono-tech text-[11px] tabular-nums">
                  Activity ({unreadCount > 0 ? `${unreadCount} new` : notifications.length})
                </span>
              </button>

              {notificationsOpen && (
                <div
                  data-testid="notification-center"
                  className="absolute right-0 top-9 w-80 sm:w-96 bg-[#161616] border border-[#3A3A3A] z-50 shadow-2xl p-4"
                >
                  <div className="flex items-center justify-between border-b border-[#2B2B2B] pb-2.5">
                    <div>
                      <span className="font-mono-tech text-[10px] text-[#A3E635] uppercase block">
                        ACTIVITY CENTER
                      </span>
                      <strong className="font-display text-lg text-white">
                        Dispatch Notifications
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="text-xs text-[#888888] hover:text-white cursor-pointer"
                    >
                      Close
                    </button>
                  </div>

                  <div className="divide-y divide-[#262626] max-h-72 overflow-y-auto">
                    {notifications.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => {
                          setSelectedBookingId(item.bookingId);
                          setNotificationsOpen(false);
                        }}
                        className="py-3 flex items-start gap-3 cursor-pointer hover:bg-[#1E1E1E] px-1 transition-colors"
                      >
                        <div className="w-6 h-6 bg-[#24160A] text-[#FF7A00] grid place-items-center shrink-0 mt-0.5">
                          <Wrench size={12} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-xs text-white truncate">{item.title}</strong>
                            <span className="font-mono-tech text-[10px] text-[#666666] shrink-0">
                              {item.timestamp}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#999999] mt-1 leading-relaxed">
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
          /* ================= MECHAPRO CUSTOMER APP & WEBSITE ================= */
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
          /* ================= MECHAPRO ADMIN PORTAL ================= */
          <div>
            {!agentUser ? (
              <AgentLoginScreen
                onLogin={handleAgentLogin}
                onSwitchToCustomer={() => switchAppMode('customer')}
              />
            ) : (
              <div className="max-w-[1360px] mx-auto">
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
          /* ================= MECHAPRO FIELD AGENT APP (TYPE 1 & TYPE 2) ================= */
          <div>
            {!fieldAgentSession ? (
              <FieldAgentLoginScreen
                onLogin={handleFieldAgentLogin}
                onSwitchToCustomer={() => switchAppMode('customer')}
                onSwitchToAdmin={() => switchAppMode('admin')}
              />
            ) : (
              <FieldAgentPortal
                agent={fieldAgentSession.agent}
                attendance={fieldAgentSession.attendance}
                payouts={fieldAgentSession.payouts}
                bookings={bookings}
                partOrders={partOrders}
                onUpdateBooking={handleUpdateBooking}
                onUpdatePartOrder={handleUpdatePartOrder}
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
      <footer className="border-t border-[#262626] bg-[#0A0A0A] px-6 sm:px-10 py-10">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="font-display text-xl font-bold tracking-[0.06em] bg-gradient-to-r from-[#FF7A00] to-[#A3E635] bg-clip-text text-transparent uppercase">
                MECHAPRO
              </span>
              <span className="font-mono-tech text-[10px] text-[#888888]">
                {appMode === 'customer'
                  ? '/ CUSTOMER APP & PORTAL'
                  : appMode === 'admin'
                  ? '/ ADMIN PORTAL'
                  : '/ FIELD AGENT APP'}
              </span>
            </div>
            <p className="text-xs text-[#777777] mt-1">
              On-demand vehicle inspection, periodic maintenance &amp; transparent mobile repair bays with 12-month warranty.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-[#888888]">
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
                appMode === 'admin' ? 'text-[#A3E635] font-semibold underline' : 'hover:text-white'
              }`}
            >
              Admin Portal
            </button>
            <button
              type="button"
              onClick={() => switchAppMode('field-agent')}
              className={`cursor-pointer transition-colors ${
                appMode === 'field-agent' ? 'text-[#FF7A00] font-semibold underline' : 'hover:text-white'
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
            <span className="font-mono-tech text-[11px] text-[#A3E635]">
              HELPLINE: +91 80 4719 2200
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
      />
    </div>
  );
}
