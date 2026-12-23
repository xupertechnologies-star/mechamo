import React, { useState, useMemo } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Filter,
  MapPin,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  User,
  Wrench,
  X,
  Car,
  Bike,
  Phone,
  Eye,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Booking,
  CustomerProfile,
  formatINR,
} from '../data/seedData';
import { isTwoWheeler } from '../data/vehicleCatalog';

interface ServiceHistoryProps {
  bookings: Booking[];
  currentCustomer?: CustomerProfile | null;
  onSelectBooking: (id: string) => void;
  onRebookService: (serviceType: Booking['service_type'], vehicle: string, note?: string) => void;
  onBookNewVisit: () => void;
  onOpenCustomerAuth?: () => void;
}

export function ServiceHistory({
  bookings,
  currentCustomer,
  onSelectBooking,
  onRebookService,
  onBookNewVisit,
  onOpenCustomerAuth,
}: ServiceHistoryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'amount-desc' | 'vehicle' | 'type'>('date-desc');
  // Store expanded booking IDs; initialize with first completed booking ID
  const [expandedBookingIds, setExpandedBookingIds] = useState<Set<string>>(new Set());
  const [invoiceModalBooking, setInvoiceModalBooking] = useState<Booking | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<{ url: string; title: string; caption: string } | null>(null);
  const [downloadNotice, setDownloadNotice] = useState<string>('');

  // Strict Customer Isolation: Only return completed bookings belonging to THIS authenticated customer
  const completedBookings = useMemo(() => {
    if (!currentCustomer) return [];
    const custName = currentCustomer.name.trim().toLowerCase();
    const custPhone = currentCustomer.phone.trim();
    return bookings.filter((b) => {
      const isCompleted = b.status === 'Completed';
      const isCustomer =
        (b.customer_id && b.customer_id === currentCustomer.id) ||
        (b.phone && b.phone === custPhone) ||
        (b.customer_name && custName && b.customer_name.trim().toLowerCase() === custName);
      return isCompleted && isCustomer;
    });
  }, [bookings, currentCustomer]);

  // Expand the first booking by default when list loads
  React.useEffect(() => {
    if (completedBookings.length > 0 && expandedBookingIds.size === 0) {
      setExpandedBookingIds(new Set([completedBookings[0].id]));
    }
  }, [completedBookings]);

  // Calculate lifetime metrics
  const totalCompletedCount = completedBookings.length;
  const totalSpend = completedBookings.reduce((sum, b) => {
    const bookingTotal = (b.cost_items || []).reduce((sub, item) => sub + Number(item.amount), 0);
    return sum + bookingTotal;
  }, 0);

  const totalPartsReplaced = completedBookings.reduce((sum, b) => {
    const partsCount = (b.cost_items || []).filter((item) => item.kind === 'Parts').length;
    return sum + partsCount;
  }, 0);

  // Filter and sort bookings systematically
  const filteredBookings = useMemo(() => {
    const list = completedBookings.filter((b) => {
      const isBike = b.vehicle_type === '2-Wheeler' || isTwoWheeler(b.vehicle);
      const matchesCategory =
        selectedCategory === 'All' ||
        (selectedCategory === '2-Wheeler' && isBike) ||
        (selectedCategory === '4-Wheeler' && !isBike) ||
        (selectedCategory === 'Major service' && b.service_type === 'Major service') ||
        (selectedCategory === 'Repair' && (b.service_type === 'Repair' || b.service_type === 'Repair & service')) ||
        (selectedCategory === 'Wash & wipe' && b.service_type === 'Wash & wipe');

      const query = searchQuery.trim().toLowerCase();
      if (!query) return matchesCategory;

      const matchesQuery =
        b.id.toLowerCase().includes(query) ||
        b.service_type.toLowerCase().includes(query) ||
        b.vehicle.toLowerCase().includes(query) ||
        b.issue_note.toLowerCase().includes(query) ||
        b.problem_description.toLowerCase().includes(query) ||
        b.preferred_date.toLowerCase().includes(query) ||
        (b.cost_items || []).some((item) => item.label.toLowerCase().includes(query));

      return matchesCategory && matchesQuery;
    });

    // Systematic sorting
    return list.sort((a, b) => {
      const aTotal = (a.cost_items || []).reduce((sum, item) => sum + Number(item.amount), 0);
      const bTotal = (b.cost_items || []).reduce((sum, item) => sum + Number(item.amount), 0);
      const aIsBike = a.vehicle_type === '2-Wheeler' || isTwoWheeler(a.vehicle);
      const bIsBike = b.vehicle_type === '2-Wheeler' || isTwoWheeler(b.vehicle);

      if (sortBy === 'amount-desc') {
        return bTotal - aTotal;
      }
      if (sortBy === 'vehicle') {
        return a.vehicle.localeCompare(b.vehicle);
      }
      if (sortBy === 'type') {
        if (aIsBike && !bIsBike) return -1;
        if (!aIsBike && bIsBike) return 1;
        return a.vehicle.localeCompare(b.vehicle);
      }
      if (sortBy === 'date-asc') {
        return a.preferred_date.localeCompare(b.preferred_date);
      }
      // 'date-desc' (default systematic order: newest records first)
      return b.preferred_date.localeCompare(a.preferred_date);
    });
  }, [completedBookings, selectedCategory, searchQuery, sortBy]);

  const handleDownloadInvoice = (booking: Booking) => {
    setDownloadNotice(`Downloading Official Invoice & Warranty Certificate for ${booking.id}...`);
    setTimeout(() => {
      setDownloadNotice('');
      setInvoiceModalBooking(booking);
    }, 600);
  };

  const toggleExpand = (id: string) => {
    setExpandedBookingIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleExpandAll = () => {
    if (expandedBookingIds.size === filteredBookings.length) {
      setExpandedBookingIds(new Set());
    } else {
      setExpandedBookingIds(new Set(filteredBookings.map((b) => b.id)));
    }
  };

  if (!currentCustomer) {
    return (
      <div className="service-history-container max-w-[1360px] mx-auto px-6 sm:px-10 py-16">
        <div className="max-w-xl mx-auto p-8 border border-[#2C313C] bg-[#14161A] text-center shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-bl from-[#F5A623]/10 to-transparent pointer-events-none" />
          <div className="w-14 h-14 rounded-full bg-[#1E222A] border border-[#363D4A] flex items-center justify-center mx-auto text-[#F5A623] mb-4">
            <ShieldCheck size={28} />
          </div>
          <span className="font-mono-tech text-[10px] tracking-[0.14em] uppercase text-[#E5B85B] block mb-1">
            PRIVACY & DATA ISOLATION
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase text-white mb-3">
            Customer Service History
          </h2>
          <p className="text-xs sm:text-sm text-[#8E96A4] leading-relaxed mb-6">
            To ensure complete customer privacy, service records, diagnostic inspection sheets, and official invoices are only accessible to the verified vehicle owner. Please sign in to view your past visits.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            {onOpenCustomerAuth && (
              <button
                type="button"
                onClick={onOpenCustomerAuth}
                className="w-full sm:w-auto px-6 py-3 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors shadow-md"
              >
                Customer Sign In
              </button>
            )}
            <button
              type="button"
              onClick={onBookNewVisit}
              className="w-full sm:w-auto px-6 py-3 bg-[#20242D] hover:bg-[#2B303A] border border-[#363D4A] text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              Book Service Visit
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="service-history-container max-w-[1360px] mx-auto px-6 sm:px-10 py-10 lg:py-14 space-y-8">
      {/* SECTION 1: CUSTOMER IDENTITY BANNER & LIFETIME TELEMETRY BAR */}
      <div className="border border-[#262B34] bg-[#14161A] p-6 sm:p-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-[#F5A623]/10 via-[#E5B85B]/5 to-transparent pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 font-mono-tech text-[10px] tracking-[0.14em] uppercase text-[#E5B85B]">
              <span className="w-2 h-2 rounded-full bg-[#E5B85B] animate-pulse" />
              <span>LOGGED-IN CUSTOMER · SERVICE HISTORY LOG</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              {currentCustomer.name}
            </h1>

            <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-[#A1A7B3] font-mono-tech">
              <span className="flex items-center gap-1.5 text-white">
                <Car size={13} className="text-[#F5A623]" />
                {currentCustomer.default_vehicle}
              </span>
              <span aria-hidden="true" className="text-[#4A5263]">·</span>
              <span className="flex items-center gap-1.5">
                <Phone size={13} className="text-[#E5B85B]" />
                {currentCustomer.phone}
              </span>
              <span aria-hidden="true" className="text-[#4A5263]">·</span>
              <span className="px-2 py-0.5 bg-[#1F2913] border border-[#3A521E] text-[#E5B85B] text-[10px] font-bold uppercase tracking-wider">
                {currentCustomer.membership_tier}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onBookNewVisit}
              className="px-5 py-3 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Wrench size={14} />
              <span>Book New Service Visit</span>
            </button>
          </div>
        </div>

        {/* 4 Quantitative Lifetime Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-6 mt-6 border-t border-[#22262E]">
          <div className="p-4 bg-[#0B0C0E] border border-[#22262E]">
            <span className="block font-mono-tech text-[10px] uppercase tracking-wider text-[#8E96A4]">
              Completed Visits
            </span>
            <strong className="block font-display text-2xl sm:text-3xl font-bold text-white mt-1 tabular-nums">
              {totalCompletedCount} <span className="text-xs font-normal text-[#E5B85B]">Jobs</span>
            </strong>
            <span className="text-[11px] text-[#7C8594] mt-0.5 block">100% Mobile Workshop delivery</span>
          </div>

          <div className="p-4 bg-[#0B0C0E] border border-[#22262E]">
            <span className="block font-mono-tech text-[10px] uppercase tracking-wider text-[#8E96A4]">
              Total Invested
            </span>
            <strong className="block font-display text-2xl sm:text-3xl font-bold text-[#F5A623] mt-1 tabular-nums">
              {formatINR(totalSpend)}
            </strong>
            <span className="text-[11px] text-[#7C8594] mt-0.5 block">100% Itemized & Tax-paid</span>
          </div>

          <div className="p-4 bg-[#0B0C0E] border border-[#22262E]">
            <span className="block font-mono-tech text-[10px] uppercase tracking-wider text-[#8E96A4]">
              OEM Warranty Status
            </span>
            <strong className="block font-display text-2xl sm:text-3xl font-bold text-[#E5B85B] mt-1">
              Active
            </strong>
            <span className="text-[11px] text-[#7C8594] mt-0.5 block">12 Mo / 15,000 km guarantee</span>
          </div>

          <div className="p-4 bg-[#0B0C0E] border border-[#22262E]">
            <span className="block font-mono-tech text-[10px] uppercase tracking-wider text-[#8E96A4]">
              OEM Parts Replaced
            </span>
            <strong className="block font-display text-2xl sm:text-3xl font-bold text-white mt-1 tabular-nums">
              {totalPartsReplaced} <span className="text-xs font-normal text-[#F5A623]">Items</span>
            </strong>
            <span className="text-[11px] text-[#7C8594] mt-0.5 block">Genuine spec verified</span>
          </div>
        </div>
      </div>

      {/* SECTION 2: SEARCH, SYSTEMATIC SORT & FILTER BAR */}
      <div className="border border-[#262B34] bg-[#101216] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7C8594]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ID, vehicle plate, part, or service..."
              className="w-full bg-[#181B21] border border-[#2C313C] focus:border-[#F5A623] text-xs text-white pl-10 pr-4 py-2.5 outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#8E96A4] hover:text-white cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Systematic Sorting Controls */}
          <div className="flex items-center gap-2.5">
            <span className="text-[10px] font-mono-tech text-[#8E96A4] uppercase flex items-center gap-1 shrink-0">
              <SlidersHorizontal size={12} className="text-[#F5A623]" />
              <span>Systematic Order:</span>
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-[#181B21] border border-[#2C313C] focus:border-[#F5A623] text-xs text-white px-3 py-2 outline-none cursor-pointer"
            >
              <option value="date-desc">Most Recent First (Chronological)</option>
              <option value="date-asc">Oldest First (Ascending Date)</option>
              <option value="amount-desc">Highest Total Billed (INR)</option>
              <option value="vehicle">Vehicle Make & Model (A–Z)</option>
              <option value="type">Category (2-Wheelers First)</option>
            </select>

            <button
              type="button"
              onClick={handleExpandAll}
              className="px-3 py-2 border border-[#313744] hover:border-[#F5A623] bg-[#181B21] text-xs text-[#D1D6E0] hover:text-white transition-colors cursor-pointer shrink-0 font-mono-tech text-[11px]"
            >
              {expandedBookingIds.size === filteredBookings.length ? 'Collapse All' : 'Expand All'}
            </button>
          </div>
        </div>

        {/* Filter Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 pt-2 border-t border-[#20242D]">
          <span className="text-[10px] font-mono-tech text-[#666666] uppercase mr-1 hidden sm:inline">
            Filter:
          </span>
          {[
            { label: 'All Records', value: 'All' },
            { label: '🏍️ 2-Wheelers', value: '2-Wheeler' },
            { label: '🚗 4-Wheelers', value: '4-Wheeler' },
            { label: 'Major service', value: 'Major service' },
            { label: 'Repair & Diagnostics', value: 'Repair' },
            { label: 'Wash & Detailing', value: 'Wash & wipe' },
          ].map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => setSelectedCategory(cat.value)}
              className={`px-3 py-1.5 text-xs font-medium uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedCategory === cat.value
                  ? 'bg-[#F5A623] text-black font-bold shadow-xs'
                  : 'bg-[#1A1D23] border border-[#2C313C] text-[#8E96A4] hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {downloadNotice && (
        <div className="p-3.5 bg-[#1B1810] border border-[#3A521E] text-xs text-[#E5B85B] flex items-center gap-2 font-mono-tech animate-fadeIn">
          <CheckCircle2 size={15} />
          <span>{downloadNotice}</span>
        </div>
      )}

      {/* SECTION 3: SYSTEMATIC LIST OF COMPLETED BOOKINGS (EXPANDS COMPLETE ORDER IN-PLACE) */}
      {filteredBookings.length === 0 ? (
        <div className="p-12 text-center border border-[#262B34] bg-[#14161A] space-y-4">
          <div className="w-12 h-12 rounded-full bg-[#1F190E] text-[#F5A623] grid place-items-center mx-auto">
            <FileText size={22} />
          </div>
          <h3 className="font-display text-2xl font-bold uppercase text-white">
            No Service Records Found
          </h3>
          <p className="text-xs sm:text-sm text-[#8E96A4] max-w-md mx-auto">
            {searchQuery || selectedCategory !== 'All'
              ? 'No service history records match your search or category filter. Try clearing the query or selecting "All Records".'
              : 'You do not have any past completed bookings under this customer record yet.'}
          </p>
          <button
            type="button"
            onClick={onBookNewVisit}
            className="px-5 py-2.5 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Wrench size={14} />
            <span>Schedule Service Visit</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-[#8E96A4] font-mono-tech px-1">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#E5B85B]" />
              <span>SHOWING {filteredBookings.length} SYSTEMATICALLY ORDERED RECORD{filteredBookings.length === 1 ? '' : 'S'}</span>
            </span>
            <span className="text-[#F5A623] text-[11px]">
              {sortBy === 'date-desc' && 'SORT: NEWEST FIRST'}
              {sortBy === 'date-asc' && 'SORT: OLDEST FIRST'}
              {sortBy === 'amount-desc' && 'SORT: HIGHEST BILLED TOTAL'}
              {sortBy === 'vehicle' && 'SORT: VEHICLE NAME (A-Z)'}
              {sortBy === 'type' && 'SORT: 2-WHEELERS FIRST'}
            </span>
          </div>

          {filteredBookings.map((booking, index) => {
            const isExpanded = expandedBookingIds.has(booking.id);
            const isBike = booking.vehicle_type === '2-Wheeler' || isTwoWheeler(booking.vehicle);
            const bookingTotal = (booking.cost_items || []).reduce(
              (sum, item) => sum + Number(item.amount),
              0
            );
            const partsTotal = (booking.cost_items || [])
              .filter((i) => i.kind === 'Parts')
              .reduce((sum, item) => sum + Number(item.amount), 0);
            const serviceTotal = (booking.cost_items || [])
              .filter((i) => i.kind === 'Service')
              .reduce((sum, item) => sum + Number(item.amount), 0);

            return (
              <div
                key={booking.id}
                className={`border transition-all duration-200 overflow-hidden ${
                  isExpanded
                    ? 'border-[#F5A623]/70 bg-[#14161A] shadow-lg'
                    : 'border-[#262B34] bg-[#101216] hover:border-[#4A5263]'
                }`}
              >
                {/* Header Row: Clickable to expand complete order in-place */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleExpand(booking.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleExpand(booking.id);
                    }
                  }}
                  className="p-5 sm:p-6 bg-[#181B21]/90 hover:bg-[#1B1F26] cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors select-none"
                >
                  <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0">
                    {/* Systematic Index & Vehicle Icon Badge */}
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-tech text-[11px] font-bold text-[#F5A623] bg-[#1F190E] border border-[#F5A623]/30 px-2 py-1">
                        #{String(index + 1).padStart(2, '0')}
                      </span>
                      <div
                        className={`w-10 h-10 rounded-xs grid place-items-center ${
                          isBike
                            ? 'bg-[#1A1710] text-[#E5B85B] border border-[#47391E]'
                            : 'bg-[#1F1910] text-[#F5A623] border border-[#4A3716]'
                        }`}
                      >
                        {isBike ? <Bike size={20} /> : <Car size={20} />}
                      </div>
                    </div>

                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-tech text-xs text-[#F5A623] font-bold">
                          {booking.id}
                        </span>
                        <span className="px-2 py-0.5 bg-[#1B1810] border border-[#3A521E] text-[#E5B85B] text-[10px] font-mono-tech font-bold uppercase tracking-wider inline-flex items-center gap-1">
                          <CheckCircle2 size={11} />
                          Completed
                        </span>
                        <span className="px-2 py-0.5 bg-[#1F180A] border border-[#3D2D11] text-[#FFB366] text-[10px] font-mono-tech uppercase">
                          {booking.service_type}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-mono-tech uppercase font-bold ${
                            isBike
                              ? 'bg-[#1A2514] text-[#E5B85B] border border-[#2B3E1E]'
                              : 'bg-[#1B2129] text-[#60A5FA] border border-[#26374A]'
                          }`}
                        >
                          {isBike ? '🏍️ 2-Wheeler' : '🚗 4-Wheeler'}
                        </span>
                      </div>

                      <h2 className="font-display text-lg sm:text-xl font-bold uppercase text-white tracking-wide truncate">
                        {booking.vehicle}
                      </h2>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#8E96A4] font-mono-tech">
                        <span className="flex items-center gap-1">
                          <Calendar size={12} className="text-[#E5B85B]" />
                          {booking.preferred_date}
                        </span>
                        <span aria-hidden="true" className="text-[#4A5263]">·</span>
                        <span className="flex items-center gap-1 truncate max-w-xs">
                          <MapPin size={12} className="text-[#F5A623] shrink-0" />
                          <span className="truncate">{booking.address}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Cost Summary & In-Place Accordion Button */}
                  <div className="flex items-center justify-between md:justify-end gap-5 pt-3 md:pt-0 border-t md:border-t-0 border-[#22262E]">
                    <div className="text-left md:text-right">
                      <span className="text-[10px] font-mono-tech text-[#8E96A4] uppercase block">
                        Total Billed
                      </span>
                      <strong className="font-display text-xl sm:text-2xl font-bold text-[#F5A623] tabular-nums block">
                        {formatINR(bookingTotal)}
                      </strong>
                      <span className="text-[10px] font-mono-tech text-[#E5B85B] block">
                        {booking.cost_items?.length || 0} Line Items
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleExpand(booking.id);
                      }}
                      className={`px-3 py-2 border text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 min-h-[38px] ${
                        isExpanded
                          ? 'bg-[#F5A623] text-black border-[#F5A623] font-bold'
                          : 'bg-[#1B1F26] border-[#363D4A] text-white hover:border-[#F5A623]'
                      }`}
                    >
                      <span>{isExpanded ? 'Hide Details' : 'View Complete Order'}</span>
                      {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>
                  </div>
                </div>

                {/* COMPLETE ORDER DETAILS ACCORDION — EXPANDS THERE ITSELF */}
                {isExpanded && (
                  <div className="p-6 sm:p-8 space-y-6 border-t border-[#22262E] bg-[#101216] animate-fadeIn">
                    {/* Order Metadata Strip */}
                    <div className="p-4 bg-[#181B21] border border-[#262B34] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono-tech">
                      <div>
                        <span className="text-[#7C8594] block text-[10px] uppercase">Service Type:</span>
                        <strong className="text-white text-sm">{booking.service_type}</strong>
                      </div>
                      <div>
                        <span className="text-[#7C8594] block text-[10px] uppercase">Mobile Bay Unit:</span>
                        <strong className="text-[#E5B85B] text-sm">{booking.bay_unit}</strong>
                      </div>
                      <div>
                        <span className="text-[#7C8594] block text-[10px] uppercase">Lead Engineer:</span>
                        <strong className="text-white text-sm">{booking.assigned_agent}</strong>
                      </div>
                      <div>
                        <span className="text-[#7C8594] block text-[10px] uppercase">Payment Status:</span>
                        <strong className="text-[#E5B85B] text-sm">
                          {booking.payment_status} · Cash on Delivery
                        </strong>
                      </div>
                    </div>
                  <div>
                    <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#E5B85B] block mb-1">
                      MOBILE WORKSHOP FIELD ENGINEER JOB REPORT
                    </span>
                    <p className="text-xs sm:text-sm text-[#D1D6E0] bg-[#0B0C0E] p-4 border border-[#22262E] font-mono-tech leading-relaxed">
                      {booking.issue_note || '50-point mobile vehicle diagnostic audit completed.'}
                    </p>
                  </div>

                  {/* Itemized Line Items Table */}
                  <div className="border border-[#22262E] bg-[#101216]">
                    <div className="px-4 py-2.5 bg-[#181B21] border-b border-[#22262E] flex items-center justify-between text-[11px] font-mono-tech text-[#8E96A4] uppercase">
                      <span>Itemized Cost & Parts Breakdown</span>
                      <span>
                        Parts: {formatINR(partsTotal)} · Labor: {formatINR(serviceTotal)}
                      </span>
                    </div>

                    <div className="divide-y divide-[#1E222A]">
                      {booking.cost_items.map((item, idx) => (
                        <div
                          key={`${item.id || 'hist-ci'}-${idx}`}
                          className="px-4 py-3 flex items-center justify-between text-xs hover:bg-[#14161A] transition-colors"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`px-1.5 py-0.5 text-[9px] font-mono-tech uppercase font-bold ${
                                item.kind === 'Parts'
                                  ? 'bg-[#1A180E] border border-[#403513] text-[#FFB366]'
                                  : 'bg-[#101E1A] border border-[#1C3E33] text-[#5EEAD4]'
                              }`}
                            >
                              {item.kind}
                            </span>
                            <span className="text-white font-medium">{item.label}</span>
                          </div>
                          <strong className="font-mono-tech text-xs text-[#E5E5E5] tabular-nums">
                            {formatINR(item.amount)}
                          </strong>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Photo Evidence Thumbnails */}
                  {booking.photos && booking.photos.length > 0 && (
                    <div>
                      <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#F5A623] block mb-2">
                        COMPLETED WORK PHOTO EVIDENCE ({booking.photos.length})
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {booking.photos.map((photo) => (
                          <div
                            key={photo.id}
                            onClick={() => setSelectedPhoto(photo)}
                            className="group relative border border-[#262B34] bg-[#0B0C0E] overflow-hidden cursor-pointer hover:border-[#F5A623] transition-colors"
                          >
                            <img
                              src={photo.url}
                              alt={photo.title}
                              className="w-full h-24 object-cover group-hover:scale-105 transition-transform duration-200"
                            />
                            <div className="p-2 bg-[#0B0C0E]/90 border-t border-[#22262E]">
                              <span className="block text-[10px] font-mono-tech text-white truncate">
                                {photo.title}
                              </span>
                              <span className="text-[9px] font-mono-tech text-[#E5B85B]">
                                {photo.tag}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Warranty & Guarantee Strip */}
                  <div className="p-3 bg-[#131A0F] border border-[#47391E] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 text-[#E5B85B]">
                      <ShieldCheck size={16} className="shrink-0" />
                      <span>
                        <strong className="font-semibold text-white">Mechamo Nationwide Warranty:</strong>{' '}
                        12 Months or 10,000 km active warranty on OEM parts installed during this visit.
                      </span>
                    </div>
                    <span className="font-mono-tech text-[10px] text-[#A6AEBA] shrink-0">
                      CERT: #WRN-{booking.id.replace('MC-', '').replace('MP-', '')}
                    </span>
                  </div>

                  {/* Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#22262E]">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setInvoiceModalBooking(booking)}
                        className="px-3.5 py-2 border border-[#3F4756] hover:border-[#F5A623] bg-[#181B21] hover:bg-[#1F180A] text-white text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <FileText size={13} className="text-[#F5A623]" />
                        <span>View Tax Invoice</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadInvoice(booking)}
                        className="px-3.5 py-2 border border-[#3F4756] hover:border-white bg-[#181B21] text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer text-[#C5CBD6] hover:text-white"
                      >
                        <Download size={13} />
                        <span>Download PDF</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onRebookService(
                          booking.service_type,
                          booking.vehicle,
                          `Rebooking previous ${booking.service_type} performed under ${booking.id}.`
                        )
                      }
                      className="px-4 py-2 bg-[#F5A623] hover:bg-[#E09619] text-black font-bold text-xs uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw size={13} />
                      <span>Book Same Service Again</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
          })}
        </div>
      )}

      {/* MODAL 1: DIGITAL JOB SHEET / TAX INVOICE */}
      {invoiceModalBooking && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-[#101216] border border-[#363D4A] p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto shadow-2xl">
            {/* Header */}
            <div className="flex items-start justify-between pb-5 border-b border-[#262B34]">
              <div>
                <span className="font-display text-2xl font-bold uppercase tracking-wider bg-gradient-to-r from-[#F5A623] to-[#E5B85B] bg-clip-text text-transparent">
                  MECHAMO MOBILE OPERATIONS
                </span>
                <span className="block font-mono-tech text-[10px] text-[#7C8594] mt-0.5">
                  OFFICIAL DIGITAL TAX INVOICE & JOB DISPATCH RECORD
                </span>
                <span className="block font-mono-tech text-[10px] text-[#555555]">
                  GSTIN: 36AABCM1948Q1Z4 · REG: TS-HYD-MOB-04
                </span>
              </div>
              <button
                type="button"
                onClick={() => setInvoiceModalBooking(null)}
                className="p-1 text-[#8E96A4] hover:text-white cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Bill Details */}
            <div className="grid grid-cols-2 gap-4 text-xs font-mono-tech">
              <div className="space-y-1">
                <span className="text-[#7C8594] block text-[10px]">BILLED TO CUSTOMER:</span>
                <strong className="text-white block text-sm">{invoiceModalBooking.customer_name}</strong>
                <p className="text-[#A1A7B3] leading-tight">{invoiceModalBooking.address}</p>
                <p className="text-[#A1A7B3]">{invoiceModalBooking.phone}</p>
              </div>

              <div className="space-y-1 text-right">
                <span className="text-[#7C8594] block text-[10px]">INVOICE NUMBER:</span>
                <strong className="text-[#F5A623] block text-sm">
                  INV-{invoiceModalBooking.id.replace('MC-', '')}
                </strong>
                <p className="text-[#A1A7B3]">Date: {invoiceModalBooking.preferred_date}</p>
                <p className="text-[#E5B85B]">
                  Payment: {invoiceModalBooking.payment_status} (Cash on Delivery)
                </p>
              </div>
            </div>

            {/* Vehicle & Mobile Bay Info */}
            <div className="p-3 bg-[#181B21] border border-[#262B34] flex flex-wrap items-center justify-between gap-3 text-xs font-mono-tech">
              <div>
                <span className="text-[#7C8594] text-[10px] block">VEHICLE LOGGED:</span>
                <strong className="text-white">{invoiceModalBooking.vehicle}</strong>
              </div>
              <div className="text-right">
                <span className="text-[#7C8594] text-[10px] block">DISPATCH UNIT:</span>
                <span className="text-[#E5B85B]">{invoiceModalBooking.bay_unit}</span>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="border border-[#262B34] bg-[#0B0C0E]">
              <table className="w-full text-left text-xs font-mono-tech">
                <thead className="bg-[#181B21] border-b border-[#262B34] text-[#8E96A4] text-[10px] uppercase">
                  <tr>
                    <th className="p-3">Item Description</th>
                    <th className="p-3">Type</th>
                    <th className="p-3 text-right">Amount (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#22262E]">
                  {invoiceModalBooking.cost_items.map((item, idx) => (
                    <tr key={`${item.id || 'inv-ci'}-${idx}`} className="hover:bg-[#14161A]">
                      <td className="p-3 text-white">{item.label}</td>
                      <td className="p-3">
                        <span
                          className={`px-1.5 py-0.5 text-[9px] uppercase ${
                            item.kind === 'Parts'
                              ? 'bg-[#241A0A] text-[#FFB366]'
                              : 'bg-[#0E201B] text-[#5EEAD4]'
                          }`}
                        >
                          {item.kind}
                        </span>
                      </td>
                      <td className="p-3 text-right text-white tabular-nums">
                        {formatINR(item.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="p-4 bg-[#181B21] border-t border-[#262B34] space-y-1.5 text-xs font-mono-tech">
                <div className="flex justify-between text-[#8E96A4]">
                  <span>Subtotal:</span>
                  <span>
                    {formatINR(
                      invoiceModalBooking.cost_items.reduce((sum, i) => sum + Number(i.amount), 0)
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-[#8E96A4]">
                  <span>GST (18% inclusive):</span>
                  <span>Included</span>
                </div>
                <div className="flex justify-between text-base font-bold text-white pt-2 border-t border-[#2C313C]">
                  <span className="text-[#F5A623]">
                    {invoiceModalBooking.payment_status === 'Paid'
                      ? 'Total Paid:'
                      : 'Total Payable (COD):'}
                  </span>
                  <span className="text-[#E5B85B]">
                    {formatINR(
                      invoiceModalBooking.cost_items.reduce((sum, i) => sum + Number(i.amount), 0)
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* Footer with Warranty Seal & Print Button */}
            <div className="pt-4 border-t border-[#262B34] flex flex-wrap items-center justify-between gap-4">
              <div className="text-[10px] text-[#7C8594] font-mono-tech leading-relaxed max-w-sm">
                * Parts backed by 12 Months / 15,000 km replacement guarantee. Retain this invoice
                for claim verification.
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 border border-[#4A5263] hover:border-white text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Printer size={13} />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceModalBooking(null)}
                  className="px-4 py-2 bg-[#F5A623] text-black text-xs font-bold uppercase tracking-wider hover:bg-[#E09619] cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: PHOTO LIGHTBOX */}
      {selectedPhoto && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative max-w-2xl w-full bg-[#14161A] border border-[#363D4A] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#262B34] pb-2">
              <strong className="text-sm font-semibold text-white">{selectedPhoto.title}</strong>
              <button
                type="button"
                onClick={() => setSelectedPhoto(null)}
                className="text-[#8E96A4] hover:text-white p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <img
              src={selectedPhoto.url}
              alt={selectedPhoto.title}
              className="w-full max-h-[60vh] object-contain bg-black"
            />
            <p className="text-xs text-[#B0B7C3] font-mono-tech">{selectedPhoto.caption}</p>
          </div>
        </div>
      )}
    </div>
  );
}
