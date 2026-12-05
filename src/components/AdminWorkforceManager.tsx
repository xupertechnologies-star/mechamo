import React, { useState, useMemo } from 'react';
import {
  AlertCircle,
  Bike,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  KeyRound,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Truck,
  UserCheck,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { Booking, PartDeliveryOrder, formatINR } from '../data/seedData';
import {
  AgentAttendanceRecord,
  AgentPayoutRecord,
  AttendanceStatus,
  CITY_ZONES,
  FieldAgentRecord,
  FieldAgentType,
  MECHANIC_SPECIALIZATIONS,
  VehicleSpecialty,
  detectZoneFromAddress,
  evaluateDeliveryAgentMatch,
  evaluateMechanicMatch,
} from '../data/fieldAgents';
import { isTwoWheeler } from '../data/vehicleCatalog';
import {
  createFieldAgentApi,
  deleteFieldAgentApi,
  recordAttendanceApi,
  recordPayoutApi,
  updateFieldAgentApi,
} from '../lib/agentApi';

interface AdminWorkforceManagerProps {
  mode: 'allocation' | 'agents' | 'operations';
  agents: FieldAgentRecord[];
  attendance: AgentAttendanceRecord[];
  payouts: AgentPayoutRecord[];
  bookings: Booking[];
  partOrders: PartDeliveryOrder[];
  onRefreshWorkforce: () => Promise<void>;
  onAllocateBooking: (bookingId: string, agent: FieldAgentRecord, zone: string) => void;
  onAllocatePartOrder: (orderId: string, agent: FieldAgentRecord, zone: string) => void;
}

export function AdminWorkforceManager({
  mode,
  agents,
  attendance,
  payouts,
  bookings,
  partOrders,
  onRefreshWorkforce,
  onAllocateBooking,
  onAllocatePartOrder,
}: AdminWorkforceManagerProps) {
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // ---- Allocation State ----
  const [allocationTab, setAllocationTab] = useState<'mechanics' | 'delivery'>('mechanics');
  const [selectedAllocBookingId, setSelectedAllocBookingId] = useState<string>('');
  const [selectedAllocOrderId, setSelectedAllocOrderId] = useState<string>('');

  // ---- Agent Directory & Create Form State ----
  const [agentFilter, setAgentFilter] = useState<'all' | 'mechanic' | 'delivery'>('all');
  const [agentSearch, setAgentSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newAgentForm, setNewAgentForm] = useState({
    name: '',
    agentType: 'mechanic' as FieldAgentType,
    vehicleSpecialty: '4-Wheeler' as VehicleSpecialty,
    specializations: ['Periodic & Major Service'] as string[],
    cityZone: CITY_ZONES[0],
    bayUnit: '',
    phone: '+91 ',
    payoutRate: 550,
    loginId: '',
    password: '',
  });

  // Password reset modal state
  const [resetTarget, setResetTarget] = useState<FieldAgentRecord | null>(null);
  const [resetLoginId, setResetLoginId] = useState('');
  const [resetPassword, setResetPassword] = useState('');

  // ---- Operations Sub-tab State ----
  const [opsTab, setOpsTab] = useState<'status' | 'attendance' | 'payments'>('status');
  const [selectedRecordAgentId, setSelectedRecordAgentId] = useState<string>('');
  const [attForm, setAttForm] = useState({
    agentId: '',
    date: new Date().toISOString().slice(0, 10),
    status: 'Present' as AttendanceStatus,
    checkInTime: '09:00 AM',
    checkOutTime: '',
    notes: '',
  });
  const [payoutForm, setPayoutForm] = useState({
    agentId: '',
    amount: '',
    jobsCount: '1',
    periodLabel: `Settlement · ${new Date().toISOString().slice(0, 10)}`,
    paymentMethod: 'UPI' as 'UPI' | 'Bank Transfer' | 'Cash',
    referenceId: '',
    notes: '',
  });

  const mechanics = useMemo(() => agents.filter((a) => a.agentType === 'mechanic'), [agents]);
  const deliveryAgents = useMemo(() => agents.filter((a) => a.agentType === 'delivery'), [agents]);
  const loggedInMechanics = useMemo(() => mechanics.filter((a) => a.isLoggedIn && a.active), [mechanics]);
  const loggedInDelivery = useMemo(() => deliveryAgents.filter((a) => a.isLoggedIn && a.active), [deliveryAgents]);

  const notify = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4500);
  };

  // =========================================================================
  // AGENT CREATION, PASSWORD RESET & REMOVAL HANDLERS
  // =========================================================================
  const toggleSpecialization = (spec: string) => {
    setNewAgentForm((prev) => ({
      ...prev,
      specializations: prev.specializations.includes(spec)
        ? prev.specializations.filter((s) => s !== spec)
        : [...prev.specializations, spec],
    }));
  };

  const handleCreateAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAgentForm.name.trim() || !newAgentForm.loginId.trim() || !newAgentForm.password.trim()) {
      notify('error', 'Enter agent name, Login ID, and Password.');
      return;
    }

    setBusy(true);
    try {
      const res = await createFieldAgentApi({
        name: newAgentForm.name.trim(),
        loginId: newAgentForm.loginId.trim(),
        password: newAgentForm.password.trim(),
        agentType: newAgentForm.agentType,
        vehicleSpecialty:
          newAgentForm.agentType === 'mechanic' ? newAgentForm.vehicleSpecialty : undefined,
        specializations:
          newAgentForm.agentType === 'mechanic'
            ? newAgentForm.specializations
            : ['OEM Spare Parts Express Delivery'],
        cityZone: newAgentForm.cityZone,
        bayUnit:
          newAgentForm.bayUnit.trim() ||
          (newAgentForm.agentType === 'mechanic'
            ? `Mobile Bay · ${newAgentForm.cityZone.split('&')[0].trim()}`
            : `Parts Cargo · ${newAgentForm.cityZone.split('&')[0].trim()}`),
        phone: newAgentForm.phone.trim(),
        payoutRate: Number(newAgentForm.payoutRate) || (newAgentForm.agentType === 'mechanic' ? 500 : 180),
      });
      await onRefreshWorkforce();
      setShowAddForm(false);
      setNewAgentForm({
        name: '',
        agentType: 'mechanic',
        vehicleSpecialty: '4-Wheeler',
        specializations: ['Periodic & Major Service'],
        cityZone: CITY_ZONES[0],
        bayUnit: '',
        phone: '+91 ',
        payoutRate: 550,
        loginId: '',
        password: '',
      });
      notify(
        'success',
        `Added ${res.agent.name} (${res.agent.agentType === 'mechanic' ? 'Type 1 Mechanic' : 'Type 2 Delivery'}). Login ID: ${res.agent.loginId}`
      );
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to create field agent.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || !resetPassword.trim()) {
      notify('error', 'Enter a new password (min 4 characters).');
      return;
    }
    setBusy(true);
    try {
      await updateFieldAgentApi(resetTarget.id, {
        loginId: resetLoginId.trim() || resetTarget.loginId,
        password: resetPassword.trim(),
      });
      await onRefreshWorkforce();
      notify('success', `Credentials updated for ${resetTarget.name} (Login ID: ${resetLoginId.trim() || resetTarget.loginId}).`);
      setResetTarget(null);
      setResetPassword('');
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Could not update credentials.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveAgent = async (agent: FieldAgentRecord) => {
    setBusy(true);
    try {
      await deleteFieldAgentApi(agent.id);
      await onRefreshWorkforce();
      notify('success', `Removed ${agent.name} and revoked their Field Agent App access.`);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Could not remove field agent.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (agent: FieldAgentRecord) => {
    setBusy(true);
    try {
      await updateFieldAgentApi(agent.id, { active: !agent.active });
      await onRefreshWorkforce();
      notify('success', `${agent.name} marked ${!agent.active ? 'Active' : 'Suspended'}.`);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Could not update agent status.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = attForm.agentId || agents[0]?.id;
    if (!targetId) return;
    setBusy(true);
    try {
      await recordAttendanceApi({
        agentId: targetId,
        date: attForm.date,
        status: attForm.status,
        checkInTime: attForm.checkInTime,
        checkOutTime: attForm.checkOutTime || undefined,
        notes: attForm.notes || undefined,
      });
      await onRefreshWorkforce();
      setAttForm((prev) => ({ ...prev, notes: '' }));
      notify('success', 'Attendance record saved.');
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to save attendance.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = payoutForm.agentId || agents[0]?.id;
    const amountNum = Number(payoutForm.amount);
    if (!targetId || !amountNum || amountNum <= 0) {
      notify('error', 'Select an agent and enter a valid payout amount.');
      return;
    }
    setBusy(true);
    try {
      await recordPayoutApi({
        agentId: targetId,
        amount: amountNum,
        jobsCount: Number(payoutForm.jobsCount) || 0,
        periodLabel: payoutForm.periodLabel,
        paymentMethod: payoutForm.paymentMethod,
        referenceId: payoutForm.referenceId || undefined,
        notes: payoutForm.notes || undefined,
      });
      await onRefreshWorkforce();
      setPayoutForm((prev) => ({ ...prev, amount: '', referenceId: '', notes: '' }));
      notify('success', `Payout of ${formatINR(amountNum)} recorded.`);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to record payout.');
    } finally {
      setBusy(false);
    }
  };

  // =========================================================================
  // COMPUTED PER-AGENT METRICS (WORKLOAD, RECORDS, EARNINGS)
  // =========================================================================
  const agentStatsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        activeCount: number;
        acceptedCount: number;
        completedCount: number;
        cancelledCount: number;
        pendingDeliveryCount: number;
        deliveredCount: number;
        totalEarned: number;
        totalPaid: number;
        pendingBalance: number;
        agentBookings: Booking[];
        agentOrders: PartDeliveryOrder[];
      }
    >();

    for (const agent of agents) {
      const agentBookings = bookings.filter(
        (b) =>
          b.assigned_agent_id === agent.id ||
          b.assigned_agent.toLowerCase() === agent.name.toLowerCase()
      );
      const agentOrders = partOrders.filter(
        (o) =>
          o.assigned_agent_id === agent.id ||
          o.assigned_agent.toLowerCase() === agent.name.toLowerCase()
      );

      const completedBookings = agentBookings.filter((b) => b.status === 'Completed').length;
      const cancelledBookings = agentBookings.filter((b) => b.status === 'Cancelled').length;
      const acceptedBookings = agentBookings.filter(
        (b) =>
          b.status !== 'Cancelled' &&
          (b.mechanic_accepted || b.status === 'In progress' || b.status === 'Estimate shared' || b.status === 'Ready for delivery' || b.status === 'Completed')
      ).length;
      const activeBookings = agentBookings.filter(
        (b) => b.status !== 'Completed' && b.status !== 'Cancelled'
      ).length;

      const deliveredOrders = agentOrders.filter((o) => o.status === 'Delivered').length;
      const pendingOrders = agentOrders.filter((o) => o.status !== 'Delivered').length;

      const completedUnits = agent.agentType === 'mechanic' ? completedBookings : deliveredOrders;
      const totalEarned = completedUnits * agent.payoutRate;
      const totalPaid = payouts
        .filter((p) => p.agentId === agent.id && p.status === 'Paid')
        .reduce((sum, p) => sum + p.amount, 0);
      const pendingBalance = Math.max(0, totalEarned - totalPaid);

      map.set(agent.id, {
        activeCount: agent.agentType === 'mechanic' ? activeBookings : pendingOrders,
        acceptedCount: acceptedBookings,
        completedCount: completedBookings,
        cancelledCount: cancelledBookings,
        pendingDeliveryCount: pendingOrders,
        deliveredCount: deliveredOrders,
        totalEarned,
        totalPaid,
        pendingBalance,
        agentBookings,
        agentOrders,
      });
    }
    return map;
  }, [agents, bookings, partOrders, payouts]);

  const filteredAgents = useMemo(() => {
    const q = agentSearch.trim().toLowerCase();
    return agents.filter((a) => {
      if (agentFilter !== 'all' && a.agentType !== agentFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.loginId.toLowerCase().includes(q) ||
        a.staffId.toLowerCase().includes(q) ||
        a.cityZone.toLowerCase().includes(q) ||
        a.specializations.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [agents, agentFilter, agentSearch]);

  // =========================================================================
  // RENDER: MODE 1 — SMART JOB ALLOCATION DESK
  // =========================================================================
  if (mode === 'allocation') {
    const openBookings = bookings.filter((b) => b.status !== 'Completed' && b.status !== 'Cancelled');
    const activeBooking =
      openBookings.find((b) => b.id === selectedAllocBookingId) || openBookings[0] || null;
    const openOrders = partOrders.filter((o) => o.status !== 'Delivered');
    const activeOrder =
      openOrders.find((o) => o.id === selectedAllocOrderId) || openOrders[0] || null;

    const mechanicMatches = activeBooking
      ? mechanics
          .map((m) => evaluateMechanicMatch(m, activeBooking))
          .sort((a, b) => b.score - a.score)
      : [];

    const deliveryMatches = activeOrder
      ? deliveryAgents
          .map((d) => evaluateDeliveryAgentMatch(d, activeOrder))
          .sort((a, b) => b.score - a.score)
      : [];

    return (
      <div className="p-6 sm:p-8 space-y-6">
        {feedback && (
          <div
            className={`px-4 py-3 border text-xs flex items-center justify-between gap-3 ${
              feedback.type === 'success'
                ? 'bg-[#121D0B] border-[#2D4A1B] text-[#A3E635]'
                : 'bg-[#24120A] border-[#FF7A00]/60 text-[#FFB366]'
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Header & Sub-tabs */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#242424] pb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white">
              Smart Job Allocation Desk
            </h2>
            <p className="text-xs text-[#999999] mt-1">
              Allocate service jobs to logged-in Type 1 Mechanics by 2W/4W class, specialty &amp; city zone, and spare parts orders to logged-in Type 2 Delivery Agents by delivery zone.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex border border-[#2B2B2B] bg-[#141414] p-1">
              <button
                type="button"
                data-testid="alloc-tab-mechanics"
                onClick={() => setAllocationTab('mechanics')}
                className={`px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  allocationTab === 'mechanics'
                    ? 'bg-[#FF7A00] text-black font-bold'
                    : 'text-[#999999] hover:text-white'
                }`}
              >
                <Wrench size={13} />
                <span>Service Jobs → Mechanics ({loggedInMechanics.length} online)</span>
              </button>
              <button
                type="button"
                data-testid="alloc-tab-delivery"
                onClick={() => setAllocationTab('delivery')}
                className={`px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  allocationTab === 'delivery'
                    ? 'bg-[#A3E635] text-black font-bold'
                    : 'text-[#999999] hover:text-white'
                }`}
              >
                <Truck size={13} />
                <span>Parts Orders → Delivery ({loggedInDelivery.length} online)</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => void onRefreshWorkforce()}
              className="p-2 border border-[#2E2E2E] bg-[#141414] hover:border-[#FF7A00] text-[#CCCCCC] hover:text-white cursor-pointer"
              title="Refresh online status"
              aria-label="Refresh online status"
            >
              <RefreshCw size={14} />
            </button>
          </div>
        </div>

        {allocationTab === 'mechanics' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Open Vehicle Service Bookings */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between text-xs text-[#999999]">
                <span className="font-semibold text-white">Open Service Bookings ({openBookings.length})</span>
                <span className="font-mono-tech text-[11px]">Select job to allocate</span>
              </div>

              {openBookings.length === 0 ? (
                <div className="p-6 border border-[#262626] bg-[#111111] text-center text-xs text-[#888888]">
                  No open vehicle service bookings awaiting allocation.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {openBookings.map((b) => {
                    const is2W = b.vehicle_type ? b.vehicle_type === '2-Wheeler' : isTwoWheeler(b.vehicle);
                    const zone = b.allocated_zone || detectZoneFromAddress(b.address);
                    const selected = activeBooking?.id === b.id;

                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedAllocBookingId(b.id)}
                        className={`w-full text-left p-3.5 border transition-colors cursor-pointer space-y-2 ${
                          selected
                            ? 'bg-[#1A130B] border-[#FF7A00]'
                            : 'bg-[#111111] border-[#262626] hover:border-[#444444]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tech">
                          <span className="text-[#FF7A00] font-semibold">{b.id}</span>
                          <span className="text-[#CCCCCC]">{b.status}</span>
                        </div>
                        <div className="text-sm font-semibold text-white">{b.vehicle}</div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#999999]">
                          <span>{is2W ? '2-Wheeler' : '4-Wheeler'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{b.service_type}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#A3E635]">{zone}</span>
                        </div>
                        <div className="text-[11px] text-[#777777] pt-1 border-t border-[#222222] flex items-center justify-between">
                          <span>Assigned: <strong className="text-[#CCCCCC]">{b.assigned_agent || 'Unassigned'}</strong></span>
                          <span>{b.customer_name}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right: Eligible Logged-In Mechanics Ranked by Match */}
            <div className="lg:col-span-7 space-y-4">
              {!activeBooking ? (
                <div className="p-8 border border-[#262626] bg-[#111111] text-center text-xs text-[#888888]">
                  Select a booking on the left to match and allocate an online mechanic.
                </div>
              ) : (
                <div className="border border-[#262626] bg-[#111111] p-5 space-y-4">
                  <div className="border-b border-[#222222] pb-3.5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold text-white">
                        {activeBooking.vehicle}
                      </h3>
                      <span className="font-mono-tech text-xs text-[#FF7A00]">{activeBooking.id}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#AAAAAA]">
                      <span>
                        Class:{' '}
                        <strong className="text-white">
                          {(activeBooking.vehicle_type
                            ? activeBooking.vehicle_type === '2-Wheeler'
                            : isTwoWheeler(activeBooking.vehicle))
                            ? '2-Wheeler'
                            : '4-Wheeler'}
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        City Zone:{' '}
                        <strong className="text-[#A3E635]">
                          {activeBooking.allocated_zone || detectZoneFromAddress(activeBooking.address)}
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Scope: <strong className="text-white">{activeBooking.service_type}</strong></span>
                    </div>
                    <p className="text-xs text-[#888888] leading-relaxed">
                      Location: {activeBooking.address}
                    </p>
                  </div>

                  {loggedInMechanics.length === 0 && (
                    <div className="p-3.5 bg-[#24160A] border border-[#FF7A00]/50 text-xs text-[#FFB366] flex items-start gap-2.5">
                      <AlertCircle size={15} className="text-[#FF7A00] shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-white block">No Type 1 Mechanics currently logged in</strong>
                        <span>
                          Jobs can only be allocated to mechanics who are logged into the Field Agent App. Create or set a password for a mechanic in &ldquo;Agents &amp; Credentials&rdquo;, then sign in via the Field Agent App.
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {mechanicMatches.map((m) => {
                      const stats = agentStatsMap.get(m.agent.id);
                      const isAlreadyAssigned =
                        activeBooking.assigned_agent_id === m.agent.id ||
                        activeBooking.assigned_agent.toLowerCase() === m.agent.name.toLowerCase();
                      const detectedZone =
                        activeBooking.allocated_zone || detectZoneFromAddress(activeBooking.address);

                      return (
                        <div
                          key={m.agent.id}
                          className={`p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            m.eligible
                              ? 'border-[#2F4620] bg-[#12170F]'
                              : 'border-[#242424] bg-[#0D0D0D] opacity-75'
                          }`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                              <strong className="text-white font-semibold">{m.agent.name}</strong>
                              <span className="font-mono-tech text-[11px] text-[#888888]">
                                {m.agent.staffId}
                              </span>
                              <span aria-hidden="true" className="text-[#444444]">·</span>
                              <span
                                className={`font-mono-tech text-[11px] font-semibold ${
                                  m.agent.isLoggedIn ? 'text-[#A3E635]' : 'text-[#EF4444]'
                                }`}
                              >
                                {m.agent.isLoggedIn ? `Online (${m.agent.dutyStatus})` : 'Offline'}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#AAAAAA]">
                              <span>{m.agent.vehicleSpecialty} Mechanic</span>
                              <span aria-hidden="true">·</span>
                              <span>Zone: {m.agent.cityZone}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{stats?.activeCount || 0} active jobs</span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono-tech">
                              <span className={m.vehicleMatch ? 'text-[#A3E635]' : 'text-[#EF4444]'}>
                                {m.vehicleMatch ? '✓ Vehicle Match' : '✗ Wrong Vehicle Class'}
                              </span>
                              <span className={m.zoneMatch ? 'text-[#A3E635]' : 'text-[#888888]'}>
                                {m.zoneMatch ? '✓ Same City Zone' : '• Adjacent Zone'}
                              </span>
                              <span className={m.specialistMatch ? 'text-[#A3E635]' : 'text-[#888888]'}>
                                {m.specialistMatch ? `✓ Specialist: ${m.matchedSpecialty}` : '• Generalist'}
                              </span>
                            </div>

                            {m.blockReason && (
                              <p className="text-[11px] text-[#FFB366]">{m.blockReason}</p>
                            )}
                          </div>

                          <button
                            type="button"
                            data-testid={`allocate-mech-${m.agent.id}`}
                            disabled={!m.eligible}
                            onClick={() => {
                              onAllocateBooking(activeBooking.id, m.agent, detectedZone);
                              notify(
                                'success',
                                `Allocated ${activeBooking.id} to ${m.agent.name} (${m.agent.cityZone}).`
                              );
                            }}
                            className={`px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 min-h-[38px] transition-colors ${
                              isAlreadyAssigned
                                ? 'bg-[#1D2D13] border border-[#A3E635] text-[#A3E635] cursor-pointer'
                                : m.eligible
                                ? 'bg-[#FF7A00] hover:bg-[#E66E00] text-black cursor-pointer'
                                : 'bg-[#1A1A1A] border border-[#2C2C2C] text-[#666666] cursor-not-allowed'
                            }`}
                          >
                            {isAlreadyAssigned ? 'Assigned ✓' : 'Allocate Job'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ---------------- SPARE PARTS DELIVERY ALLOCATION ---------------- */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between text-xs text-[#999999]">
                <span className="font-semibold text-white">Pending Spare Parts Orders ({openOrders.length})</span>
                <span className="font-mono-tech text-[11px]">Select order to allocate</span>
              </div>

              {openOrders.length === 0 ? (
                <div className="p-6 border border-[#262626] bg-[#111111] text-center text-xs text-[#888888]">
                  All spare parts orders have been delivered.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {openOrders.map((ord) => {
                    const zone = ord.delivery_zone || detectZoneFromAddress(ord.delivery_address);
                    const selected = activeOrder?.id === ord.id;
                    return (
                      <button
                        key={ord.id}
                        type="button"
                        onClick={() => setSelectedAllocOrderId(ord.id)}
                        className={`w-full text-left p-3.5 border transition-colors cursor-pointer space-y-2 ${
                          selected
                            ? 'bg-[#141A0E] border-[#A3E635]'
                            : 'bg-[#111111] border-[#262626] hover:border-[#444444]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tech">
                          <span className="text-[#A3E635] font-semibold">{ord.id}</span>
                          <span className="text-[#FF7A00]">{ord.status}</span>
                        </div>
                        <div className="text-sm font-semibold text-white">
                          {ord.customer_name} · {formatINR(ord.totalAmount)}
                        </div>
                        <div className="text-[11px] text-[#999999] truncate">{ord.delivery_address}</div>
                        <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#222222] text-[#888888]">
                          <span className="text-[#A3E635]">Zone: {zone}</span>
                          <span>Agent: <strong className="text-white">{ord.assigned_agent}</strong></span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-7">
              {!activeOrder ? (
                <div className="p-8 border border-[#262626] bg-[#111111] text-center text-xs text-[#888888]">
                  Select a spare parts order on the left to allocate a Delivery Agent.
                </div>
              ) : (
                <div className="border border-[#262626] bg-[#111111] p-5 space-y-4">
                  <div className="border-b border-[#222222] pb-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold text-white">
                        {activeOrder.id} · {activeOrder.items.length} Spare Part(s)
                      </h3>
                      <span className="font-mono-tech text-xs text-[#A3E635] tabular-nums">
                        {formatINR(activeOrder.totalAmount)}
                      </span>
                    </div>
                    <p className="text-xs text-[#AAAAAA]">
                      Delivery Location: <strong className="text-white">{activeOrder.delivery_address}</strong>
                    </p>
                    <p className="text-xs text-[#888888]">
                      Matched City Zone:{' '}
                      <strong className="text-[#A3E635]">
                        {activeOrder.delivery_zone || detectZoneFromAddress(activeOrder.delivery_address)}
                      </strong>
                    </p>
                  </div>

                  {loggedInDelivery.length === 0 && (
                    <div className="p-3.5 bg-[#24160A] border border-[#FF7A00]/50 text-xs text-[#FFB366] flex items-start gap-2.5">
                      <AlertCircle size={15} className="text-[#FF7A00] shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-white block">No Type 2 Delivery Agents currently logged in</strong>
                        <span>
                          Delivery orders can only be allocated to logged-in Delivery Agents. Sign in as a Delivery Agent via the Field Agent App to enable live allocation.
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {deliveryMatches.map((m) => {
                      const stats = agentStatsMap.get(m.agent.id);
                      const isAlreadyAssigned = activeOrder.assigned_agent_id === m.agent.id;
                      const detectedZone =
                        activeOrder.delivery_zone || detectZoneFromAddress(activeOrder.delivery_address);

                      return (
                        <div
                          key={m.agent.id}
                          className={`p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            m.eligible
                              ? 'border-[#2F4620] bg-[#12170F]'
                              : 'border-[#242424] bg-[#0D0D0D] opacity-75'
                          }`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 text-xs">
                              <strong className="text-white font-semibold">{m.agent.name}</strong>
                              <span className="font-mono-tech text-[11px] text-[#888888]">{m.agent.staffId}</span>
                              <span aria-hidden="true" className="text-[#444444]">·</span>
                              <span
                                className={`font-mono-tech text-[11px] font-semibold ${
                                  m.agent.isLoggedIn ? 'text-[#A3E635]' : 'text-[#EF4444]'
                                }`}
                              >
                                {m.agent.isLoggedIn ? `Online (${m.agent.dutyStatus})` : 'Offline'}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#AAAAAA]">
                              Delivery Zone: <strong className="text-white">{m.agent.cityZone}</strong> · {m.agent.bayUnit} ·{' '}
                              <span className="tabular-nums">{stats?.pendingDeliveryCount || 0} pending</span>
                            </div>
                            <div className="text-[11px] font-mono-tech">
                              <span className={m.zoneMatch ? 'text-[#A3E635]' : 'text-[#888888]'}>
                                {m.zoneMatch ? '✓ Exact Delivery Location Match' : '• Cross-Zone Available'}
                              </span>
                            </div>
                            {m.blockReason && <p className="text-[11px] text-[#FFB366]">{m.blockReason}</p>}
                          </div>

                          <button
                            type="button"
                            data-testid={`allocate-delivery-${m.agent.id}`}
                            disabled={!m.eligible}
                            onClick={() => {
                              onAllocatePartOrder(activeOrder.id, m.agent, detectedZone);
                              notify(
                                'success',
                                `Allocated spare parts order ${activeOrder.id} to ${m.agent.name} (${m.agent.cityZone}).`
                              );
                            }}
                            className={`px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 min-h-[38px] ${
                              isAlreadyAssigned
                                ? 'bg-[#1D2D13] border border-[#A3E635] text-[#A3E635] cursor-pointer'
                                : m.eligible
                                ? 'bg-[#A3E635] hover:bg-[#93D425] text-black cursor-pointer'
                                : 'bg-[#1A1A1A] border border-[#2C2C2C] text-[#666666] cursor-not-allowed'
                            }`}
                          >
                            {isAlreadyAssigned ? 'Allocated ✓' : 'Allocate Delivery'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // RENDER: MODE 2 — AGENT MANAGEMENT & CREDENTIALS (ADD / REMOVE / PASSWORD)
  // =========================================================================
  if (mode === 'agents') {
    return (
      <div className="p-6 sm:p-8 space-y-6">
        {feedback && (
          <div
            className={`px-4 py-3 border text-xs flex items-center justify-between gap-3 ${
              feedback.type === 'success'
                ? 'bg-[#121D0B] border-[#2D4A1B] text-[#A3E635]'
                : 'bg-[#24120A] border-[#FF7A00]/60 text-[#FFB366]'
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Header & Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#242424] pb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white">
              Field Agents &amp; Login Credentials
            </h2>
            <p className="text-xs text-[#999999] mt-1">
              Add or remove Type 1 Mechanics (2W/4W specialists) and Type 2 Delivery Agents, assign city zones, and set their Field Agent App Login ID and Password.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              data-testid="admin-add-agent-btn"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="px-4 py-2.5 bg-[#FF7A00] hover:bg-[#E66E00] text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap min-h-[40px]"
            >
              <UserPlus size={15} />
              <span>{showAddForm ? 'Close Form' : 'Add Field Agent'}</span>
            </button>
          </div>
        </div>

        {/* Add Field Agent Form */}
        {showAddForm && (
          <form
            onSubmit={handleCreateAgent}
            data-testid="add-field-agent-form"
            className="border border-[#FF7A00]/50 bg-[#14110D] p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#2A221A] pb-3">
              <h3 className="font-display text-lg font-semibold text-white">
                Register New Field Agent
              </h3>
              <span className="text-[11px] font-mono-tech text-[#A3E635]">
                Passwords hashed server-side
              </span>
            </div>

            {/* Classification Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() =>
                  setNewAgentForm((prev) => ({ ...prev, agentType: 'mechanic', payoutRate: 550 }))
                }
                className={`p-3.5 border text-left cursor-pointer transition-colors ${
                  newAgentForm.agentType === 'mechanic'
                    ? 'bg-[#24160A] border-[#FF7A00] text-white'
                    : 'bg-[#121212] border-[#2B2B2B] text-[#888888] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Wrench size={14} className="text-[#FF7A00]" />
                  <span>Type 1 — Mechanic</span>
                </div>
                <p className="text-[11px] text-[#999999] mt-1">
                  Assigned vehicle jobs (2W/4W), add/remove customer estimations only, view own records.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  setNewAgentForm((prev) => ({ ...prev, agentType: 'delivery', payoutRate: 180 }))
                }
                className={`p-3.5 border text-left cursor-pointer transition-colors ${
                  newAgentForm.agentType === 'delivery'
                    ? 'bg-[#141F0C] border-[#A3E635] text-white'
                    : 'bg-[#121212] border-[#2B2B2B] text-[#888888] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Truck size={14} className="text-[#A3E635]" />
                  <span>Type 2 — Delivery Agent</span>
                </div>
                <p className="text-[11px] text-[#999999] mt-1">
                  Delivers spare parts bookings by city location, views allocated, pending &amp; delivered records.
                </p>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <label className="space-y-1.5">
                <span className="block text-[#AAAAAA]">Full Name *</span>
                <input
                  required
                  value={newAgentForm.name}
                  onChange={(e) => setNewAgentForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Suresh Gowda"
                  className="w-full bg-[#101010] border border-[#2F2F2F] focus:border-[#FF7A00] text-white px-3 py-2.5 outline-none"
                />
              </label>

              <label className="space-y-1.5">
                <span className="block text-[#AAAAAA]">Phone Number *</span>
                <input
                  required
                  value={newAgentForm.phone}
                  onChange={(e) => setNewAgentForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="+91 98800 11223"
                  className="w-full bg-[#101010] border border-[#2F2F2F] focus:border-[#FF7A00] text-white px-3 py-2.5 font-mono-tech outline-none"
                />
              </label>

              <label className="space-y-1.5">
                <span className="block text-[#AAAAAA]">Allocated City Zone *</span>
                <select
                  value={newAgentForm.cityZone}
                  onChange={(e) => setNewAgentForm((p) => ({ ...p, cityZone: e.target.value }))}
                  className="w-full bg-[#101010] border border-[#2F2F2F] focus:border-[#FF7A00] text-white px-3 py-2.5 outline-none cursor-pointer"
                >
                  {CITY_ZONES.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="block text-[#AAAAAA]">Field Agent Login ID *</span>
                <input
                  required
                  data-testid="new-agent-login-id"
                  value={newAgentForm.loginId}
                  onChange={(e) => setNewAgentForm((p) => ({ ...p, loginId: e.target.value }))}
                  placeholder={newAgentForm.agentType === 'mechanic' ? 'e.g. suresh.mech' : 'e.g. ravi.del'}
                  className="w-full bg-[#101010] border border-[#2F2F2F] focus:border-[#FF7A00] text-white px-3 py-2.5 font-mono-tech outline-none"
                />
              </label>

              <label className="space-y-1.5">
                <span className="block text-[#AAAAAA]">Initial Password *</span>
                <input
                  required
                  type="password"
                  data-testid="new-agent-password"
                  value={newAgentForm.password}
                  onChange={(e) => setNewAgentForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder="Min 4 characters"
                  className="w-full bg-[#101010] border border-[#2F2F2F] focus:border-[#FF7A00] text-white px-3 py-2.5 font-mono-tech outline-none"
                />
              </label>

              <label className="space-y-1.5">
                <span className="block text-[#AAAAAA]">
                  Payout Rate ({newAgentForm.agentType === 'mechanic' ? '₹ / Service Job' : '₹ / Delivery'})
                </span>
                <input
                  type="number"
                  min={50}
                  value={newAgentForm.payoutRate}
                  onChange={(e) => setNewAgentForm((p) => ({ ...p, payoutRate: Number(e.target.value) }))}
                  className="w-full bg-[#101010] border border-[#2F2F2F] focus:border-[#FF7A00] text-white px-3 py-2.5 font-mono-tech tabular-nums outline-none"
                />
              </label>

              <label className="space-y-1.5">
                <span className="block text-[#AAAAAA]">Mobile Bay / Delivery Vehicle</span>
                <input
                  value={newAgentForm.bayUnit}
                  onChange={(e) => setNewAgentForm((p) => ({ ...p, bayUnit: e.target.value }))}
                  placeholder={newAgentForm.agentType === 'mechanic' ? 'Van Unit 08 · HSR' : 'Cargo EV-05 · Indiranagar'}
                  className="w-full bg-[#101010] border border-[#2F2F2F] focus:border-[#FF7A00] text-white px-3 py-2.5 outline-none"
                />
              </label>

              {newAgentForm.agentType === 'mechanic' && (
                <label className="space-y-1.5">
                  <span className="block text-[#AAAAAA]">Vehicle Classification *</span>
                  <select
                    value={newAgentForm.vehicleSpecialty}
                    onChange={(e) =>
                      setNewAgentForm((p) => ({
                        ...p,
                        vehicleSpecialty: e.target.value as VehicleSpecialty,
                      }))
                    }
                    className="w-full bg-[#101010] border border-[#2F2F2F] focus:border-[#FF7A00] text-white px-3 py-2.5 outline-none cursor-pointer"
                  >
                    <option value="2-Wheeler">2-Wheeler Mechanic</option>
                    <option value="4-Wheeler">4-Wheeler Mechanic</option>
                    <option value="Both">Both (2-Wheeler &amp; 4-Wheeler)</option>
                  </select>
                </label>
              )}
            </div>

            {newAgentForm.agentType === 'mechanic' && (
              <div className="space-y-2">
                <span className="block text-xs text-[#AAAAAA]">Mechanic Specializations:</span>
                <div className="flex flex-wrap gap-2">
                  {MECHANIC_SPECIALIZATIONS.map((spec) => {
                    const active = newAgentForm.specializations.includes(spec);
                    return (
                      <button
                        key={spec}
                        type="button"
                        onClick={() => toggleSpecialization(spec)}
                        className={`px-3 py-1.5 text-xs border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#24160A] border-[#FF7A00] text-[#FF7A00] font-semibold'
                            : 'bg-[#121212] border-[#2B2B2B] text-[#888888] hover:text-white'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {spec}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-[#2A221A] flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 border border-[#333333] text-xs text-[#AAAAAA] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                data-testid="submit-new-agent-btn"
                className="px-5 py-2 bg-[#FF7A00] hover:bg-[#E66E00] disabled:opacity-50 text-black text-xs font-bold cursor-pointer"
              >
                {busy ? 'Creating...' : 'Create Agent & Set Login'}
              </button>
            </div>
          </form>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex border border-[#2B2B2B] bg-[#141414] p-1">
            {[
              { key: 'all' as const, label: `All Agents (${agents.length})` },
              { key: 'mechanic' as const, label: `Type 1 · Mechanics (${mechanics.length})` },
              { key: 'delivery' as const, label: `Type 2 · Delivery (${deliveryAgents.length})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setAgentFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  agentFilter === tab.key
                    ? 'bg-[#262626] text-white'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#666666]" />
            <input
              value={agentSearch}
              onChange={(e) => setAgentSearch(e.target.value)}
              placeholder="Search name, Login ID, zone..."
              className="pl-8 pr-3 py-2 bg-[#111111] border border-[#2B2B2B] focus:border-[#FF7A00] text-xs text-white outline-none w-60"
            />
          </div>
        </div>

        {/* Agent Directory Table */}
        <div className="border border-[#262626] bg-[#111111] overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#242424] bg-[#0D0D0D] text-[11px] font-mono-tech text-[#888888]">
                <th className="py-3 px-4">Agent &amp; Login ID</th>
                <th className="py-3 px-4">Classification</th>
                <th className="py-3 px-4">City Zone &amp; Unit</th>
                <th className="py-3 px-4">Status &amp; Credentials</th>
                <th className="py-3 px-4 text-right">Payout Rate</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202020]">
              {filteredAgents.map((agent) => (
                <tr key={agent.id} className="hover:bg-[#161616] transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-white">{agent.name}</div>
                    <div className="font-mono-tech text-[11px] text-[#999999] mt-0.5">
                      Login: <strong className="text-[#FF7A00]">{agent.loginId}</strong> · {agent.staffId}
                    </div>
                    <div className="text-[11px] text-[#777777]">{agent.phone}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-white">
                      {agent.agentType === 'mechanic'
                        ? `Type 1 · ${agent.vehicleSpecialty} Mechanic`
                        : 'Type 2 · Delivery Agent'}
                    </div>
                    {agent.specializations.length > 0 && (
                      <div className="text-[11px] text-[#888888] mt-0.5 max-w-[230px]">
                        {agent.specializations.join(' · ')}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="text-[#E5E5E5]">{agent.cityZone}</div>
                    <div className="text-[11px] text-[#777777] mt-0.5">{agent.bayUnit}</div>
                  </td>
                  <td className="py-3.5 px-4 font-mono-tech text-[11px] space-y-0.5">
                    <div className={agent.isLoggedIn ? 'text-[#A3E635] font-semibold' : 'text-[#888888]'}>
                      {agent.isLoggedIn ? `Logged In (${agent.dutyStatus})` : 'Offline'}
                    </div>
                    <div className={agent.hasPassword ? 'text-[#CCCCCC]' : 'text-[#FF7A00]'}>
                      {agent.hasPassword ? 'Password Configured' : 'Set Password Required'}
                    </div>
                    {!agent.active && <div className="text-[#EF4444]">Suspended</div>}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-tech tabular-nums text-white">
                    {formatINR(agent.payoutRate)}
                    <span className="block text-[10px] text-[#777777]">
                      {agent.agentType === 'mechanic' ? 'per job' : 'per delivery'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setResetTarget(agent);
                          setResetLoginId(agent.loginId);
                          setResetPassword('');
                        }}
                        className="px-2.5 py-1.5 border border-[#333333] hover:border-[#FF7A00] bg-[#181818] text-white text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        title="Set or reset Login ID and Password"
                      >
                        <KeyRound size={12} className="text-[#FF7A00]" />
                        <span>{agent.hasPassword ? 'Reset Login' : 'Set Password'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(agent)}
                        className="px-2.5 py-1.5 border border-[#333333] hover:border-white bg-[#181818] text-[11px] text-[#CCCCCC] cursor-pointer whitespace-nowrap"
                      >
                        {agent.active ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemoveAgent(agent)}
                        className="p-1.5 border border-[#3A1E1E] hover:border-[#EF4444] bg-[#1B1010] text-[#EF4444] cursor-pointer"
                        title={`Remove ${agent.name}`}
                        aria-label={`Remove ${agent.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Set / Reset Credentials Modal */}
        {resetTarget && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <form
              onSubmit={handleResetCredentials}
              className="w-full max-w-md bg-[#111111] border border-[#2E2E2E] p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#222222] pb-3">
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Set Field Agent Credentials
                  </h3>
                  <p className="text-[11px] text-[#888888]">{resetTarget.name} · {resetTarget.staffId}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="text-[#888888] hover:text-white cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="text-[#AAAAAA]">Login ID</span>
                <input
                  required
                  value={resetLoginId}
                  onChange={(e) => setResetLoginId(e.target.value)}
                  className="w-full bg-[#161616] border border-[#2E2E2E] focus:border-[#FF7A00] text-white px-3 py-2.5 font-mono-tech outline-none"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="text-[#AAAAAA]">New Password</span>
                <input
                  required
                  type="password"
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  placeholder="Enter new password (min 4 chars)"
                  className="w-full bg-[#161616] border border-[#2E2E2E] focus:border-[#FF7A00] text-white px-3 py-2.5 font-mono-tech outline-none"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 border border-[#333333] text-xs text-[#AAAAAA] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 bg-[#FF7A00] hover:bg-[#E66E00] text-black text-xs font-bold cursor-pointer"
                >
                  {busy ? 'Saving...' : 'Save Credentials'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // RENDER: MODE 3 — WORK STATUS, ATTENDANCE, RECORDS & PAYMENTS
  // =========================================================================
  const selectedAgentForRecord =
    agents.find((a) => a.id === selectedRecordAgentId) || agents[0] || null;
  const selectedAgentStats = selectedAgentForRecord
    ? agentStatsMap.get(selectedAgentForRecord.id)
    : undefined;

  return (
    <div className="p-6 sm:p-8 space-y-6">
      {feedback && (
        <div
          className={`px-4 py-3 border text-xs flex items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-[#121D0B] border-[#2D4A1B] text-[#A3E635]'
              : 'bg-[#24120A] border-[#FF7A00]/60 text-[#FFB366]'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header & Sub-Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#242424] pb-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">
            Work Status, Attendance, Records &amp; Payments
          </h2>
          <p className="text-xs text-[#999999] mt-1">
            Monitor live agent login/work status, daily check-in attendance, complete job/delivery history, and payout settlements.
          </p>
        </div>

        <div className="inline-flex border border-[#2B2B2B] bg-[#141414] p-1 shrink-0">
          {[
            { id: 'status' as const, label: 'Work Status & Records' },
            { id: 'attendance' as const, label: `Attendance (${attendance.length})` },
            { id: 'payments' as const, label: `Payments (${payouts.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setOpsTab(t.id)}
              className={`px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                opsTab === t.id
                  ? 'bg-[#FF7A00] text-black font-bold'
                  : 'text-[#888888] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUB-TAB A: WORK STATUS & AGENT RECORDS */}
      {opsTab === 'status' && (
        <div className="space-y-6">
          <div className="border border-[#262626] bg-[#111111] overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#242424] bg-[#0D0D0D] text-[11px] font-mono-tech text-[#888888]">
                  <th className="py-3 px-4">Agent</th>
                  <th className="py-3 px-4">Type &amp; Zone</th>
                  <th className="py-3 px-4">Live Status</th>
                  <th className="py-3 px-4 text-right">Active</th>
                  <th className="py-3 px-4 text-right">Completed / Delivered</th>
                  <th className="py-3 px-4 text-right">Cancelled</th>
                  <th className="py-3 px-4 text-right">Pending Payout</th>
                  <th className="py-3 px-4 text-right">Record</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]">
                {agents.map((agent) => {
                  const st = agentStatsMap.get(agent.id);
                  const isSelected = selectedAgentForRecord?.id === agent.id;
                  return (
                    <tr
                      key={agent.id}
                      className={isSelected ? 'bg-[#19140E]' : 'hover:bg-[#161616]'}
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-white">{agent.name}</div>
                        <div className="font-mono-tech text-[11px] text-[#777777]">{agent.staffId}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-[#E5E5E5]">
                          {agent.agentType === 'mechanic'
                            ? `Mechanic (${agent.vehicleSpecialty})`
                            : 'Delivery Agent'}
                        </div>
                        <div className="text-[11px] text-[#888888]">{agent.cityZone}</div>
                      </td>
                      <td className="py-3 px-4 font-mono-tech text-[11px]">
                        <span className={agent.isLoggedIn ? 'text-[#A3E635] font-semibold' : 'text-[#777777]'}>
                          {agent.isLoggedIn ? `Online · ${agent.dutyStatus}` : 'Offline'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tech tabular-nums text-white">
                        {st?.activeCount || 0}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tech tabular-nums text-[#A3E635]">
                        {agent.agentType === 'mechanic'
                          ? st?.completedCount || 0
                          : st?.deliveredCount || 0}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tech tabular-nums text-[#FF7A00]">
                        {agent.agentType === 'mechanic' ? st?.cancelledCount || 0 : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tech tabular-nums text-white">
                        {formatINR(st?.pendingBalance || 0)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedRecordAgentId(agent.id)}
                          className="px-2.5 py-1 border border-[#333333] hover:border-[#FF7A00] text-[11px] text-[#CCCCCC] hover:text-white cursor-pointer"
                        >
                          View Record
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {selectedAgentForRecord && selectedAgentStats && (
            <div className="border border-[#262626] bg-[#111111] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#222222] pb-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-white">
                    Work Record · {selectedAgentForRecord.name}
                  </h3>
                  <p className="text-[11px] text-[#888888]">
                    {selectedAgentForRecord.agentType === 'mechanic'
                      ? `Type 1 Mechanic (${selectedAgentForRecord.vehicleSpecialty}) · ${selectedAgentForRecord.cityZone}`
                      : `Type 2 Delivery Agent · ${selectedAgentForRecord.cityZone}`}
                  </p>
                </div>
                <span className="font-mono-tech text-xs text-[#A3E635] tabular-nums">
                  Rate: {formatINR(selectedAgentForRecord.payoutRate)} /{' '}
                  {selectedAgentForRecord.agentType === 'mechanic' ? 'job' : 'delivery'}
                </span>
              </div>

              {selectedAgentForRecord.agentType === 'mechanic' ? (
                selectedAgentStats.agentBookings.length === 0 ? (
                  <p className="text-xs text-[#777777] py-4 text-center">
                    No service bookings allocated to {selectedAgentForRecord.name} yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#202020] text-xs">
                    {selectedAgentStats.agentBookings.map((b) => (
                      <div key={b.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono-tech text-[#FF7A00] mr-2">{b.id}</span>
                          <strong className="text-white">{b.vehicle}</strong>
                          <span className="text-[#888888] ml-2">· {b.customer_name}</span>
                          {b.cancellation_reason && (
                            <div className="text-[11px] text-[#FFB366] mt-0.5">
                              Cancel note: {b.cancellation_reason}
                            </div>
                          )}
                        </div>
                        <div className="font-mono-tech text-[11px] flex items-center gap-3 tabular-nums">
                          <span className="text-[#CCCCCC]">{b.status}</span>
                          <span className="text-[#A3E635]">
                            {formatINR(b.cost_items.reduce((s, i) => s + i.amount, 0))}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : selectedAgentStats.agentOrders.length === 0 ? (
                <p className="text-xs text-[#777777] py-4 text-center">
                  No spare parts deliveries allocated to {selectedAgentForRecord.name} yet.
                </p>
              ) : (
                <div className="divide-y divide-[#202020] text-xs">
                  {selectedAgentStats.agentOrders.map((o) => (
                    <div key={o.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono-tech text-[#A3E635] mr-2">{o.id}</span>
                        <strong className="text-white">{o.customer_name}</strong>
                        <span className="text-[#888888] ml-2">· {o.delivery_address}</span>
                      </div>
                      <div className="font-mono-tech text-[11px] flex items-center gap-3 tabular-nums">
                        <span className="text-[#FF7A00]">{o.status}</span>
                        <span className="text-white">{formatINR(o.totalAmount)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB B: ATTENDANCE LOG */}
      {opsTab === 'attendance' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveAttendance}
            className="lg:col-span-4 border border-[#262626] bg-[#111111] p-5 space-y-3.5 text-xs h-fit"
          >
            <h3 className="font-display text-base font-semibold text-white border-b border-[#222222] pb-2.5">
              Mark / Update Attendance
            </h3>

            <label className="block space-y-1">
              <span className="text-[#AAAAAA]">Field Agent</span>
              <select
                value={attForm.agentId || agents[0]?.id || ''}
                onChange={(e) => setAttForm((p) => ({ ...p, agentId: e.target.value }))}
                className="w-full bg-[#161616] border border-[#2D2D2D] text-white px-3 py-2 outline-none"
              >
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.agentType === 'mechanic' ? 'Mechanic' : 'Delivery'})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[#AAAAAA]">Date</span>
                <input
                  type="date"
                  value={attForm.date}
                  onChange={(e) => setAttForm((p) => ({ ...p, date: e.target.value }))}
                  className="w-full bg-[#161616] border border-[#2D2D2D] text-white px-2.5 py-2 font-mono-tech outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[#AAAAAA]">Status</span>
                <select
                  value={attForm.status}
                  onChange={(e) => setAttForm((p) => ({ ...p, status: e.target.value as AttendanceStatus }))}
                  className="w-full bg-[#161616] border border-[#2D2D2D] text-white px-2.5 py-2 outline-none"
                >
                  <option value="Present">Present</option>
                  <option value="Half Day">Half Day</option>
                  <option value="Absent">Absent</option>
                  <option value="On Leave">On Leave</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[#AAAAAA]">Check-In</span>
                <input
                  value={attForm.checkInTime}
                  onChange={(e) => setAttForm((p) => ({ ...p, checkInTime: e.target.value }))}
                  placeholder="09:00 AM"
                  className="w-full bg-[#161616] border border-[#2D2D2D] text-white px-2.5 py-2 font-mono-tech outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[#AAAAAA]">Check-Out</span>
                <input
                  value={attForm.checkOutTime}
                  onChange={(e) => setAttForm((p) => ({ ...p, checkOutTime: e.target.value }))}
                  placeholder="06:00 PM"
                  className="w-full bg-[#161616] border border-[#2D2D2D] text-white px-2.5 py-2 font-mono-tech outline-none"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[#AAAAAA]">Shift Notes</span>
              <input
                value={attForm.notes}
                onChange={(e) => setAttForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Optional note"
                className="w-full bg-[#161616] border border-[#2D2D2D] text-white px-3 py-2 outline-none"
              />
            </label>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-bold cursor-pointer"
            >
              Save Attendance
            </button>
          </form>

          <div className="lg:col-span-8 border border-[#262626] bg-[#111111] overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#242424] bg-[#0D0D0D] text-[11px] font-mono-tech text-[#888888]">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Agent</th>
                  <th className="py-3 px-4">Zone</th>
                  <th className="py-3 px-4">Check-In / Out</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]">
                {attendance.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#161616]">
                    <td className="py-3 px-4 font-mono-tech tabular-nums text-[#CCCCCC]">{rec.date}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-white">{rec.agentName}</div>
                      <div className="text-[11px] text-[#777777]">
                        {rec.agentType === 'mechanic' ? 'Type 1 · Mechanic' : 'Type 2 · Delivery'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#AAAAAA]">{rec.cityZone}</td>
                    <td className="py-3 px-4 font-mono-tech tabular-nums text-[#CCCCCC]">
                      {rec.checkInTime} {rec.checkOutTime ? `→ ${rec.checkOutTime}` : '→ Active'}
                    </td>
                    <td className="py-3 px-4 font-mono-tech font-semibold">
                      <span
                        className={
                          rec.status === 'Present'
                            ? 'text-[#A3E635]'
                            : rec.status === 'Half Day'
                            ? 'text-[#FF9E00]'
                            : 'text-[#EF4444]'
                        }
                      >
                        {rec.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB C: PAYMENTS & PAYOUTS */}
      {opsTab === 'payments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleRecordPayout}
            className="lg:col-span-4 border border-[#262626] bg-[#111111] p-5 space-y-3.5 text-xs h-fit"
          >
            <h3 className="font-display text-base font-semibold text-white border-b border-[#222222] pb-2.5">
              Record Agent Payout
            </h3>

            <label className="block space-y-1">
              <span className="text-[#AAAAAA]">Select Agent</span>
              <select
                value={payoutForm.agentId || agents[0]?.id || ''}
                onChange={(e) => {
                  const id = e.target.value;
                  const st = agentStatsMap.get(id);
                  setPayoutForm((p) => ({
                    ...p,
                    agentId: id,
                    amount: st && st.pendingBalance > 0 ? String(st.pendingBalance) : p.amount,
                  }));
                }}
                className="w-full bg-[#161616] border border-[#2D2D2D] text-white px-3 py-2 outline-none"
              >
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.agentType === 'mechanic' ? 'Mechanic' : 'Delivery'})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[#AAAAAA]">Amount (₹) *</span>
                <input
                  required
                  type="number"
                  min={1}
                  value={payoutForm.amount}
                  onChange={(e) => setPayoutForm((p) => ({ ...p, amount: e.target.value }))}
                  placeholder="2500"
                  className="w-full bg-[#161616] border border-[#2D2D2D] text-white px-3 py-2 font-mono-tech tabular-nums outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[#AAAAAA]">Jobs Settled</span>
                <input
                  type="number"
                  min={0}
                  value={payoutForm.jobsCount}
                  onChange={(e) => setPayoutForm((p) => ({ ...p, jobsCount: e.target.value }))}
                  className="w-full bg-[#161616] border border-[#2D2D2D] text-white px-3 py-2 font-mono-tech tabular-nums outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[#AAAAAA]">Method</span>
                <select
                  value={payoutForm.paymentMethod}
                  onChange={(e) =>
                    setPayoutForm((p) => ({
                      ...p,
                      paymentMethod: e.target.value as 'UPI' | 'Bank Transfer' | 'Cash',
                    }))
                  }
                  className="w-full bg-[#161616] border border-[#2D2D2D] text-white px-2.5 py-2 outline-none"
                >
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[#AAAAAA]">UTR / Ref ID</span>
                <input
                  value={payoutForm.referenceId}
                  onChange={(e) => setPayoutForm((p) => ({ ...p, referenceId: e.target.value }))}
                  placeholder="Auto-generated"
                  className="w-full bg-[#161616] border border-[#2D2D2D] text-white px-2.5 py-2 font-mono-tech outline-none"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[#AAAAAA]">Settlement Period</span>
              <input
                value={payoutForm.periodLabel}
                onChange={(e) => setPayoutForm((p) => ({ ...p, periodLabel: e.target.value }))}
                className="w-full bg-[#161616] border border-[#2D2D2D] text-white px-3 py-2 outline-none"
              />
            </label>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 bg-[#A3E635] hover:bg-[#93D425] text-black font-bold cursor-pointer"
            >
              Record Payout Settlement
            </button>
          </form>

          <div className="lg:col-span-8 space-y-4">
            <div className="border border-[#262626] bg-[#111111] overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#242424] bg-[#0D0D0D] text-[11px] font-mono-tech text-[#888888]">
                    <th className="py-3 px-4">Agent</th>
                    <th className="py-3 px-4">Period &amp; Ref</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4 text-right">Jobs</th>
                    <th className="py-3 px-4 text-right">Amount Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#202020]">
                  {payouts.map((pay) => (
                    <tr key={pay.id} className="hover:bg-[#161616]">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-white">{pay.agentName}</div>
                        <div className="text-[11px] text-[#777777]">{pay.paidAt}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-[#CCCCCC]">{pay.periodLabel}</div>
                        <div className="font-mono-tech text-[11px] text-[#888888]">{pay.referenceId}</div>
                      </td>
                      <td className="py-3 px-4 text-[#AAAAAA]">{pay.paymentMethod}</td>
                      <td className="py-3 px-4 text-right font-mono-tech tabular-nums text-[#CCCCCC]">
                        {pay.jobsCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tech tabular-nums font-bold text-[#A3E635]">
                        {formatINR(pay.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
