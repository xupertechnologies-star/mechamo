import React, { useState, useMemo } from 'react';
import {
  ArrowRight,
  Bike,
  Calendar,
  Camera,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  FileText,
  MapPin,
  Phone,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Wrench,
  X,
  Package,
  Truck,
  Users,
  UserCheck,
  ClipboardList,
} from 'lucide-react';
import {
  Booking,
  CostItem,
  EvidencePhoto,
  formatINR,
  STATUS_STEPS,
  AgentProfile,
  PartDeliveryOrder,
} from '../data/seedData';
import {
  FieldAgentRecord,
  AgentAttendanceRecord,
  AgentPayoutRecord,
} from '../data/fieldAgents';
import { StatusIndicator, Timeline } from './Timeline';
import { AgentDeliveryDateTimePicker } from './DateTimePicker';
import { VehicleCatalogEstimator } from './VehicleCatalogEstimator';
import { CatalogManagerModal } from './CatalogManagerModal';
import { AgentDeliveryTracker } from './AgentDeliveryTracker';
import { AdminWorkforceManager } from './AdminWorkforceManager';
import {
  RegistrationCardScanner,
  ExtractedRCDetails,
  matchExtractedToCatalog,
} from './RegistrationCardScanner';
import { getStoredVehicleModels, isTwoWheeler } from '../data/vehicleCatalog';
import { CalendarPicker, ClockSlotPicker, formatReadableDate } from './DateTimePicker';

interface AgentDashboardProps {
  bookings: Booking[];
  selectedBookingId: string;
  onSelectBookingId: (id: string) => void;
  onUpdateBooking: (id: string, updates: Partial<Booking>) => void;
  onSwitchToCustomerBook?: () => void;
  currentAgent?: AgentProfile;
  onLogoutAgent?: () => void;
  partOrders?: PartDeliveryOrder[];
  onUpdatePartOrder?: (id: string, updates: Partial<PartDeliveryOrder>) => void;
  onCreateBooking?: (newBooking: {
    customer_name: string;
    phone: string;
    address: string;
    vehicle: string;
    service_type: Booking['service_type'];
    preferred_date: string;
    preferred_time: string;
    problem_description: string;
    photoUrl?: string;
    cost_items?: CostItem[];
  }) => Booking | Promise<Booking>;
  fieldAgents?: FieldAgentRecord[];
  attendanceRecords?: AgentAttendanceRecord[];
  payoutRecords?: AgentPayoutRecord[];
  onRefreshWorkforce?: () => Promise<void>;
  onAgentsChange?: (agents: FieldAgentRecord[]) => void;
  onAttendanceChange?: (records: AgentAttendanceRecord[]) => void;
  onPayoutsChange?: (payouts: AgentPayoutRecord[]) => void;
  onBookingsChange?: (bookings: Booking[]) => void;
  onPartOrdersChange?: (orders: PartDeliveryOrder[]) => void;
  onSessionExpired?: (message?: string) => void;
  onSwitchToFieldAgent?: () => void;
  onAllocateBooking?: (bookingId: string, agent: FieldAgentRecord, zone: string) => Promise<void> | void;
  onAllocatePartOrder?: (orderId: string, agent: FieldAgentRecord, zone: string) => Promise<void> | void;
}

export function AgentDashboard({
  bookings,
  selectedBookingId,
  onSelectBookingId,
  onUpdateBooking,
  onSwitchToCustomerBook,
  currentAgent,
  onLogoutAgent,
  partOrders = [],
  onUpdatePartOrder,
  onCreateBooking,
  fieldAgents = [],
  attendanceRecords = [],
  payoutRecords = [],
  onRefreshWorkforce,
  onAgentsChange,
  onAttendanceChange,
  onPayoutsChange,
  onBookingsChange,
  onPartOrdersChange,
  onSessionExpired,
  onSwitchToFieldAgent,
  onAllocateBooking,
  onAllocatePartOrder,
}: AgentDashboardProps) {
  const [activeSection, setActiveSection] = useState<
    'service-jobs' | 'part-deliveries' | 'job-allocation' | 'agents' | 'work-ops'
  >('service-jobs');
  const onlineAgentsCount = fieldAgents.filter((a) => a.active && a.isLoggedIn).length;
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [kpiFilter, setKpiFilter] = useState<
    'ALL' | 'OPEN' | 'IN_PROGRESS' | 'DUE_TODAY' | 'AWAITING_PAYMENT'
  >('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const queueSectionRef = React.useRef<HTMLDivElement | null>(null);
  const [detailClosed, setDetailClosed] = useState<boolean>(false);
  const [catalogModalOpen, setCatalogModalOpen] = useState<boolean>(false);
  const [catalogManagerOpen, setCatalogManagerOpen] = useState<boolean>(false);

  // Systematic sorting and vehicle category filtering state
  const [sortOrder, setSortOrder] = useState<
    'priority' | 'date-desc' | 'date-asc' | 'vehicle' | 'type' | 'amount-desc'
  >('priority');
  const [vehicleCategoryFilter, setVehicleCategoryFilter] = useState<'ALL' | '2-Wheeler' | '4-Wheeler'>('ALL');
  const [expandedCardId, setExpandedCardId] = useState<string | null>(selectedBookingId || null);

  // In-console Agent New Booking with Parts Cost Estimator state
  const [newBookingModalOpen, setNewBookingModalOpen] = useState<boolean>(false);
  const [estimatorForNewBookingOpen, setEstimatorForNewBookingOpen] = useState<boolean>(false);
  const [newBookingCostItems, setNewBookingCostItems] = useState<CostItem[]>([]);
  const [newBookingPackage, setNewBookingPackage] = useState<string>('');
  const [newBookingError, setNewBookingError] = useState<string>('');

  const [newBookingForm, setNewBookingForm] = useState(() => {
    const tom = new Date();
    tom.setDate(tom.getDate() + 1);
    return {
      customer_name: '',
      phone: '',
      address: '',
      vehicle: '2022 Hyundai Creta · TS 09 MJ 2846',
      service_type: 'Repair & service' as Booking['service_type'],
      preferred_date: formatReadableDate(tom),
      preferred_time: '10:00 AM – 12:00 PM',
      problem_description: '',
    };
  });

  // Agent vehicle catalog selection for new bookings
  const agentVehicleCatalog = getStoredVehicleModels();
  const agentAvailableBrands = Array.from(new Set(agentVehicleCatalog.map((m) => m.brand)));
  const [agentNewBrand, setAgentNewBrand] = useState<string>('Hyundai');
  const [agentNewModel, setAgentNewModel] = useState<string>('Creta');
  const [agentNewYear, setAgentNewYear] = useState<number>(2022);
  const [agentNewRegPlate, setAgentNewRegPlate] = useState<string>('TS 09 MJ 2846');

  const handleAgentBrandChange = (brand: string) => {
    setAgentNewBrand(brand);
    const models = agentVehicleCatalog.filter((m) => m.brand === brand);
    if (models.length > 0) {
      const first = models[0];
      setAgentNewModel(first.model);
      const chosenYear = first.years.includes(agentNewYear) ? agentNewYear : first.years[0];
      setAgentNewYear(chosenYear);
      const formatted = `${chosenYear} ${brand} ${first.model} · ${agentNewRegPlate.trim() || first.defaultRegPrefix + ' 1001'}`;
      setNewBookingForm((prev) => ({ ...prev, vehicle: formatted }));
    }
  };

  const handleAgentModelChange = (modelName: string) => {
    setAgentNewModel(modelName);
    const modelDef = agentVehicleCatalog.find((m) => m.brand === agentNewBrand && m.model === modelName);
    if (modelDef) {
      const chosenYear = modelDef.years.includes(agentNewYear) ? agentNewYear : modelDef.years[0];
      setAgentNewYear(chosenYear);
      const formatted = `${chosenYear} ${agentNewBrand} ${modelName} · ${agentNewRegPlate.trim() || modelDef.defaultRegPrefix + ' 1001'}`;
      setNewBookingForm((prev) => ({ ...prev, vehicle: formatted }));
    }
  };

  const handleAgentYearChange = (yearNum: number) => {
    setAgentNewYear(yearNum);
    const formatted = `${yearNum} ${agentNewBrand} ${agentNewModel} · ${agentNewRegPlate.trim() || 'TS 09 MJ 2846'}`;
    setNewBookingForm((prev) => ({ ...prev, vehicle: formatted }));
  };

  const handleAgentRegPlateChange = (plateStr: string) => {
    setAgentNewRegPlate(plateStr);
    const formatted = `${agentNewYear} ${agentNewBrand} ${agentNewModel} · ${plateStr.trim() || 'TS 09 MJ 2846'}`;
    setNewBookingForm((prev) => ({ ...prev, vehicle: formatted }));
  };

  const handleAgentRCExtracted = (details: ExtractedRCDetails) => {
    const match = matchExtractedToCatalog(details, agentVehicleCatalog);
    if (match.matchedModel) {
      setAgentNewBrand(match.matchedModel.brand);
      setAgentNewModel(match.matchedModel.model);
      const yr = match.matchedModel.years.includes(match.year)
        ? match.year
        : match.matchedModel.years[match.matchedModel.years.length - 1] || match.year;
      setAgentNewYear(yr);
    } else {
      setAgentNewYear(match.year);
    }
    if (match.registrationNumber) {
      setAgentNewRegPlate(match.registrationNumber);
    }
    setNewBookingForm((prev) => ({
      ...prev,
      vehicle: match.formattedVehicleString,
      customer_name: prev.customer_name.trim() ? prev.customer_name : details.ownerName || prev.customer_name,
      address: prev.address.trim() ? prev.address : details.ownerAddress || prev.address,
    }));
  };

  const handleCreateAgentBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !newBookingForm.customer_name.trim() ||
      !newBookingForm.phone.trim() ||
      !newBookingForm.address.trim() ||
      !newBookingForm.vehicle.trim()
    ) {
      setNewBookingError('Please enter customer name, phone number, address, and vehicle details.');
      return;
    }

    if (onCreateBooking) {
      try {
        const created = await onCreateBooking({
          ...newBookingForm,
          cost_items: newBookingCostItems.length > 0 ? newBookingCostItems : undefined,
        });
        onSelectBookingId(created.id);
        setNewBookingModalOpen(false);
        setSaveFeedback(`Service booking created & calibrated with ${newBookingCostItems.length} estimated line items!`);
        setTimeout(() => setSaveFeedback(''), 4000);
      } catch (err: unknown) {
        setNewBookingError(err instanceof Error ? err.message : 'Failed to create booking.');
      }
    }
  };

  // Cost item editor state
  const [newItemLabel, setNewItemLabel] = useState<string>('');
  const [newItemAmount, setNewItemAmount] = useState<string>('');
  const [newItemKind, setNewItemKind] = useState<'Service' | 'Parts'>('Parts');
  const [saveFeedback, setSaveFeedback] = useState<string>('');

  // Systematic filtering & sorting of service queue
  const filteredBookings = useMemo(() => {
    const list = bookings.filter((b) => {
      const matchesKpi =
        kpiFilter === 'ALL' ||
        (kpiFilter === 'OPEN' && b.status !== 'Completed' && b.status !== 'Cancelled') ||
        (kpiFilter === 'IN_PROGRESS' && b.status === 'In progress') ||
        (kpiFilter === 'DUE_TODAY' && b.preferred_date.toLowerCase().includes('today')) ||
        (kpiFilter === 'AWAITING_PAYMENT' && b.payment_status === 'Pending');

      const matchesStatus = statusFilter === 'ALL' || b.status === statusFilter;
      const isBike = b.vehicle_type === '2-Wheeler' || isTwoWheeler(b.vehicle);
      const matchesCategory =
        vehicleCategoryFilter === 'ALL' ||
        (vehicleCategoryFilter === '2-Wheeler' && isBike) ||
        (vehicleCategoryFilter === '4-Wheeler' && !isBike);

      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        b.customer_name.toLowerCase().includes(q) ||
        b.vehicle.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q) ||
        b.address.toLowerCase().includes(q);

      return matchesKpi && matchesStatus && matchesCategory && matchesSearch;
    });

    // Systematic Sorting
    return list.sort((a, b) => {
      const aTotal = (a.cost_items || []).reduce((sum, item) => sum + Number(item.amount), 0);
      const bTotal = (b.cost_items || []).reduce((sum, item) => sum + Number(item.amount), 0);
      const aIsBike = a.vehicle_type === '2-Wheeler' || isTwoWheeler(a.vehicle);
      const bIsBike = b.vehicle_type === '2-Wheeler' || isTwoWheeler(b.vehicle);

      if (sortOrder === 'amount-desc') {
        return bTotal - aTotal;
      }
      if (sortOrder === 'vehicle') {
        return a.vehicle.localeCompare(b.vehicle);
      }
      if (sortOrder === 'type') {
        if (aIsBike && !bIsBike) return -1;
        if (!aIsBike && bIsBike) return 1;
        return a.vehicle.localeCompare(b.vehicle);
      }
      if (sortOrder === 'date-asc') {
        return a.preferred_date.localeCompare(b.preferred_date);
      }
      if (sortOrder === 'date-desc') {
        return b.preferred_date.localeCompare(a.preferred_date);
      }
      // 'priority' (default systematic operational priority: active & in-progress first)
      const priorityWeights: Record<string, number> = {
        'In progress': 1,
        'Ready for delivery': 2,
        'Estimate shared': 3,
        'Inspection booked': 4,
        'Requested': 5,
        'Completed': 6,
        'Cancelled': 7,
      };
      const aWeight = priorityWeights[a.status] || 99;
      const bWeight = priorityWeights[b.status] || 99;
      if (aWeight !== bWeight) return aWeight - bWeight;
      return a.preferred_date.localeCompare(b.preferred_date);
    });
  }, [bookings, kpiFilter, statusFilter, vehicleCategoryFilter, searchQuery, sortOrder]);

  const activeBooking = detailClosed
    ? null
    : filteredBookings.find((b) => b.id === selectedBookingId) ||
      filteredBookings[0] ||
      null;

  // Local editable notes & completion synced with activeBooking
  const [noteDraft, setNoteDraft] = useState<string>(activeBooking?.issue_note || '');
  const [etaDraft, setEtaDraft] = useState<string>(
    activeBooking?.estimated_completion || 'Today, 6:30 PM'
  );

  // Sync draft when active booking changes
  React.useEffect(() => {
    if (activeBooking) {
      setNoteDraft(activeBooking.issue_note || '');
      setEtaDraft(activeBooking.estimated_completion || 'Today, 6:30 PM');
    }
  }, [activeBooking?.id]);

  // Dynamic KPI metrics
  const openCount = bookings.filter(
    (b) => b.status !== 'Completed' && b.status !== 'Cancelled'
  ).length;
  const inProgressCount = bookings.filter((b) => b.status === 'In progress').length;
  const dueTodayCount = bookings.filter((b) =>
    b.preferred_date.toLowerCase().includes('today')
  ).length;
  const awaitingPaymentTotal = bookings
    .filter((b) => b.payment_status === 'Pending')
    .reduce(
      (sum, b) =>
        sum + b.cost_items.reduce((itemSum, item) => itemSum + Number(item.amount), 0),
      0
    );

  const handleKpiClick = (
    target: 'OPEN' | 'IN_PROGRESS' | 'DUE_TODAY' | 'AWAITING_PAYMENT'
  ) => {
    setActiveSection('service-jobs');
    setStatusFilter('ALL');
    setVehicleCategoryFilter('ALL');
    setSearchQuery('');
    setExpandedCardId(null);
    setKpiFilter((prev) => (prev === target ? 'ALL' : target));
    setTimeout(() => {
      queueSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const resetAllQueueFilters = () => {
    setKpiFilter('ALL');
    setStatusFilter('ALL');
    setVehicleCategoryFilter('ALL');
    setSearchQuery('');
  };

  const hasActiveQueueFilters =
    kpiFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    vehicleCategoryFilter !== 'ALL' ||
    searchQuery.trim().length > 0;

  const kpiLabelMap: Record<typeof kpiFilter, string> = {
    ALL: 'Service requests',
    OPEN: 'Open bookings',
    IN_PROGRESS: 'In progress',
    DUE_TODAY: 'Due today',
    AWAITING_PAYMENT: 'Awaiting payment',
  };

  const handleSelectCard = (booking: Booking) => {
    setDetailClosed(false);
    onSelectBookingId(booking.id);
    setExpandedCardId((prev) => (prev === booking.id ? null : booking.id));
  };

  const handleAdvanceStatus = (booking: Booking) => {
    const currentIndex = STATUS_STEPS.indexOf(booking.status);
    const nextIndex = Math.min(currentIndex + 1, STATUS_STEPS.length - 1);
    const nextStatus = STATUS_STEPS[nextIndex];
    onUpdateBooking(booking.id, { status: nextStatus });
  };

  const handleSaveInspection = (booking: Booking) => {
    onUpdateBooking(booking.id, {
      issue_note: noteDraft,
      estimated_completion: etaDraft,
    });
    setSaveFeedback('Inspection record & ETA synced with customer');
    setTimeout(() => setSaveFeedback(''), 3000);
  };

  const handleAddCostItem = (e: React.FormEvent, booking: Booking) => {
    e.preventDefault();
    const numericAmount = Number(newItemAmount);
    if (!newItemLabel.trim() || !numericAmount || numericAmount <= 0) return;

    const newItem: CostItem = {
      id: `ci-${Date.now()}`,
      label: newItemLabel.trim(),
      amount: numericAmount,
      kind: newItemKind,
    };

    onUpdateBooking(booking.id, {
      cost_items: [...booking.cost_items, newItem],
    });
    setNewItemLabel('');
    setNewItemAmount('');
  };

  const handleRemoveCostItem = (booking: Booking, itemId: string, itemIdx?: number) => {
    onUpdateBooking(booking.id, {
      cost_items: booking.cost_items.filter((i, idx) =>
        itemIdx !== undefined ? idx !== itemIdx : i.id !== itemId
      ),
    });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>, booking: Booking) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const newPhoto: EvidencePhoto = {
          id: `photo-${Date.now()}`,
          title: file.name.replace(/\.[^/.]+$/, ''),
          caption: 'Uploaded from Mechamo Field Agent Console',
          timestamp: 'Just now',
          url: reader.result,
          tag: 'Diagnostic',
        };
        onUpdateBooking(booking.id, {
          photos: [newPhoto, ...(booking.photos || [])],
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const activeTotal = (activeBooking?.cost_items || []).reduce(
    (sum, item) => sum + Number(item.amount),
    0
  );

  const nextStatus = activeBooking
    ? STATUS_STEPS[Math.min(STATUS_STEPS.indexOf(activeBooking.status) + 1, STATUS_STEPS.length - 1)]
    : 'Completed';

  return (
    <div className="pb-20">
      {/* HERO STRIP */}
      <div className="px-6 sm:px-10 py-10 border-b border-[#262B34] flex flex-col sm:flex-row sm:items-end justify-between gap-6 bg-[linear-gradient(105deg,rgba(245,166,35,0.09),rgba(229,184,91,0.04)_42%,transparent_65%)]">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#E5B85B] font-medium">
            <span>Mechamo Admin Portal</span>
            {currentAgent && (
              <>
                <span aria-hidden="true" className="text-[#4A5263]">·</span>
                <span className="text-[#9BA3B0] font-normal">
                  {currentAgent.staffId} · {currentAgent.bay_unit}
                </span>
              </>
            )}
          </div>
          <h1
            className="font-display font-semibold text-[#F4F5F7] mt-3 leading-[1.06] tracking-tight"
            style={{ fontSize: 'clamp(2.25rem, 4vw, 3.25rem)' }}
          >
            Admin operations{' '}
            <span className="text-[#F5A623]">&amp; dispatch.</span>
          </h1>
          <p className="text-[#9BA3B0] text-sm mt-3.5 tabular-nums max-w-2xl">
            {openCount} active vehicle service jobs, {partOrders.length} parts deliveries, and{' '}
            <strong className="text-[#F4F5F7] font-semibold">{onlineAgentsCount}/{fieldAgents.length}</strong> field agents currently logged in.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {currentAgent && onLogoutAgent && (
            <button
              type="button"
              onClick={onLogoutAgent}
              className="px-3.5 py-3 bg-[#1B1F26] hover:bg-[#22262E] border border-[#363D4A] hover:border-[#F5A623] text-xs text-[#B0B7C3] hover:text-white font-mono-tech cursor-pointer transition-colors whitespace-nowrap shrink-0"
              title="Sign out of Admin Portal"
            >
              Sign Out ({currentAgent.name.split(' ')[0]})
            </button>
          )}

          <button
            type="button"
            data-testid="catalog-manager-btn"
            onClick={() => setCatalogManagerOpen(true)}
            className="px-4 py-3 bg-[#191C22] hover:bg-[#222730] border border-[#323845] hover:border-[#E5B85B] text-[#E5B85B] text-xs font-mono-tech uppercase font-bold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal size={14} />
            <span>Manage Catalog &amp; Pricing</span>
          </button>

          <button
            type="button"
            data-testid="new-booking-button"
            onClick={() => {
              setNewBookingCostItems([]);
              setNewBookingPackage('');
              setNewBookingError('');
              setNewBookingModalOpen(true);
            }}
            className="px-5 py-3 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0 shadow-md"
          >
            <Plus size={16} />
            <span>+ New Service Booking</span>
          </button>
        </div>
      </div>

      {/* ADMIN PORTAL SECTION SWITCHER */}
      <div className="border-b border-[#262B34] bg-[#101216] px-6 sm:px-10 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center border border-[#2D323D] bg-[#181B21] p-1 rounded-sm gap-1">
          <button
            type="button"
            data-testid="agent-tab-service-jobs"
            onClick={() => {
              setActiveSection('service-jobs');
              resetAllQueueFilters();
            }}
            className={`px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer min-h-[36px] flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeSection === 'service-jobs'
                ? 'bg-[#E5B85B] text-black shadow-xs font-bold'
                : 'text-[#8E96A4] hover:text-white'
            }`}
          >
            <Wrench size={13} />
            <span className="tabular-nums">Vehicle Service Jobs ({bookings.length})</span>
          </button>
          <button
            type="button"
            data-testid="agent-tab-part-deliveries"
            onClick={() => setActiveSection('part-deliveries')}
            className={`px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer min-h-[36px] flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeSection === 'part-deliveries'
                ? 'bg-[#F5A623] text-black shadow-xs font-bold'
                : 'text-[#8E96A4] hover:text-white'
            }`}
          >
            <Package size={13} />
            <span className="tabular-nums">Parts Delivery Dispatch ({partOrders.length})</span>
          </button>
          <button
            type="button"
            data-testid="admin-tab-job-allocation"
            onClick={() => setActiveSection('job-allocation')}
            className={`px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer min-h-[36px] flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeSection === 'job-allocation'
                ? 'bg-[#E5B85B] text-black shadow-xs font-bold'
                : 'text-[#8E96A4] hover:text-white'
            }`}
          >
            <UserCheck size={13} />
            <span className="tabular-nums">Job Allocation ({onlineAgentsCount} online)</span>
          </button>
          <button
            type="button"
            data-testid="admin-tab-agents"
            onClick={() => setActiveSection('agents')}
            className={`px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer min-h-[36px] flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeSection === 'agents'
                ? 'bg-[#F5A623] text-black shadow-xs font-bold'
                : 'text-[#8E96A4] hover:text-white'
            }`}
          >
            <Users size={13} />
            <span className="tabular-nums">Agents &amp; Credentials ({fieldAgents.length})</span>
          </button>
          <button
            type="button"
            data-testid="admin-tab-work-ops"
            onClick={() => setActiveSection('work-ops')}
            className={`px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer min-h-[36px] flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeSection === 'work-ops'
                ? 'bg-[#E5B85B] text-black shadow-xs font-bold'
                : 'text-[#8E96A4] hover:text-white'
            }`}
          >
            <ClipboardList size={13} />
            <span>Work, Attendance &amp; Payments</span>
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono-tech text-[#8E96A4]">
          <span className="text-[#D1D6E0]">
            Command: <strong className="text-white">{currentAgent?.bay_unit || 'Central HQ'}</strong>
          </span>
          <span className="hidden sm:inline text-[#4A5263]">|</span>
          <span className="hidden sm:inline">
            Admin: <strong className="text-[#E5B85B]">{currentAgent?.name || 'Operations Admin'}</strong>
          </span>
        </div>
      </div>

      {activeSection === 'part-deliveries' ? (
        <AgentDeliveryTracker
          orders={partOrders}
          onUpdateOrder={onUpdatePartOrder || (() => {})}
          currentAgent={currentAgent}
        />
      ) : activeSection === 'job-allocation' ||
        activeSection === 'agents' ||
        activeSection === 'work-ops' ? (
        <AdminWorkforceManager
          mode={
            activeSection === 'job-allocation'
              ? 'allocation'
              : activeSection === 'agents'
              ? 'agents'
              : 'operations'
          }
          agents={fieldAgents}
          attendance={attendanceRecords}
          payouts={payoutRecords}
          bookings={bookings}
          partOrders={partOrders}
          onRefreshWorkforce={onRefreshWorkforce || (async () => {})}
          onAgentsChange={onAgentsChange}
          onAttendanceChange={onAttendanceChange}
          onPayoutsChange={onPayoutsChange}
          onBookingsChange={onBookingsChange}
          onPartOrdersChange={onPartOrdersChange}
          onSessionExpired={onSessionExpired}
          onOpenAllocation={() => setActiveSection('job-allocation')}
          onSwitchToFieldAgent={onSwitchToFieldAgent}
          onAllocateBooking={onAllocateBooking || (() => {})}
          onAllocatePartOrder={onAllocatePartOrder || (() => {})}
        />
      ) : (
        <>
          {/* 4-COLUMN INTERACTIVE METRICS BAR */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-[#262B34] divide-y sm:divide-y-0 sm:divide-x divide-[#262B34] bg-[#101216]">
            <button
              type="button"
              data-testid="metric-open-bookings"
              onClick={() => handleKpiClick('OPEN')}
              aria-pressed={kpiFilter === 'OPEN'}
              className={`px-6 sm:px-8 py-5 flex items-center gap-4 text-left transition-colors cursor-pointer ${
                kpiFilter === 'OPEN'
                  ? 'bg-[#1F190E] ring-1 ring-inset ring-[#F5A623]'
                  : 'hover:bg-[#191C22]'
              }`}
            >
              <div className="w-9 h-9 bg-[#1F190E] text-[#F5A623] grid place-items-center shrink-0">
                <Calendar size={18} />
              </div>
              <div>
                <strong className="block font-display text-2xl font-semibold text-white tabular-nums">
                  {String(openCount).padStart(2, '0')}
                </strong>
                <span className="block text-[11px] text-[#7C8594] mt-0.5">
                  Open bookings{kpiFilter === 'OPEN' ? ' · Filtered' : ''}
                </span>
              </div>
            </button>

            <button
              type="button"
              data-testid="metric-in-progress"
              onClick={() => handleKpiClick('IN_PROGRESS')}
              aria-pressed={kpiFilter === 'IN_PROGRESS'}
              className={`px-6 sm:px-8 py-5 flex items-center gap-4 text-left transition-colors cursor-pointer ${
                kpiFilter === 'IN_PROGRESS'
                  ? 'bg-[#1F190E] ring-1 ring-inset ring-[#FBBF24]'
                  : 'hover:bg-[#191C22]'
              }`}
            >
              <div className="w-9 h-9 bg-[#1F190E] text-[#FBBF24] grid place-items-center shrink-0">
                <Wrench size={18} />
              </div>
              <div>
                <strong className="block font-display text-2xl font-semibold text-white tabular-nums">
                  {String(inProgressCount).padStart(2, '0')}
                </strong>
                <span className="block text-[11px] text-[#7C8594] mt-0.5">
                  In progress{kpiFilter === 'IN_PROGRESS' ? ' · Filtered' : ''}
                </span>
              </div>
            </button>

            <button
              type="button"
              data-testid="metric-due-today"
              onClick={() => handleKpiClick('DUE_TODAY')}
              aria-pressed={kpiFilter === 'DUE_TODAY'}
              className={`px-6 sm:px-8 py-5 flex items-center gap-4 text-left transition-colors cursor-pointer ${
                kpiFilter === 'DUE_TODAY'
                  ? 'bg-[#1B1810] ring-1 ring-inset ring-[#E5B85B]'
                  : 'hover:bg-[#191C22]'
              }`}
            >
              <div className="w-9 h-9 bg-[#1B1810] text-[#E5B85B] grid place-items-center shrink-0">
                <Clock size={18} />
              </div>
              <div>
                <strong className="block font-display text-2xl font-semibold text-white tabular-nums">
                  {String(dueTodayCount).padStart(2, '0')}
                </strong>
                <span className="block text-[11px] text-[#7C8594] mt-0.5">
                  Due today{kpiFilter === 'DUE_TODAY' ? ' · Filtered' : ''}
                </span>
              </div>
            </button>

            <button
              type="button"
              data-testid="metric-awaiting-payment"
              onClick={() => handleKpiClick('AWAITING_PAYMENT')}
              aria-pressed={kpiFilter === 'AWAITING_PAYMENT'}
              className={`px-6 sm:px-8 py-5 flex items-center gap-4 text-left transition-colors cursor-pointer ${
                kpiFilter === 'AWAITING_PAYMENT'
                  ? 'bg-[#1B1810] ring-1 ring-inset ring-[#E5B85B]'
                  : 'hover:bg-[#191C22]'
              }`}
            >
              <div className="w-9 h-9 bg-[#1F190E] text-[#F5A623] grid place-items-center shrink-0">
                <CreditCard size={18} />
              </div>
              <div>
                <strong className="block font-display text-2xl font-semibold text-[#E5B85B] tabular-nums">
                  {formatINR(awaitingPaymentTotal)}
                </strong>
                <span className="block text-[11px] text-[#7C8594] mt-0.5">
                  Awaiting payment{kpiFilter === 'AWAITING_PAYMENT' ? ' · Filtered' : ''}
                </span>
              </div>
            </button>
          </div>

      {/* DASHBOARD SPLIT GRID: ACTIVE QUEUE LIST + BOOKING DETAIL PANEL */}
      <div ref={queueSectionRef} className="grid grid-cols-1 lg:grid-cols-12 min-h-[620px] scroll-mt-16">
        {/* LEFT COLUMN: ACTIVE QUEUE */}
        <div
          className={`${
            activeBooking ? 'lg:col-span-5' : 'lg:col-span-12'
          } border-b lg:border-b-0 lg:border-r border-[#262B34] p-6 sm:p-8`}
        >
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="font-mono-tech text-[10px] tracking-[0.12em] text-[#F5A623] uppercase block">
                  SYSTEMATIC QUEUE · LIVE SERVICE CONSOLE
                </span>
                <div className="flex flex-wrap items-center gap-2.5 mt-1">
                  <h2 className="font-display text-2xl font-semibold text-white">
                    {kpiLabelMap[kpiFilter]} ({filteredBookings.length})
                  </h2>
                  {hasActiveQueueFilters && (
                    <button
                      type="button"
                      data-testid="reset-queue-filters-btn"
                      onClick={resetAllQueueFilters}
                      className="px-2 py-1 border border-[#3F4756] hover:border-[#F5A623] bg-[#1A1D23] text-[10px] font-mono-tech uppercase text-[#D1D6E0] hover:text-white cursor-pointer"
                    >
                      Show all ({bookings.length})
                    </button>
                  )}
                </div>
              </div>

              {/* Status & Search Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  data-testid="filter-bookings-button"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setKpiFilter('ALL');
                  }}
                  aria-label="Filter bookings by status"
                  className="border border-[#2C313C] bg-[#14161A] text-[#C5CBD6] px-3 py-2 text-xs outline-none focus:border-[#F5A623] cursor-pointer"
                >
                  <option value="ALL">All status ({bookings.length})</option>
                  {STATUS_STEPS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#666666]"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search vehicle, customer, ID..."
                    className="border border-[#2C313C] bg-[#14161A] text-white pl-8 pr-3 py-2 text-xs w-44 sm:w-52 outline-none focus:border-[#F5A623]"
                  />
                </div>
              </div>
            </div>

            {/* Systematic Sorting & Category Filter Bar */}
            <div className="p-3 bg-[#14161A] border border-[#22262E] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              {/* Category Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                <span className="text-[10px] font-mono-tech text-[#666666] uppercase mr-1 hidden sm:inline">
                  Category:
                </span>
                {[
                  { label: `All (${bookings.length})`, value: 'ALL' },
                  { label: '🏍️ 2-Wheelers', value: '2-Wheeler' },
                  { label: '🚗 4-Wheelers', value: '4-Wheeler' },
                ].map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => {
                      if (cat.value === 'ALL') {
                        resetAllQueueFilters();
                      } else {
                        setVehicleCategoryFilter(cat.value as any);
                      }
                    }}
                    className={`px-2.5 py-1 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      vehicleCategoryFilter === cat.value
                        ? 'bg-[#F5A623] text-black font-bold shadow-xs'
                        : 'bg-[#1B1F26] border border-[#2D323D] text-[#8E96A4] hover:text-white'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Systematic Sorting Dropdown */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono-tech text-[#8E96A4] uppercase flex items-center gap-1 shrink-0">
                  <SlidersHorizontal size={12} className="text-[#F5A623]" />
                  <span>Order:</span>
                </span>
                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as any)}
                  className="bg-[#1A1D23] border border-[#2D323D] focus:border-[#F5A623] text-xs text-white px-2.5 py-1 outline-none cursor-pointer"
                >
                  <option value="priority">Systematic: Status & Urgency</option>
                  <option value="date-desc">Date: Newest First</option>
                  <option value="date-asc">Date: Oldest First</option>
                  <option value="vehicle">Vehicle Name (A–Z)</option>
                  <option value="type">Category: 2-Wheelers First</option>
                  <option value="amount-desc">Highest Total Amount</option>
                </select>
              </div>
            </div>
          </div>

          {/* Booking Cards List (Expands Complete Order In-Place) */}
          <div className="mt-6 space-y-4">
            {filteredBookings.length === 0 ? (
              <div className="p-10 border border-[#262B34] bg-[#14161A] text-center">
                <p className="text-xs text-[#8E96A4]">
                  No service requests match the current filter criteria.
                </p>
                <button
                  type="button"
                  onClick={resetAllQueueFilters}
                  className="mt-4 px-4 py-2 border border-[#3F4756] text-xs text-white hover:border-[#F5A623] cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              filteredBookings.map((booking, index) => {
                const isSelected = activeBooking?.id === booking.id;
                const isExpanded = expandedCardId === booking.id;
                const isBike = booking.vehicle_type === '2-Wheeler' || isTwoWheeler(booking.vehicle);
                const total = (booking.cost_items || []).reduce(
                  (sum, item) => sum + Number(item.amount),
                  0
                );
                const partsSubtotal = (booking.cost_items || [])
                  .filter((i) => i.kind === 'Parts')
                  .reduce((sum, item) => sum + Number(item.amount), 0);
                const serviceSubtotal = (booking.cost_items || [])
                  .filter((i) => i.kind === 'Service')
                  .reduce((sum, item) => sum + Number(item.amount), 0);
                const gstTax = Math.round(total * 0.18);
                const finalGrandTotal = total + gstTax;

                return (
                  <div
                    key={booking.id}
                    data-testid={`booking-card-${booking.id}`}
                    className={`border transition-all duration-200 overflow-hidden ${
                      isExpanded
                        ? 'border-[#F5A623] bg-[#14161A] shadow-xl'
                        : isSelected
                        ? 'border-[#F5A623]/60 bg-[#171510]'
                        : 'border-[#262B34] bg-[#14161A] hover:border-[#4A5263] hover:bg-[#191C22]'
                    }`}
                  >
                    {/* Header Row: Clickable to expand complete order in-place */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => handleSelectCard(booking)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectCard(booking);
                        }
                      }}
                      className="p-4 sm:p-5 cursor-pointer select-none transition-colors"
                    >
                      {/* Top strip: Index, ID, and Status */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tech text-[10px] font-bold text-[#F5A623] bg-[#1F190E] border border-[#F5A623]/40 px-2 py-0.5">
                            #{String(index + 1).padStart(2, '0')}
                          </span>
                          <span className="font-mono-tech text-xs text-[#8E96A4] tracking-wide font-medium">
                            {booking.id}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 text-[9px] font-mono-tech uppercase font-bold ${
                              isBike
                                ? 'bg-[#1A1710] text-[#E5B85B] border border-[#47391E]'
                                : 'bg-[#1B2129] text-[#60A5FA] border border-[#26374A]'
                            }`}
                          >
                            {isBike ? '🏍️ 2-Wheeler' : '🚗 4-Wheeler'}
                          </span>
                        </div>
                        <StatusIndicator status={booking.status} />
                      </div>

                      {/* Main info row: Vehicle icon, Customer, Vehicle name */}
                      <div className="flex items-center gap-3.5 my-3.5">
                        <div
                          className={`w-11 h-11 rounded-xs grid place-items-center shrink-0 ${
                            isBike
                              ? 'bg-[#1A1710] text-[#E5B85B] border border-[#47391E]'
                              : 'bg-[#1F1910] text-[#F5A623] border border-[#4A3716]'
                          }`}
                        >
                          {isBike ? <Bike size={22} /> : <Car size={22} />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <strong className="block text-sm font-semibold text-white truncate">
                            {booking.customer_name}
                          </strong>
                          <span className="block text-xs text-[#B0B7C3] truncate mt-0.5 font-medium">
                            {booking.vehicle}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectCard(booking);
                          }}
                          className={`px-2.5 py-1.5 border text-[11px] font-mono-tech uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                            isExpanded
                              ? 'bg-[#F5A623] text-black border-[#F5A623] font-bold'
                              : 'bg-[#1B1F26] border-[#363D4A] text-[#D1D6E0] hover:text-white hover:border-[#F5A623]'
                          }`}
                        >
                          <span>{isExpanded ? 'Hide' : 'Complete Order'}</span>
                          {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        </button>
                      </div>

                      {/* Bottom strip: Date & Time, Total Cost */}
                      <div className="pt-2.5 border-t border-[#22262E] flex items-center justify-between text-xs text-[#7C8594]">
                        <span className="inline-flex items-center gap-1.5 truncate max-w-xs">
                          <Calendar size={13} className="text-[#E5B85B] shrink-0" />
                          <span className="truncate">
                            {booking.preferred_date} · {booking.preferred_time}
                          </span>
                        </span>
                        <span className="font-mono-tech text-[#E5B85B] tabular-nums font-semibold shrink-0">
                          {formatINR(total)} est.
                        </span>
                      </div>
                    </div>

                    {/* COMPLETE ORDER IN-LINE EXPANSION — THERE ITSELF THE COMPLETE ORDER IS SHOWN */}
                    {isExpanded && (
                      <div className="p-5 sm:p-6 border-t border-[#262B34] bg-[#0B0C0E] space-y-6 animate-fadeIn">
                        {/* Section 1: Customer Contact & Doorstep Delivery */}
                        <div className="p-4 bg-[#181B21] border border-[#2D323D] space-y-3">
                          <span className="font-mono-tech text-[10px] text-[#F5A623] uppercase font-bold tracking-wider block">
                            CUSTOMER & SERVICE LOCATION DETAILS
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono-tech">
                            <div>
                              <span className="text-[#7C8594] block text-[10px]">CUSTOMER NAME:</span>
                              <strong className="text-white text-sm block mt-0.5">{booking.customer_name}</strong>
                              <a
                                href={`tel:${booking.phone.replace(/\s+/g, '')}`}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1.5 text-[#E5B85B] hover:text-white mt-1 underline"
                              >
                                <Phone size={12} />
                                <span>{booking.phone} (Call Customer)</span>
                              </a>
                            </div>
                            <div>
                              <span className="text-[#7C8594] block text-[10px]">SERVICE LOCATION:</span>
                              <p className="text-[#D1D6E0] leading-relaxed mt-0.5 flex items-start gap-1.5">
                                <MapPin size={13} className="text-[#F5A623] shrink-0 mt-0.5" />
                                <span>{booking.address}</span>
                              </p>
                              <span className="text-[#8E96A4] block text-[10px] mt-1">
                                Mobile Bay: <strong className="text-[#E5B85B]">{booking.bay_unit}</strong> · Agent: <strong className="text-white">{booking.assigned_agent}</strong>
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Section 2: Vehicle Specs & Service Stage Timeline */}
                        <div className="p-4 bg-[#181B21] border border-[#2D323D] space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="font-mono-tech text-[10px] text-[#E5B85B] uppercase font-bold tracking-wider">
                              VEHICLE & LIVE SERVICE STAGE PROGRESSION
                            </span>
                            <span className="text-[10px] font-mono-tech text-[#8E96A4]">
                              Service Scope: <strong className="text-white">{booking.service_type}</strong>
                            </span>
                          </div>

                          {/* 6-Stage Timeline inside card */}
                          <div className="py-2">
                            <Timeline booking={booking} />
                          </div>

                          <div className="pt-3 border-t border-[#22262E] flex flex-wrap items-center justify-between gap-3">
                            <div className="text-xs font-mono-tech text-[#8E96A4]">
                              <span>Current Status: </span>
                              <strong className="text-[#E5B85B] uppercase">{booking.status}</strong>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAdvanceStatus(booking);
                              }}
                              className="px-4 py-2 bg-[#F5A623] hover:bg-[#E09619] text-black font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer shadow-sm transition-transform active:scale-95"
                            >
                              <span>Advance to Next Stage →</span>
                            </button>
                          </div>
                        </div>

                        {/* Section 3: Field Engineer Report & Ready-By Time */}
                        <div className="p-4 bg-[#181B21] border border-[#2D323D] space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="font-mono-tech text-[10px] text-[#F5A623] uppercase font-bold tracking-wider">
                              FIELD ENGINEER DIAGNOSTIC REPORT & READY-BY TIME
                            </span>
                            {saveFeedback && (
                              <span className="text-[#E5B85B] text-[10px] font-mono-tech animate-fadeIn">
                                ✓ {saveFeedback}
                              </span>
                            )}
                          </div>

                          <textarea
                            rows={3}
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            placeholder="Enter technician diagnostic inspection findings, safety notes, and recommendations..."
                            className="w-full bg-[#101216] border border-[#363D4A] text-xs text-white p-3 outline-none focus:border-[#F5A623] font-mono-tech leading-relaxed"
                          />

                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                            <div className="flex items-center gap-2 text-xs font-mono-tech">
                              <span className="text-[#8E96A4]">Ready By / Completion:</span>
                              <input
                                type="text"
                                value={etaDraft}
                                onChange={(e) => setEtaDraft(e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                                placeholder="e.g. Today, 5:30 PM"
                                className="bg-[#101216] border border-[#363D4A] px-2.5 py-1 text-xs text-white outline-none focus:border-[#F5A623]"
                              />
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSaveInspection(booking);
                              }}
                              className="px-3.5 py-1.5 bg-[#1C2612] hover:bg-[#283818] border border-[#3A521E] text-[#E5B85B] text-xs font-bold uppercase tracking-wider cursor-pointer"
                            >
                              Save Report & Sync With Customer
                            </button>
                          </div>
                        </div>

                        {/* Section 4: 100% Itemized Parts & Labor Breakdown with Add/Remove */}
                        <div className="p-4 bg-[#181B21] border border-[#2D323D] space-y-4">
                          <div className="flex items-center justify-between">
                            <span className="font-mono-tech text-[10px] text-[#E5B85B] uppercase font-bold tracking-wider">
                              ITEMIZED PARTS & LABOR BREAKDOWN ({booking.cost_items.length} ITEMS)
                            </span>
                            <span className="text-[10px] font-mono-tech text-[#8E96A4]">
                              Parts: {formatINR(partsSubtotal)} · Labor: {formatINR(serviceSubtotal)}
                            </span>
                          </div>

                          <div className="border border-[#262B34] bg-[#101216] divide-y divide-[#20242D]">
                            {booking.cost_items.map((item, idx) => (
                              <div
                                key={`${item.id || 'item'}-${idx}`}
                                className="p-3 flex items-center justify-between text-xs hover:bg-[#14161A]"
                              >
                                <div className="flex items-center gap-2.5 min-w-0 pr-2">
                                  <span
                                    className={`px-1.5 py-0.5 text-[9px] font-mono-tech uppercase font-bold shrink-0 ${
                                      item.kind === 'Parts'
                                        ? 'bg-[#1F180A] border border-[#3E280C] text-[#FFB366]'
                                        : 'bg-[#101E1A] border border-[#1C3E33] text-[#5EEAD4]'
                                    }`}
                                  >
                                    {item.kind}
                                  </span>
                                  <span className="text-white truncate font-medium">{item.label}</span>
                                </div>

                                <div className="flex items-center gap-3 shrink-0">
                                  <strong className="font-mono-tech text-xs text-[#E5E5E5] tabular-nums">
                                    {formatINR(item.amount)}
                                  </strong>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRemoveCostItem(booking, item.id, idx);
                                    }}
                                    className="p-1 text-[#666666] hover:text-[#FF4444] cursor-pointer"
                                    title="Remove line item"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Inline Add Cost Item Form */}
                          <form
                            onSubmit={(e) => {
                              e.stopPropagation();
                              handleAddCostItem(e, booking);
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className="p-3 bg-[#101216] border border-[#22262E] grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs"
                          >
                            <input
                              type="text"
                              value={newItemLabel}
                              onChange={(e) => setNewItemLabel(e.target.value)}
                              placeholder="New spare part or technician labor fee..."
                              className="sm:col-span-6 bg-[#1A1D23] border border-[#2D323D] text-white p-2 outline-none focus:border-[#F5A623]"
                            />
                            <input
                              type="number"
                              value={newItemAmount}
                              onChange={(e) => setNewItemAmount(e.target.value)}
                              placeholder="Amount (₹)"
                              className="sm:col-span-3 bg-[#1A1D23] border border-[#2D323D] text-white p-2 outline-none focus:border-[#F5A623] font-mono-tech"
                            />
                            <select
                              value={newItemKind}
                              onChange={(e) => setNewItemKind(e.target.value as any)}
                              className="sm:col-span-2 bg-[#1A1D23] border border-[#2D323D] text-white p-2 outline-none"
                            >
                              <option value="Parts">Parts</option>
                              <option value="Service">Labor</option>
                            </select>
                            <button
                              type="submit"
                              className="sm:col-span-1 bg-[#F5A623] hover:bg-[#E09619] text-black font-bold p-2 text-center uppercase cursor-pointer"
                              title="Add Item"
                            >
                              <Plus size={14} className="mx-auto" />
                            </button>
                          </form>

                          {/* Price Totals Summary */}
                          <div className="p-3.5 bg-[#101216] border border-[#262B34] space-y-1.5 font-mono-tech text-xs">
                            <div className="flex justify-between text-[#8E96A4]">
                              <span>Subtotal (Parts & Labor):</span>
                              <span className="text-white">{formatINR(total)}</span>
                            </div>
                            <div className="flex justify-between text-[#8E96A4]">
                              <span>Applicable GST (18%):</span>
                              <span className="text-white">{formatINR(gstTax)}</span>
                            </div>
                            <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-[#22262E]">
                              <span className="text-white">Final Estimated Total:</span>
                              <span className="text-[#F5A623] text-base">{formatINR(finalGrandTotal)}</span>
                            </div>
                          </div>

                          {/* Customer Approval Status */}
                          <div className="pt-2">
                            {booking.customer_approved ? (
                              <div className="p-2.5 bg-[#131E0F] border border-[#293E1B] text-xs text-[#E5B85B] flex items-center gap-2">
                                <CheckCircle2 size={16} />
                                <span>Estimate Verified & Authorized by Customer</span>
                              </div>
                            ) : (
                              <div className="p-2.5 bg-[#1F180A] border border-[#3E290C] text-xs text-[#FFB366] flex items-center justify-between">
                                <span>Awaiting Customer Approval for itemized quote</span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onUpdateBooking(booking.id, { customer_approved: true });
                                  }}
                                  className="px-2.5 py-1 bg-[#F5A623] text-black font-bold text-[10px] uppercase cursor-pointer"
                                >
                                  Mark Approved
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Evidence Photos */}
                        {booking.photos && booking.photos.length > 0 && (
                          <div className="p-4 bg-[#181B21] border border-[#2D323D] space-y-3">
                            <span className="font-mono-tech text-[10px] text-[#8E96A4] uppercase font-bold block">
                              JOB EVIDENCE & INSPECTION PHOTOS ({booking.photos.length})
                            </span>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                              {booking.photos.map((ph) => (
                                <div key={ph.id} className="border border-[#2C313C] bg-[#101216] overflow-hidden">
                                  <img src={ph.url} alt={ph.title} className="w-full h-20 object-cover" />
                                  <div className="p-1.5 text-[9px] font-mono-tech text-[#8E96A4] truncate">
                                    {ph.title}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* In-Line Card Footer Actions */}
                        <div className="pt-3 border-t border-[#22262E] flex flex-wrap items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedCardId(null);
                            }}
                            className="px-3.5 py-2 border border-[#363D4A] hover:border-white text-xs text-[#B0B7C3] hover:text-white uppercase font-semibold cursor-pointer"
                          >
                            Close In-Place Order
                          </button>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAdvanceStatus(booking);
                              }}
                              className="px-4 py-2 bg-[#F5A623] hover:bg-[#E09619] text-black font-bold text-xs uppercase tracking-wider cursor-pointer"
                            >
                              Update Status ({booking.status})
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: ACTIVE BOOKING DETAIL CONSOLE */}
        {activeBooking && (
          <section
            data-testid="booking-detail-panel"
            className="lg:col-span-7 p-6 sm:p-9 bg-[#101216]"
          >
            {/* Detail Header */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-3 font-mono-tech text-xs text-[#8E96A4]">
                  <span className="text-[#F5A623]">{activeBooking.id}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeBooking.bay_unit}</span>
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-white mt-1.5">
                  {activeBooking.customer_name}
                </h2>
                <p className="text-xs text-[#8E96A4] mt-1">
                  <span className="font-mono-tech">{activeBooking.phone}</span>
                  <span className="px-2 text-[#4A5263]">•</span>
                  <span>{activeBooking.address}</span>
                </p>
              </div>

              <button
                type="button"
                data-testid="close-detail-button"
                onClick={() => setDetailClosed(true)}
                aria-label="Close detail panel"
                className="w-9 h-9 border border-[#2C313C] hover:border-[#F5A623] bg-[#14161A] text-[#B0B7C3] hover:text-white grid place-items-center cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {/* Vehicle Banner */}
            <div className="mt-6 bg-[linear-gradient(100deg,#1F1810,#181B21)] border border-[#363D4A] p-4 flex flex-wrap items-center gap-4">
              <div className="w-14 h-11 bg-[#281A0C] text-[#F5A623] grid place-items-center shrink-0">
                <Car size={30} />
              </div>
              <div className="min-w-0 flex-1">
                <strong className="block text-sm font-semibold text-white">
                  {activeBooking.vehicle}
                </strong>
                <span className="block text-xs text-[#A1A7B3] mt-0.5">
                  Service request · {activeBooking.service_type}
                </span>
              </div>
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#B0B7C3] font-mono-tech">
                <MapPin size={15} className="text-[#E5B85B]" />
                <span>Service location</span>
              </div>
            </div>

            {/* Customer Reported Symptom */}
            <div className="mt-4 p-3.5 border border-[#22262E] bg-[#14161A] text-xs text-[#C5CBD6]">
              <span className="font-mono-tech text-[10px] text-[#F5A623] uppercase block mb-1">
                CUSTOMER REPORTED CONCERN
              </span>
              {activeBooking.problem_description || 'Standard periodic inspection requested.'}
            </div>

            {/* 2-Column Progress Timeline & Live Estimate */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 py-7 border-b border-[#262B34]">
              {/* Left: Progress Timeline */}
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-[11px] tracking-wider uppercase text-[#8E96A4]">
                    Progress (Click step or advance)
                  </span>
                  <StatusIndicator status={activeBooking.status} />
                </div>

                <Timeline
                  booking={activeBooking}
                  interactive={true}
                  onStepSelect={(newStatus) =>
                    onUpdateBooking(activeBooking.id, { status: newStatus })
                  }
                />

                <button
                  type="button"
                  data-testid="advance-status-button"
                  disabled={activeBooking.status === 'Completed'}
                  onClick={() => handleAdvanceStatus(activeBooking)}
                  className="w-full py-3 px-4 bg-[#F5A623] hover:bg-[#E09619] disabled:bg-[#262B34] disabled:text-[#666666] text-black text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ArrowRight size={15} />
                  <span>
                    {activeBooking.status === 'Completed'
                      ? 'Service Completed'
                      : `Move to ${nextStatus}`}
                  </span>
                </button>
              </div>

              {/* Right: Live Estimate & Line Item Builder */}
              <div className="flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tech text-[11px] tracking-wider uppercase text-[#8E96A4]">
                      Live estimate
                    </span>
                    <strong className="font-display text-2xl font-semibold text-[#F5A623] tabular-nums">
                      {formatINR(activeTotal)}
                    </strong>
                  </div>

                  <div className="mt-4 divide-y divide-[#22262E] border-t border-b border-[#22262E]">
                    {(activeBooking.cost_items || []).map((item, idx) => (
                      <div
                        key={`${item.id || 'item'}-${idx}`}
                        className="py-2.5 flex items-center justify-between gap-2 text-xs text-[#C5CBD6]"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="text-white">{item.label}</span>
                          <span className="ml-2 font-mono-tech text-[10px] text-[#7C8594]">
                            [{item.kind}]
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <strong className="font-mono-tech text-xs text-[#E5E5E5] tabular-nums">
                            {formatINR(item.amount)}
                          </strong>
                          <button
                            type="button"
                            onClick={() => handleRemoveCostItem(activeBooking, item.id, idx)}
                            aria-label={`Remove ${item.label}`}
                            className="text-[#555555] hover:text-[#F5A623] cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}

                    <div className="py-3 flex items-center justify-between text-xs font-semibold text-white">
                      <span>Total estimate</span>
                      <strong className="font-mono-tech text-sm text-[#E5B85B] tabular-nums">
                        {formatINR(activeTotal)}
                      </strong>
                    </div>
                  </div>

                  {/* Add Line Item Mini-Form */}
                  <form
                    onSubmit={(e) => handleAddCostItem(e, activeBooking)}
                    className="mt-3 grid grid-cols-12 gap-1.5"
                  >
                    <input
                      type="text"
                      value={newItemLabel}
                      onChange={(e) => setNewItemLabel(e.target.value)}
                      placeholder="Add part or labor..."
                      className="col-span-6 bg-[#14161A] border border-[#2C313C] px-2.5 py-2 text-xs text-white outline-none focus:border-[#F5A623]"
                    />
                    <input
                      type="number"
                      value={newItemAmount}
                      onChange={(e) => setNewItemAmount(e.target.value)}
                      placeholder="₹ Amt"
                      className="col-span-3 bg-[#14161A] border border-[#2C313C] px-2.5 py-2 text-xs font-mono-tech text-white outline-none focus:border-[#F5A623]"
                    />
                    <select
                      value={newItemKind}
                      onChange={(e) => setNewItemKind(e.target.value as 'Service' | 'Parts')}
                      aria-label="Cost item category"
                      className="col-span-2 bg-[#14161A] border border-[#2C313C] px-1.5 py-2 text-[11px] text-[#C5CBD6] outline-none"
                    >
                      <option value="Parts">Parts</option>
                      <option value="Service">Labor</option>
                    </select>
                    <button
                      type="submit"
                      aria-label="Add cost item"
                      className="col-span-1 bg-[#22262E] hover:bg-[#F5A623] hover:text-black text-white grid place-items-center cursor-pointer transition-colors"
                    >
                      <Plus size={14} />
                    </button>
                  </form>

                  {/* Prominent Launch Parts Cost Estimator Button */}
                  <div className="mt-3 space-y-1.5">
                    <button
                      type="button"
                      id="launch-parts-estimator-btn"
                      data-testid="launch-parts-estimator-btn"
                      onClick={() => setCatalogModalOpen(true)}
                      className="w-full py-3 px-4 bg-[#F5A623] hover:bg-[#E09619] text-black font-display font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-transform duration-150 active:scale-[0.99] cursor-pointer shadow-lg"
                    >
                      <Sparkles size={16} className="text-black" />
                      <span>Launch Parts Cost Estimator ({activeBooking.vehicle.split('·')[0].trim()})</span>
                    </button>

                    <button
                      type="button"
                      data-testid="open-vehicle-catalog-btn"
                      onClick={() => setCatalogModalOpen(true)}
                      className="w-full py-1.5 px-3 bg-[#1A1D23] hover:bg-[#222730] border border-[#2D323D] hover:border-[#E5B85B] text-[11px] font-mono-tech text-[#8E96A4] hover:text-[#E5B85B] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>Browse Full Vehicle Parts & Pricing Matrix →</span>
                    </button>
                  </div>
                </div>

                {/* Approval & Payment Status Controls */}
                <div className="mt-5 pt-4 border-t border-[#22262E] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateBooking(activeBooking.id, {
                        customer_approved: !activeBooking.customer_approved,
                      })
                    }
                    className={`inline-flex items-center gap-1.5 font-mono-tech text-[11px] cursor-pointer ${
                      activeBooking.customer_approved ? 'text-[#E5B85B]' : 'text-[#F5A623]'
                    }`}
                  >
                    <ShieldCheck size={15} />
                    <span>
                      Customer {activeBooking.customer_approved ? 'approved' : 'approval pending'}
                    </span>
                  </button>

                  <span
                    className={`font-mono-tech text-[11px] ${
                      activeBooking.payment_status === 'Paid'
                        ? 'text-[#E5B85B]'
                        : 'text-[#8E96A4]'
                    }`}
                  >
                    Payment: {activeBooking.payment_status} (Cash on Delivery)
                  </span>
                </div>
              </div>
            </div>

            {/* Inspection Notes & Estimated Completion */}
            <div className="pt-6">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[11px] tracking-wider uppercase text-[#8E96A4]">
                  Inspection notes & diagnostic telemetry
                </span>
                <button
                  type="button"
                  data-testid="save-inspection-button"
                  onClick={() => handleSaveInspection(activeBooking)}
                  className="text-xs font-semibold text-[#F5A623] hover:underline cursor-pointer"
                >
                  Save changes
                </button>
              </div>

              {saveFeedback && (
                <p className="text-[11px] font-mono-tech text-[#E5B85B] mt-1.5">{saveFeedback}</p>
              )}

              <textarea
                data-testid="inspection-notes-input"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Add findings from brake micrometer check, fluid inspection, or OBD-II scan..."
                rows={3}
                className="mt-3 w-full bg-[#14161A] border border-[#2C313C] focus:border-[#F5A623] text-[#E5E8EE] p-3 text-xs outline-none resize-y"
              />

              <div className="flex flex-wrap items-center gap-4 mt-4 pt-3 border-t border-[#21252E] text-[#8E96A4]">
                <div>
                  <label className="block text-[10px] font-mono-tech uppercase text-[#8E96A4] mb-1.5">
                    Estimated delivery date & clock time
                  </label>
                  <AgentDeliveryDateTimePicker
                    testId="estimated-completion-input"
                    value={etaDraft}
                    onChange={(newEta) => setEtaDraft(newEta)}
                    onApply={(newEta) => {
                      setEtaDraft(newEta);
                      onUpdateBooking(activeBooking.id, {
                        issue_note: noteDraft,
                        estimated_completion: newEta,
                      });
                      setSaveFeedback(`Delivery estimate updated to ${newEta}`);
                      setTimeout(() => setSaveFeedback(''), 3000);
                    }}
                  />
                </div>

                <span className="ml-auto text-[#E5B85B] text-xs font-mono-tech inline-flex items-center gap-1.5">
                  <Check size={14} />
                  <span>Customer notified</span>
                </span>
              </div>
            </div>

            {/* Vehicle Evidence Photos Section */}
            <div className="mt-7 pt-6 border-t border-[#262B34]">
              <div className="flex items-center justify-between gap-4 mb-4">
                <div>
                  <span className="font-mono-tech text-[11px] tracking-wider uppercase text-[#8E96A4] block">
                    VEHICLE EVIDENCE RECORD ({activeBooking.photos?.length || 0})
                  </span>
                </div>
                <label
                  data-testid="photo-upload-button"
                  className="px-3.5 py-2 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Camera size={14} />
                  <span>Add photo</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    data-testid="photo-upload-input"
                    onChange={(e) => handlePhotoUpload(e, activeBooking)}
                    className="hidden"
                  />
                </label>
              </div>

              {activeBooking.photos && activeBooking.photos.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {activeBooking.photos.map((photo) => (
                    <div
                      key={photo.id}
                      className="border border-[#262B34] bg-[#14161A] overflow-hidden"
                    >
                      <div className="aspect-4/3 bg-[#1B1F26] relative">
                        <img
                          src={photo.url}
                          alt={photo.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-2.5 left-2.5 bg-black/80 px-2 py-0.5 font-mono-tech text-[10px] text-[#E5B85B] uppercase">
                          {photo.tag} · {photo.timestamp}
                        </span>
                      </div>
                      <div className="p-3">
                        <strong className="block text-xs text-white font-semibold">
                          {photo.title}
                        </strong>
                        <span className="block text-[11px] text-[#8E96A4] mt-1">
                          {photo.caption}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 border border-[#22262E] bg-[#14161A] text-center text-xs text-[#7C8594]">
                  No inspection photos attached yet. Upload before/after evidence above.
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </>
  )}

      {/* VEHICLE PARTS & SERVICES ESTIMATION CATALOG MODAL (ACTIVE BOOKING) */}
      {catalogModalOpen && activeBooking && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="relative w-full max-w-4xl bg-[#101216] border border-[#363D4A] p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#262B34]">
              <div>
                <span className="font-mono-tech text-[10px] uppercase text-[#E5B85B] tracking-wider block">
                  AGENT OPERATIONS · LAUNCH PARTS COST ESTIMATOR
                </span>
                <strong className="font-display text-xl text-white uppercase">
                  Parts & Labor Estimator: {activeBooking.vehicle}
                </strong>
              </div>
              <button
                type="button"
                onClick={() => setCatalogModalOpen(false)}
                className="p-1 text-[#8E96A4] hover:text-white cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <VehicleCatalogEstimator
              initialVehicle={activeBooking.vehicle}
              mode="agent-modal"
              canManageCatalog={true}
              onCloseModal={() => setCatalogModalOpen(false)}
              onSelectEstimateItems={(items) => {
                const uniqueNewItems = items.map((it, idx) => ({
                  ...it,
                  id: it.id && !activeBooking.cost_items.some((existing) => existing.id === it.id)
                    ? it.id
                    : `item-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
                }));
                onUpdateBooking(activeBooking.id, {
                  cost_items: [...activeBooking.cost_items, ...uniqueNewItems],
                });
                setCatalogModalOpen(false);
                setSaveFeedback(`Added ${items.length} vehicle-calibrated catalog items to estimate`);
                setTimeout(() => setSaveFeedback(''), 3000);
              }}
            />
          </div>
        </div>
      )}

      {/* IN-CONSOLE AGENT NEW BOOKING MODAL WITH INTEGRATED ESTIMATOR */}
      {newBookingModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="relative w-full max-w-3xl bg-[#101216] border border-[#363D4A] p-6 sm:p-8 space-y-6 max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#262B34]">
              <div>
                <span className="font-mono-tech text-[10px] uppercase text-[#F5A623] tracking-wider block">
                  AGENT OPERATIONS · NEW SERVICE REQUEST
                </span>
                <strong className="font-display text-xl text-white uppercase">
                  Create Service Booking & Vehicle Calibration
                </strong>
              </div>
              <button
                type="button"
                onClick={() => setNewBookingModalOpen(false)}
                className="p-1 text-[#8E96A4] hover:text-white cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {newBookingError && (
              <div className="p-3 bg-[#241212] border border-[#4A2020] text-xs text-[#FF6B6B]">
                {newBookingError}
              </div>
            )}

            <form onSubmit={handleCreateAgentBooking} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block text-xs text-[#B0B7C3]">
                  Customer Name
                  <input
                    required
                    value={newBookingForm.customer_name}
                    onChange={(e) =>
                      setNewBookingForm((prev) => ({ ...prev, customer_name: e.target.value }))
                    }
                    placeholder="e.g. Rahul Sharma"
                    className="mt-1.5 block w-full bg-[#1A1D23] border border-[#2D323D] focus:border-[#F5A623] text-white px-3 py-2 text-xs outline-none"
                  />
                </label>

                <label className="block text-xs text-[#B0B7C3]">
                  Mobile Phone (10 digits)
                  <input
                    required
                    value={newBookingForm.phone}
                    onChange={(e) =>
                      setNewBookingForm((prev) => ({ ...prev, phone: e.target.value }))
                    }
                    placeholder="+91 98450 12345"
                    className="mt-1.5 block w-full bg-[#1A1D23] border border-[#2D323D] focus:border-[#F5A623] text-white px-3 py-2 text-xs outline-none"
                  />
                </label>
              </div>

              <label className="block text-xs text-[#B0B7C3]">
                Service & Pickup Address
                <input
                  required
                  value={newBookingForm.address}
                  onChange={(e) =>
                    setNewBookingForm((prev) => ({ ...prev, address: e.target.value }))
                  }
                  placeholder="Apartment, building, tech park, locality"
                  className="mt-1.5 block w-full bg-[#1A1D23] border border-[#2D323D] focus:border-[#F5A623] text-white px-3 py-2 text-xs outline-none"
                />
              </label>

              {/* Vehicle Selection Block */}
              <div className="p-3.5 bg-[#14161A] border border-[#252932] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono-tech text-[#E5B85B] uppercase font-bold">
                    Vehicle Calibration (Agent-Managed Catalog)
                  </span>
                  <span className="text-[10px] font-mono-tech text-[#7C8594]">
                    {agentVehicleCatalog.length} Models Loaded
                  </span>
                </div>

                <RegistrationCardScanner
                  compact
                  onExtracted={handleAgentRCExtracted}
                  label="Upload your vehicle RC to autofill details"
                />

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div>
                    <span className="block text-[10px] font-mono-tech text-[#8E96A4] uppercase mb-1">Make</span>
                    <select
                      value={agentNewBrand}
                      onChange={(e) => handleAgentBrandChange(e.target.value)}
                      className="w-full bg-[#1E222A] border border-[#363D4A] focus:border-[#F5A623] text-white px-2 py-1.5 text-xs outline-none cursor-pointer"
                    >
                      {agentAvailableBrands.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <span className="block text-[10px] font-mono-tech text-[#8E96A4] uppercase mb-1">Model</span>
                    <select
                      value={agentNewModel}
                      onChange={(e) => handleAgentModelChange(e.target.value)}
                      className="w-full bg-[#1E222A] border border-[#363D4A] focus:border-[#F5A623] text-white px-2 py-1.5 text-xs outline-none cursor-pointer"
                    >
                      {agentVehicleCatalog
                        .filter((m) => m.brand === agentNewBrand)
                        .map((m) => (
                          <option key={m.model} value={m.model}>
                            {m.model}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <span className="block text-[10px] font-mono-tech text-[#8E96A4] uppercase mb-1">Year</span>
                    <select
                      value={agentNewYear}
                      onChange={(e) => handleAgentYearChange(Number(e.target.value))}
                      className="w-full bg-[#1E222A] border border-[#363D4A] focus:border-[#F5A623] text-white px-2 py-1.5 text-xs outline-none cursor-pointer"
                    >
                      {(agentVehicleCatalog.find((m) => m.brand === agentNewBrand && m.model === agentNewModel)?.years || [2024, 2023, 2022, 2021]).map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <span className="block text-[10px] font-mono-tech text-[#8E96A4] uppercase mb-1">Reg Plate</span>
                    <input
                      value={agentNewRegPlate}
                      onChange={(e) => handleAgentRegPlateChange(e.target.value)}
                      placeholder="TS 09 MJ 2846"
                      className="w-full bg-[#1E222A] border border-[#363D4A] focus:border-[#F5A623] text-white px-2 py-1.5 text-xs outline-none font-mono-tech uppercase"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] pt-1">
                  <span className="text-[#B0B7C3]">
                    Target Vehicle: <strong className="text-white">{newBookingForm.vehicle}</strong>
                  </span>
                </div>
              </div>

              {/* PARTS COST ESTIMATOR TRIGGER IN BOOKING FORM */}
              <div className="p-4 bg-[#171510] border border-[#4A3716] space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono-tech text-[10px] text-[#F5A623] uppercase tracking-wider block font-bold">
                      PARTS & LABOR ESTIMATION ENGINE
                    </span>
                    <p className="text-xs text-[#A1A7B3] mt-0.5">
                      Calibrate OEM parts, service packages & labor rates for this vehicle before dispatch.
                    </p>
                  </div>
                  {newBookingCostItems.length > 0 && (
                    <span className="px-2 py-0.5 bg-[#E5B85B]/10 border border-[#E5B85B] text-[#E5B85B] text-[11px] font-mono-tech font-bold">
                      {newBookingCostItems.length} Items Calibrated
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  data-testid="agent-booking-launch-estimator-btn"
                  id="agent-booking-launch-estimator-btn"
                  onClick={() => setEstimatorForNewBookingOpen(true)}
                  className="w-full py-3 px-4 bg-[#F5A623] hover:bg-[#E09619] text-black font-display font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-transform duration-150 active:scale-[0.99] cursor-pointer shadow-lg"
                >
                  <Sparkles size={16} className="text-black" />
                  <span>Launch Parts Cost Estimator ({newBookingForm.vehicle.split('·')[0].trim()})</span>
                </button>

                {/* Preloaded Cost Items Review in New Booking */}
                {newBookingCostItems.length > 0 && (
                  <div className="pt-2 border-t border-[#382B14] space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono-tech">
                      <span className="text-[#8E96A4]">
                        Parts: {formatINR(newBookingCostItems.filter((i) => i.kind === 'Parts').reduce((s, i) => s + i.amount, 0))} · Labor: {formatINR(newBookingCostItems.filter((i) => i.kind === 'Service').reduce((s, i) => s + i.amount, 0))}
                      </span>
                      <span className="text-white font-bold">
                        Total Estimate: {formatINR(newBookingCostItems.reduce((s, i) => s + i.amount, 0))}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                      {newBookingCostItems.map((item, idx) => (
                        <div
                          key={`${item.id || 'new-item'}-${idx}`}
                          className="px-2 py-1 bg-[#1E222A] border border-[#323845] text-[11px] font-mono-tech flex items-center gap-2 text-[#D1D6E0]"
                        >
                          <span>{item.label}: <strong className="text-white">{formatINR(item.amount)}</strong></span>
                          <button
                            type="button"
                            onClick={() =>
                              setNewBookingCostItems((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-[#666666] hover:text-[#FF6B6B] cursor-pointer ml-1"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Service Type, Date, Time, and Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block text-xs text-[#B0B7C3]">
                  Service Type
                  <select
                    value={newBookingForm.service_type}
                    onChange={(e) =>
                      setNewBookingForm((prev) => ({
                        ...prev,
                        service_type: e.target.value as Booking['service_type'],
                      }))
                    }
                    className="mt-1.5 block w-full bg-[#1A1D23] border border-[#2D323D] focus:border-[#F5A623] text-white px-2.5 py-2 text-xs outline-none cursor-pointer"
                  >
                    <option value="Repair & service">Repair & service</option>
                    <option value="Major service">Major service</option>
                    <option value="Regular service">Regular service</option>
                    <option value="Inspection only">Inspection only</option>
                    <option value="Wash & wipe">Wash & wipe</option>
                  </select>
                </label>

                <CalendarPicker
                  label="Preferred Date"
                  value={newBookingForm.preferred_date}
                  onChange={(dateStr) =>
                    setNewBookingForm((prev) => ({ ...prev, preferred_date: dateStr }))
                  }
                />

                <ClockSlotPicker
                  label="Dispatch Slot"
                  value={newBookingForm.preferred_time}
                  onChange={(slotStr) =>
                    setNewBookingForm((prev) => ({ ...prev, preferred_time: slotStr }))
                  }
                />
              </div>

              <label className="block text-xs text-[#B0B7C3]">
                Problem Description / Agent Intake Notes
                <textarea
                  rows={2}
                  value={newBookingForm.problem_description}
                  onChange={(e) =>
                    setNewBookingForm((prev) => ({
                      ...prev,
                      problem_description: e.target.value,
                    }))
                  }
                  placeholder="Customer complaints, diagnostics notes, or inspection instructions"
                  className="mt-1.5 block w-full bg-[#1A1D23] border border-[#2D323D] focus:border-[#F5A623] text-white p-2.5 text-xs outline-none"
                />
              </label>

              <div className="pt-3 border-t border-[#22262E] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setNewBookingModalOpen(false)}
                  className="px-4 py-2.5 border border-[#363D4A] hover:border-white text-xs font-mono-tech text-[#8E96A4] hover:text-white uppercase cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#E5B85B] hover:bg-[#D4A547] text-black font-display font-bold text-xs uppercase tracking-wider inline-flex items-center gap-2 transition-transform active:scale-98 cursor-pointer shadow-md"
                >
                  <Check size={14} />
                  <span>Create & Dispatch Service Booking</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ESTIMATOR SUB-MODAL FOR NEW BOOKING IN AGENT CONSOLE */}
      {estimatorForNewBookingOpen && (
        <div className="fixed inset-0 z-60 bg-black/90 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="relative w-full max-w-4xl bg-[#101216] border border-[#F5A623] p-6 space-y-4 max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#262B34]">
              <div>
                <span className="font-mono-tech text-[10px] uppercase text-[#E5B85B] tracking-wider block">
                  AGENT BOOKING FLOW · LAUNCH PARTS COST ESTIMATOR
                </span>
                <strong className="font-display text-xl text-white uppercase">
                  Parts & Labor Calibration: {newBookingForm.vehicle}
                </strong>
              </div>
              <button
                type="button"
                onClick={() => setEstimatorForNewBookingOpen(false)}
                className="p-1 text-[#8E96A4] hover:text-white cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <VehicleCatalogEstimator
              initialVehicle={newBookingForm.vehicle}
              mode="agent-modal"
              canManageCatalog={true}
              onCloseModal={() => setEstimatorForNewBookingOpen(false)}
              onSelectEstimateItems={(items, formattedVehicle, pkgName) => {
                if (formattedVehicle) {
                  setNewBookingForm((prev) => ({ ...prev, vehicle: formattedVehicle }));
                }
                setNewBookingCostItems(items);
                if (pkgName) setNewBookingPackage(pkgName);
                setEstimatorForNewBookingOpen(false);
                setSaveFeedback(`Attached ${items.length} calibrated items to new booking`);
                setTimeout(() => setSaveFeedback(''), 3000);
              }}
            />
          </div>
        </div>
      )}

      {/* CATALOG & PRICING MANAGER MODAL */}
      <CatalogManagerModal
        isOpen={catalogManagerOpen}
        onClose={() => setCatalogManagerOpen(false)}
      />
    </div>
  );
}
