import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bike,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  Lock,
  LogOut,
  MapPin,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Truck,
  User,
  Wrench,
  XCircle,
} from 'lucide-react';
import { Booking, CostItem, PartDeliveryOrder, formatINR } from '../data/seedData';
import {
  AgentAttendanceRecord,
  AgentDutyStatus,
  AgentPayoutRecord,
  FieldAgentRecord,
  detectZoneFromAddress,
} from '../data/fieldAgents';
import {
  VehicleSegment,
  getPartPriceForPath,
  getServicePriceForPath,
  getStoredCatalogParts,
  getStoredCatalogServices,
  getStoredVehicleModels,
  isTwoWheeler,
} from '../data/vehicleCatalog';
import { StatusIndicator } from './Timeline';

interface FieldAgentPortalProps {
  agent: FieldAgentRecord;
  attendance: AgentAttendanceRecord[];
  payouts: AgentPayoutRecord[];
  bookings: Booking[];
  partOrders: PartDeliveryOrder[];
  onAcceptBooking: (bookingId: string) => Promise<void>;
  onCancelBooking: (bookingId: string, reason: string) => Promise<void>;
  onUpdateEstimation: (bookingId: string, costItems: CostItem[]) => Promise<void>;
  onUpdateDeliveryStatus: (
    orderId: string,
    status: 'Out for Delivery' | 'Delivered',
    otpCode?: string
  ) => Promise<void>;
  onRefreshPortal: () => Promise<void>;
  onChangeDutyStatus: (status: AgentDutyStatus) => Promise<void>;
  onLogout: () => Promise<void>;
}

function resolveVehicleSegment(vehicleText: string): VehicleSegment {
  const models = getStoredVehicleModels();
  const lower = vehicleText.toLowerCase();
  const matched = models.find(
    (m) => lower.includes(m.brand.toLowerCase()) && lower.includes(m.model.toLowerCase())
  );
  if (matched) return matched.segment;
  return isTwoWheeler(vehicleText) ? 'Commuter Bike' : 'Midsize Premium';
}

export function FieldAgentPortal({
  agent,
  attendance,
  payouts,
  bookings,
  partOrders,
  onAcceptBooking,
  onCancelBooking,
  onUpdateEstimation,
  onUpdateDeliveryStatus,
  onRefreshPortal,
  onChangeDutyStatus,
  onLogout,
}: FieldAgentPortalProps) {
  const isMechanic = agent.agentType === 'mechanic';

  const [activeTab, setActiveTab] = useState<'assigned' | 'records' | 'profile'>('assigned');
  const [statusFeedback, setStatusFeedback] = useState<string>('');
  const [errorFeedback, setErrorFeedback] = useState<string>('');
  const [dutyBusy, setDutyBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // ---- Mechanic-only state ----
  const [selectedBookingId, setSelectedBookingId] = useState<string>('');
  const [catalogPickerTab, setCatalogPickerTab] = useState<'Services' | 'Parts'>('Services');
  const [catalogSearch, setCatalogSearch] = useState<string>('');
  const [mechanicRecordFilter, setMechanicRecordFilter] = useState<
    'ALL' | 'ACCEPTED' | 'CANCELLED' | 'COMPLETED'
  >('ALL');
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('');

  // ---- Delivery-only state ----
  const [deliveryRecordFilter, setDeliveryRecordFilter] = useState<
    'ALL' | 'PENDING' | 'DELIVERED'
  >('ALL');
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [otpError, setOtpError] = useState<Record<string, string>>({});

  // STRICT SCOPING: Only records assigned to THIS logged-in agent
  const myBookings = useMemo(() => {
    if (!isMechanic) return [];
    const nameLower = agent.name.trim().toLowerCase();
    return bookings.filter(
      (b) =>
        (b.assigned_agent_id && b.assigned_agent_id === agent.id) ||
        (b.assigned_agent && b.assigned_agent.trim().toLowerCase() === nameLower)
    );
  }, [bookings, agent.id, agent.name, isMechanic]);

  const myActiveBookings = useMemo(
    () => myBookings.filter((b) => b.status !== 'Completed' && b.status !== 'Cancelled'),
    [myBookings]
  );

  const myFilteredMechanicRecords = useMemo(() => {
    return myBookings.filter((b) => {
      if (mechanicRecordFilter === 'ACCEPTED') {
        return (
          b.status !== 'Cancelled' &&
          b.status !== 'Completed' &&
          (b.mechanic_accepted === true || b.status !== 'Requested')
        );
      }
      if (mechanicRecordFilter === 'CANCELLED') return b.status === 'Cancelled';
      if (mechanicRecordFilter === 'COMPLETED') return b.status === 'Completed';
      return true;
    });
  }, [myBookings, mechanicRecordFilter]);

  const activeMechanicBooking = useMemo(() => {
    if (myActiveBookings.length === 0) return null;
    return (
      myActiveBookings.find((b) => b.id === selectedBookingId) || myActiveBookings[0]
    );
  }, [myActiveBookings, selectedBookingId]);

  // Read-only catalog items (Admin-locked prices)
  const catalogParts = useMemo(() => getStoredCatalogParts(), []);
  const catalogServices = useMemo(() => getStoredCatalogServices(), []);

  const filteredCatalogServices = useMemo(() => {
    if (!activeMechanicBooking) return [];
    const is2W =
      activeMechanicBooking.vehicle_type === '2-Wheeler' ||
      isTwoWheeler(activeMechanicBooking.vehicle);
    const vType = is2W ? '2-Wheeler' : '4-Wheeler';
    const q = catalogSearch.trim().toLowerCase();
    return catalogServices.filter((s) => {
      const typeOk = !s.vehicleType || s.vehicleType === 'All' || s.vehicleType === vType;
      const queryOk =
        !q || s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q);
      return typeOk && queryOk;
    });
  }, [catalogServices, activeMechanicBooking, catalogSearch]);

  const filteredCatalogParts = useMemo(() => {
    if (!activeMechanicBooking) return [];
    const is2W =
      activeMechanicBooking.vehicle_type === '2-Wheeler' ||
      isTwoWheeler(activeMechanicBooking.vehicle);
    const vType = is2W ? '2-Wheeler' : '4-Wheeler';
    const q = catalogSearch.trim().toLowerCase();
    return catalogParts.filter((p) => {
      const typeOk = !p.vehicleType || p.vehicleType === 'All' || p.vehicleType === vType;
      const queryOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.partNumberPattern.toLowerCase().includes(q);
      return typeOk && queryOk;
    });
  }, [catalogParts, activeMechanicBooking, catalogSearch]);

  // STRICT SCOPING: Only spare parts orders allocated to THIS delivery agent
  const myPartOrders = useMemo(() => {
    if (isMechanic) return [];
    const nameLower = agent.name.trim().toLowerCase();
    return partOrders.filter(
      (o) =>
        (o.assigned_agent_id && o.assigned_agent_id === agent.id) ||
        (o.assigned_agent && o.assigned_agent.trim().toLowerCase() === nameLower)
    );
  }, [partOrders, agent.id, agent.name, isMechanic]);

  const myPendingOrders = useMemo(
    () => myPartOrders.filter((o) => o.status !== 'Delivered'),
    [myPartOrders]
  );

  const myFilteredDeliveryRecords = useMemo(() => {
    return myPartOrders.filter((o) => {
      if (deliveryRecordFilter === 'PENDING') return o.status !== 'Delivered';
      if (deliveryRecordFilter === 'DELIVERED') return o.status === 'Delivered';
      return true;
    });
  }, [myPartOrders, deliveryRecordFilter]);

  const showToast = (msg: string) => {
    setErrorFeedback('');
    setStatusFeedback(msg);
    setTimeout(() => setStatusFeedback(''), 3500);
  };

  const showError = (msg: string) => {
    setStatusFeedback('');
    setErrorFeedback(msg);
    setTimeout(() => setErrorFeedback(''), 5000);
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      await onRefreshPortal();
      showToast('Synced latest assignments from Admin Dispatch.');
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Failed to sync assignments.');
    } finally {
      setSyncing(false);
    }
  };

  const handleDutyChange = async (next: AgentDutyStatus) => {
    setDutyBusy(true);
    try {
      await onChangeDutyStatus(next);
      showToast(`Duty status updated to ${next}.`);
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Failed to update duty status.');
    } finally {
      setDutyBusy(false);
    }
  };

  // ---- Mechanic Actions (Strictly limited to Accept, Cancel, Add/Remove Estimation) ----
  const handleMechanicAccept = async (booking: Booking) => {
    setActionBusy(true);
    try {
      await onAcceptBooking(booking.id);
      showToast(`Accepted booking ${booking.id}.`);
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Failed to accept booking.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleMechanicCancel = async (booking: Booking) => {
    const reason = cancelReason.trim() || 'Declined by assigned mechanic';
    setActionBusy(true);
    try {
      await onCancelBooking(booking.id, reason);
      setCancelTargetId(null);
      setCancelReason('');
      showToast(`Booking ${booking.id} cancelled and logged to your records.`);
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Failed to cancel booking.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAddFixedCatalogItem = async (
    booking: Booking,
    label: string,
    fixedPrice: number,
    kind: 'Service' | 'Parts'
  ) => {
    const newItem: CostItem = {
      id: `est-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      label,
      amount: fixedPrice,
      kind,
    };
    setActionBusy(true);
    try {
      await onUpdateEstimation(booking.id, [...(booking.cost_items || []), newItem]);
      showToast(`Added "${label}" (${formatINR(fixedPrice)}) to customer estimation.`);
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Could not update estimation.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRemoveEstimationItem = async (booking: Booking, indexToRemove: number) => {
    const nextItems = (booking.cost_items || []).filter((_, idx) => idx !== indexToRemove);
    setActionBusy(true);
    try {
      await onUpdateEstimation(booking.id, nextItems);
      showToast('Removed item from customer estimation.');
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Could not remove estimation item.');
    } finally {
      setActionBusy(false);
    }
  };

  // ---- Delivery Agent Actions ----
  const handleMarkOutForDelivery = async (order: PartDeliveryOrder) => {
    setActionBusy(true);
    try {
      await onUpdateDeliveryStatus(order.id, 'Out for Delivery');
      showToast(`Order ${order.id} marked Out for Delivery.`);
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Failed to start delivery.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCompleteDelivery = async (order: PartDeliveryOrder) => {
    const enteredOtp = (otpInputs[order.id] || '').trim();
    if (!/^[0-9]{4,6}$/.test(enteredOtp)) {
      setOtpError((prev) => ({
        ...prev,
        [order.id]: 'Enter the 4-digit handover code provided by the customer.',
      }));
      return;
    }
    setOtpError((prev) => ({ ...prev, [order.id]: '' }));
    setActionBusy(true);
    try {
      await onUpdateDeliveryStatus(order.id, 'Delivered', enteredOtp);
      showToast(`Order ${order.id} confirmed Delivered!`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to complete delivery.';
      setOtpError((prev) => ({ ...prev, [order.id]: msg }));
      showError(msg);
    } finally {
      setActionBusy(false);
    }
  };

  const totalPayoutsReceived = payouts
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <div className="max-w-[1360px] mx-auto pb-20">
      {/* HERO HEADER */}
      <div className="px-6 sm:px-10 py-8 border-b border-[#262B34] bg-[linear-gradient(105deg,rgba(229,184,91,0.08),rgba(245,166,35,0.05)_48%,transparent_72%)] flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`px-2 py-0.5 font-mono-tech text-[10px] uppercase font-bold border ${
                isMechanic
                  ? 'bg-[#1A1710] text-[#E5B85B] border-[#47391E]'
                  : 'bg-[#1D170E] text-[#F5A623] border-[#4A3716]'
              }`}
            >
              {isMechanic ? 'TYPE 1 · MECHANIC FIELD APP' : 'TYPE 2 · DELIVERY AGENT APP'}
            </span>
            <span className="px-2 py-0.5 bg-[#1A1710] text-[#E5B85B] border border-[#47391E] font-mono-tech text-[10px] uppercase">
              LOGGED IN · ELIGIBLE FOR DISPATCH
            </span>
            <span className="font-mono-tech text-[10px] text-[#A1A7B3]">
              #{agent.staffId} · {agent.cityZone}
            </span>
          </div>

          <h1
            className="font-display font-semibold text-white mt-3 leading-[1.08] tracking-tight"
            style={{ fontSize: 'clamp(2rem, 4vw, 3.1rem)' }}
          >
            {agent.name}{' '}
            <em className="not-italic bg-gradient-to-r from-[#E5B85B] to-[#F5A623] bg-clip-text text-transparent">
              {isMechanic ? 'Mechanic Desk' : 'Delivery Desk'}
            </em>
          </h1>

          <p className="text-xs sm:text-sm text-[#8E96A4] mt-3 tabular-nums">
            {isMechanic ? (
              <>
                Vehicle Class: <strong className="text-white">{agent.vehicleSpecialty || '4-Wheeler'}</strong> ·{' '}
                Zone: <strong className="text-[#E5B85B]">{agent.cityZone}</strong> ·{' '}
                <strong className="text-white">{myActiveBookings.length}</strong> active assigned vehicle(s).
              </>
            ) : (
              <>
                Delivery Zone: <strong className="text-[#F5A623]">{agent.cityZone}</strong> ·{' '}
                Unit: <strong className="text-white">{agent.bayUnit}</strong> ·{' '}
                <strong className="text-white">{myPendingOrders.length}</strong> pending spare parts delivery(s).
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex border border-[#2D323D] bg-[#181B21] p-0.5">
            {(['On Duty', 'En Route', 'On Break'] as AgentDutyStatus[]).map((st) => (
              <button
                key={st}
                type="button"
                disabled={dutyBusy}
                onClick={() => handleDutyChange(st)}
                className={`px-2.5 py-1.5 text-[11px] font-mono-tech uppercase cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  agent.dutyStatus === st
                    ? 'bg-[#E5B85B] text-black font-bold'
                    : 'text-[#8E96A4] hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSyncNow()}
            data-testid="field-agent-sync-btn"
            className="px-3.5 py-2 bg-[#181B21] hover:bg-[#21252E] border border-[#323845] hover:border-[#E5B85B] text-xs font-mono-tech text-[#D1D6E0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            title="Sync newly allocated jobs from Admin Dispatch"
          >
            <RefreshCw size={13} className={syncing ? 'animate-spin text-[#E5B85B]' : 'text-[#E5B85B]'} />
            <span>{syncing ? 'Syncing...' : 'Sync Jobs'}</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            data-testid="field-agent-logout-btn"
            className="px-4 py-2 bg-[#1A1212] hover:bg-[#2A1616] border border-[#452020] text-xs font-mono-tech text-[#FCA5A5] hover:text-white inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut size={13} />
            <span>End Shift &amp; Logout</span>
          </button>
        </div>
      </div>

      {/* ROLE TAB SWITCHER */}
      <div className="border-b border-[#262B34] bg-[#101216] px-6 sm:px-10 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center border border-[#2D323D] bg-[#181B21] p-1 gap-1">
          <button
            type="button"
            data-testid="field-agent-tab-assigned"
            onClick={() => setActiveTab('assigned')}
            className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer min-h-[36px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'assigned'
                ? isMechanic
                  ? 'bg-[#E5B85B] text-black font-bold'
                  : 'bg-[#F5A623] text-black font-bold'
                : 'text-[#8E96A4] hover:text-white'
            }`}
          >
            {isMechanic ? <Wrench size={13} /> : <Truck size={13} />}
            <span className="tabular-nums">
              {isMechanic
                ? `Assigned Vehicles (${myActiveBookings.length})`
                : `Assigned Deliveries (${myPendingOrders.length})`}
            </span>
          </button>

          <button
            type="button"
            data-testid="field-agent-tab-records"
            onClick={() => setActiveTab('records')}
            className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer min-h-[36px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'records'
                ? 'bg-[#F5A623] text-black font-bold'
                : 'text-[#8E96A4] hover:text-white'
            }`}
          >
            <ClipboardList size={13} />
            <span className="tabular-nums">
              {isMechanic
                ? `My Bookings Record (${myBookings.length})`
                : `Delivery Records (${myPartOrders.length})`}
            </span>
          </button>

          <button
            type="button"
            data-testid="field-agent-tab-profile"
            onClick={() => setActiveTab('profile')}
            className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer min-h-[36px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'profile'
                ? 'bg-[#E5B85B] text-black font-bold'
                : 'text-[#8E96A4] hover:text-white'
            }`}
          >
            <User size={13} />
            <span>My Portal Info (Read-Only)</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono-tech text-[#8E96A4]">
          <Lock size={12} className="text-[#F5A623]" />
          <span>
            {isMechanic
              ? 'Catalog & prices locked by Admin · Estimation add/remove only'
              : 'Allocated deliveries & read-only records'}
          </span>
        </div>
      </div>

      {/* FEEDBACK BANNERS */}
      {statusFeedback && (
        <div className="mx-6 sm:mx-10 mt-5 px-4 py-3 bg-[#121D0B] border border-[#304D1A] text-xs text-[#E5B85B] font-mono-tech flex items-center gap-2">
          <CheckCircle2 size={14} />
          <span>{statusFeedback}</span>
        </div>
      )}
      {errorFeedback && (
        <div className="mx-6 sm:mx-10 mt-5 px-4 py-3 bg-[#240E0E] border border-[#521F1F] text-xs text-[#F87171] font-mono-tech flex items-center gap-2">
          <AlertCircle size={14} />
          <span>{errorFeedback}</span>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1: ASSIGNED WORKSPACE (TYPE 1 MECHANIC vs TYPE 2 DELIVERY)    */}
      {/* ================================================================= */}
      {activeTab === 'assigned' && isMechanic && (
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[560px]">
          {/* LEFT: Assigned Vehicles List */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#262B34] p-6 sm:p-8 space-y-4">
            <div>
              <span className="font-mono-tech text-[10px] text-[#E5B85B] uppercase tracking-wider block">
                ADMIN-ALLOCATED SERVICE JOBS
              </span>
              <h2 className="font-display text-2xl font-semibold text-white mt-1 tabular-nums">
                Assigned Vehicles ({myActiveBookings.length})
              </h2>
            </div>

            {myActiveBookings.length === 0 ? (
              <div className="p-8 border border-[#262B34] bg-[#14161A] text-center space-y-2">
                <Wrench size={24} className="mx-auto text-[#555555]" />
                <p className="text-sm text-white font-semibold">No active vehicles assigned yet</p>
                <p className="text-xs text-[#8E96A4]">
                  You are logged in and eligible for {agent.vehicleSpecialty || '4-Wheeler'} jobs
                  in <strong className="text-[#E5B85B]">{agent.cityZone}</strong>. New allocations
                  from the Admin Portal will appear here immediately.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {myActiveBookings.map((b) => {
                  const isSelected = activeMechanicBooking?.id === b.id;
                  const is2W = b.vehicle_type === '2-Wheeler' || isTwoWheeler(b.vehicle);
                  const total = (b.cost_items || []).reduce((s, i) => s + Number(i.amount), 0);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBookingId(b.id)}
                      className={`w-full text-left p-4 border transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[#E5B85B] bg-[#13190E]'
                          : 'border-[#262B34] bg-[#14161A] hover:border-[#4A5263]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tech text-xs text-[#F5A623] font-bold">
                            {b.id}
                          </span>
                          <span className="px-1.5 py-0.5 text-[9px] font-mono-tech uppercase bg-[#1E222A] border border-[#323845] text-[#D1D6E0]">
                            {is2W ? '2-Wheeler' : '4-Wheeler'}
                          </span>
                        </div>
                        <StatusIndicator status={b.status} />
                      </div>

                      <div className="flex items-center gap-3 mt-3">
                        <div className="w-9 h-9 bg-[#1E222A] border border-[#313744] grid place-items-center text-[#E5B85B] shrink-0">
                          {is2W ? <Bike size={18} /> : <Car size={18} />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <strong className="block text-sm text-white truncate">{b.vehicle}</strong>
                          <span className="block text-xs text-[#A1A7B3] truncate">
                            {b.customer_name} · {b.allocated_zone || detectZoneFromAddress(b.address)}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-[#22262E] flex items-center justify-between text-[11px] font-mono-tech">
                        <span className={b.mechanic_accepted ? 'text-[#E5B85B]' : 'text-[#FACC15]'}>
                          {b.mechanic_accepted ? 'ACCEPTED BY YOU' : 'AWAITING YOUR ACCEPTANCE'}
                        </span>
                        <span className="text-white tabular-nums">{formatINR(total)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT: Assigned Vehicle Details + Estimation Add/Remove ONLY */}
          <div className="lg:col-span-7 p-6 sm:p-8 space-y-6">
            {!activeMechanicBooking ? (
              <div className="h-full min-h-[320px] border border-[#262B34] bg-[#14161A] grid place-items-center p-8 text-center">
                <p className="text-xs text-[#8E96A4]">
                  Select an assigned vehicle from the left queue to inspect details and manage the
                  customer estimation.
                </p>
              </div>
            ) : (
              (() => {
                const b = activeMechanicBooking;
                const segment = resolveVehicleSegment(b.vehicle);
                const estTotal = (b.cost_items || []).reduce((s, i) => s + Number(i.amount), 0);
                const estGst = Math.round(estTotal * 0.18);

                return (
                  <>
                    {/* Vehicle & Job Summary */}
                    <div className="p-5 border border-[#262B34] bg-[#14161A] space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <span className="font-mono-tech text-[10px] text-[#F5A623] uppercase">
                            ASSIGNED VEHICLE · {b.id} · {segment}
                          </span>
                          <h3 className="font-display text-2xl font-bold text-white mt-1">
                            {b.vehicle}
                          </h3>
                          <p className="text-xs text-[#A1A7B3] mt-1">
                            Service Scope: <strong className="text-white">{b.service_type}</strong> ·{' '}
                            Slot: <strong className="text-white">{b.preferred_date} ({b.preferred_time})</strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {!b.mechanic_accepted && (
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => void handleMechanicAccept(b)}
                              data-testid="mechanic-accept-booking-btn"
                              className="px-4 py-2 bg-[#E5B85B] hover:bg-[#93D12E] disabled:opacity-60 text-black text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Check size={14} />
                              <span>Accept Booking</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() =>
                              setCancelTargetId(cancelTargetId === b.id ? null : b.id)
                            }
                            data-testid="mechanic-cancel-booking-btn"
                            className="px-3.5 py-2 bg-[#231010] hover:bg-[#331515] disabled:opacity-60 border border-[#521F1F] text-[#FCA5A5] text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <XCircle size={14} />
                            <span>Cancel Booking</span>
                          </button>
                        </div>
                      </div>

                      {/* Cancel Confirmation Drawer */}
                      {cancelTargetId === b.id && (
                        <div className="p-4 border border-[#521F1F] bg-[#1C0C0C] space-y-3">
                          <p className="text-xs text-[#FCA5A5] font-semibold">
                            Not willing to take this booking? Provide a brief reason to cancel it.
                          </p>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={cancelReason}
                              onChange={(e) => setCancelReason(e.target.value)}
                              placeholder="Reason (e.g., Parts unavailable, Distance/Schedule conflict)"
                              className="flex-1 bg-[#0B0B0B] border border-[#442222] px-3 py-2 text-xs text-white outline-none focus:border-[#F87171]"
                            />
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => void handleMechanicCancel(b)}
                              className="px-4 py-2 bg-[#EF4444] hover:bg-[#DC2626] disabled:opacity-60 text-white text-xs font-bold uppercase cursor-pointer whitespace-nowrap shrink-0"
                            >
                              Confirm Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => setCancelTargetId(null)}
                              className="px-3 py-2 border border-[#363D4A] text-xs text-[#D1D6E0] cursor-pointer whitespace-nowrap shrink-0"
                            >
                              Keep
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#22262E] text-xs">
                        <div className="space-y-1">
                          <span className="font-mono-tech text-[10px] text-[#7C8594] uppercase block">
                            CUSTOMER DETAILS
                          </span>
                          <p className="text-white font-semibold">{b.customer_name}</p>
                          <a
                            href={`tel:${b.phone.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1.5 text-[#E5B85B] hover:underline font-mono-tech"
                          >
                            <Phone size={12} />
                            <span>{b.phone}</span>
                          </a>
                        </div>

                        <div className="space-y-1">
                          <span className="font-mono-tech text-[10px] text-[#7C8594] uppercase block">
                            LOCATION &amp; ZONE
                          </span>
                          <p className="text-[#D1D6E0] flex items-start gap-1.5">
                            <MapPin size={13} className="text-[#F5A623] shrink-0 mt-0.5" />
                            <span>{b.address}</span>
                          </p>
                          <span className="font-mono-tech text-[10px] text-[#E5B85B] block">
                            Zone: {b.allocated_zone || detectZoneFromAddress(b.address)}
                          </span>
                        </div>
                      </div>

                      {b.problem_description && (
                        <div className="p-3 bg-[#101216] border border-[#22262E] text-xs text-[#D1D6E0]">
                          <span className="font-mono-tech text-[10px] text-[#8E96A4] uppercase block mb-1">
                            REPORTED ISSUE
                          </span>
                          {b.problem_description}
                        </div>
                      )}
                    </div>

                    {/* Customer Estimation Manager (STRICTLY ADD / REMOVE FIXED-PRICE CATALOG ITEMS) */}
                    <div className="p-5 border border-[#262B34] bg-[#14161A] space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono-tech text-[10px] text-[#E5B85B] uppercase tracking-wider block">
                            CUSTOMER ESTIMATION · ADD OR REMOVE ONLY
                          </span>
                          <h4 className="font-display text-xl font-semibold text-white mt-0.5 tabular-nums">
                            Current Estimate ({(b.cost_items || []).length} items · {formatINR(estTotal + estGst)} incl. GST)
                          </h4>
                        </div>
                        <span className="px-2.5 py-1 bg-[#1B160B] border border-[#3E2C0E] text-[#FACC15] font-mono-tech text-[10px] inline-flex items-center gap-1.5">
                          <Lock size={11} />
                          <span>Catalog &amp; Prices Read-Only</span>
                        </span>
                      </div>

                      {/* Current Line Items with Remove Button */}
                      <div className="border border-[#262B34] bg-[#101216] divide-y divide-[#21252E]">
                        {(b.cost_items || []).length === 0 ? (
                          <div className="p-4 text-xs text-[#7C8594] text-center">
                            No estimation items yet. Add services or spare parts from the locked
                            catalog below.
                          </div>
                        ) : (
                          (b.cost_items || []).map((item, idx) => (
                            <div
                              key={`${item.id}-${idx}`}
                              className="p-3 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`px-1.5 py-0.5 text-[9px] font-mono-tech uppercase font-bold shrink-0 ${
                                    item.kind === 'Parts'
                                      ? 'bg-[#1F180A] text-[#FFB366] border border-[#3E280C]'
                                      : 'bg-[#101E1A] text-[#5EEAD4] border border-[#1C3E33]'
                                  }`}
                                >
                                  {item.kind}
                                </span>
                                <span className="text-white truncate">{item.label}</span>
                              </div>

                              <div className="flex items-center gap-3 shrink-0">
                                <strong className="font-mono-tech text-white tabular-nums">
                                  {formatINR(item.amount)}
                                </strong>
                                <button
                                  type="button"
                                  disabled={actionBusy}
                                  onClick={() => void handleRemoveEstimationItem(b, idx)}
                                  className="px-2 py-1 border border-[#3A2020] bg-[#1A0D0D] hover:bg-[#2E1313] disabled:opacity-60 text-[#F87171] text-[10px] font-mono-tech uppercase inline-flex items-center gap-1 cursor-pointer"
                                  title="Remove from estimation"
                                >
                                  <Trash2 size={11} />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Read-Only Fixed-Price Catalog Picker */}
                      <div className="space-y-3 pt-2 border-t border-[#22262E]">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="inline-flex border border-[#2D323D] bg-[#101216] p-0.5">
                            <button
                              type="button"
                              onClick={() => setCatalogPickerTab('Services')}
                              className={`px-3 py-1.5 text-xs font-mono-tech uppercase cursor-pointer whitespace-nowrap shrink-0 ${
                                catalogPickerTab === 'Services'
                                  ? 'bg-[#E5B85B] text-black font-bold'
                                  : 'text-[#8E96A4] hover:text-white'
                              }`}
                            >
                              Services ({filteredCatalogServices.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => setCatalogPickerTab('Parts')}
                              className={`px-3 py-1.5 text-xs font-mono-tech uppercase cursor-pointer whitespace-nowrap shrink-0 ${
                                catalogPickerTab === 'Parts'
                                  ? 'bg-[#F5A623] text-black font-bold'
                                  : 'text-[#8E96A4] hover:text-white'
                              }`}
                            >
                              Spare Parts ({filteredCatalogParts.length})
                            </button>
                          </div>

                          <div className="relative">
                            <Search
                              size={13}
                              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#666666]"
                            />
                            <input
                              type="text"
                              value={catalogSearch}
                              onChange={(e) => setCatalogSearch(e.target.value)}
                              placeholder={`Filter ${catalogPickerTab.toLowerCase()}...`}
                              className="w-full sm:w-56 bg-[#0B0C0E] border border-[#2D323D] pl-8 pr-3 py-1.5 text-xs text-white outline-none focus:border-[#E5B85B]"
                            />
                          </div>
                        </div>

                        <div className="max-h-72 overflow-y-auto border border-[#252932] bg-[#0B0B0B] divide-y divide-[#1E222A]">
                          {catalogPickerTab === 'Services'
                            ? filteredCatalogServices.map((srv) => {
                                const price = getServicePriceForPath(srv, segment);
                                return (
                                  <div
                                    key={srv.id}
                                    className="p-3 flex items-center justify-between gap-3 hover:bg-[#14161A]"
                                  >
                                    <div className="min-w-0">
                                      <strong className="block text-xs text-white truncate">
                                        {srv.name}
                                      </strong>
                                      <span className="block text-[10px] font-mono-tech text-[#7C8594]">
                                        {srv.category} · {srv.laborHours}h · Fixed Admin Rate
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                      <span className="font-mono-tech text-xs text-[#E5B85B] tabular-nums">
                                        {formatINR(price)}
                                      </span>
                                      <button
                                        type="button"
                                        disabled={actionBusy}
                                        onClick={() =>
                                          void handleAddFixedCatalogItem(b, srv.name, price, 'Service')
                                        }
                                        className="px-2.5 py-1 bg-[#18260E] hover:bg-[#E5B85B] disabled:opacity-60 border border-[#304D1A] text-[#E5B85B] hover:text-black text-[10px] font-mono-tech uppercase font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                      >
                                        <Plus size={11} />
                                        <span>Add</span>
                                      </button>
                                    </div>
                                  </div>
                                );
                              })
                            : filteredCatalogParts.map((prt) => {
                                const price = getPartPriceForPath(prt, segment);
                                return (
                                  <div
                                    key={prt.id}
                                    className="p-3 flex items-center justify-between gap-3 hover:bg-[#14161A]"
                                  >
                                    <div className="min-w-0">
                                      <strong className="block text-xs text-white truncate">
                                        {prt.name}
                                      </strong>
                                      <span className="block text-[10px] font-mono-tech text-[#7C8594]">
                                        {prt.category} · {prt.partNumberPattern} · Fixed Admin Price
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                      <span className="font-mono-tech text-xs text-[#F5A623] tabular-nums">
                                        {formatINR(price)}
                                      </span>
                                      <button
                                        type="button"
                                        disabled={actionBusy}
                                        onClick={() =>
                                          void handleAddFixedCatalogItem(
                                            b,
                                            `${prt.name} [${prt.partNumberPattern}]`,
                                            price,
                                            'Parts'
                                          )
                                        }
                                        className="px-2.5 py-1 bg-[#26170A] hover:bg-[#F5A623] disabled:opacity-60 border border-[#4A2B0E] text-[#F5A623] hover:text-black text-[10px] font-mono-tech uppercase font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                      >
                                        <Plus size={11} />
                                        <span>Add</span>
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()
            )}
          </div>
        </div>
      )}

      {/* TYPE 2 DELIVERY AGENT — ASSIGNED DELIVERIES */}
      {activeTab === 'assigned' && !isMechanic && (
        <div className="p-6 sm:p-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="font-mono-tech text-[10px] text-[#F5A623] uppercase tracking-wider block">
                SPARE PARTS DISPATCH · {agent.cityZone}
              </span>
              <h2 className="font-display text-2xl font-semibold text-white mt-1 tabular-nums">
                Pending Spare Parts Deliveries ({myPendingOrders.length})
              </h2>
            </div>
          </div>

          {myPendingOrders.length === 0 ? (
            <div className="p-10 border border-[#262B34] bg-[#14161A] text-center space-y-2">
              <Package size={26} className="mx-auto text-[#555555]" />
              <p className="text-sm text-white font-semibold">No pending spare parts deliveries</p>
              <p className="text-xs text-[#8E96A4]">
                You are online in <strong className="text-[#F5A623]">{agent.cityZone}</strong>.
                Orders allocated to you from the Admin Portal will show up here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {myPendingOrders.map((order) => (
                <div
                  key={order.id}
                  className="border border-[#262B34] bg-[#14161A] p-5 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="font-mono-tech text-xs text-[#F5A623] font-bold block">
                          {order.id} · {order.trackingNumber}
                        </span>
                        <h3 className="text-base font-bold text-white mt-1">
                          {order.customer_name}
                        </h3>
                        <a
                          href={`tel:${order.phone.replace(/\s+/g, '')}`}
                          className="inline-flex items-center gap-1.5 text-xs text-[#E5B85B] font-mono-tech mt-0.5 hover:underline"
                        >
                          <Phone size={12} />
                          <span>{order.phone}</span>
                        </a>
                      </div>
                      <span className="px-2.5 py-1 bg-[#1F190E] border border-[#F5A623]/40 text-[#F5A623] font-mono-tech text-[10px] uppercase font-bold">
                        {order.status}
                      </span>
                    </div>

                    <div className="p-3 bg-[#101216] border border-[#22262E] text-xs space-y-1">
                      <span className="font-mono-tech text-[10px] text-[#8E96A4] uppercase block">
                        DELIVERY ADDRESS ({order.delivery_zone || detectZoneFromAddress(order.delivery_address)})
                      </span>
                      <p className="text-[#DDDDDD] flex items-start gap-1.5">
                        <MapPin size={13} className="text-[#F5A623] shrink-0 mt-0.5" />
                        <span>{order.delivery_address}</span>
                      </p>
                      <span className="text-[11px] font-mono-tech text-[#8E96A4] block pt-1">
                        ETA: <strong className="text-white">{order.estimatedDelivery}</strong> ·{' '}
                        Payment: <strong className="text-[#E5B85B]">{order.paymentStatus} · Cash on Delivery</strong>
                      </span>
                    </div>

                    <div className="border border-[#22262E] bg-[#0B0B0B] divide-y divide-[#1E222A]">
                      {order.items.map((item, idx) => (
                        <div
                          key={`${item.partId}-${idx}`}
                          className="px-3 py-2 flex items-center justify-between text-xs"
                        >
                          <span className="text-[#DDDDDD] truncate pr-2">
                            {item.quantity}x {item.name}
                          </span>
                          <span className="font-mono-tech text-[#B0B7C3] tabular-nums shrink-0">
                            {formatINR(item.totalPrice)}
                          </span>
                        </div>
                      ))}
                      <div className="px-3 py-2 flex items-center justify-between text-xs bg-[#15181E]">
                        <span className="font-mono-tech text-[#8E96A4] uppercase">Grand Total</span>
                        <strong className="font-mono-tech text-[#E5B85B] tabular-nums">
                          {formatINR(order.totalAmount)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Delivery Progress & OTP Handover */}
                  <div className="pt-4 border-t border-[#22262E] space-y-3">
                    {order.status !== 'Out for Delivery' ? (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleMarkOutForDelivery(order)}
                        className="w-full py-2.5 bg-[#F5A623] hover:bg-[#E09619] disabled:opacity-60 text-black font-bold text-xs uppercase tracking-wider cursor-pointer"
                      >
                        Start Delivery (Mark Out for Delivery)
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            maxLength={6}
                            value={otpInputs[order.id] || ''}
                            onChange={(e) =>
                              setOtpInputs((prev) => ({ ...prev, [order.id]: e.target.value }))
                            }
                            placeholder="Enter 4-digit Customer Handover OTP"
                            className="flex-1 bg-[#0B0C0E] border border-[#363D4A] px-3 py-2 text-xs text-white font-mono-tech outline-none focus:border-[#E5B85B]"
                          />
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => void handleCompleteDelivery(order)}
                            className="px-4 py-2 bg-[#E5B85B] hover:bg-[#93D12E] disabled:opacity-60 text-black font-bold text-xs uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Confirm Delivered
                          </button>
                        </div>
                        {otpError[order.id] && (
                          <p className="text-[11px] text-[#F87171] flex items-center gap-1.5">
                            <AlertCircle size={12} />
                            <span>{otpError[order.id]}</span>
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: READ-ONLY RECORDS (MECHANIC OR DELIVERY)                   */}
      {/* ================================================================= */}
      {activeTab === 'records' && (
        <div className="p-6 sm:p-10 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="font-mono-tech text-[10px] text-[#F5A623] uppercase tracking-wider block">
                STRICTLY READ-ONLY AGENT RECORD
              </span>
              <h2 className="font-display text-2xl font-semibold text-white mt-1">
                {isMechanic
                  ? 'My Bookings Record (Accepted · Cancelled · Completed)'
                  : 'My Delivery Record (Allocated · Pending · Delivered)'}
              </h2>
            </div>

            {isMechanic ? (
              <div className="inline-flex border border-[#2D323D] bg-[#181B21] p-0.5">
                {[
                  { id: 'ALL', label: `All (${myBookings.length})` },
                  {
                    id: 'ACCEPTED',
                    label: `Accepted (${
                      myBookings.filter(
                        (b) =>
                          b.status !== 'Cancelled' &&
                          b.status !== 'Completed' &&
                          (b.mechanic_accepted === true || b.status !== 'Requested')
                      ).length
                    })`,
                  },
                  {
                    id: 'CANCELLED',
                    label: `Cancelled (${myBookings.filter((b) => b.status === 'Cancelled').length})`,
                  },
                  {
                    id: 'COMPLETED',
                    label: `Completed (${myBookings.filter((b) => b.status === 'Completed').length})`,
                  },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMechanicRecordFilter(f.id as any)}
                    className={`px-3 py-1.5 text-xs font-mono-tech cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                      mechanicRecordFilter === f.id
                        ? 'bg-[#E5B85B] text-black font-bold'
                        : 'text-[#8E96A4] hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="inline-flex border border-[#2D323D] bg-[#181B21] p-0.5">
                {[
                  { id: 'ALL', label: `All Allocated (${myPartOrders.length})` },
                  {
                    id: 'PENDING',
                    label: `Pending (${myPartOrders.filter((o) => o.status !== 'Delivered').length})`,
                  },
                  {
                    id: 'DELIVERED',
                    label: `Delivered (${myPartOrders.filter((o) => o.status === 'Delivered').length})`,
                  },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDeliveryRecordFilter(f.id as any)}
                    className={`px-3 py-1.5 text-xs font-mono-tech cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                      deliveryRecordFilter === f.id
                        ? 'bg-[#F5A623] text-black font-bold'
                        : 'text-[#8E96A4] hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="p-3 border border-[#262B34] bg-[#14161A] text-[11px] font-mono-tech text-[#A1A7B3] flex items-center gap-2">
            <Lock size={13} className="text-[#F5A623] shrink-0" />
            <span>
              Records are read-only and scoped exclusively to {agent.name} ({agent.staffId}). No
              modifications are permitted in this view.
            </span>
          </div>

          {isMechanic ? (
            <div className="border border-[#262B34] bg-[#14161A] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#262B34] bg-[#101216] font-mono-tech text-[10px] uppercase text-[#8E96A4]">
                  <tr>
                    <th className="px-4 py-3">Booking ID</th>
                    <th className="px-4 py-3">Vehicle</th>
                    <th className="px-4 py-3">Customer &amp; Zone</th>
                    <th className="px-4 py-3">Date &amp; Scope</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Estimate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#21252E]">
                  {myFilteredMechanicRecords.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#7C8594]">
                        No bookings found in this category.
                      </td>
                    </tr>
                  ) : (
                    myFilteredMechanicRecords.map((b) => {
                      const total = (b.cost_items || []).reduce((s, i) => s + Number(i.amount), 0);
                      return (
                        <tr key={b.id} className="hover:bg-[#191C22]">
                          <td className="px-4 py-3 font-mono-tech text-[#F5A623] font-semibold">
                            {b.id}
                          </td>
                          <td className="px-4 py-3 text-white font-medium">{b.vehicle}</td>
                          <td className="px-4 py-3 text-[#D1D6E0]">
                            <div>{b.customer_name}</div>
                            <div className="text-[10px] font-mono-tech text-[#7C8594]">
                              {b.allocated_zone || detectZoneFromAddress(b.address)}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[#B0B7C3]">
                            <div>{b.preferred_date}</div>
                            <div className="text-[10px] text-[#7C8594]">{b.service_type}</div>
                          </td>
                          <td className="px-4 py-3">
                            <StatusIndicator status={b.status} />
                            {b.cancellation_reason && (
                              <span className="block text-[10px] text-[#F87171] mt-1">
                                Reason: {b.cancellation_reason}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-tech text-[#E5B85B] tabular-nums">
                            {formatINR(total)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="border border-[#262B34] bg-[#14161A] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#262B34] bg-[#101216] font-mono-tech text-[10px] uppercase text-[#8E96A4]">
                  <tr>
                    <th className="px-4 py-3">Order ID</th>
                    <th className="px-4 py-3">Customer &amp; Delivery Zone</th>
                    <th className="px-4 py-3">Items</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Order Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#21252E]">
                  {myFilteredDeliveryRecords.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[#7C8594]">
                        No spare parts delivery records in this category.
                      </td>
                    </tr>
                  ) : (
                    myFilteredDeliveryRecords.map((o) => (
                      <tr key={o.id} className="hover:bg-[#191C22]">
                        <td className="px-4 py-3 font-mono-tech text-[#F5A623] font-semibold">
                          <div>{o.id}</div>
                          <div className="text-[10px] text-[#7C8594]">{o.trackingNumber}</div>
                        </td>
                        <td className="px-4 py-3 text-[#D1D6E0]">
                          <div className="text-white font-medium">{o.customer_name}</div>
                          <div className="text-[10px] text-[#8E96A4]">
                            {o.delivery_zone || detectZoneFromAddress(o.delivery_address)} ·{' '}
                            {o.delivery_address}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[#B0B7C3] tabular-nums">
                          {o.items.length} part(s)
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 font-mono-tech text-[10px] uppercase border ${
                              o.status === 'Delivered'
                                ? 'bg-[#1A1710] text-[#E5B85B] border-[#47391E]'
                                : 'bg-[#1F190E] text-[#F5A623] border-[#4A2B0E]'
                            }`}
                          >
                            {o.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono-tech text-[#E5B85B] tabular-nums">
                          {formatINR(o.totalAmount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: MY PORTAL INFO (STRICTLY READ-ONLY)                        */}
      {/* ================================================================= */}
      {activeTab === 'profile' && (
        <div className="p-6 sm:p-10 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Agent Profile Card */}
            <div className="p-6 border border-[#262B34] bg-[#14161A] space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[10px] text-[#E5B85B] uppercase tracking-wider">
                  MY PORTAL PROFILE (READ-ONLY)
                </span>
                <Lock size={13} className="text-[#7C8594]" />
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-[#21252E]">
                  <span className="text-[#8E96A4]">Full Name</span>
                  <strong className="text-white">{agent.name}</strong>
                </div>
                <div className="flex justify-between py-1.5 border-b border-[#21252E]">
                  <span className="text-[#8E96A4]">Staff Badge ID</span>
                  <strong className="font-mono-tech text-[#E5B85B]">{agent.staffId}</strong>
                </div>
                <div className="flex justify-between py-1.5 border-b border-[#21252E]">
                  <span className="text-[#8E96A4]">Login ID</span>
                  <strong className="font-mono-tech text-white">{agent.loginId}</strong>
                </div>
                <div className="flex justify-between py-1.5 border-b border-[#21252E]">
                  <span className="text-[#8E96A4]">Classification</span>
                  <strong className="text-[#F5A623]">
                    {isMechanic ? 'Type 1 · Mechanic' : 'Type 2 · Delivery Agent'}
                  </strong>
                </div>
                {isMechanic && (
                  <div className="flex justify-between py-1.5 border-b border-[#21252E]">
                    <span className="text-[#8E96A4]">Vehicle Class</span>
                    <strong className="text-white">{agent.vehicleSpecialty || '4-Wheeler'}</strong>
                  </div>
                )}
                <div className="flex justify-between py-1.5 border-b border-[#21252E]">
                  <span className="text-[#8E96A4]">Allocated City Zone</span>
                  <strong className="text-[#E5B85B]">{agent.cityZone}</strong>
                </div>
                <div className="flex justify-between py-1.5 border-b border-[#21252E]">
                  <span className="text-[#8E96A4]">Unit / Bay</span>
                  <strong className="text-white">{agent.bayUnit}</strong>
                </div>
                <div className="flex justify-between py-1.5 border-b border-[#21252E]">
                  <span className="text-[#8E96A4]">Phone</span>
                  <strong className="font-mono-tech text-white">{agent.phone}</strong>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-[#8E96A4]">Per-Job Payout Rate</span>
                  <strong className="font-mono-tech text-[#E5B85B] tabular-nums">
                    {formatINR(agent.payoutRate)}
                  </strong>
                </div>
              </div>

              {isMechanic && agent.specializations.length > 0 && (
                <div className="pt-2 border-t border-[#22262E]">
                  <span className="font-mono-tech text-[10px] text-[#8E96A4] uppercase block mb-2">
                    SPECIALIST SKILLS
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {agent.specializations.map((sp) => (
                      <span
                        key={sp}
                        className="px-2 py-0.5 text-[10px] font-mono-tech bg-[#182210] border border-[#2D441A] text-[#E5B85B]"
                      >
                        {sp}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* My Attendance History (Read-Only) */}
            <div className="p-6 border border-[#262B34] bg-[#14161A] space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[10px] text-[#F5A623] uppercase tracking-wider">
                  MY ATTENDANCE LOG ({attendance.length})
                </span>
                <Clock size={14} className="text-[#F5A623]" />
              </div>

              <div className="space-y-2.5 max-h-80 overflow-y-auto">
                {attendance.length === 0 ? (
                  <p className="text-xs text-[#7C8594]">No attendance records logged yet.</p>
                ) : (
                  attendance.map((rec) => (
                    <div
                      key={rec.id}
                      className="p-3 border border-[#22262E] bg-[#0B0B0B] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <strong className="font-mono-tech text-white">{rec.date}</strong>
                        <span className="px-2 py-0.5 text-[10px] font-mono-tech uppercase bg-[#1A1710] text-[#E5B85B] border border-[#47391E]">
                          {rec.status}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono-tech text-[#8E96A4] tabular-nums">
                        In: {rec.checkInTime}
                        {rec.checkOutTime ? ` · Out: ${rec.checkOutTime}` : ' · Active shift'}
                      </div>
                      {rec.notes && <p className="text-[11px] text-[#7C8594]">{rec.notes}</p>}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* My Payout Ledger (Read-Only) */}
            <div className="p-6 border border-[#262B34] bg-[#14161A] space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[10px] text-[#E5B85B] uppercase tracking-wider">
                  MY PAYOUTS ({formatINR(totalPayoutsReceived)})
                </span>
                <CreditCard size={14} className="text-[#E5B85B]" />
              </div>

              <div className="space-y-2.5 max-h-80 overflow-y-auto">
                {payouts.length === 0 ? (
                  <p className="text-xs text-[#7C8594]">No payout settlements recorded yet.</p>
                ) : (
                  payouts.map((pay) => (
                    <div
                      key={pay.id}
                      className="p-3 border border-[#22262E] bg-[#0B0B0B] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <strong className="text-white">{pay.periodLabel}</strong>
                        <strong className="font-mono-tech text-[#E5B85B] tabular-nums">
                          {formatINR(pay.amount)}
                        </strong>
                      </div>
                      <div className="text-[11px] font-mono-tech text-[#8E96A4] tabular-nums">
                        {pay.jobsCount} job(s) · {pay.paymentMethod} · Ref: {pay.referenceId}
                      </div>
                      <div className="text-[10px] text-[#666666]">{pay.paidAt}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
