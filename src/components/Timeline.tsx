import React from 'react';
import { Check } from 'lucide-react';
import { Booking, BookingStatus, STATUS_STEPS } from '../data/seedData';

export function StatusIndicator({ status }: { status: BookingStatus }) {
  const getTone = (s: BookingStatus) => {
    switch (s) {
      case 'In progress':
        return 'text-[#FF7A00]';
      case 'Requested':
      case 'Inspection booked':
        return 'text-[#FBBF24]';
      case 'Estimate shared':
        return 'text-[#FF9E44]';
      case 'Ready for delivery':
      case 'Completed':
        return 'text-[#A3E635]';
      default:
        return 'text-[#A0A0A0]';
    }
  };

  return (
    <span
      data-testid="booking-status-pill"
      className={`font-mono-tech text-[11px] uppercase tracking-[0.08em] font-medium whitespace-nowrap shrink-0 ${getTone(
        status
      )}`}
    >
      [{status}]
    </span>
  );
}

interface TimelineProps {
  booking: Booking;
  onStepSelect?: (status: BookingStatus) => void;
  interactive?: boolean;
}

export function Timeline({ booking, onStepSelect, interactive = false }: TimelineProps) {
  const current = Math.max(0, STATUS_STEPS.indexOf(booking.status));

  const getStepSubtitle = (index: number) => {
    if (index === 0) return `Request logged · ${booking.preferred_date}`;
    if (index === current) return 'Active stage · Updated just now';
    if (index < current) return 'Completed & verified';
    return 'Awaiting stage';
  };

  return (
    <div
      data-testid="booking-timeline"
      className="border-l border-[#333333] ml-2 my-5 space-y-4"
    >
      {STATUS_STEPS.map((step, index) => {
        const isDone = index <= current;
        const isCurrent = index === current;

        return (
          <div
            key={step}
            onClick={() => interactive && onStepSelect && onStepSelect(step)}
            className={`flex items-start gap-3.5 -ml-[9px] group ${
              interactive ? 'cursor-pointer' : ''
            }`}
          >
            <div
              className={`w-[17px] h-[17px] grid place-items-center font-mono-tech text-[9px] shrink-0 transition-colors ${
                isCurrent
                  ? 'border-2 border-[#FF7A00] bg-[#1F150B] text-[#FF7A00] font-semibold'
                  : isDone
                  ? 'border border-[#A3E635]/60 bg-[#1B2611] text-[#A3E635]'
                  : 'border border-[#444444] bg-[#121212] text-[#666666] group-hover:border-[#666666]'
              }`}
            >
              {index < current ? <Check size={11} strokeWidth={2.5} /> : index + 1}
            </div>
            <div className="min-w-0 flex-1 -mt-0.5">
              <div className="flex items-center justify-between gap-2">
                <strong
                  className={`block text-xs font-semibold tracking-wide transition-colors ${
                    isCurrent
                      ? 'text-white'
                      : isDone
                      ? 'text-[#CCCCCC]'
                      : 'text-[#666666] group-hover:text-[#999999]'
                  }`}
                >
                  {step}
                </strong>
                {isCurrent && (
                  <span className="font-mono-tech text-[10px] text-[#FF7A00]">
                    STEP 0{index + 1} / 06
                  </span>
                )}
              </div>
              <span className="block text-[11px] text-[#737373] mt-0.5">
                {getStepSubtitle(index)}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
