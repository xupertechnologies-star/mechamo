import React, { useState } from 'react';
import { Star, ShieldCheck, Quote, ChevronLeft, ChevronRight, CheckCircle2 } from 'lucide-react';

interface Review {
  id: string;
  author: string;
  vehicle: string;
  location: string;
  serviceCompleted: string;
  rating: number;
  reviewText: string;
  highlightProof: string;
  date: string;
}

export function Testimonials() {
  const [activeReviewIndex, setActiveReviewIndex] = useState<number>(0);

  const reviews: Review[] = [
    {
      id: 'rev-1',
      author: 'Rohan Mukherjee',
      vehicle: '2021 BMW 330i M-Sport',
      location: 'Jubilee Hills, Hyderabad',
      serviceCompleted: 'Front Brake Pads & Rotor Micrometer Audit',
      rating: 5,
      reviewText:
        'Dealership quoted ₹46,000 and demanded 2 full days for front brake pad replacement. Mechamo’s mobile van arrived at 9:30 AM in my apartment driveway. The technician measured the rotors in front of me with a digital caliper (24.2mm remaining) and showed me photos before opening the sealed Brembo boxes. Completed in 45 minutes for ₹16,400 with a 12-month / 10,000 km warranty.',
      highlightProof: 'Saved ₹29,600 & 2 days off work · Brembo OEM Pads',
      date: 'September 2026',
    },
    {
      id: 'rev-2',
      author: 'Priyanka Venkat',
      vehicle: '2022 Hyundai Creta 1.4 Turbo',
      location: 'Banjara Hills, Hyderabad',
      serviceCompleted: 'Periodic 40,000 km Synthetic Oil Service',
      rating: 5,
      reviewText:
        'Being a working mother, spending a Saturday waiting at an authorized service center was unbearable. Mechamo’s Van 04 handled everything while I attended zoom calls. The live video clip of the fresh Motul synthetic oil fill and OBD-II multi-ECU health scan was reassuring. Everything was itemized to the rupee.',
      highlightProof: 'Zero time lost · Full synthetic Motul 8100 5W-40',
      date: 'August 2026',
    },
    {
      id: 'rev-3',
      author: 'Anand K. Swaminathan',
      vehicle: '2020 Honda City ZX CVT',
      location: 'Gachibowli, Hyderabad',
      serviceCompleted: 'AC Antibacterial Fogging & Throttle Body Clean',
      rating: 5,
      reviewText:
        'My Honda had developed an irritating low-RPM judder and musty AC smell. The technician diagnosed carbon deposits on the electronic throttle plate and measured cabin vent cooling at 14°C. Cleaned throttle body with specialized sensor-safe solvent and serviced the AC. Vent temp dropped to 6.8°C immediately. Absolutely professional.',
      highlightProof: 'Vent temp dropped from 14°C to 6.8°C · OBD verified',
      date: 'September 2026',
    },
    {
      id: 'rev-4',
      author: 'Vikramaditya Tiwari',
      vehicle: '2023 Mahindra XUV700 AX7',
      location: 'Madhapur, Hyderabad',
      serviceCompleted: '50-Point Pre-Monsoon Suspension & Brake Audit',
      rating: 5,
      reviewText:
        'Before a 2,000 km Western Ghats road trip, I booked Mechamo to inspect the lower control arm bushings and brake caliper slide pins. The engineer torqued all 20 wheel nuts with a calibrated digital wrench to exact 140 Nm spec. Cleanest automotive operation I have ever witnessed in India.',
      highlightProof: 'Digital torque certified (140 Nm) · 50-point report',
      date: 'July 2026',
    },
  ];

  const proofMetrics = [
    { value: '4.92 / 5.0', label: 'Average Customer Rating', note: 'Over 3,420+ verified service jobs' },
    { value: '100% OEM', label: 'Genuine Sealed Parts', note: 'Direct distributor supply chain' },
    { value: '38 MINS', label: 'Average Dispatch Window', note: 'Across Hyderabad metropolitan hubs' },
    { value: '₹0 SURPRISE', label: 'Upfront Approval Guarantee', note: 'No line item charged without your tap' },
  ];

  return (
    <section id="reviews" className="py-16 sm:py-20 border-b border-[#262B34] bg-[#0B0C0E]">
      <div className="max-w-[1360px] mx-auto px-6 sm:px-10">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#22262E]">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono-tech tracking-[0.14em] text-[#F5A623] uppercase">
              <Quote size={13} />
              <span>VERIFIED VEHICLE OWNER EXPERIENCES</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-white mt-2 tracking-tight">
              Trusted by 3,400+ Car Enthusiasts & Daily Drivers.
            </h2>
            <p className="text-sm sm:text-base text-[#A1A7B3] max-w-2xl mt-3 leading-relaxed">
              Read how fellow vehicle owners switched from opaque authorized centers to certified
              mobile workshop engineering.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setActiveReviewIndex((prev) => (prev > 0 ? prev - 1 : reviews.length - 1))
              }
              className="p-3 border border-[#363D4A] hover:border-[#F5A623] bg-[#181B21] text-white hover:text-[#F5A623] transition-colors cursor-pointer"
              aria-label="Previous review"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveReviewIndex((prev) => (prev < reviews.length - 1 ? prev + 1 : 0))
              }
              className="p-3 border border-[#363D4A] hover:border-[#F5A623] bg-[#181B21] text-white hover:text-[#F5A623] transition-colors cursor-pointer"
              aria-label="Next review"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* Featured Testimonial Spotlight */}
        <div className="mt-10 border border-[#262B34] bg-[#14161A] p-6 sm:p-10 relative overflow-hidden">
          <div className="max-w-4xl">
            {/* Stars & Verified */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#22262E] pb-5">
              <div className="flex items-center gap-1.5 text-[#F5A623]">
                {[...Array(reviews[activeReviewIndex].rating)].map((_, i) => (
                  <Star key={i} size={15} fill="#F5A623" />
                ))}
                <span className="ml-2 font-mono-tech text-xs text-white">5.0 / 5.0</span>
              </div>

              <div className="flex items-center gap-2 text-xs font-mono-tech text-[#E5B85B]">
                <ShieldCheck size={14} />
                <span>VERIFIED SERVICE COMPLETION · {reviews[activeReviewIndex].date}</span>
              </div>
            </div>

            {/* Quote Body */}
            <p className="text-base sm:text-xl font-medium text-white mt-6 leading-relaxed">
              "{reviews[activeReviewIndex].reviewText}"
            </p>

            {/* Highlighted Proof */}
            <div className="mt-6 inline-flex items-center gap-2 px-3 py-1.5 bg-[#1A1D23] border border-[#313744] text-xs font-mono-tech text-[#E5B85B]">
              <CheckCircle2 size={13} className="shrink-0" />
              <span>{reviews[activeReviewIndex].highlightProof}</span>
            </div>

            {/* Author Footer */}
            <div className="mt-8 pt-6 border-t border-[#22262E] flex flex-wrap items-center justify-between gap-4">
              <div>
                <strong className="block text-base font-semibold text-white">
                  {reviews[activeReviewIndex].author}
                </strong>
                <div className="flex items-center gap-2 text-xs text-[#8E96A4] font-mono-tech mt-0.5">
                  <span className="text-[#D1D6E0]">{reviews[activeReviewIndex].vehicle}</span>
                  <span aria-hidden="true">·</span>
                  <span>{reviews[activeReviewIndex].location}</span>
                </div>
              </div>

              <div className="text-right">
                <span className="text-[11px] font-mono-tech text-[#7C8594] uppercase block">
                  SERVICE CARRIED OUT
                </span>
                <span className="text-xs font-mono-tech text-[#F5A623] font-medium block mt-0.5">
                  {reviews[activeReviewIndex].serviceCompleted}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 4 Quantitative Proof Metrics */}
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {proofMetrics.map((m, idx) => (
            <div key={idx} className="p-5 border border-[#22262E] bg-[#101216]">
              <strong className="block font-display text-2xl sm:text-3xl font-semibold text-[#F5A623] tabular-nums">
                {m.value}
              </strong>
              <span className="block text-xs font-semibold text-white mt-1">
                {m.label}
              </span>
              <span className="block text-[11px] text-[#7C8594] mt-0.5">
                {m.note}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
