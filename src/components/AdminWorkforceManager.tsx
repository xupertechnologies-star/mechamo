import React, { useState, useMemo } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  KeyRound,
  Eye,
  EyeOff,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Truck,
  UserPlus,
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
  ApiHttpError,
  createFieldAgentApi,
  deleteAttendanceApi,
  deleteFieldAgentApi,
  deletePayoutApi,
  recordAttendanceApi,
  recordPayoutApi,
  updateFieldAgentApi,
  updatePayoutApi,
} from '../lib/agentApi';
import {
  MIN_PASSWORD_LENGTH,
  createStaffFirebaseUser,
  isValidEmail,
  sendPasswordResetForEmail,
} from '../lib/firebase';
import {
  deleteAttendanceDoc,
  deletePayoutDoc,
  deleteStaffDoc,
  saveAttendanceDoc,
  savePayoutDoc,
  saveStaffDoc,
  updateBookingDoc,
  updatePartOrderDoc,
  updatePayoutDoc,
  updateStaffDoc,
} from '../lib/firestoreStore';

interface AdminWorkforceManagerProps {
  mode: 'allocation' | 'agents' | 'operations';
  agents: FieldAgentRecord[];
  attendance: AgentAttendanceRecord[];
  payouts: AgentPayoutRecord[];
  bookings: Booking[];
  partOrders: PartDeliveryOrder[];
  onRefreshWorkforce: () => Promise<void>;
  onAgentsChange?: (agents: FieldAgentRecord[]) => void;
  onAttendanceChange?: (records: AgentAttendanceRecord[]) => void;
  onPayoutsChange?: (payouts: AgentPayoutRecord[]) => void;
  onBookingsChange?: (bookings: Booking[]) => void;
  onPartOrdersChange?: (orders: PartDeliveryOrder[]) => void;
  onSessionExpired?: (message?: string) => void;
  onOpenAllocation?: () => void;
  onSwitchToFieldAgent?: () => void;
  onAllocateBooking: (bookingId: string, agent: FieldAgentRecord, zone: string) => Promise<void> | void;
  onAllocatePartOrder: (orderId: string, agent: FieldAgentRecord, zone: string) => Promise<void> | void;
}

export function AdminWorkforceManager({
  mode,
  agents,
  attendance,
  payouts,
  bookings,
  partOrders,
  onRefreshWorkforce,
  onAgentsChange,
  onAttendanceChange,
  onPayoutsChange,
  onBookingsChange,
  onPartOrdersChange,
  onSessionExpired,
  onOpenAllocation,
  onSwitchToFieldAgent,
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
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [addFormError, setAddFormError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [detailAgentId, setDetailAgentId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'orders' | 'payments' | 'attendance'>('orders');
  const [detailConfirmDelete, setDetailConfirmDelete] = useState(false);
  const [detailFormError, setDetailFormError] = useState('');
  const [credentialsReady, setCredentialsReady] = useState<{
    id: string;
    name: string;
    loginId: string;
    agentType: FieldAgentType;
    cityZone: string;
    staffId: string;
  } | null>(null);
  const [newAgentForm, setNewAgentForm] = useState({
    name: '',
    agentType: 'mechanic' as FieldAgentType,
    vehicleSpecialty: '4-Wheeler' as VehicleSpecialty,
    specializations: ['Periodic & Major Service'] as string[],
    cityZone: CITY_ZONES[0],
    bayUnit: '',
    phone: '',
    payoutRate: '550',
    loginId: '',
    password: '',
  });

  // Full Edit Agent & Credentials modal state
  const [editTarget, setEditTarget] = useState<FieldAgentRecord | null>(null);
  const [editFormError, setEditFormError] = useState('');
  const [editForm, setEditForm] = useState({
    name: '',
    agentType: 'mechanic' as FieldAgentType,
    vehicleSpecialty: '4-Wheeler' as VehicleSpecialty,
    specializations: [] as string[],
    cityZone: CITY_ZONES[0],
    bayUnit: '',
    phone: '',
    payoutRate: '550',
    loginId: '',
    password: '',
  });
  const [showEditPassword, setShowEditPassword] = useState(false);

  // ---- Operations Sub-tab State ----
  const [opsTab, setOpsTab] = useState<'status' | 'attendance' | 'payments'>('status');
  const [selectedRecordAgentId, setSelectedRecordAgentId] = useState<string>('');
  const [attFormError, setAttFormError] = useState('');
  const [attForm, setAttForm] = useState({
    agentId: '',
    date: new Date().toISOString().slice(0, 10),
    status: 'Present' as AttendanceStatus,
    checkInTime: '09:00 AM',
    checkOutTime: '',
    notes: '',
  });
  const [payoutFormError, setPayoutFormError] = useState('');
  const [payoutForm, setPayoutForm] = useState({
    agentId: '',
    amount: '',
    jobsCount: '1',
    periodLabel: `Settlement · ${new Date().toISOString().slice(0, 10)}`,
    paymentMethod: 'UPI' as 'UPI' | 'Bank Transfer' | 'Cash',
    status: 'Paid' as 'Paid' | 'Pending',
    referenceId: '',
    notes: '',
  });

  const mechanics = useMemo(() => agents.filter((a) => a.agentType === 'mechanic'), [agents]);
  const deliveryAgents = useMemo(() => agents.filter((a) => a.agentType === 'delivery'), [agents]);
  const loggedInMechanics = useMemo(() => mechanics.filter((a) => a.isLoggedIn && a.active), [mechanics]);
  const loggedInDelivery = useMemo(() => deliveryAgents.filter((a) => a.isLoggedIn && a.active), [deliveryAgents]);

  const notify = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 6000);
  };

  const handleActionError = (err: unknown, fallback: string, setLocal?: (msg: string) => void) => {
    const msg = err instanceof Error ? err.message : fallback;
    if (err instanceof ApiHttpError && err.status === 401) {
      setLocal?.(msg);
      notify('error', msg);
      onSessionExpired?.(msg);
      return;
    }
    setLocal?.(msg);
    notify('error', msg);
  };

  // =========================================================================
  // AGENT CREATION, EDITING, PASSWORD RESET & REMOVAL HANDLERS
  // =========================================================================
  const toggleSpecialization = (spec: string) => {
    setNewAgentForm((prev) => ({
      ...prev,
      specializations: prev.specializations.includes(spec)
        ? prev.specializations.filter((s) => s !== spec)
        : [...prev.specializations, spec],
    }));
  };

  const toggleEditSpecialization = (spec: string) => {
    setEditForm((prev) => ({
      ...prev,
      specializations: prev.specializations.includes(spec)
        ? prev.specializations.filter((s) => s !== spec)
        : [...prev.specializations, spec],
    }));
  };

  const openEditAgentModal = (agent: FieldAgentRecord) => {
    setEditTarget(agent);
    setEditFormError('');
    setEditForm({
      name: agent.name,
      agentType: agent.agentType,
      vehicleSpecialty: agent.vehicleSpecialty || '4-Wheeler',
      specializations: agent.specializations.length > 0 ? [...agent.specializations] : ['Periodic & Major Service'],
      cityZone: agent.cityZone,
      bayUnit: agent.bayUnit,
      phone: agent.phone,
      payoutRate: String(agent.payoutRate),
      loginId: agent.loginId,
      password: '',
    });
    setShowEditPassword(false);
  };

  const openAgentDetails = (agent: FieldAgentRecord, tab: 'orders' | 'payments' | 'attendance' = 'orders') => {
    setDetailAgentId(agent.id);
    setDetailTab(tab);
    setDetailConfirmDelete(false);
    setDetailFormError('');
    const st = agentStatsMap.get(agent.id);
    setAttForm((prev) => ({
      ...prev,
      agentId: agent.id,
      date: new Date().toISOString().slice(0, 10),
    }));
    setPayoutForm((prev) => ({
      ...prev,
      agentId: agent.id,
      amount: st && st.pendingBalance > 0 ? String(st.pendingBalance) : '',
      jobsCount: String(
        agent.agentType === 'mechanic' ? st?.completedCount || 0 : st?.deliveredCount || 0
      ),
    }));
  };

  const handleCreateAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddFormError('');

    const cleanedName = newAgentForm.name.trim();
    const cleanedPhone = newAgentForm.phone.trim();
    const phoneDigits = cleanedPhone.replace(/\D/g, '');
    const cleanedEmail = newAgentForm.loginId.trim().toLowerCase();
    const cleanedPassword = newAgentForm.password;
    const defaultRate = newAgentForm.agentType === 'mechanic' ? 500 : 180;
    const parsedRate =
      newAgentForm.payoutRate.trim() === '' ? defaultRate : Number(newAgentForm.payoutRate);

    if (!cleanedName) {
      setAddFormError('Please enter the field agent full name.');
      return;
    }
    if (phoneDigits.length < 7) {
      setAddFormError('Please enter a valid phone number (at least 7 digits).');
      return;
    }
    if (!isValidEmail(cleanedEmail)) {
      setAddFormError('Please enter a valid staff email address for Firebase Authentication.');
      return;
    }
    if (cleanedPassword.length < MIN_PASSWORD_LENGTH) {
      setAddFormError(`Initial password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
      return;
    }
    if (!Number.isFinite(parsedRate) || parsedRate < 0) {
      setAddFormError('Payout rate must be a valid non-negative number.');
      return;
    }

    setBusy(true);
    try {
      const authRes = await createStaffFirebaseUser(cleanedEmail, cleanedPassword);
      if (!authRes.success || !authRes.uid) {
        setAddFormError(authRes.error || 'Could not create Firebase Auth account for this agent.');
        return;
      }

      const bayUnit =
        newAgentForm.bayUnit.trim() ||
        (newAgentForm.agentType === 'mechanic'
          ? `Mobile Bay · ${newAgentForm.cityZone.split('&')[0].trim()}`
          : `Parts Cargo · ${newAgentForm.cityZone.split('&')[0].trim()}`);

      const staffId = `${newAgentForm.agentType === 'mechanic' ? 'MECH' : 'DEL'}-${Math.floor(100 + Math.random() * 900)}`;
      const newAgent: FieldAgentRecord = {
        id: authRes.uid,
        staffId,
        loginId: cleanedEmail,
        name: cleanedName,
        agentType: newAgentForm.agentType,
        vehicleSpecialty:
          newAgentForm.agentType === 'mechanic' ? newAgentForm.vehicleSpecialty : undefined,
        specializations:
          newAgentForm.agentType === 'mechanic'
            ? newAgentForm.specializations
            : ['OEM Spare Parts Express Delivery'],
        cityZone: newAgentForm.cityZone,
        bayUnit,
        phone: cleanedPhone,
        email: cleanedEmail,
        payoutRate: Math.round(parsedRate),
        active: true,
        isLoggedIn: false,
        dutyStatus: 'Off Duty',
        hasPassword: true,
        createdAt: new Date().toISOString(),
      };

      const fsRes = await saveStaffDoc(newAgent);
      if (!fsRes.success) {
        setAddFormError(fsRes.error || 'Could not save staff record to Firestore.');
        return;
      }

      // Best-effort sync to server cache
      createFieldAgentApi({
        firebaseUid: authRes.uid,
        name: cleanedName,
        email: cleanedEmail,
        loginId: cleanedEmail,
        agentType: newAgentForm.agentType,
        vehicleSpecialty:
          newAgentForm.agentType === 'mechanic' ? newAgentForm.vehicleSpecialty : undefined,
        specializations: newAgent.specializations,
        cityZone: newAgentForm.cityZone,
        bayUnit,
        phone: cleanedPhone,
        payoutRate: Math.round(parsedRate),
      }).catch(() => {});

      const savedAgent = fsRes.data || newAgent;
      onAgentsChange?.([savedAgent, ...agents.filter((a) => a.id !== savedAgent.id)]);
      setAgentFilter('all');
      setAgentSearch('');
      setShowAddForm(false);
      setShowNewPassword(false);
      setAddFormError('');
      setCredentialsReady({
        id: savedAgent.id,
        name: savedAgent.name,
        loginId: savedAgent.loginId,
        agentType: savedAgent.agentType,
        cityZone: savedAgent.cityZone,
        staffId: savedAgent.staffId,
      });
      setNewAgentForm({
        name: '',
        agentType: 'mechanic',
        vehicleSpecialty: '4-Wheeler',
        specializations: ['Periodic & Major Service'],
        cityZone: CITY_ZONES[0],
        bayUnit: '',
        phone: '',
        payoutRate: '550',
        loginId: '',
        password: '',
      });
      notify(
        'success',
        `Added ${savedAgent.name} (${savedAgent.agentType === 'mechanic' ? 'Type 1 Mechanic' : 'Type 2 Delivery'}) to Firestore. Firebase Email: ${savedAgent.loginId}`
      );
    } catch (err: unknown) {
      handleActionError(err, 'Failed to create field agent.', setAddFormError);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEditAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setEditFormError('');

    const cleanedEmail = editForm.loginId.trim().toLowerCase();
    const parsedRate =
      editForm.payoutRate.trim() === '' ? editTarget.payoutRate : Number(editForm.payoutRate);

    if (!editForm.name.trim()) {
      setEditFormError('Agent name cannot be empty.');
      return;
    }
    if (!isValidEmail(cleanedEmail)) {
      setEditFormError('Please enter a valid staff email address.');
      return;
    }
    if (!Number.isFinite(parsedRate) || parsedRate < 0) {
      setEditFormError('Payout rate must be a valid non-negative number.');
      return;
    }

    setBusy(true);
    try {
      const payload: Parameters<typeof updateFieldAgentApi>[1] = {
        name: editForm.name.trim(),
        loginId: cleanedEmail,
        email: cleanedEmail,
        agentType: editForm.agentType,
        vehicleSpecialty: editForm.agentType === 'mechanic' ? editForm.vehicleSpecialty : undefined,
        specializations:
          editForm.agentType === 'mechanic'
            ? editForm.specializations
            : ['OEM Spare Parts Express Delivery'],
        cityZone: editForm.cityZone,
        bayUnit: editForm.bayUnit.trim() || editTarget.bayUnit,
        phone: editForm.phone.trim() || editTarget.phone,
        payoutRate: Math.round(parsedRate),
      };

      const fsRes = await updateStaffDoc(editTarget.id, payload);
      if (!fsRes.success) {
        setEditFormError(fsRes.error || 'Could not update field agent in Firestore.');
        return;
      }

      updateFieldAgentApi(editTarget.id, payload).catch(() => {});
      onAgentsChange?.(
        agents.map((a) => (a.id === editTarget.id ? { ...a, ...payload } : a))
      );
      notify('success', `Updated profile for ${payload.name} (${payload.loginId}).`);
      setEditTarget(null);
    } catch (err: unknown) {
      handleActionError(err, 'Could not update field agent.', setEditFormError);
    } finally {
      setBusy(false);
    }
  };

  const handleSendAgentResetEmail = async (email: string) => {
    if (!isValidEmail(email)) {
      notify('error', 'Add a valid Firebase Auth email address for this agent before sending a reset link.');
      return;
    }
    const res = await sendPasswordResetForEmail(email);
    if (res.success) {
      notify('success', `Password reset link sent to ${email}.`);
    } else {
      notify('error', res.error || 'Could not send password reset email.');
    }
  };

  const handleRemoveAgent = async (agent: FieldAgentRecord) => {
    setBusy(true);
    try {
      const fsRes = await deleteStaffDoc(agent.id);
      if (!fsRes.success) {
        notify('error', fsRes.error || 'Could not remove field agent from Firestore.');
        return;
      }

      // Unassign any open bookings or part orders referencing this removed agent
      const openBookings = bookings.filter(
        (b) =>
          b.assigned_agent_id === agent.id &&
          b.status !== 'Completed' &&
          b.status !== 'Cancelled'
      );
      const openOrders = partOrders.filter(
        (o) =>
          o.assigned_agent_id === agent.id &&
          o.status !== 'Delivered' &&
          o.status !== 'Cancelled'
      );
      await Promise.all([
        ...openBookings.map((b) =>
          updateBookingDoc(b.id, {
            assigned_agent_id: '',
            assigned_agent: 'Awaiting Allocation',
            mechanic_accepted: false,
          })
        ),
        ...openOrders.map((o) =>
          updatePartOrderDoc(o.id, {
            assigned_agent_id: '',
            assigned_agent: 'Awaiting Allocation',
          })
        ),
      ]);

      deleteFieldAgentApi(agent.id).catch(() => {});
      onAgentsChange?.(agents.filter((a) => a.id !== agent.id));
      setConfirmDeleteId(null);
      if (detailAgentId === agent.id) {
        setDetailAgentId(null);
        setDetailConfirmDelete(false);
      }
      notify('success', `Removed ${agent.name} from Firestore and unassigned open orders.`);
    } catch (err: unknown) {
      handleActionError(err, 'Could not remove field agent.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (agent: FieldAgentRecord) => {
    setBusy(true);
    try {
      const nextActive = !agent.active;
      const fsRes = await updateStaffDoc(agent.id, { active: nextActive });
      if (!fsRes.success) {
        notify('error', fsRes.error || 'Could not update agent status in Firestore.');
        return;
      }
      updateFieldAgentApi(agent.id, { active: nextActive }).catch(() => {});
      onAgentsChange?.(agents.map((a) => (a.id === agent.id ? { ...a, active: nextActive } : a)));
      notify('success', `${agent.name} marked ${nextActive ? 'Active' : 'Suspended'}.`);
    } catch (err: unknown) {
      handleActionError(err, 'Could not update agent status.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAttendance = async (e: React.FormEvent, overrideAgentId?: string) => {
    e.preventDefault();
    setAttFormError('');
    setDetailFormError('');
    const targetId = overrideAgentId || attForm.agentId || agents[0]?.id;
    const targetAgent = agents.find((a) => a.id === targetId);
    if (!targetId || !targetAgent) {
      const msg = 'Select a field agent before marking attendance.';
      setAttFormError(msg);
      setDetailFormError(msg);
      return;
    }
    setBusy(true);
    try {
      const rec: AgentAttendanceRecord = {
        id: `ATT-${targetId.slice(0, 12)}-${attForm.date}`.replace(/[^a-zA-Z0-9_-]/g, '_'),
        agentId: targetId,
        agentName: targetAgent.name,
        agentType: targetAgent.agentType,
        cityZone: targetAgent.cityZone,
        date: attForm.date,
        status: attForm.status,
        checkInTime: attForm.checkInTime,
        checkOutTime: attForm.checkOutTime || undefined,
        notes: attForm.notes || undefined,
      };
      const fsRes = await saveAttendanceDoc(rec);
      if (!fsRes.success) {
        const msg = fsRes.error || 'Failed to save attendance to Firestore.';
        setAttFormError(msg);
        setDetailFormError(msg);
        return;
      }
      recordAttendanceApi({
        agentId: targetId,
        date: attForm.date,
        status: attForm.status,
        checkInTime: attForm.checkInTime,
        checkOutTime: attForm.checkOutTime || undefined,
        notes: attForm.notes || undefined,
      }).catch(() => {});
      onAttendanceChange?.([
        fsRes.data || rec,
        ...attendance.filter((r) => r.id !== (fsRes.data?.id || rec.id)),
      ]);
      setAttForm((prev) => ({ ...prev, notes: '' }));
      notify('success', 'Attendance record saved to Firestore.');
    } catch (err: unknown) {
      handleActionError(err, 'Failed to save attendance.', (m) => {
        setAttFormError(m);
        setDetailFormError(m);
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAttendance = async (attendanceId: string) => {
    setBusy(true);
    try {
      const fsRes = await deleteAttendanceDoc(attendanceId);
      if (!fsRes.success) {
        notify('error', fsRes.error || 'Failed to delete attendance record.');
        return;
      }
      deleteAttendanceApi(attendanceId).catch(() => {});
      onAttendanceChange?.(attendance.filter((r) => r.id !== attendanceId));
      notify('success', 'Attendance entry deleted.');
    } catch (err: unknown) {
      handleActionError(err, 'Failed to delete attendance entry.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPayout = async (e: React.FormEvent, overrideAgentId?: string) => {
    e.preventDefault();
    setPayoutFormError('');
    setDetailFormError('');
    const targetId = overrideAgentId || payoutForm.agentId || agents[0]?.id;
    const targetAgent = agents.find((a) => a.id === targetId);
    const amountNum = Number(payoutForm.amount);
    if (!targetId || !targetAgent) {
      const msg = 'Select a field agent before recording a payout.';
      setPayoutFormError(msg);
      setDetailFormError(msg);
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      const msg = 'Enter a payout amount greater than ₹0.';
      setPayoutFormError(msg);
      setDetailFormError(msg);
      return;
    }
    setBusy(true);
    try {
      const rec: AgentPayoutRecord = {
        id: `PAY-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        agentId: targetId,
        agentName: targetAgent.name,
        agentType: targetAgent.agentType,
        amount: amountNum,
        jobsCount: Math.max(0, Math.floor(Number(payoutForm.jobsCount) || 0)),
        periodLabel: payoutForm.periodLabel,
        paymentMethod: payoutForm.paymentMethod,
        referenceId:
          payoutForm.referenceId.trim() ||
          `REF-${Date.now().toString().slice(-6)}`,
        paidAt: new Date().toISOString(),
        status: payoutForm.status,
        notes: payoutForm.notes || undefined,
      };
      const fsRes = await savePayoutDoc(rec);
      if (!fsRes.success) {
        const msg = fsRes.error || 'Failed to record payout in Firestore.';
        setPayoutFormError(msg);
        setDetailFormError(msg);
        return;
      }
      recordPayoutApi({
        agentId: targetId,
        amount: amountNum,
        jobsCount: rec.jobsCount,
        periodLabel: payoutForm.periodLabel,
        paymentMethod: payoutForm.paymentMethod,
        status: payoutForm.status,
        referenceId: rec.referenceId,
        notes: payoutForm.notes || undefined,
      }).catch(() => {});
      onPayoutsChange?.([fsRes.data || rec, ...payouts.filter((p) => p.id !== rec.id)]);
      setPayoutForm((prev) => ({ ...prev, amount: '', referenceId: '', notes: '' }));
      notify('success', `Payout of ${formatINR(amountNum)} saved to Firestore (${payoutForm.status}).`);
    } catch (err: unknown) {
      handleActionError(err, 'Failed to record payout.', (m) => {
        setPayoutFormError(m);
        setDetailFormError(m);
      });
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePayoutStatus = async (pay: AgentPayoutRecord) => {
    setBusy(true);
    try {
      const nextStatus = pay.status === 'Paid' ? 'Pending' : 'Paid';
      const fsRes = await updatePayoutDoc(pay.id, { status: nextStatus });
      if (!fsRes.success) {
        notify('error', fsRes.error || 'Failed to update payout status.');
        return;
      }
      updatePayoutApi(pay.id, { status: nextStatus }).catch(() => {});
      onPayoutsChange?.(payouts.map((p) => (p.id === pay.id ? { ...p, status: nextStatus } : p)));
      notify('success', `Payout ${pay.referenceId} marked ${nextStatus}.`);
    } catch (err: unknown) {
      handleActionError(err, 'Failed to update payout status.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePayout = async (payoutId: string) => {
    setBusy(true);
    try {
      const fsRes = await deletePayoutDoc(payoutId);
      if (!fsRes.success) {
        notify('error', fsRes.error || 'Failed to delete payout record.');
        return;
      }
      deletePayoutApi(payoutId).catch(() => {});
      onPayoutsChange?.(payouts.filter((p) => p.id !== payoutId));
      notify('success', 'Payout record deleted.');
    } catch (err: unknown) {
      handleActionError(err, 'Failed to delete payout record.');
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
        totalAssigned: number;
        activeCount: number;
        acceptedCount: number;
        completedCount: number;
        cancelledCount: number;
        pendingDeliveryCount: number;
        deliveredCount: number;
        totalOrderAmount: number;
        paidOrderAmount: number;
        totalEarned: number;
        totalPaid: number;
        pendingPayoutAmount: number;
        pendingBalance: number;
        presentDays: number;
        halfDays: number;
        absentDays: number;
        leaveDays: number;
        agentBookings: Booking[];
        agentOrders: PartDeliveryOrder[];
        agentPayouts: AgentPayoutRecord[];
        agentAttendance: AgentAttendanceRecord[];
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
      const agentPayouts = payouts.filter((p) => p.agentId === agent.id);
      const agentAttendance = attendance
        .filter((r) => r.agentId === agent.id)
        .sort((a, b) => b.date.localeCompare(a.date));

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

      const totalOrderAmount =
        agent.agentType === 'mechanic'
          ? agentBookings
              .filter((b) => b.status !== 'Cancelled')
              .reduce((sum, b) => sum + b.cost_items.reduce((s, ci) => s + ci.amount, 0), 0)
          : agentOrders.reduce((sum, o) => sum + o.totalAmount, 0);

      const paidOrderAmount =
        agent.agentType === 'mechanic'
          ? agentBookings
              .filter((b) => b.status !== 'Cancelled' && b.payment_status === 'Paid')
              .reduce((sum, b) => sum + b.cost_items.reduce((s, ci) => s + ci.amount, 0), 0)
          : agentOrders
              .filter((o) => o.paymentStatus === 'Paid')
              .reduce((sum, o) => sum + o.totalAmount, 0);

      const completedUnits = agent.agentType === 'mechanic' ? completedBookings : deliveredOrders;
      const totalEarned = completedUnits * agent.payoutRate;
      const totalPaid = agentPayouts
        .filter((p) => p.status === 'Paid')
        .reduce((sum, p) => sum + p.amount, 0);
      const pendingPayoutAmount = agentPayouts
        .filter((p) => p.status === 'Pending')
        .reduce((sum, p) => sum + p.amount, 0);
      const pendingBalance = Math.max(0, totalEarned - totalPaid);

      const presentDays = agentAttendance.filter((r) => r.status === 'Present').length;
      const halfDays = agentAttendance.filter((r) => r.status === 'Half Day').length;
      const absentDays = agentAttendance.filter((r) => r.status === 'Absent').length;
      const leaveDays = agentAttendance.filter((r) => r.status === 'On Leave').length;

      map.set(agent.id, {
        totalAssigned: agent.agentType === 'mechanic' ? agentBookings.length : agentOrders.length,
        activeCount: agent.agentType === 'mechanic' ? activeBookings : pendingOrders,
        acceptedCount: acceptedBookings,
        completedCount: completedBookings,
        cancelledCount: cancelledBookings,
        pendingDeliveryCount: pendingOrders,
        deliveredCount: deliveredOrders,
        totalOrderAmount,
        paidOrderAmount,
        totalEarned,
        totalPaid,
        pendingPayoutAmount,
        pendingBalance,
        presentDays,
        halfDays,
        absentDays,
        leaveDays,
        agentBookings,
        agentOrders,
        agentPayouts,
        agentAttendance,
      });
    }
    return map;
  }, [agents, bookings, partOrders, payouts, attendance]);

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

  const detailAgent = useMemo(
    () => (detailAgentId ? agents.find((a) => a.id === detailAgentId) || null : null),
    [agents, detailAgentId]
  );

  const renderEditAgentModal = () => {
    if (!editTarget) return null;
    return (
      <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
        <form
          noValidate
          onSubmit={handleSaveEditAgent}
          className="w-full max-w-2xl bg-[#14161A] border border-[#313744] p-5 space-y-4 shadow-2xl my-auto"
        >
          <div className="flex items-center justify-between border-b border-[#22262E] pb-3">
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                Edit Field Agent &amp; Login Credentials
              </h3>
              <p className="text-[11px] text-[#8E96A4]">
                {editTarget.name} · {editTarget.staffId}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditTarget(null);
                setEditFormError('');
              }}
              className="text-[#8E96A4] hover:text-white cursor-pointer"
              aria-label="Close edit modal"
            >
              <X size={16} />
            </button>
          </div>

          {editFormError && (
            <div className="px-3.5 py-2.5 bg-[#24120A] border border-[#F5A623]/60 text-xs text-[#FFB366] flex items-start gap-2">
              <AlertCircle size={14} className="shrink-0 mt-0.5 text-[#F5A623]" />
              <span>{editFormError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <label className="space-y-1">
              <span className="text-[#B0B7C3]">Full Name *</span>
              <input
                value={editForm.name}
                onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full bg-[#1A1D23] border border-[#313744] focus:border-[#F5A623] text-white px-3 py-2 outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[#B0B7C3]">Phone Number</span>
              <input
                value={editForm.phone}
                onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                className="w-full bg-[#1A1D23] border border-[#313744] focus:border-[#F5A623] text-white px-3 py-2 font-mono-tech outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[#B0B7C3]">Classification *</span>
              <select
                value={editForm.agentType}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, agentType: e.target.value as FieldAgentType }))
                }
                className="w-full bg-[#1A1D23] border border-[#313744] focus:border-[#F5A623] text-white px-3 py-2 outline-none cursor-pointer"
              >
                <option value="mechanic">Type 1 — Mechanic</option>
                <option value="delivery">Type 2 — Delivery Agent</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[#B0B7C3]">Allocated City Zone *</span>
              <select
                value={editForm.cityZone}
                onChange={(e) => setEditForm((p) => ({ ...p, cityZone: e.target.value }))}
                className="w-full bg-[#1A1D23] border border-[#313744] focus:border-[#F5A623] text-white px-3 py-2 outline-none cursor-pointer"
              >
                {CITY_ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </label>

            {editForm.agentType === 'mechanic' && (
              <label className="space-y-1">
                <span className="text-[#B0B7C3]">Vehicle Classification *</span>
                <select
                  value={editForm.vehicleSpecialty}
                  onChange={(e) =>
                    setEditForm((p) => ({
                      ...p,
                      vehicleSpecialty: e.target.value as VehicleSpecialty,
                    }))
                  }
                  className="w-full bg-[#1A1D23] border border-[#313744] focus:border-[#F5A623] text-white px-3 py-2 outline-none cursor-pointer"
                >
                  <option value="2-Wheeler">2-Wheeler Mechanic</option>
                  <option value="4-Wheeler">4-Wheeler Mechanic</option>
                  <option value="Both">Both (2-Wheeler &amp; 4-Wheeler)</option>
                </select>
              </label>
            )}

            <label className="space-y-1">
              <span className="text-[#B0B7C3]">Mobile Bay / Delivery Unit</span>
              <input
                value={editForm.bayUnit}
                onChange={(e) => setEditForm((p) => ({ ...p, bayUnit: e.target.value }))}
                className="w-full bg-[#1A1D23] border border-[#313744] focus:border-[#F5A623] text-white px-3 py-2 outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[#B0B7C3]">
                Payout Rate ({editForm.agentType === 'mechanic' ? '₹ / Service Job' : '₹ / Delivery'})
              </span>
              <input
                type="number"
                min={0}
                value={editForm.payoutRate}
                onChange={(e) => setEditForm((p) => ({ ...p, payoutRate: e.target.value }))}
                className="w-full bg-[#1A1D23] border border-[#313744] focus:border-[#F5A623] text-white px-3 py-2 font-mono-tech tabular-nums outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[#B0B7C3]">Staff Email Address (Firebase Auth) *</span>
              <input
                type="email"
                value={editForm.loginId}
                onChange={(e) =>
                  setEditForm((p) => ({
                    ...p,
                    loginId: e.target.value.trim().toLowerCase(),
                  }))
                }
                placeholder="staff@domain.com"
                className="w-full bg-[#1A1D23] border border-[#313744] focus:border-[#F5A623] text-white px-3 py-2 font-mono-tech outline-none"
              />
            </label>

            <div className="space-y-1.5 sm:col-span-2 p-3 border border-[#2A303C] bg-[#14171D]">
              <span className="block text-[#B0B7C3] text-xs font-medium">
                Password Management (Firebase Authentication)
              </span>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-[#8E96A4]">
                  Passwords are stored strictly in Firebase Auth and cannot be overwritten directly from the browser.
                </p>
                <button
                  type="button"
                  onClick={() => void handleSendAgentResetEmail(editForm.loginId || editTarget.email)}
                  className="px-3 py-1.5 bg-[#20252E] hover:bg-[#2A313D] border border-[#3B4252] text-[11px] text-[#E5B85B] font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <KeyRound size={12} />
                  <span>Send Reset Email</span>
                </button>
              </div>
            </div>
          </div>

          {editForm.agentType === 'mechanic' && (
            <div className="space-y-1.5">
              <span className="block text-xs text-[#B0B7C3]">Mechanic Specializations:</span>
              <div className="flex flex-wrap gap-1.5">
                {MECHANIC_SPECIALIZATIONS.map((spec) => {
                  const active = editForm.specializations.includes(spec);
                  return (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => toggleEditSpecialization(spec)}
                      className={`px-2.5 py-1 text-[11px] border cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#1F190E] border-[#F5A623] text-[#F5A623] font-semibold'
                          : 'bg-[#14161A] border-[#2D323D] text-[#8E96A4] hover:text-white'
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

          <div className="flex justify-end gap-2 pt-3 border-t border-[#22262E]">
            <button
              type="button"
              onClick={() => {
                setEditTarget(null);
                setEditFormError('');
              }}
              className="px-4 py-2 border border-[#363D4A] text-xs text-[#B0B7C3] hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 bg-[#F5A623] hover:bg-[#E09619] disabled:opacity-50 text-black text-xs font-bold cursor-pointer"
            >
              {busy ? 'Saving...' : 'Save Changes & Credentials'}
            </button>
          </div>
        </form>
      </div>
    );
  };

  const renderAgentDetailModal = () => {
    if (!detailAgent) return null;
    const st = agentStatsMap.get(detailAgent.id);
    if (!st) return null;
    const isMechanic = detailAgent.agentType === 'mechanic';

    return (
      <div
        className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
        data-testid="agent-detail-modal"
      >
        <div className="w-full max-w-5xl bg-[#14161A] border border-[#323845] shadow-2xl my-auto max-h-[92vh] flex flex-col">
          {/* Header */}
          <div className="p-5 border-b border-[#252932] flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#101216]">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-tech text-[11px] text-[#F5A623] font-semibold">
                  {detailAgent.staffId}
                </span>
                <span className="text-[#4A5263]">·</span>
                <span className="font-mono-tech text-[11px] text-[#D1D6E0]">
                  {isMechanic
                    ? `TYPE 1 MECHANIC (${detailAgent.vehicleSpecialty || '4-Wheeler'})`
                    : 'TYPE 2 DELIVERY AGENT'}
                </span>
                <span
                  className={`font-mono-tech text-[10px] px-1.5 py-0.5 border ${
                    detailAgent.isLoggedIn
                      ? 'bg-[#12200D] border-[#2C4E1D] text-[#E5B85B]'
                      : 'bg-[#1B1F26] border-[#2D2D2D] text-[#8E96A4]'
                  }`}
                >
                  {detailAgent.isLoggedIn ? `ONLINE · ${detailAgent.dutyStatus}` : 'OFFLINE'}
                </span>
                {!detailAgent.active && (
                  <span className="font-mono-tech text-[10px] px-1.5 py-0.5 border bg-[#261010] border-[#592323] text-[#F87171]">
                    SUSPENDED
                  </span>
                )}
              </div>
              <h3 className="font-display text-2xl font-bold text-white">{detailAgent.name}</h3>
              <p className="text-xs text-[#A1A7B3]">
                Login ID: <strong className="font-mono-tech text-[#F5A623]">{detailAgent.loginId}</strong> ·{' '}
                {detailAgent.cityZone} · {detailAgent.bayUnit} · {detailAgent.phone}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenAllocation && (
                <button
                  type="button"
                  onClick={() => {
                    setAllocationTab(isMechanic ? 'mechanics' : 'delivery');
                    setDetailAgentId(null);
                    onOpenAllocation();
                  }}
                  className="px-3 py-1.5 bg-[#E5B85B] hover:bg-[#93D425] text-black text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Assign Job
                </button>
              )}
              <button
                type="button"
                onClick={() => openEditAgentModal(detailAgent)}
                className="px-3 py-1.5 border border-[#363D4A] hover:border-[#F5A623] bg-[#1B1F26] text-white text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Pencil size={12} className="text-[#F5A623]" />
                <span>Edit / Password</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleToggleActive(detailAgent)}
                className="px-3 py-1.5 border border-[#363D4A] hover:border-white bg-[#1B1F26] text-xs text-[#D1D6E0] cursor-pointer whitespace-nowrap"
              >
                {detailAgent.active ? 'Disable' : 'Enable'}
              </button>
              {detailConfirmDelete ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRemoveAgent(detailAgent)}
                    className="px-3 py-1.5 bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailConfirmDelete(false)}
                    className="px-2 py-1.5 border border-[#363D4A] text-xs text-[#D1D6E0] cursor-pointer"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setDetailConfirmDelete(true)}
                  className="px-2.5 py-1.5 border border-[#3A1E1E] hover:border-[#EF4444] bg-[#1B1010] text-[#EF4444] text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 size={12} />
                  <span>Delete</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailAgentId(null)}
                className="p-1.5 text-[#8E96A4] hover:text-white cursor-pointer"
                aria-label="Close agent details"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="p-5 overflow-y-auto space-y-5 flex-1">
            {detailFormError && (
              <div className="px-3.5 py-2.5 bg-[#24120A] border border-[#F5A623]/60 text-xs text-[#FFB366] flex items-center justify-between gap-2">
                <span>{detailFormError}</span>
                <button type="button" onClick={() => setDetailFormError('')} className="cursor-pointer">
                  <X size={13} />
                </button>
              </div>
            )}

            {/* Complete KPI Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <div className="border border-[#252932] bg-[#181B21] p-3">
                <div className="text-[10px] font-mono-tech uppercase text-[#8E96A4]">Assigned</div>
                <div className="font-display text-xl font-bold text-white tabular-nums mt-0.5">
                  {st.totalAssigned}
                </div>
                <div className="text-[10px] text-[#8E96A4] tabular-nums">
                  {st.activeCount} active
                </div>
              </div>
              <div className="border border-[#252932] bg-[#181B21] p-3">
                <div className="text-[10px] font-mono-tech uppercase text-[#8E96A4]">
                  {isMechanic ? 'Completed' : 'Delivered'}
                </div>
                <div className="font-display text-xl font-bold text-[#E5B85B] tabular-nums mt-0.5">
                  {isMechanic ? st.completedCount : st.deliveredCount}
                </div>
                <div className="text-[10px] text-[#8E96A4] tabular-nums">
                  {isMechanic ? `${st.cancelledCount} cancelled` : `${st.pendingDeliveryCount} pending`}
                </div>
              </div>
              <div className="border border-[#252932] bg-[#181B21] p-3">
                <div className="text-[10px] font-mono-tech uppercase text-[#8E96A4]">Order Value</div>
                <div className="font-display text-lg font-bold text-white tabular-nums mt-0.5">
                  {formatINR(st.totalOrderAmount)}
                </div>
                <div className="text-[10px] text-[#E5B85B] tabular-nums">
                  Collected {formatINR(st.paidOrderAmount)}
                </div>
              </div>
              <div className="border border-[#252932] bg-[#181B21] p-3">
                <div className="text-[10px] font-mono-tech uppercase text-[#8E96A4]">Agent Earned</div>
                <div className="font-display text-lg font-bold text-[#F5A623] tabular-nums mt-0.5">
                  {formatINR(st.totalEarned)}
                </div>
                <div className="text-[10px] text-[#8E96A4] tabular-nums">
                  @ {formatINR(detailAgent.payoutRate)} / {isMechanic ? 'job' : 'delivery'}
                </div>
              </div>
              <div className="border border-[#252932] bg-[#181B21] p-3">
                <div className="text-[10px] font-mono-tech uppercase text-[#8E96A4]">Paid / Due</div>
                <div className="font-display text-lg font-bold text-[#E5B85B] tabular-nums mt-0.5">
                  {formatINR(st.totalPaid)}
                </div>
                <div className="text-[10px] text-[#FFB366] tabular-nums">
                  Due {formatINR(st.pendingBalance)}
                </div>
              </div>
              <div className="border border-[#252932] bg-[#181B21] p-3">
                <div className="text-[10px] font-mono-tech uppercase text-[#8E96A4]">Attendance</div>
                <div className="font-display text-xl font-bold text-white tabular-nums mt-0.5">
                  {st.presentDays}d
                </div>
                <div className="text-[10px] text-[#8E96A4] tabular-nums">
                  {st.halfDays}H · {st.absentDays}A · {st.leaveDays}L
                </div>
              </div>
            </div>

            {/* Profile metadata strip */}
            <div className="border border-[#22262E] bg-[#101216] px-4 py-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-[#B0B7C3]">
              <span>
                Credentials:{' '}
                <strong className={detailAgent.hasPassword ? 'text-[#E5B85B]' : 'text-[#F5A623]'}>
                  {detailAgent.hasPassword ? 'Password Configured' : 'Password Not Set'}
                </strong>
              </span>
              {detailAgent.specializations.length > 0 && (
                <span>
                  Skills: <strong className="text-white">{detailAgent.specializations.join(', ')}</strong>
                </span>
              )}
              {detailAgent.lastLoginAt && (
                <span>
                  Last Login:{' '}
                  <strong className="font-mono-tech text-[#D1D6E0]">
                    {new Date(detailAgent.lastLoginAt).toLocaleString('en-IN')}
                  </strong>
                </span>
              )}
            </div>

            {/* Inner Sub-Tabs */}
            <div className="inline-flex border border-[#2D323D] bg-[#181B21] p-1">
              {[
                { key: 'orders' as const, label: `Assigned Orders & Amounts (${st.totalAssigned})` },
                { key: 'payments' as const, label: `Payments & Payouts (${st.agentPayouts.length})` },
                { key: 'attendance' as const, label: `Attendance (${st.agentAttendance.length})` },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setDetailTab(t.key);
                    setDetailFormError('');
                  }}
                  className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    detailTab === t.key
                      ? 'bg-[#F5A623] text-black font-bold'
                      : 'text-[#8E96A4] hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Detail Tab 1: Orders & Amounts */}
            {detailTab === 'orders' && (
              <div className="border border-[#252932] bg-[#14161A] overflow-x-auto">
                {isMechanic ? (
                  st.agentBookings.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#8E96A4]">
                      No vehicle service bookings assigned to {detailAgent.name} yet.
                    </div>
                  ) : (
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#252932] bg-[#101216] text-[11px] font-mono-tech text-[#8E96A4]">
                          <th className="py-2.5 px-3">Booking</th>
                          <th className="py-2.5 px-3">Vehicle &amp; Customer</th>
                          <th className="py-2.5 px-3">Zone</th>
                          <th className="py-2.5 px-3">Job Status</th>
                          <th className="py-2.5 px-3">Payment</th>
                          <th className="py-2.5 px-3 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#21252E]">
                        {st.agentBookings.map((b) => {
                          const total = b.cost_items.reduce((s, ci) => s + ci.amount, 0);
                          return (
                            <tr key={b.id} className="hover:bg-[#1A1D23]">
                              <td className="py-2.5 px-3 font-mono-tech text-[#F5A623] whitespace-nowrap">
                                {b.id}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="text-white font-semibold">{b.vehicle}</div>
                                <div className="text-[11px] text-[#8E96A4]">
                                  {b.customer_name} · {b.service_type}
                                </div>
                                {b.cancellation_reason && (
                                  <div className="text-[11px] text-[#FFB366] mt-0.5">
                                    Reason: {b.cancellation_reason}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-[#B0B7C3]">
                                {b.allocated_zone || detectZoneFromAddress(b.address)}
                              </td>
                              <td className="py-2.5 px-3 font-mono-tech text-[11px] text-[#D1D6E0]">
                                {b.status}
                              </td>
                              <td className="py-2.5 px-3 font-mono-tech text-[11px]">
                                <span
                                  className={
                                    b.payment_status === 'Paid' ? 'text-[#E5B85B]' : 'text-[#FBBF24]'
                                  }
                                >
                                  {b.payment_status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono-tech tabular-nums text-white font-semibold">
                                {formatINR(total)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )
                ) : st.agentOrders.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#8E96A4]">
                    No spare parts delivery orders assigned to {detailAgent.name} yet.
                  </div>
                ) : (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#252932] bg-[#101216] text-[11px] font-mono-tech text-[#8E96A4]">
                        <th className="py-2.5 px-3">Order ID</th>
                        <th className="py-2.5 px-3">Customer &amp; Address</th>
                        <th className="py-2.5 px-3">Items</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Payment</th>
                        <th className="py-2.5 px-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#21252E]">
                      {st.agentOrders.map((o) => (
                        <tr key={o.id} className="hover:bg-[#1A1D23]">
                          <td className="py-2.5 px-3 font-mono-tech text-[#E5B85B] whitespace-nowrap">
                            {o.id}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="text-white font-semibold">{o.customer_name}</div>
                            <div className="text-[11px] text-[#8E96A4] truncate max-w-[260px]">
                              {o.delivery_address}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono-tech text-[11px] text-[#D1D6E0]">
                            {o.items.length} part(s)
                          </td>
                          <td className="py-2.5 px-3 font-mono-tech text-[11px] text-[#F5A623]">
                            {o.status}
                          </td>
                          <td className="py-2.5 px-3 font-mono-tech text-[11px]">
                            <span
                              className={
                                o.paymentStatus === 'Paid' ? 'text-[#E5B85B]' : 'text-[#FBBF24]'
                              }
                            >
                              {o.paymentStatus} · {o.paymentMethod}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-tech tabular-nums text-white font-semibold">
                            {formatINR(o.totalAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* Detail Tab 2: Payments & Payouts */}
            {detailTab === 'payments' && (
              <div className="space-y-4">
                <form
                  noValidate
                  onSubmit={(e) => void handleRecordPayout(e, detailAgent.id)}
                  className="border border-[#262B34] bg-[#181B21] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs items-end"
                >
                  <label className="space-y-1">
                    <span className="text-[#B0B7C3]">Amount (₹) *</span>
                    <input
                      type="number"
                      min={1}
                      value={payoutForm.amount}
                      onChange={(e) => setPayoutForm((p) => ({ ...p, amount: e.target.value }))}
                      placeholder={String(st.pendingBalance || detailAgent.payoutRate)}
                      className="w-full bg-[#111317] border border-[#313744] focus:border-[#E5B85B] text-white px-2.5 py-2 font-mono-tech tabular-nums outline-none"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#B0B7C3]">Jobs</span>
                    <input
                      type="number"
                      min={0}
                      value={payoutForm.jobsCount}
                      onChange={(e) => setPayoutForm((p) => ({ ...p, jobsCount: e.target.value }))}
                      className="w-full bg-[#111317] border border-[#313744] text-white px-2.5 py-2 font-mono-tech tabular-nums outline-none"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#B0B7C3]">Method</span>
                    <select
                      value={payoutForm.paymentMethod}
                      onChange={(e) =>
                        setPayoutForm((p) => ({
                          ...p,
                          paymentMethod: e.target.value as 'UPI' | 'Bank Transfer' | 'Cash',
                        }))
                      }
                      className="w-full bg-[#111317] border border-[#313744] text-white px-2 py-2 outline-none"
                    >
                      <option value="UPI">UPI</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Cash">Cash</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#B0B7C3]">Status</span>
                    <select
                      value={payoutForm.status}
                      onChange={(e) =>
                        setPayoutForm((p) => ({
                          ...p,
                          status: e.target.value as 'Paid' | 'Pending',
                        }))
                      }
                      className="w-full bg-[#111317] border border-[#313744] text-white px-2 py-2 outline-none"
                    >
                      <option value="Paid">Paid</option>
                      <option value="Pending">Pending</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#B0B7C3]">Ref / UTR</span>
                    <input
                      value={payoutForm.referenceId}
                      onChange={(e) => setPayoutForm((p) => ({ ...p, referenceId: e.target.value }))}
                      placeholder="Auto-generated"
                      className="w-full bg-[#111317] border border-[#313744] text-white px-2.5 py-2 font-mono-tech outline-none"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 bg-[#E5B85B] hover:bg-[#93D425] disabled:opacity-50 text-black font-bold cursor-pointer whitespace-nowrap"
                  >
                    + Record Payout
                  </button>
                </form>

                <div className="border border-[#252932] bg-[#14161A] overflow-x-auto">
                  {st.agentPayouts.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#8E96A4]">
                      No payout records logged for {detailAgent.name} yet.
                    </div>
                  ) : (
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#252932] bg-[#101216] text-[11px] font-mono-tech text-[#8E96A4]">
                          <th className="py-2.5 px-3">Period &amp; Ref</th>
                          <th className="py-2.5 px-3">Method</th>
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Jobs</th>
                          <th className="py-2.5 px-3 text-right">Amount</th>
                          <th className="py-2.5 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#21252E]">
                        {st.agentPayouts.map((pay) => (
                          <tr key={pay.id} className="hover:bg-[#1A1D23]">
                            <td className="py-2.5 px-3">
                              <div className="text-white">{pay.periodLabel}</div>
                              <div className="font-mono-tech text-[11px] text-[#8E96A4]">
                                {pay.referenceId}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-[#B0B7C3]">{pay.paymentMethod}</td>
                            <td className="py-2.5 px-3 text-[#8E96A4]">{pay.paidAt}</td>
                            <td className="py-2.5 px-3 font-mono-tech text-[11px]">
                              <span
                                className={
                                  pay.status === 'Paid' ? 'text-[#E5B85B]' : 'text-[#FBBF24]'
                                }
                              >
                                {pay.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tech tabular-nums text-[#D1D6E0]">
                              {pay.jobsCount}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tech tabular-nums font-bold text-[#E5B85B]">
                              {formatINR(pay.amount)}
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleTogglePayoutStatus(pay)}
                                  className="px-2 py-1 border border-[#363D4A] hover:border-[#E5B85B] text-[10px] text-[#D1D6E0] cursor-pointer"
                                >
                                  {pay.status === 'Paid' ? 'Mark Pending' : 'Mark Paid'}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleDeletePayout(pay.id)}
                                  className="p-1 text-[#EF4444] hover:bg-[#241010] cursor-pointer"
                                  title="Delete payout entry"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {/* Detail Tab 3: Attendance Log */}
            {detailTab === 'attendance' && (
              <div className="space-y-4">
                <form
                  noValidate
                  onSubmit={(e) => void handleSaveAttendance(e, detailAgent.id)}
                  className="border border-[#262B34] bg-[#181B21] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs items-end"
                >
                  <label className="space-y-1">
                    <span className="text-[#B0B7C3]">Date</span>
                    <input
                      type="date"
                      value={attForm.date}
                      onChange={(e) => setAttForm((p) => ({ ...p, date: e.target.value }))}
                      className="w-full bg-[#111317] border border-[#313744] text-white px-2.5 py-2 font-mono-tech outline-none"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#B0B7C3]">Status</span>
                    <select
                      value={attForm.status}
                      onChange={(e) =>
                        setAttForm((p) => ({ ...p, status: e.target.value as AttendanceStatus }))
                      }
                      className="w-full bg-[#111317] border border-[#313744] text-white px-2 py-2 outline-none"
                    >
                      <option value="Present">Present</option>
                      <option value="Half Day">Half Day</option>
                      <option value="Absent">Absent</option>
                      <option value="On Leave">On Leave</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#B0B7C3]">Check-In</span>
                    <input
                      value={attForm.checkInTime}
                      onChange={(e) => setAttForm((p) => ({ ...p, checkInTime: e.target.value }))}
                      placeholder="09:00 AM"
                      className="w-full bg-[#111317] border border-[#313744] text-white px-2.5 py-2 font-mono-tech outline-none"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#B0B7C3]">Check-Out</span>
                    <input
                      value={attForm.checkOutTime}
                      onChange={(e) => setAttForm((p) => ({ ...p, checkOutTime: e.target.value }))}
                      placeholder="06:00 PM"
                      className="w-full bg-[#111317] border border-[#313744] text-white px-2.5 py-2 font-mono-tech outline-none"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#B0B7C3]">Notes</span>
                    <input
                      value={attForm.notes}
                      onChange={(e) => setAttForm((p) => ({ ...p, notes: e.target.value }))}
                      placeholder="Shift note"
                      className="w-full bg-[#111317] border border-[#313744] text-white px-2.5 py-2 outline-none"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 bg-[#F5A623] hover:bg-[#E09619] disabled:opacity-50 text-black font-bold cursor-pointer whitespace-nowrap"
                  >
                    + Save Attendance
                  </button>
                </form>

                <div className="border border-[#252932] bg-[#14161A] overflow-x-auto">
                  {st.agentAttendance.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#8E96A4]">
                      No attendance records logged for {detailAgent.name} yet.
                    </div>
                  ) : (
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#252932] bg-[#101216] text-[11px] font-mono-tech text-[#8E96A4]">
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Check-In / Out</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3">Notes</th>
                          <th className="py-2.5 px-3 text-right">Delete</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#21252E]">
                        {st.agentAttendance.map((rec) => (
                          <tr key={rec.id} className="hover:bg-[#1A1D23]">
                            <td className="py-2.5 px-3 font-mono-tech tabular-nums text-[#D1D6E0]">
                              {rec.date}
                            </td>
                            <td className="py-2.5 px-3 font-mono-tech tabular-nums text-[#D1D6E0]">
                              {rec.checkInTime} {rec.checkOutTime ? `→ ${rec.checkOutTime}` : '→ Active'}
                            </td>
                            <td className="py-2.5 px-3 font-mono-tech font-semibold">
                              <span
                                className={
                                  rec.status === 'Present'
                                    ? 'text-[#E5B85B]'
                                    : rec.status === 'Half Day'
                                    ? 'text-[#FBBF24]'
                                    : 'text-[#EF4444]'
                                }
                              >
                                {rec.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-[#8E96A4]">{rec.notes || '—'}</td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleDeleteAttendance(rec.id)}
                                className="p-1 text-[#EF4444] hover:bg-[#241010] cursor-pointer"
                                title="Delete attendance record"
                              >
                                <Trash2 size={12} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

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
                ? 'bg-[#121D0B] border-[#2D4A1B] text-[#E5B85B]'
                : 'bg-[#24120A] border-[#F5A623]/60 text-[#FFB366]'
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Header & Sub-tabs */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#252932] pb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white">
              Smart Job Allocation Desk
            </h2>
            <p className="text-xs text-[#A1A7B3] mt-1">
              Allocate service jobs to logged-in Type 1 Mechanics by 2W/4W class, specialty &amp; city zone, and spare parts orders to logged-in Type 2 Delivery Agents by delivery zone.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex border border-[#2D323D] bg-[#181B21] p-1">
              <button
                type="button"
                data-testid="alloc-tab-mechanics"
                onClick={() => setAllocationTab('mechanics')}
                className={`px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  allocationTab === 'mechanics'
                    ? 'bg-[#F5A623] text-black font-bold'
                    : 'text-[#A1A7B3] hover:text-white'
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
                    ? 'bg-[#E5B85B] text-black font-bold'
                    : 'text-[#A1A7B3] hover:text-white'
                }`}
              >
                <Truck size={13} />
                <span>Parts Orders → Delivery ({loggedInDelivery.length} online)</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => void onRefreshWorkforce()}
              className="p-2 border border-[#313744] bg-[#181B21] hover:border-[#F5A623] text-[#D1D6E0] hover:text-white cursor-pointer"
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
              <div className="flex items-center justify-between text-xs text-[#A1A7B3]">
                <span className="font-semibold text-white">Open Service Bookings ({openBookings.length})</span>
                <span className="font-mono-tech text-[11px]">Select job to allocate</span>
              </div>

              {openBookings.length === 0 ? (
                <div className="p-6 border border-[#262B34] bg-[#14161A] text-center text-xs text-[#8E96A4]">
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
                            ? 'bg-[#1A130B] border-[#F5A623]'
                            : 'bg-[#14161A] border-[#262B34] hover:border-[#4A5263]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tech">
                          <span className="text-[#F5A623] font-semibold">{b.id}</span>
                          <span className="text-[#D1D6E0]">{b.status}</span>
                        </div>
                        <div className="text-sm font-semibold text-white">{b.vehicle}</div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#A1A7B3]">
                          <span>{is2W ? '2-Wheeler' : '4-Wheeler'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{b.service_type}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#E5B85B]">{zone}</span>
                        </div>
                        <div className="text-[11px] text-[#7C8594] pt-1 border-t border-[#22262E] flex items-center justify-between">
                          <span>Assigned: <strong className="text-[#D1D6E0]">{b.assigned_agent || 'Unassigned'}</strong></span>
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
                <div className="p-8 border border-[#262B34] bg-[#14161A] text-center text-xs text-[#8E96A4]">
                  Select a booking on the left to match and allocate an online mechanic.
                </div>
              ) : (
                <div className="border border-[#262B34] bg-[#14161A] p-5 space-y-4">
                  <div className="border-b border-[#22262E] pb-3.5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold text-white">
                        {activeBooking.vehicle}
                      </h3>
                      <span className="font-mono-tech text-xs text-[#F5A623]">{activeBooking.id}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#B0B7C3]">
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
                        <strong className="text-[#E5B85B]">
                          {activeBooking.allocated_zone || detectZoneFromAddress(activeBooking.address)}
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Scope: <strong className="text-white">{activeBooking.service_type}</strong></span>
                    </div>
                    <p className="text-xs text-[#8E96A4] leading-relaxed">
                      Location: {activeBooking.address}
                    </p>
                  </div>

                  {loggedInMechanics.length === 0 && (
                    <div className="p-3.5 bg-[#1F190E] border border-[#F5A623]/50 text-xs text-[#FFB366] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <AlertCircle size={15} className="text-[#F5A623] shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-white block">No Type 1 Mechanics currently logged in</strong>
                          <span>
                            Jobs can only be allocated to mechanics who are logged into the Field Agent App. Create or set a password for a mechanic in &ldquo;Agents &amp; Credentials&rdquo;, then sign in via the Field Agent App.
                          </span>
                        </div>
                      </div>
                      {onSwitchToFieldAgent && (
                        <button
                          type="button"
                          onClick={onSwitchToFieldAgent}
                          className="px-3 py-1.5 bg-[#F5A623] hover:bg-[#E09619] text-black text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <ExternalLink size={12} />
                          <span>Open Field Agent Login</span>
                        </button>
                      )}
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
                              : 'border-[#252932] bg-[#101216] opacity-80'
                          }`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                              <strong className="text-white font-semibold">{m.agent.name}</strong>
                              <span className="font-mono-tech text-[11px] text-[#8E96A4]">
                                {m.agent.staffId} · ID: {m.agent.loginId}
                              </span>
                              <span aria-hidden="true" className="text-[#4A5263]">·</span>
                              <span
                                className={`font-mono-tech text-[11px] font-semibold ${
                                  m.agent.isLoggedIn ? 'text-[#E5B85B]' : 'text-[#EF4444]'
                                }`}
                              >
                                {m.agent.isLoggedIn ? `Online (${m.agent.dutyStatus})` : 'Offline'}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#B0B7C3]">
                              <span>{m.agent.vehicleSpecialty} Mechanic</span>
                              <span aria-hidden="true">·</span>
                              <span>Zone: {m.agent.cityZone}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{stats?.activeCount || 0} active jobs</span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono-tech">
                              <span className={m.vehicleMatch ? 'text-[#E5B85B]' : 'text-[#EF4444]'}>
                                {m.vehicleMatch ? '✓ Vehicle Match' : '✗ Wrong Vehicle Class'}
                              </span>
                              <span className={m.zoneMatch ? 'text-[#E5B85B]' : 'text-[#8E96A4]'}>
                                {m.zoneMatch ? '✓ Same City Zone' : '• Adjacent Zone'}
                              </span>
                              <span className={m.specialistMatch ? 'text-[#E5B85B]' : 'text-[#8E96A4]'}>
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
                            disabled={!m.eligible || busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await onAllocateBooking(activeBooking.id, m.agent, detectedZone);
                                notify(
                                  'success',
                                  `Allocated ${activeBooking.id} to ${m.agent.name} (${m.agent.cityZone}).`
                                );
                              } catch (err: unknown) {
                                notify(
                                  'error',
                                  err instanceof Error ? err.message : 'Failed to allocate booking.'
                                );
                              } finally {
                                setBusy(false);
                              }
                            }}
                            className={`px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 min-h-[38px] transition-colors ${
                              isAlreadyAssigned
                                ? 'bg-[#1D2D13] border border-[#E5B85B] text-[#E5B85B] cursor-pointer'
                                : m.eligible
                                ? 'bg-[#F5A623] hover:bg-[#E09619] text-black cursor-pointer'
                                : 'bg-[#1E222A] border border-[#2F3540] text-[#666666] cursor-not-allowed'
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
              <div className="flex items-center justify-between text-xs text-[#A1A7B3]">
                <span className="font-semibold text-white">Pending Spare Parts Orders ({openOrders.length})</span>
                <span className="font-mono-tech text-[11px]">Select order to allocate</span>
              </div>

              {openOrders.length === 0 ? (
                <div className="p-6 border border-[#262B34] bg-[#14161A] text-center text-xs text-[#8E96A4]">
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
                            ? 'bg-[#141A0E] border-[#E5B85B]'
                            : 'bg-[#14161A] border-[#262B34] hover:border-[#4A5263]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tech">
                          <span className="text-[#E5B85B] font-semibold">{ord.id}</span>
                          <span className="text-[#F5A623]">{ord.status}</span>
                        </div>
                        <div className="text-sm font-semibold text-white">
                          {ord.customer_name} · {formatINR(ord.totalAmount)}
                        </div>
                        <div className="text-[11px] text-[#A1A7B3] truncate">{ord.delivery_address}</div>
                        <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#22262E] text-[#8E96A4]">
                          <span className="text-[#E5B85B]">Zone: {zone}</span>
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
                <div className="p-8 border border-[#262B34] bg-[#14161A] text-center text-xs text-[#8E96A4]">
                  Select a spare parts order on the left to allocate a Delivery Agent.
                </div>
              ) : (
                <div className="border border-[#262B34] bg-[#14161A] p-5 space-y-4">
                  <div className="border-b border-[#22262E] pb-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold text-white">
                        {activeOrder.id} · {activeOrder.items.length} Spare Part(s)
                      </h3>
                      <span className="font-mono-tech text-xs text-[#E5B85B] tabular-nums">
                        {formatINR(activeOrder.totalAmount)}
                      </span>
                    </div>
                    <p className="text-xs text-[#B0B7C3]">
                      Delivery Location: <strong className="text-white">{activeOrder.delivery_address}</strong>
                    </p>
                    <p className="text-xs text-[#8E96A4]">
                      Matched City Zone:{' '}
                      <strong className="text-[#E5B85B]">
                        {activeOrder.delivery_zone || detectZoneFromAddress(activeOrder.delivery_address)}
                      </strong>
                    </p>
                  </div>

                  {loggedInDelivery.length === 0 && (
                    <div className="p-3.5 bg-[#1F190E] border border-[#F5A623]/50 text-xs text-[#FFB366] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <AlertCircle size={15} className="text-[#F5A623] shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-white block">No Type 2 Delivery Agents currently logged in</strong>
                          <span>
                            Delivery orders can only be allocated to logged-in Delivery Agents. Sign in as a Delivery Agent via the Field Agent App to enable live allocation.
                          </span>
                        </div>
                      </div>
                      {onSwitchToFieldAgent && (
                        <button
                          type="button"
                          onClick={onSwitchToFieldAgent}
                          className="px-3 py-1.5 bg-[#E5B85B] hover:bg-[#93D425] text-black text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <ExternalLink size={12} />
                          <span>Open Field Agent Login</span>
                        </button>
                      )}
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
                              : 'border-[#252932] bg-[#101216] opacity-80'
                          }`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 text-xs">
                              <strong className="text-white font-semibold">{m.agent.name}</strong>
                              <span className="font-mono-tech text-[11px] text-[#8E96A4]">
                                {m.agent.staffId} · ID: {m.agent.loginId}
                              </span>
                              <span aria-hidden="true" className="text-[#4A5263]">·</span>
                              <span
                                className={`font-mono-tech text-[11px] font-semibold ${
                                  m.agent.isLoggedIn ? 'text-[#E5B85B]' : 'text-[#EF4444]'
                                }`}
                              >
                                {m.agent.isLoggedIn ? `Online (${m.agent.dutyStatus})` : 'Offline'}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#B0B7C3]">
                              Delivery Zone: <strong className="text-white">{m.agent.cityZone}</strong> · {m.agent.bayUnit} ·{' '}
                              <span className="tabular-nums">{stats?.pendingDeliveryCount || 0} pending</span>
                            </div>
                            <div className="text-[11px] font-mono-tech">
                              <span className={m.zoneMatch ? 'text-[#E5B85B]' : 'text-[#8E96A4]'}>
                                {m.zoneMatch ? '✓ Exact Delivery Location Match' : '• Cross-Zone Available'}
                              </span>
                            </div>
                            {m.blockReason && <p className="text-[11px] text-[#FFB366]">{m.blockReason}</p>}
                          </div>

                          <button
                            type="button"
                            data-testid={`allocate-delivery-${m.agent.id}`}
                            disabled={!m.eligible || busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await onAllocatePartOrder(activeOrder.id, m.agent, detectedZone);
                                notify(
                                  'success',
                                  `Allocated spare parts order ${activeOrder.id} to ${m.agent.name} (${m.agent.cityZone}).`
                                );
                              } catch (err: unknown) {
                                notify(
                                  'error',
                                  err instanceof Error ? err.message : 'Failed to allocate delivery order.'
                                );
                              } finally {
                                setBusy(false);
                              }
                            }}
                            className={`px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 min-h-[38px] ${
                              isAlreadyAssigned
                                ? 'bg-[#1D2D13] border border-[#E5B85B] text-[#E5B85B] cursor-pointer'
                                : m.eligible
                                ? 'bg-[#E5B85B] hover:bg-[#93D425] text-black cursor-pointer'
                                : 'bg-[#1E222A] border border-[#2F3540] text-[#666666] cursor-not-allowed'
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
                ? 'bg-[#121D0B] border-[#2D4A1B] text-[#E5B85B]'
                : 'bg-[#24120A] border-[#F5A623]/60 text-[#FFB366]'
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Credentials Ready Confirmation Banner */}
        {credentialsReady && (
          <div className="p-4 border border-[#32521E] bg-[#111B0B] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-[#E5B85B]">
                <CheckCircle2 size={15} />
                <span>Field Agent Credentials Saved &amp; Ready for Login</span>
              </div>
              <p className="text-xs text-[#D1D6E0]">
                <strong className="text-white">{credentialsReady.name}</strong> ({credentialsReady.staffId} ·{' '}
                {credentialsReady.agentType === 'mechanic' ? 'Type 1 Mechanic' : 'Type 2 Delivery'} ·{' '}
                {credentialsReady.cityZone}) can now sign into the Field Agent App using Login ID:{' '}
                <strong className="font-mono-tech text-[#F5A623]">{credentialsReady.loginId}</strong> and the password you set.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const found = agents.find((a) => a.id === credentialsReady.id);
                  if (found) openAgentDetails(found, 'orders');
                }}
                className="px-3 py-2 border border-[#3B5F23] bg-[#16230F] hover:border-[#E5B85B] text-[#E5B85B] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                View Details
              </button>
              {onSwitchToFieldAgent && (
                <button
                  type="button"
                  onClick={onSwitchToFieldAgent}
                  className="px-3.5 py-2 bg-[#E5B85B] hover:bg-[#93D425] text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <ExternalLink size={13} />
                  <span>Open Field Agent App Login</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setCredentialsReady(null)}
                className="p-2 text-[#8E96A4] hover:text-white cursor-pointer"
                aria-label="Dismiss credentials banner"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}

        {/* Header & Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#252932] pb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white">
              Field Agents &amp; Login Credentials
            </h2>
            <p className="text-xs text-[#A1A7B3] mt-1">
              Add, edit, or remove Type 1 Mechanics (2W/4W specialists) and Type 2 Delivery Agents, assign city zones, and set their Field Agent App Login ID and Password.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void onRefreshWorkforce()}
              className="px-3 py-2.5 border border-[#313744] bg-[#181B21] hover:border-[#E5B85B] text-xs text-[#D1D6E0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap min-h-[40px]"
              title="Sync agent list from server"
            >
              <RefreshCw size={13} />
              <span>Sync List</span>
            </button>
            <button
              type="button"
              data-testid="admin-add-agent-btn"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="px-4 py-2.5 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap min-h-[40px]"
            >
              <UserPlus size={15} />
              <span>{showAddForm ? 'Close Form' : 'Add Field Agent'}</span>
            </button>
          </div>
        </div>

        {/* Add Field Agent Form */}
        {showAddForm && (
          <form
            noValidate
            onSubmit={handleCreateAgent}
            data-testid="add-field-agent-form"
            className="border border-[#F5A623]/50 bg-[#14110D] p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#2A221A] pb-3">
              <h3 className="font-display text-lg font-semibold text-white">
                Register New Field Agent
              </h3>
              <span className="text-[11px] font-mono-tech text-[#E5B85B]">
                Managed via Firebase Authentication
              </span>
            </div>

            {addFormError && (
              <div
                data-testid="add-agent-form-error"
                className="px-3.5 py-2.5 bg-[#24120A] border border-[#F5A623]/70 text-xs text-[#FFB366] flex items-start gap-2"
              >
                <AlertCircle size={14} className="shrink-0 mt-0.5 text-[#F5A623]" />
                <span>{addFormError}</span>
              </div>
            )}

            {/* Classification Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() =>
                  setNewAgentForm((prev) => ({ ...prev, agentType: 'mechanic', payoutRate: '550' }))
                }
                className={`p-3.5 border text-left cursor-pointer transition-colors ${
                  newAgentForm.agentType === 'mechanic'
                    ? 'bg-[#1F190E] border-[#F5A623] text-white'
                    : 'bg-[#14161A] border-[#2D323D] text-[#8E96A4] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Wrench size={14} className="text-[#F5A623]" />
                  <span>Type 1 — Mechanic</span>
                </div>
                <p className="text-[11px] text-[#A1A7B3] mt-1">
                  Assigned vehicle jobs (2W/4W), add/remove customer estimations only, view own records.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  setNewAgentForm((prev) => ({ ...prev, agentType: 'delivery', payoutRate: '180' }))
                }
                className={`p-3.5 border text-left cursor-pointer transition-colors ${
                  newAgentForm.agentType === 'delivery'
                    ? 'bg-[#141F0C] border-[#E5B85B] text-white'
                    : 'bg-[#14161A] border-[#2D323D] text-[#8E96A4] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Truck size={14} className="text-[#E5B85B]" />
                  <span>Type 2 — Delivery Agent</span>
                </div>
                <p className="text-[11px] text-[#A1A7B3] mt-1">
                  Delivers spare parts bookings by city location, views allocated, pending &amp; delivered records.
                </p>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <label className="space-y-1.5">
                <span className="block text-[#B0B7C3]">Full Name *</span>
                <input
                  required
                  value={newAgentForm.name}
                  onChange={(e) => setNewAgentForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Suresh Gowda"
                  className="w-full bg-[#14161A] border border-[#323845] focus:border-[#F5A623] text-white px-3 py-2.5 outline-none"
                />
              </label>

              <label className="space-y-1.5">
                <span className="block text-[#B0B7C3]">Phone Number *</span>
                <input
                  required
                  value={newAgentForm.phone}
                  onChange={(e) => setNewAgentForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="+91 98800 11223"
                  className="w-full bg-[#14161A] border border-[#323845] focus:border-[#F5A623] text-white px-3 py-2.5 font-mono-tech outline-none"
                />
              </label>

              <label className="space-y-1.5">
                <span className="block text-[#B0B7C3]">Allocated City Zone *</span>
                <select
                  value={newAgentForm.cityZone}
                  onChange={(e) => setNewAgentForm((p) => ({ ...p, cityZone: e.target.value }))}
                  className="w-full bg-[#14161A] border border-[#323845] focus:border-[#F5A623] text-white px-3 py-2.5 outline-none cursor-pointer"
                >
                  {CITY_ZONES.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="block text-[#B0B7C3]">Staff Email Address (Firebase Auth) *</span>
                <input
                  required
                  type="email"
                  data-testid="new-agent-login-id"
                  value={newAgentForm.loginId}
                  onChange={(e) =>
                    setNewAgentForm((p) => ({
                      ...p,
                      loginId: e.target.value.trim().toLowerCase(),
                    }))
                  }
                  placeholder="staff@domain.com"
                  className="w-full bg-[#14161A] border border-[#323845] focus:border-[#F5A623] text-white px-3 py-2.5 font-mono-tech outline-none"
                />
              </label>

              <label className="space-y-1.5">
                <span className="block text-[#B0B7C3]">Initial Password * (min {MIN_PASSWORD_LENGTH} chars)</span>
                <div className="relative">
                  <input
                    required
                    type={showNewPassword ? 'text' : 'password'}
                    data-testid="new-agent-password"
                    value={newAgentForm.password}
                    onChange={(e) => setNewAgentForm((p) => ({ ...p, password: e.target.value }))}
                    placeholder={`Min ${MIN_PASSWORD_LENGTH} characters`}
                    className="w-full bg-[#14161A] border border-[#323845] focus:border-[#F5A623] text-white pl-3 pr-9 py-2.5 font-mono-tech outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E96A4] hover:text-white cursor-pointer"
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  >
                    {showNewPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </label>

              <label className="space-y-1.5">
                <span className="block text-[#B0B7C3]">
                  Payout Rate ({newAgentForm.agentType === 'mechanic' ? '₹ / Service Job' : '₹ / Delivery'})
                </span>
                <input
                  type="number"
                  min={0}
                  value={newAgentForm.payoutRate}
                  onChange={(e) => setNewAgentForm((p) => ({ ...p, payoutRate: e.target.value }))}
                  placeholder={newAgentForm.agentType === 'mechanic' ? '550' : '180'}
                  className="w-full bg-[#14161A] border border-[#323845] focus:border-[#F5A623] text-white px-3 py-2.5 font-mono-tech tabular-nums outline-none"
                />
              </label>

              <label className="space-y-1.5">
                <span className="block text-[#B0B7C3]">Mobile Bay / Delivery Vehicle</span>
                <input
                  value={newAgentForm.bayUnit}
                  onChange={(e) => setNewAgentForm((p) => ({ ...p, bayUnit: e.target.value }))}
                  placeholder={newAgentForm.agentType === 'mechanic' ? 'Van Unit 08 · Banjara Hills' : 'Cargo EV-05 · Madhapur'}
                  className="w-full bg-[#14161A] border border-[#323845] focus:border-[#F5A623] text-white px-3 py-2.5 outline-none"
                />
              </label>

              {newAgentForm.agentType === 'mechanic' && (
                <label className="space-y-1.5">
                  <span className="block text-[#B0B7C3]">Vehicle Classification *</span>
                  <select
                    value={newAgentForm.vehicleSpecialty}
                    onChange={(e) =>
                      setNewAgentForm((p) => ({
                        ...p,
                        vehicleSpecialty: e.target.value as VehicleSpecialty,
                      }))
                    }
                    className="w-full bg-[#14161A] border border-[#323845] focus:border-[#F5A623] text-white px-3 py-2.5 outline-none cursor-pointer"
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
                <span className="block text-xs text-[#B0B7C3]">Mechanic Specializations:</span>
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
                            ? 'bg-[#1F190E] border-[#F5A623] text-[#F5A623] font-semibold'
                            : 'bg-[#14161A] border-[#2D323D] text-[#8E96A4] hover:text-white'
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

            {addFormError && (
              <div className="px-3.5 py-2.5 bg-[#24120A] border border-[#F5A623]/60 text-xs text-[#FFB366]">
                {addFormError}
              </div>
            )}

            <div className="pt-3 border-t border-[#2A221A] flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false);
                  setAddFormError('');
                }}
                className="px-4 py-2 border border-[#363D4A] text-xs text-[#B0B7C3] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                data-testid="submit-new-agent-btn"
                className="px-5 py-2 bg-[#F5A623] hover:bg-[#E09619] disabled:opacity-50 text-black text-xs font-bold cursor-pointer"
              >
                {busy ? 'Creating...' : 'Create Agent & Set Login'}
              </button>
            </div>
          </form>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex border border-[#2D323D] bg-[#181B21] p-1">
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
                    ? 'bg-[#262B34] text-white'
                    : 'text-[#8E96A4] hover:text-white'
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
              className="pl-8 pr-3 py-2 bg-[#14161A] border border-[#2D323D] focus:border-[#F5A623] text-xs text-white outline-none w-60"
            />
          </div>
        </div>

        {/* Agent Directory Table */}
        <div className="border border-[#262B34] bg-[#14161A] overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#252932] bg-[#101216] text-[11px] font-mono-tech text-[#8E96A4]">
                <th className="py-3 px-4">Agent &amp; Login ID</th>
                <th className="py-3 px-4">Classification</th>
                <th className="py-3 px-4">City Zone &amp; Unit</th>
                <th className="py-3 px-4">Status &amp; Credentials</th>
                <th className="py-3 px-4 text-right">Payout Rate</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222730]">
              {filteredAgents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 px-4 text-center text-xs text-[#8E96A4]">
                    No field agents match the current filter. Click &ldquo;Add Field Agent&rdquo; above to create one.
                  </td>
                </tr>
              ) : (
                filteredAgents.map((agent) => (
                  <tr key={agent.id} className="hover:bg-[#1A1D23] transition-colors">
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => openAgentDetails(agent)}
                        className="font-semibold text-white hover:text-[#F5A623] text-left cursor-pointer"
                      >
                        {agent.name}
                      </button>
                      <div className="font-mono-tech text-[11px] text-[#A1A7B3] mt-0.5">
                        Login: <strong className="text-[#F5A623]">{agent.loginId}</strong> · {agent.staffId}
                      </div>
                      <div className="text-[11px] text-[#7C8594]">{agent.phone}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-white">
                        {agent.agentType === 'mechanic'
                          ? `Type 1 · ${agent.vehicleSpecialty} Mechanic`
                          : 'Type 2 · Delivery Agent'}
                      </div>
                      {agent.specializations.length > 0 && (
                        <div className="text-[11px] text-[#8E96A4] mt-0.5 max-w-[230px]">
                          {agent.specializations.join(' · ')}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-[#E5E5E5]">{agent.cityZone}</div>
                      <div className="text-[11px] text-[#7C8594] mt-0.5">{agent.bayUnit}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono-tech text-[11px] space-y-0.5">
                      <div className={agent.isLoggedIn ? 'text-[#E5B85B] font-semibold' : 'text-[#8E96A4]'}>
                        {agent.isLoggedIn ? `Logged In (${agent.dutyStatus})` : 'Offline'}
                      </div>
                      <div className={agent.hasPassword ? 'text-[#D1D6E0]' : 'text-[#F5A623]'}>
                        {agent.hasPassword ? 'Password Configured' : 'Set Password Required'}
                      </div>
                      {!agent.active && <div className="text-[#EF4444]">Suspended</div>}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tech tabular-nums text-white">
                      {formatINR(agent.payoutRate)}
                      <span className="block text-[10px] text-[#7C8594]">
                        {agent.agentType === 'mechanic' ? 'per job' : 'per delivery'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {confirmDeleteId === agent.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRemoveAgent(agent)}
                            className="px-2.5 py-1.5 bg-[#EF4444] hover:bg-[#DC2626] text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            Confirm Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 border border-[#363D4A] text-[11px] text-[#D1D6E0] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            data-testid={`view-agent-details-${agent.id}`}
                            onClick={() => openAgentDetails(agent)}
                            className="px-2.5 py-1.5 border border-[#2C4719] hover:border-[#E5B85B] bg-[#131C0E] text-[#E5B85B] text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            title="View orders, amounts, payments & attendance"
                          >
                            <FileText size={11} />
                            <span>Details</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditAgentModal(agent)}
                            className="px-2.5 py-1.5 border border-[#363D4A] hover:border-[#F5A623] bg-[#1B1F26] text-white text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            title="Edit profile, classification, zone, Login ID or Password"
                          >
                            {agent.hasPassword ? (
                              <Pencil size={11} className="text-[#F5A623]" />
                            ) : (
                              <KeyRound size={12} className="text-[#F5A623]" />
                            )}
                            <span>{agent.hasPassword ? 'Edit' : 'Set Password'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleActive(agent)}
                            className="px-2.5 py-1.5 border border-[#363D4A] hover:border-white bg-[#1B1F26] text-[11px] text-[#D1D6E0] cursor-pointer whitespace-nowrap"
                          >
                            {agent.active ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(agent.id)}
                            className="p-1.5 border border-[#3A1E1E] hover:border-[#EF4444] bg-[#1B1010] text-[#EF4444] cursor-pointer"
                            title={`Remove ${agent.name}`}
                            aria-label={`Remove ${agent.name}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {renderAgentDetailModal()}
        {renderEditAgentModal()}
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
              ? 'bg-[#121D0B] border-[#2D4A1B] text-[#E5B85B]'
              : 'bg-[#24120A] border-[#F5A623]/60 text-[#FFB366]'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header & Sub-Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#252932] pb-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">
            Work Status, Attendance, Records &amp; Payments
          </h2>
          <p className="text-xs text-[#A1A7B3] mt-1">
            Monitor live agent login/work status, daily check-in attendance, complete job/delivery history, and payout settlements.
          </p>
        </div>

        <div className="inline-flex border border-[#2D323D] bg-[#181B21] p-1 shrink-0">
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
                  ? 'bg-[#F5A623] text-black font-bold'
                  : 'text-[#8E96A4] hover:text-white'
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
          <div className="border border-[#262B34] bg-[#14161A] overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#252932] bg-[#101216] text-[11px] font-mono-tech text-[#8E96A4]">
                  <th className="py-3 px-4">Agent</th>
                  <th className="py-3 px-4">Type &amp; Zone</th>
                  <th className="py-3 px-4">Live Status</th>
                  <th className="py-3 px-4 text-right">Assigned / Done</th>
                  <th className="py-3 px-4 text-right">Order Amount</th>
                  <th className="py-3 px-4 text-right">Earned / Paid / Due</th>
                  <th className="py-3 px-4 text-right">Attendance</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222730]">
                {agents.map((agent) => {
                  const st = agentStatsMap.get(agent.id);
                  const isSelected = selectedAgentForRecord?.id === agent.id;
                  return (
                    <tr
                      key={agent.id}
                      className={isSelected ? 'bg-[#19140E]' : 'hover:bg-[#1A1D23]'}
                    >
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => openAgentDetails(agent)}
                          className="font-semibold text-white hover:text-[#F5A623] text-left cursor-pointer"
                        >
                          {agent.name}
                        </button>
                        <div className="font-mono-tech text-[11px] text-[#7C8594]">
                          {agent.staffId} · {agent.loginId}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-[#E5E5E5]">
                          {agent.agentType === 'mechanic'
                            ? `Mechanic (${agent.vehicleSpecialty})`
                            : 'Delivery Agent'}
                        </div>
                        <div className="text-[11px] text-[#8E96A4]">{agent.cityZone}</div>
                      </td>
                      <td className="py-3 px-4 font-mono-tech text-[11px]">
                        <span className={agent.isLoggedIn ? 'text-[#E5B85B] font-semibold' : 'text-[#7C8594]'}>
                          {agent.isLoggedIn ? `Online · ${agent.dutyStatus}` : 'Offline'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tech tabular-nums text-white">
                        {st?.totalAssigned || 0} /{' '}
                        <span className="text-[#E5B85B]">
                          {agent.agentType === 'mechanic'
                            ? st?.completedCount || 0
                            : st?.deliveredCount || 0}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tech tabular-nums text-white">
                        {formatINR(st?.totalOrderAmount || 0)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tech text-[11px] tabular-nums whitespace-nowrap">
                        <span className="text-[#F5A623]">{formatINR(st?.totalEarned || 0)}</span>
                        <span className="text-[#555555]"> / </span>
                        <span className="text-[#E5B85B]">{formatINR(st?.totalPaid || 0)}</span>
                        <span className="text-[#555555]"> / </span>
                        <span className="text-white">{formatINR(st?.pendingBalance || 0)}</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tech text-[11px] tabular-nums text-[#D1D6E0]">
                        {st?.presentDays || 0}P · {st?.halfDays || 0}H · {st?.absentDays || 0}A
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedRecordAgentId(agent.id)}
                            className="px-2 py-1 border border-[#363D4A] hover:border-[#F5A623] text-[11px] text-[#D1D6E0] hover:text-white cursor-pointer"
                          >
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => openAgentDetails(agent)}
                            className="px-2.5 py-1 border border-[#2C4719] hover:border-[#E5B85B] bg-[#131C0E] text-[11px] text-[#E5B85B] cursor-pointer"
                          >
                            Full Details
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {selectedAgentForRecord && selectedAgentStats && (
            <div className="border border-[#262B34] bg-[#14161A] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#22262E] pb-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-white">
                    Work Record · {selectedAgentForRecord.name}
                  </h3>
                  <p className="text-[11px] text-[#8E96A4]">
                    {selectedAgentForRecord.agentType === 'mechanic'
                      ? `Type 1 Mechanic (${selectedAgentForRecord.vehicleSpecialty}) · ${selectedAgentForRecord.cityZone}`
                      : `Type 2 Delivery Agent · ${selectedAgentForRecord.cityZone}`}
                  </p>
                </div>
                <span className="font-mono-tech text-xs text-[#E5B85B] tabular-nums">
                  Rate: {formatINR(selectedAgentForRecord.payoutRate)} /{' '}
                  {selectedAgentForRecord.agentType === 'mechanic' ? 'job' : 'delivery'}
                </span>
              </div>

              {selectedAgentForRecord.agentType === 'mechanic' ? (
                selectedAgentStats.agentBookings.length === 0 ? (
                  <p className="text-xs text-[#7C8594] py-4 text-center">
                    No service bookings allocated to {selectedAgentForRecord.name} yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#222730] text-xs">
                    {selectedAgentStats.agentBookings.map((b) => (
                      <div key={b.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono-tech text-[#F5A623] mr-2">{b.id}</span>
                          <strong className="text-white">{b.vehicle}</strong>
                          <span className="text-[#8E96A4] ml-2">· {b.customer_name}</span>
                          {b.cancellation_reason && (
                            <div className="text-[11px] text-[#FFB366] mt-0.5">
                              Cancel note: {b.cancellation_reason}
                            </div>
                          )}
                        </div>
                        <div className="font-mono-tech text-[11px] flex items-center gap-3 tabular-nums">
                          <span className="text-[#D1D6E0]">{b.status}</span>
                          <span className="text-[#E5B85B]">
                            {formatINR(b.cost_items.reduce((s, i) => s + i.amount, 0))}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : selectedAgentStats.agentOrders.length === 0 ? (
                <p className="text-xs text-[#7C8594] py-4 text-center">
                  No spare parts deliveries allocated to {selectedAgentForRecord.name} yet.
                </p>
              ) : (
                <div className="divide-y divide-[#222730] text-xs">
                  {selectedAgentStats.agentOrders.map((o) => (
                    <div key={o.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono-tech text-[#E5B85B] mr-2">{o.id}</span>
                        <strong className="text-white">{o.customer_name}</strong>
                        <span className="text-[#8E96A4] ml-2">· {o.delivery_address}</span>
                      </div>
                      <div className="font-mono-tech text-[11px] flex items-center gap-3 tabular-nums">
                        <span className="text-[#F5A623]">{o.status}</span>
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
            noValidate
            onSubmit={handleSaveAttendance}
            className="lg:col-span-4 border border-[#262B34] bg-[#14161A] p-5 space-y-3.5 text-xs h-fit"
          >
            <h3 className="font-display text-base font-semibold text-white border-b border-[#22262E] pb-2.5">
              Mark / Update Attendance
            </h3>
            {attFormError && (
              <div className="px-3 py-2 bg-[#24120A] border border-[#F5A623]/60 text-[11px] text-[#FFB366]">
                {attFormError}
              </div>
            )}

            <label className="block space-y-1">
              <span className="text-[#B0B7C3]">Field Agent</span>
              <select
                value={attForm.agentId || agents[0]?.id || ''}
                onChange={(e) => setAttForm((p) => ({ ...p, agentId: e.target.value }))}
                className="w-full bg-[#1A1D23] border border-[#2D2D2D] text-white px-3 py-2 outline-none"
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
                <span className="text-[#B0B7C3]">Date</span>
                <input
                  type="date"
                  value={attForm.date}
                  onChange={(e) => setAttForm((p) => ({ ...p, date: e.target.value }))}
                  className="w-full bg-[#1A1D23] border border-[#2D2D2D] text-white px-2.5 py-2 font-mono-tech outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[#B0B7C3]">Status</span>
                <select
                  value={attForm.status}
                  onChange={(e) => setAttForm((p) => ({ ...p, status: e.target.value as AttendanceStatus }))}
                  className="w-full bg-[#1A1D23] border border-[#2D2D2D] text-white px-2.5 py-2 outline-none"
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
                <span className="text-[#B0B7C3]">Check-In</span>
                <input
                  value={attForm.checkInTime}
                  onChange={(e) => setAttForm((p) => ({ ...p, checkInTime: e.target.value }))}
                  placeholder="09:00 AM"
                  className="w-full bg-[#1A1D23] border border-[#2D2D2D] text-white px-2.5 py-2 font-mono-tech outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[#B0B7C3]">Check-Out</span>
                <input
                  value={attForm.checkOutTime}
                  onChange={(e) => setAttForm((p) => ({ ...p, checkOutTime: e.target.value }))}
                  placeholder="06:00 PM"
                  className="w-full bg-[#1A1D23] border border-[#2D2D2D] text-white px-2.5 py-2 font-mono-tech outline-none"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[#B0B7C3]">Shift Notes</span>
              <input
                value={attForm.notes}
                onChange={(e) => setAttForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Optional note"
                className="w-full bg-[#1A1D23] border border-[#2D2D2D] text-white px-3 py-2 outline-none"
              />
            </label>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 bg-[#F5A623] hover:bg-[#E09619] text-black font-bold cursor-pointer"
            >
              Save Attendance
            </button>
          </form>

          <div className="lg:col-span-8 border border-[#262B34] bg-[#14161A] overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#252932] bg-[#101216] text-[11px] font-mono-tech text-[#8E96A4]">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Agent</th>
                  <th className="py-3 px-4">Zone</th>
                  <th className="py-3 px-4">Check-In / Out</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222730]">
                {attendance.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#1A1D23]">
                    <td className="py-3 px-4 font-mono-tech tabular-nums text-[#D1D6E0]">{rec.date}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-white">{rec.agentName}</div>
                      <div className="text-[11px] text-[#7C8594]">
                        {rec.agentType === 'mechanic' ? 'Type 1 · Mechanic' : 'Type 2 · Delivery'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#B0B7C3]">{rec.cityZone}</td>
                    <td className="py-3 px-4 font-mono-tech tabular-nums text-[#D1D6E0]">
                      {rec.checkInTime} {rec.checkOutTime ? `→ ${rec.checkOutTime}` : '→ Active'}
                    </td>
                    <td className="py-3 px-4 font-mono-tech font-semibold">
                      <span
                        className={
                          rec.status === 'Present'
                            ? 'text-[#E5B85B]'
                            : rec.status === 'Half Day'
                            ? 'text-[#FBBF24]'
                            : 'text-[#EF4444]'
                        }
                      >
                        {rec.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDeleteAttendance(rec.id)}
                        className="p-1 text-[#EF4444] hover:bg-[#241010] cursor-pointer"
                        title="Delete attendance record"
                      >
                        <Trash2 size={12} />
                      </button>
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
            noValidate
            onSubmit={handleRecordPayout}
            className="lg:col-span-4 border border-[#262B34] bg-[#14161A] p-5 space-y-3.5 text-xs h-fit"
          >
            <h3 className="font-display text-base font-semibold text-white border-b border-[#22262E] pb-2.5">
              Record Agent Payout
            </h3>
            {payoutFormError && (
              <div className="px-3 py-2 bg-[#24120A] border border-[#F5A623]/60 text-[11px] text-[#FFB366]">
                {payoutFormError}
              </div>
            )}

            <label className="block space-y-1">
              <span className="text-[#B0B7C3]">Select Agent</span>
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
                className="w-full bg-[#1A1D23] border border-[#2D2D2D] text-white px-3 py-2 outline-none"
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
                <span className="text-[#B0B7C3]">Amount (₹) *</span>
                <input
                  required
                  type="number"
                  min={1}
                  value={payoutForm.amount}
                  onChange={(e) => setPayoutForm((p) => ({ ...p, amount: e.target.value }))}
                  placeholder="2500"
                  className="w-full bg-[#1A1D23] border border-[#2D2D2D] text-white px-3 py-2 font-mono-tech tabular-nums outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[#B0B7C3]">Jobs Settled</span>
                <input
                  type="number"
                  min={0}
                  value={payoutForm.jobsCount}
                  onChange={(e) => setPayoutForm((p) => ({ ...p, jobsCount: e.target.value }))}
                  className="w-full bg-[#1A1D23] border border-[#2D2D2D] text-white px-3 py-2 font-mono-tech tabular-nums outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[#B0B7C3]">Method</span>
                <select
                  value={payoutForm.paymentMethod}
                  onChange={(e) =>
                    setPayoutForm((p) => ({
                      ...p,
                      paymentMethod: e.target.value as 'UPI' | 'Bank Transfer' | 'Cash',
                    }))
                  }
                  className="w-full bg-[#1A1D23] border border-[#2D2D2D] text-white px-2.5 py-2 outline-none"
                >
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[#B0B7C3]">UTR / Ref ID</span>
                <input
                  value={payoutForm.referenceId}
                  onChange={(e) => setPayoutForm((p) => ({ ...p, referenceId: e.target.value }))}
                  placeholder="Auto-generated"
                  className="w-full bg-[#1A1D23] border border-[#2D2D2D] text-white px-2.5 py-2 font-mono-tech outline-none"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[#B0B7C3]">Settlement Period</span>
              <input
                value={payoutForm.periodLabel}
                onChange={(e) => setPayoutForm((p) => ({ ...p, periodLabel: e.target.value }))}
                className="w-full bg-[#1A1D23] border border-[#2D2D2D] text-white px-3 py-2 outline-none"
              />
            </label>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 bg-[#E5B85B] hover:bg-[#93D425] text-black font-bold cursor-pointer"
            >
              Record Payout Settlement
            </button>
          </form>

          <div className="lg:col-span-8 space-y-4">
            <div className="border border-[#262B34] bg-[#14161A] overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#252932] bg-[#101216] text-[11px] font-mono-tech text-[#8E96A4]">
                    <th className="py-3 px-4">Agent</th>
                    <th className="py-3 px-4">Period &amp; Ref</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Jobs</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#222730]">
                  {payouts.map((pay) => (
                    <tr key={pay.id} className="hover:bg-[#1A1D23]">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-white">{pay.agentName}</div>
                        <div className="text-[11px] text-[#7C8594]">{pay.paidAt}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-[#D1D6E0]">{pay.periodLabel}</div>
                        <div className="font-mono-tech text-[11px] text-[#8E96A4]">{pay.referenceId}</div>
                      </td>
                      <td className="py-3 px-4 text-[#B0B7C3]">{pay.paymentMethod}</td>
                      <td className="py-3 px-4 font-mono-tech text-[11px]">
                        <span className={pay.status === 'Paid' ? 'text-[#E5B85B]' : 'text-[#FBBF24]'}>
                          {pay.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tech tabular-nums text-[#D1D6E0]">
                        {pay.jobsCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tech tabular-nums font-bold text-[#E5B85B]">
                        {formatINR(pay.amount)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleTogglePayoutStatus(pay)}
                            className="px-2 py-1 border border-[#363D4A] hover:border-[#E5B85B] text-[10px] text-[#D1D6E0] cursor-pointer"
                          >
                            {pay.status === 'Paid' ? 'Pending' : 'Paid'}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeletePayout(pay.id)}
                            className="p-1 text-[#EF4444] hover:bg-[#241010] cursor-pointer"
                            title="Delete payout entry"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {renderAgentDetailModal()}
      {renderEditAgentModal()}
    </div>
  );
}
