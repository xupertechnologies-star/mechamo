import React, { useState, useRef, useEffect } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, Check } from 'lucide-react';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function formatReadableDate(date: Date): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  const dayStr = `${String(date.getDate()).padStart(2, '0')} ${SHORT_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  if (target.getTime() === today.getTime()) {
    return `Today, ${dayStr}`;
  }
  if (target.getTime() === tomorrow.getTime()) {
    return `Tomorrow, ${dayStr}`;
  }
  return dayStr;
}

interface CalendarPickerProps {
  value: string;
  onChange: (formattedDate: string) => void;
  label?: string;
  testId?: string;
}

export function CalendarPicker({ value, onChange, label, testId }: CalendarPickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    const tom = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    return tom;
  });

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (day: number) => {
    const chosen = new Date(viewYear, viewMonth, day);
    setSelectedDate(chosen);
    onChange(formatReadableDate(chosen));
    setOpen(false);
  };

  const handleQuickPreset = (offsetDays: number) => {
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays);
    setSelectedDate(target);
    setViewYear(target.getFullYear());
    setViewMonth(target.getMonth());
    onChange(formatReadableDate(target));
    setOpen(false);
  };

  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  return (
    <div ref={containerRef} className="relative">
      {label && <span className="block text-xs text-[#A1A7B3] mb-2">{label}</span>}

      <button
        type="button"
        data-testid={testId}
        onClick={() => setOpen((o) => !o)}
        className={`w-full bg-[#14161A] border ${
          open ? 'border-[#F5A623]' : 'border-[#2C313C] hover:border-[#555555]'
        } text-white px-3.5 py-3 text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer text-left`}
      >
        <span className="font-mono-tech truncate">{value || 'Select date'}</span>
        <CalendarIcon size={15} className="text-[#F5A623] shrink-0" />
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1.5 z-50 w-72 sm:w-80 bg-[#181B21] border border-[#3C4352] shadow-2xl p-4">
          {/* Quick Presets */}
          <div className="flex items-center gap-1.5 pb-3 mb-3 border-b border-[#262B34]">
            <button
              type="button"
              onClick={() => handleQuickPreset(0)}
              className="flex-1 py-1.5 px-2 bg-[#20242D] hover:bg-[#1F190E] hover:text-[#F5A623] border border-[#2F3540] hover:border-[#F5A623] text-[11px] font-mono-tech text-[#D1D6E0] transition-colors cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => handleQuickPreset(1)}
              className="flex-1 py-1.5 px-2 bg-[#20242D] hover:bg-[#1F190E] hover:text-[#F5A623] border border-[#2F3540] hover:border-[#F5A623] text-[11px] font-mono-tech text-[#D1D6E0] transition-colors cursor-pointer"
            >
              Tomorrow
            </button>
            <button
              type="button"
              onClick={() => handleQuickPreset(2)}
              className="flex-1 py-1.5 px-2 bg-[#20242D] hover:bg-[#1F190E] hover:text-[#F5A623] border border-[#2F3540] hover:border-[#F5A623] text-[11px] font-mono-tech text-[#D1D6E0] transition-colors cursor-pointer"
            >
              +2 Days
            </button>
          </div>

          {/* Month / Year Navigation */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="w-7 h-7 border border-[#2C313C] hover:border-[#F5A623] bg-[#14161A] text-[#D1D6E0] grid place-items-center cursor-pointer"
            >
              <ChevronLeft size={14} />
            </button>
            <strong className="font-display text-lg tracking-wide text-white uppercase">
              {MONTHS[viewMonth]} {viewYear}
            </strong>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="w-7 h-7 border border-[#2C313C] hover:border-[#F5A623] bg-[#14161A] text-[#D1D6E0] grid place-items-center cursor-pointer"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
            {WEEKDAYS.map((d) => (
              <span
                key={d}
                className="font-mono-tech text-[10px] text-[#666666] uppercase py-1"
              >
                {d}
              </span>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
              <div key={`empty-${idx}`} className="h-8" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const cellDate = new Date(viewYear, viewMonth, day);
              const isPast = cellDate.getTime() < todayMidnight;
              const isSelected =
                selectedDate.getDate() === day &&
                selectedDate.getMonth() === viewMonth &&
                selectedDate.getFullYear() === viewYear;
              const isToday = cellDate.getTime() === todayMidnight;

              return (
                <button
                  key={day}
                  type="button"
                  disabled={isPast}
                  onClick={() => handleSelectDay(day)}
                  className={`h-8 font-mono-tech text-xs grid place-items-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#F5A623] text-black font-bold'
                      : isToday
                      ? 'border border-[#E5B85B] text-[#E5B85B] font-semibold hover:bg-[#1B1810]'
                      : isPast
                      ? 'text-[#3F4756] cursor-not-allowed'
                      : 'text-[#DDDDDD] hover:bg-[#1F190E] hover:text-[#F5A623]'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface ClockSlotPickerProps {
  value: string;
  onChange: (slot: string) => void;
  label?: string;
  testId?: string;
}

const BOOKING_SLOTS = [
  { time: '09:00 AM – 11:00 AM', bay: 'Early Bay', status: 'Available' },
  { time: '10:00 AM – 12:00 PM', bay: 'Morning Bay', status: 'Popular' },
  { time: '12:30 PM – 02:30 PM', bay: 'Midday Bay', status: 'Available' },
  { time: '02:30 PM – 04:30 PM', bay: 'Afternoon Bay', status: 'Available' },
  { time: '04:30 PM – 06:30 PM', bay: 'Evening Express', status: 'Fast Dispatch' },
  { time: '06:30 PM – 08:00 PM', bay: 'Twilight Diagnostic', status: 'Available' },
];

export function ClockSlotPicker({ value, onChange, label, testId }: ClockSlotPickerProps) {
  const [open, setOpen] = useState(false);
  const [customHour, setCustomHour] = useState('10');
  const [customMinute, setCustomMinute] = useState('30');
  const [customPeriod, setCustomPeriod] = useState<'AM' | 'PM'>('AM');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const applyCustomTime = () => {
    const formatted = `${customHour.padStart(2, '0')}:${customMinute} ${customPeriod} (Custom Arrival)`;
    onChange(formatted);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      {label && <span className="block text-xs text-[#A1A7B3] mb-2">{label}</span>}

      <button
        type="button"
        data-testid={testId}
        onClick={() => setOpen((o) => !o)}
        className={`w-full bg-[#14161A] border ${
          open ? 'border-[#F5A623]' : 'border-[#2C313C] hover:border-[#555555]'
        } text-white px-3.5 py-3 text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer text-left`}
      >
        <span className="font-mono-tech truncate">{value || 'Select time window'}</span>
        <Clock size={15} className="text-[#E5B85B] shrink-0" />
      </button>

      {open && (
        <div className="absolute left-0 sm:right-0 sm:left-auto top-full mt-1.5 z-50 w-72 sm:w-80 bg-[#181B21] border border-[#3C4352] shadow-2xl p-4">
          <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-[#262B34]">
            <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#E5B85B]">
              DISPATCH CLOCK WINDOWS
            </span>
            <Clock size={13} className="text-[#F5A623]" />
          </div>

          {/* Preset Dispatch Windows */}
          <div className="space-y-1.5">
            {BOOKING_SLOTS.map((slot) => {
              const isSelected = value === slot.time;
              return (
                <button
                  key={slot.time}
                  type="button"
                  onClick={() => {
                    onChange(slot.time);
                    setOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left border flex items-center justify-between transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#F5A623] bg-[#1F190E] text-white'
                      : 'border-[#262B34] bg-[#14161A] hover:border-[#4A5263] text-[#D1D6E0]'
                  }`}
                >
                  <div>
                    <strong className="block font-mono-tech text-xs text-white">
                      {slot.time}
                    </strong>
                    <span className="block text-[10px] text-[#8E96A4] mt-0.5">{slot.bay}</span>
                  </div>
                  <span
                    className={`font-mono-tech text-[10px] ${
                      isSelected ? 'text-[#F5A623]' : 'text-[#E5B85B]'
                    }`}
                  >
                    {isSelected ? 'SELECTED' : slot.status}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Exact Clock Dial Selector */}
          <div className="mt-3 pt-3 border-t border-[#262B34]">
            <span className="block font-mono-tech text-[10px] uppercase text-[#8E96A4] mb-2">
              OR SET EXACT ARRIVAL CLOCK TIME
            </span>
            <div className="flex items-center gap-1.5">
              <select
                value={customHour}
                onChange={(e) => setCustomHour(e.target.value)}
                aria-label="Hour"
                className="bg-[#14161A] border border-[#2C313C] text-white font-mono-tech text-xs px-2 py-1.5 outline-none focus:border-[#F5A623]"
              >
                {['08', '09', '10', '11', '12', '01', '02', '03', '04', '05', '06', '07'].map(
                  (h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  )
                )}
              </select>
              <span className="font-mono-tech text-white">:</span>
              <select
                value={customMinute}
                onChange={(e) => setCustomMinute(e.target.value)}
                aria-label="Minute"
                className="bg-[#14161A] border border-[#2C313C] text-white font-mono-tech text-xs px-2 py-1.5 outline-none focus:border-[#F5A623]"
              >
                {['00', '15', '30', '45'].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <div className="inline-flex border border-[#2C313C] bg-[#14161A]">
                {(['AM', 'PM'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setCustomPeriod(p)}
                    className={`px-2 py-1.5 font-mono-tech text-[11px] cursor-pointer ${
                      customPeriod === p
                        ? 'bg-[#F5A623] text-black font-bold'
                        : 'text-[#8E96A4] hover:text-white'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={applyCustomTime}
                className="ml-auto px-2.5 py-1.5 bg-[#E5B85B] hover:bg-[#D4A547] text-black font-bold text-[11px] uppercase cursor-pointer"
              >
                Set
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface AgentDeliveryDateTimePickerProps {
  value: string;
  onChange: (newEta: string) => void;
  onApply?: (newEta: string) => void;
  testId?: string;
}

const HOURS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
const MINUTES = ['00', '15', '30', '45'];

export function AgentDeliveryDateTimePicker({
  value,
  onChange,
  onApply,
  testId,
}: AgentDeliveryDateTimePickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<Date>(now);
  const [hour, setHour] = useState<string>('06');
  const [minute, setMinute] = useState<string>('30');
  const [period, setPeriod] = useState<'AM' | 'PM'>('PM');

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  const buildEtaString = (d: Date, h: string, m: string, p: 'AM' | 'PM') => {
    const datePart = formatReadableDate(d).split(',')[0]; // "Today", "Tomorrow", or "18 Oct 2026"
    const fullDate =
      datePart === 'Today' || datePart === 'Tomorrow'
        ? `${datePart} (${String(d.getDate()).padStart(2, '0')} ${SHORT_MONTHS[d.getMonth()]})`
        : `${String(d.getDate()).padStart(2, '0')} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    return `${fullDate}, ${h}:${m} ${p}`;
  };

  const handleSelectDay = (day: number) => {
    const chosen = new Date(viewYear, viewMonth, day);
    setSelectedDate(chosen);
    const updated = buildEtaString(chosen, hour, minute, period);
    onChange(updated);
  };

  const handleTimeChange = (newH: string, newM: string, newP: 'AM' | 'PM') => {
    setHour(newH);
    setMinute(newM);
    setPeriod(newP);
    const updated = buildEtaString(selectedDate, newH, newM, newP);
    onChange(updated);
  };

  const handleQuickEta = (dayOffset: number, h: string, m: string, p: 'AM' | 'PM') => {
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset);
    setSelectedDate(target);
    setHour(h);
    setMinute(m);
    setPeriod(p);
    const updated = buildEtaString(target, h, m, p);
    onChange(updated);
    if (onApply) onApply(updated);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center gap-2">
        <button
          type="button"
          data-testid={testId}
          onClick={() => setOpen((o) => !o)}
          className={`bg-[#14161A] border ${
            open ? 'border-[#F5A623]' : 'border-[#363D4A] hover:border-[#F5A623]'
          } px-3.5 py-2 text-xs text-white flex items-center gap-3 cursor-pointer transition-colors`}
        >
          <CalendarIcon size={14} className="text-[#F5A623] shrink-0" />
          <span className="font-mono-tech text-xs text-white">{value}</span>
          <Clock size={14} className="text-[#E5B85B] shrink-0" />
        </button>
      </div>

      {open && (
        <div className="absolute left-0 bottom-full mb-2 z-50 w-80 sm:w-96 bg-[#181B21] border border-[#3F4756] shadow-2xl p-4">
          <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-[#262B34]">
            <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#E5B85B]">
              ESTIMATED DELIVERY CALENDAR & CLOCK
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[11px] text-[#8E96A4] hover:text-white cursor-pointer"
            >
              Done
            </button>
          </div>

          {/* Quick Agent Handover Presets */}
          <div className="grid grid-cols-3 gap-1.5 pb-3 mb-3 border-b border-[#262B34]">
            <button
              type="button"
              onClick={() => handleQuickEta(0, '04', '30', 'PM')}
              className="py-1.5 px-2 bg-[#1F232B] hover:bg-[#1F190E] border border-[#2F3540] hover:border-[#F5A623] text-[10px] font-mono-tech text-[#D1D6E0] hover:text-[#F5A623] cursor-pointer"
            >
              Today · 4:30 PM
            </button>
            <button
              type="button"
              onClick={() => handleQuickEta(0, '06', '30', 'PM')}
              className="py-1.5 px-2 bg-[#1F232B] hover:bg-[#1F190E] border border-[#2F3540] hover:border-[#F5A623] text-[10px] font-mono-tech text-[#D1D6E0] hover:text-[#F5A623] cursor-pointer"
            >
              Today · 6:30 PM
            </button>
            <button
              type="button"
              onClick={() => handleQuickEta(1, '11', '30', 'AM')}
              className="py-1.5 px-2 bg-[#1F232B] hover:bg-[#1F190E] border border-[#2F3540] hover:border-[#F5A623] text-[10px] font-mono-tech text-[#D1D6E0] hover:text-[#F5A623] cursor-pointer"
            >
              Tom · 11:30 AM
            </button>
          </div>

          {/* Calendar Month Navigator */}
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={() => {
                if (viewMonth === 0) {
                  setViewMonth(11);
                  setViewYear((y) => y - 1);
                } else {
                  setViewMonth((m) => m - 1);
                }
              }}
              className="w-6 h-6 border border-[#2C313C] hover:border-[#F5A623] bg-[#14161A] text-[#D1D6E0] grid place-items-center cursor-pointer"
            >
              <ChevronLeft size={13} />
            </button>
            <strong className="font-display text-base tracking-wide text-white uppercase">
              {MONTHS[viewMonth]} {viewYear}
            </strong>
            <button
              type="button"
              onClick={() => {
                if (viewMonth === 11) {
                  setViewMonth(0);
                  setViewYear((y) => y + 1);
                } else {
                  setViewMonth((m) => m + 1);
                }
              }}
              className="w-6 h-6 border border-[#2C313C] hover:border-[#F5A623] bg-[#14161A] text-[#D1D6E0] grid place-items-center cursor-pointer"
            >
              <ChevronRight size={13} />
            </button>
          </div>

          {/* Mini Calendar Days */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {WEEKDAYS.map((d) => (
              <span key={d} className="font-mono-tech text-[9px] text-[#666666] uppercase">
                {d}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 mb-3">
            {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
              <div key={`e-${idx}`} className="h-7" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const cellDate = new Date(viewYear, viewMonth, day);
              const isPast = cellDate.getTime() < todayMidnight;
              const isSelected =
                selectedDate.getDate() === day &&
                selectedDate.getMonth() === viewMonth &&
                selectedDate.getFullYear() === viewYear;

              return (
                <button
                  key={day}
                  type="button"
                  disabled={isPast}
                  onClick={() => handleSelectDay(day)}
                  className={`h-7 font-mono-tech text-[11px] grid place-items-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#F5A623] text-black font-bold'
                      : isPast
                      ? 'text-[#3F4756] cursor-not-allowed'
                      : 'text-[#DDDDDD] hover:bg-[#1F190E] hover:text-[#F5A623]'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Clock Selector Section */}
          <div className="pt-3 border-t border-[#262B34]">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono-tech text-[10px] uppercase text-[#8E96A4]">
                HANDOVER CLOCK TIME
              </span>
              <span className="font-mono-tech text-xs text-[#E5B85B]">
                {hour}:{minute} {period}
              </span>
            </div>

            {/* Hours Grid */}
            <div className="grid grid-cols-6 gap-1 mb-2">
              {HOURS.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => handleTimeChange(h, minute, period)}
                  className={`py-1 font-mono-tech text-[11px] border cursor-pointer ${
                    hour === h
                      ? 'border-[#F5A623] bg-[#1F190E] text-[#F5A623] font-bold'
                      : 'border-[#262B34] bg-[#14161A] text-[#B0B7C3] hover:text-white'
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>

            {/* Minutes + AM/PM + Confirm Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {MINUTES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleTimeChange(hour, m, period)}
                    className={`px-2 py-1 font-mono-tech text-[11px] border cursor-pointer ${
                      minute === m
                        ? 'border-[#E5B85B] bg-[#1B1810] text-[#E5B85B] font-bold'
                        : 'border-[#262B34] bg-[#14161A] text-[#B0B7C3] hover:text-white'
                    }`}
                  >
                    :{m}
                  </button>
                ))}
              </div>

              <div className="inline-flex border border-[#2C313C] bg-[#14161A]">
                {(['AM', 'PM'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handleTimeChange(hour, minute, p)}
                    className={`px-2 py-1 font-mono-tech text-[11px] cursor-pointer ${
                      period === p
                        ? 'bg-[#F5A623] text-black font-bold'
                        : 'text-[#8E96A4] hover:text-white'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (onApply) onApply(value);
                  setOpen(false);
                }}
                className="px-3 py-1 bg-[#E5B85B] hover:bg-[#D4A547] text-black font-bold text-[11px] uppercase inline-flex items-center gap-1 cursor-pointer"
              >
                <Check size={12} />
                <span>Apply</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
