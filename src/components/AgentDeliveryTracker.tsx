import React, { useState, useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Boxes,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  CreditCard,
  Edit3,
  ExternalLink,
  Filter,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Truck,
  User,
  X,
} from 'lucide-react';
import {
  AgentProfile,
  formatINR,
  PartDeliveryOrder,
} from '../data/seedData';

const FALLBACK_DISPATCH_AGENT: AgentProfile = {
  id: '',
  staffId: 'DISPATCH',
  name: 'Dispatch Lead',
  role: 'Delivery Coordinator',
  bay_unit: 'Hyderabad Central Hub',
  assigned_hub: 'Hyderabad Central Hub',
  phone: '',
  email: '',
  avatarUrl: '',
  certifications: [],
  status: 'On Duty',
};

interface AgentDeliveryTrackerProps {
  orders: PartDeliveryOrder[];
  currentAgent?: AgentProfile;
  onUpdateOrder: (id: string, updates: Partial<PartDeliveryOrder>) => void;
}

export function AgentDeliveryTracker({
  orders,
  currentAgent = FALLBACK_DISPATCH_AGENT,
  onUpdateOrder,
}: AgentDeliveryTrackerProps) {
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [assignedOnly, setAssignedOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedOrderId, setSelectedOrderId] = useState<string>(() => orders[0]?.id || '');

  // Dispatch Note Editor state
  const [editingNoteOrderId, setEditingNoteOrderId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState<string>('');

  // ETA Editor state
  const [editingEtaOrderId, setEditingEtaOrderId] = useState<string | null>(null);
  const [etaDraft, setEtaDraft] = useState<string>('');

  // Filtered orders
  const filteredOrders = useMemo(() => {
    return orders.filter((ord) => {
      // Assigned filter
      if (assignedOnly && currentAgent) {
        const matchesAgent =
          (ord.assigned_agent_id && ord.assigned_agent_id === currentAgent.id) ||
          ord.assigned_agent.toLowerCase() === currentAgent.name.toLowerCase() ||
          ord.bay_unit.toLowerCase() === currentAgent.bay_unit.toLowerCase();
        if (!matchesAgent) return false;
      }

      // Status filter
      if (statusFilter !== 'ALL' && ord.status !== statusFilter) {
        return false;
      }

      // Search filter
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;

      return (
        ord.id.toLowerCase().includes(q) ||
        ord.customer_name.toLowerCase().includes(q) ||
        ord.phone.includes(q) ||
        ord.delivery_address.toLowerCase().includes(q) ||
        ord.trackingNumber.toLowerCase().includes(q) ||
        ord.items.some((item) => item.name.toLowerCase().includes(q) || item.partNumber.toLowerCase().includes(q))
      );
    });
  }, [orders, assignedOnly, currentAgent, statusFilter, searchQuery]);

  const activeOrder = useMemo(() => {
    return orders.find((o) => o.id === selectedOrderId) || filteredOrders[0] || orders[0] || null;
  }, [orders, selectedOrderId, filteredOrders]);

  // Aggregate Metrics
  const totalCount = orders.length;
  const outForDeliveryCount = orders.filter((o) => o.status === 'Out for Delivery').length;
  const qcPackingCount = orders.filter((o) => o.status === 'QC & Packing').length;
  const deliveredCount = orders.filter((o) => o.status === 'Delivered').length;

  // Next status advancement helper
  const handleAdvanceStatus = (order: PartDeliveryOrder) => {
    if (order.status === 'Order Placed') {
      onUpdateOrder(order.id, {
        status: 'QC & Packing',
        currentStepIndex: 1,
        deliveryNotes: `QC scan completed at hub by ${currentAgent.name}. Sealed in tamper-proof container.`,
      });
    } else if (order.status === 'QC & Packing') {
      onUpdateOrder(order.id, {
        status: 'Out for Delivery',
        currentStepIndex: 2,
        assigned_agent: currentAgent.name,
        assigned_agent_id: currentAgent.id,
        bay_unit: currentAgent.bay_unit,
        estimatedDelivery: 'Dispatched via Mobile Bay Unit. Arriving within 30–45 mins.',
        deliveryNotes: `Dispatched in ${currentAgent.bay_unit} under Lead Technician ${currentAgent.name}.`,
      });
    } else if (order.status === 'Out for Delivery') {
      onUpdateOrder(order.id, {
        status: 'Delivered',
        currentStepIndex: 3,
        estimatedDelivery: 'Delivered on time',
        deliveryNotes: `Delivered to ${order.customer_name} by ${currentAgent.name}. Cash on Delivery payment verification pending.`,
      });
    }
  };

  const handleSaveNote = (orderId: string) => {
    if (!noteDraft.trim()) return;
    onUpdateOrder(orderId, { deliveryNotes: noteDraft.trim() });
    setEditingNoteOrderId(null);
  };

  const handleSaveEta = (orderId: string) => {
    if (!etaDraft.trim()) return;
    onUpdateOrder(orderId, { estimatedDelivery: etaDraft.trim() });
    setEditingEtaOrderId(null);
  };

  return (
    <div className="space-y-6">
      {/* ============================================================== */}
      {/* 1. TOP DISPATCH METRICS STRIP                                  */}
      {/* ============================================================== */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono-tech">
        <div className="p-4 bg-[#14161A] border border-[#22262E]">
          <span className="text-[10px] text-[#8E96A4] uppercase block">Total Part Orders</span>
          <strong className="text-xl sm:text-2xl text-white font-bold block mt-1">{totalCount}</strong>
          <span className="text-[10px] text-[#E5B85B]">Live Parts Queue</span>
        </div>
        <div className="p-4 bg-[#191309] border border-[#4A3716]">
          <span className="text-[10px] text-[#F5A623] uppercase block">Out for Delivery</span>
          <strong className="text-xl sm:text-2xl text-[#F5A623] font-bold block mt-1">{outForDeliveryCount}</strong>
          <span className="text-[10px] text-[#C5CBD6]">Active on road</span>
        </div>
        <div className="p-4 bg-[#181B21] border border-[#2D323D]">
          <span className="text-[10px] text-[#E5B85B] uppercase block">QC & Packing</span>
          <strong className="text-xl sm:text-2xl text-white font-bold block mt-1">{qcPackingCount}</strong>
          <span className="text-[10px] text-[#8E96A4]">Hub staging</span>
        </div>
        <div className="p-4 bg-[#1A1710] border border-[#47391E]">
          <span className="text-[10px] text-[#E5B85B] uppercase block">Delivered & Verified</span>
          <strong className="text-xl sm:text-2xl text-[#E5B85B] font-bold block mt-1">{deliveredCount}</strong>
          <span className="text-[10px] text-[#8E96A4]">100% On Time</span>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. FILTER & SEARCH BAR                                         */}
      {/* ============================================================== */}
      <div className="p-4 bg-[#14161A] border border-[#252932] flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Buttons */}
          {(['ALL', 'Order Placed', 'QC & Packing', 'Out for Delivery', 'Delivered'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 font-mono-tech border transition-colors cursor-pointer min-h-[34px] ${
                statusFilter === st
                  ? 'bg-[#F5A623] text-black font-bold border-[#F5A623]'
                  : 'bg-[#1B1F26] border-[#333946] text-[#B0B7C3] hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          {/* Assigned to Current Agent Toggle */}
          <button
            type="button"
            onClick={() => setAssignedOnly(!assignedOnly)}
            className={`px-3 py-1.5 font-mono-tech border cursor-pointer transition-colors flex items-center gap-1.5 min-h-[34px] ${
              assignedOnly
                ? 'bg-[#1F2913] border-[#3A521E] text-[#E5B85B] font-semibold'
                : 'bg-[#1A1D23] border-[#333946] text-[#8E96A4] hover:text-white'
            }`}
          >
            <User size={13} />
            <span>My Bay Unit ({currentAgent.name})</span>
          </button>

          {/* Search Box */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ID, customer, address..."
              className="bg-[#1B1F26] border border-[#333946] focus:border-[#F5A623] text-white px-3 py-1.5 pl-8 text-xs outline-none w-48 sm:w-64"
            />
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#666666]" />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7C8594] hover:text-white"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. DISPATCH DELIVERY QUEUE & DETAIL SPLIT VIEW                 */}
      {/* ============================================================== */}
      {filteredOrders.length === 0 ? (
        <div className="p-12 text-center border border-[#252932] bg-[#14161A] space-y-3">
          <Truck size={32} className="mx-auto text-[#555555]" />
          <h3 className="font-display text-lg font-bold uppercase text-white">No Matching Deliveries Found</h3>
          <p className="text-xs text-[#8E96A4] max-w-sm mx-auto">
            {assignedOnly
              ? `No deliveries currently assigned to ${currentAgent.name} under filter "${statusFilter}". Try switching to "All Bay Units".`
              : 'No orders match the current status or search filter.'}
          </p>
          {assignedOnly && (
            <button
              type="button"
              onClick={() => setAssignedOnly(false)}
              className="px-4 py-2 bg-[#21252E] border border-[#363D4A] hover:border-[#F5A623] text-white text-xs font-mono-tech cursor-pointer"
            >
              Show All Hub Deliveries
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Order Cards List */}
          <div className="lg:col-span-5 space-y-3">
            <span className="text-[10px] font-mono-tech text-[#8E96A4] uppercase tracking-wider block">
              Showing {filteredOrders.length} Dispatch Orders
            </span>

            <div className="space-y-2.5 max-h-[750px] overflow-y-auto pr-1">
              {filteredOrders.map((ord) => {
                const isSelected = ord.id === activeOrder?.id;
                const isDelivered = ord.status === 'Delivered';
                return (
                  <div
                    key={ord.id}
                    onClick={() => setSelectedOrderId(ord.id)}
                    className={`p-4 border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#F5A623] bg-[#1A1208] shadow-md'
                        : 'border-[#262B34] bg-[#14161A] hover:border-[#3C4352]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-mono-tech">
                      <div className="flex items-center gap-1.5">
                        <Package size={13} className="text-[#F5A623]" />
                        <strong className="text-white">{ord.id}</strong>
                      </div>
                      <span
                        className={`px-2 py-0.5 text-[10px] uppercase font-bold border ${
                          isDelivered
                            ? 'bg-[#1A1710] text-[#E5B85B] border-[#47391E]'
                            : ord.status === 'Out for Delivery'
                            ? 'bg-[#1F190E] text-[#F5A623] border-[#F5A623]/50'
                            : 'bg-[#1B1F26] text-[#D1D6E0] border-[#363D4A]'
                        }`}
                      >
                        {ord.status}
                      </span>
                    </div>

                    <div className="mt-2 text-xs">
                      <strong className="text-white block">{ord.customer_name}</strong>
                      <p className="text-[#8E96A4] line-clamp-1 text-[11px] mt-0.5 font-mono-tech">
                        📍 {ord.delivery_address}
                      </p>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-[#20242D] flex items-center justify-between text-[11px] font-mono-tech text-[#7C8594]">
                      <span>{ord.items.length} Parts SKU</span>
                      <span className="text-[#E5B85B]">{ord.bay_unit}</span>
                      <strong className="text-white">{formatINR(ord.totalAmount)}</strong>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active Order Detail & Technician Controls */}
          {activeOrder && (
            <div className="lg:col-span-7 border border-[#262B34] bg-[#14161A] p-6 sm:p-8 space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#222730] pb-5">
                <div>
                  <div className="flex items-center gap-2 font-mono-tech text-[10px] text-[#E5B85B] uppercase font-bold">
                    <Truck size={13} />
                    <span>DELIVERY JOB SHEET · {activeOrder.trackingNumber}</span>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white uppercase mt-1">
                    {activeOrder.id}
                  </h2>
                  <p className="text-xs text-[#8E96A4] font-mono-tech">
                    Order Date: {activeOrder.orderDate} · Payment: {activeOrder.paymentStatus} ({activeOrder.paymentMethod})
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <span className="text-[10px] font-mono-tech text-[#8E96A4] uppercase block">
                    Current Milestone
                  </span>
                  <span className="px-2.5 py-1 text-xs font-mono-tech font-bold uppercase border bg-[#1E140B] text-[#F5A623] border-[#4A3716] inline-block mt-1">
                    {activeOrder.status}
                  </span>
                </div>
              </div>

              {/* Status Advancement Action Bar */}
              <div className="p-4 bg-[#181B21] border border-[#22262E] space-y-3">
                <span className="text-[10px] font-mono-tech text-[#8E96A4] uppercase block">
                  Field Technician Action:
                </span>

                {activeOrder.status !== 'Delivered' ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs">
                      <span className="text-[#B0B7C3] block">
                        Next Milestone:{' '}
                        <strong className="text-[#E5B85B]">
                          {activeOrder.status === 'Order Placed'
                            ? 'QC & Packing'
                            : activeOrder.status === 'QC & Packing'
                            ? 'Out for Delivery (Mobile Bay)'
                            : 'Delivered & Handover Verified'}
                        </strong>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAdvanceStatus(activeOrder)}
                      className="px-5 py-2.5 bg-[#F5A623] hover:bg-[#E09619] text-black font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors shadow-md flex items-center justify-center gap-2"
                    >
                      <span>
                        {activeOrder.status === 'Order Placed'
                          ? 'Start QC & Packing'
                          : activeOrder.status === 'QC & Packing'
                          ? 'Dispatch via Mobile Bay Van'
                          : 'Mark Delivered & Handover'}
                      </span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-[#E5B85B] p-2 bg-[#1A1710] border border-[#47391E]">
                    <CheckCircle2 size={16} />
                    <span>Delivery Completed & Handover Verified. Warranty Card Active.</span>
                  </div>
                )}
              </div>

              {/* Recipient Contact & Location */}
              <div className="p-4 bg-[#181B21] border border-[#22262E] space-y-2 text-xs font-mono-tech">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-[#7C8594] uppercase">CUSTOMER & DESTINATION</span>
                  <a
                    href={`tel:${activeOrder.phone}`}
                    className="px-2.5 py-1 bg-[#1F2913] border border-[#3A521E] text-[#E5B85B] hover:text-white flex items-center gap-1.5 transition-colors"
                  >
                    <Phone size={12} />
                    <span>Call Recipient</span>
                  </a>
                </div>

                <div>
                  <strong className="text-white text-sm block">{activeOrder.customer_name}</strong>
                  <span className="text-[#B0B7C3]">{activeOrder.phone}</span>
                  <p className="text-[#D1D6E0] mt-1">{activeOrder.delivery_address}</p>
                  {activeOrder.vehicle_target && (
                    <span className="text-[#F5A623] block mt-1">
                      Compatibility: {activeOrder.vehicle_target}
                    </span>
                  )}
                </div>
              </div>

              {/* ETA & Handover OTP */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono-tech">
                <div className="p-3.5 bg-[#181B21] border border-[#22262E]">
                  <div className="flex items-center justify-between text-[#7C8594] mb-1">
                    <span className="uppercase text-[10px]">Estimated Delivery Window:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEtaOrderId(activeOrder.id);
                        setEtaDraft(activeOrder.estimatedDelivery);
                      }}
                      className="text-[#E5B85B] hover:underline"
                    >
                      Edit
                    </button>
                  </div>
                  {editingEtaOrderId === activeOrder.id ? (
                    <div className="space-y-2 mt-2">
                      <input
                        type="text"
                        value={etaDraft}
                        onChange={(e) => setEtaDraft(e.target.value)}
                        className="w-full bg-[#1E222A] border border-[#363D4A] text-white px-2 py-1 text-xs"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveEta(activeOrder.id)}
                          className="px-2 py-1 bg-[#F5A623] text-black font-bold text-[10px]"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingEtaOrderId(null)}
                          className="px-2 py-1 bg-[#22262E] text-[#8E96A4] text-[10px]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <strong className="text-white text-sm block">{activeOrder.estimatedDelivery}</strong>
                  )}
                </div>

                <div className="p-3.5 bg-[#181B21] border border-[#22262E]">
                  <span className="uppercase text-[10px] text-[#7C8594] block mb-1">Handover Verification OTP:</span>
                  <strong className="text-sm text-[#E5B85B] font-semibold tracking-wider block">
                    Customer-held code (private)
                  </strong>
                  <span className="text-[10px] text-[#666666] block">Ask customer to provide code upon handover</span>
                </div>
              </div>

              {/* Field Dispatch Notes Editor */}
              <div className="p-4 bg-[#181B21] border border-[#22262E] space-y-2">
                <div className="flex items-center justify-between text-xs font-mono-tech">
                  <span className="text-[#F5A623] uppercase font-semibold text-[10px]">
                    DISPATCH NOTES (VISIBLE TO CUSTOMER)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNoteOrderId(activeOrder.id);
                      setNoteDraft(activeOrder.deliveryNotes || '');
                    }}
                    className="text-[#E5B85B] hover:underline text-[11px] flex items-center gap-1"
                  >
                    <Edit3 size={12} />
                    <span>Update Note</span>
                  </button>
                </div>

                {editingNoteOrderId === activeOrder.id ? (
                  <div className="space-y-2">
                    <textarea
                      rows={2}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="e.g. Arrived at lobby, calling customer for handover..."
                      className="w-full bg-[#1B1F26] border border-[#363D4A] text-white p-2 text-xs font-mono-tech outline-none resize-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveNote(activeOrder.id)}
                        className="px-3 py-1 bg-[#F5A623] text-black font-bold text-xs"
                      >
                        Save Note
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingNoteOrderId(null)}
                        className="px-3 py-1 bg-[#22262E] text-[#8E96A4] text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#D1D6E0] font-mono-tech bg-[#101216] p-3 border border-[#222730]">
                    {activeOrder.deliveryNotes || 'No notes added yet.'}
                  </p>
                )}
              </div>

              {/* Ordered Items Manifest */}
              <div className="border border-[#222730] bg-[#101216]">
                <div className="p-3 border-b border-[#222730] flex items-center justify-between text-xs font-mono-tech text-[#8E96A4] uppercase">
                  <span>Manifest: {activeOrder.items.length} Parts SKU</span>
                  <span>Price</span>
                </div>
                <div className="divide-y divide-[#1E222A]">
                  {activeOrder.items.map((item, idx) => (
                    <div key={`${item.partId}-${idx}`} className="p-3 flex items-center justify-between text-xs">
                      <div>
                        <strong className="text-white block">{item.name}</strong>
                        <span className="text-[11px] font-mono-tech text-[#8E96A4]">
                          Qty: {item.quantity} · SKU: {item.partNumber} · Warranty: {item.warrantyMonths} Months
                        </span>
                      </div>
                      <span className="font-mono-tech text-white font-semibold">{formatINR(item.totalPrice)}</span>
                    </div>
                  ))}
                </div>
                <div className="p-3.5 border-t border-[#222730] flex items-center justify-between text-xs font-mono-tech">
                  <span className="text-[#8E96A4] uppercase">Order Total (Including Delivery):</span>
                  <strong className="text-base text-[#F5A623] font-bold">{formatINR(activeOrder.totalAmount)}</strong>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
