import React from 'react';
import { Check, X, Minus, ShieldCheck, Zap } from 'lucide-react';

export function ComparisonMatrix() {
  const comparisonRows = [
    {
      feature: 'Service Location',
      mechamo: 'Your driveway, home parking, or office bay',
      localGarage: 'Greasy industrial workshops, hard to access',
      dealer: 'Inconvenient dealerships on city outskirts',
      advantage: 'Zero commute or traffic',
    },
    {
      feature: 'Customer Time Lost',
      mechamo: '0 minutes (Work or relax while we service)',
      localGarage: '3–6 hours waiting or 2 roundtrips',
      dealer: 'Full day or car held for 2–4 days',
      advantage: 'Save an entire weekend',
    },
    {
      feature: 'Pricing Transparency',
      mechamo: 'Itemized line items approved on your phone upfront',
      localGarage: 'Rough verbal quotes, surprise additions',
      dealer: 'Inflated labor rates & mandatory add-on packages',
      advantage: 'No surprise bills',
    },
    {
      feature: 'Spare Parts Authenticity',
      mechamo: '100% Genuine OEM / OES parts in sealed QR boxes',
      localGarage: 'Unverified aftermarket or salvaged copies',
      dealer: 'Genuine OEM (with 40–80% markup)',
      advantage: 'Verified factory spec',
    },
    {
      feature: 'Inspection Proof & Telemetry',
      mechamo: 'Digital micrometer photos & ECU logs sent to app',
      localGarage: 'Zero digital evidence ("trust us")',
      dealer: 'Internal paperwork, rarely shared with owner',
      advantage: 'Live photo & video evidence',
    },
    {
      feature: 'Warranty Protection',
      mechamo: '12 Months / 10,000 km digital warranty certificate',
      localGarage: 'Usually no warranty once car leaves gate',
      dealer: '6–12 months at high premium cost',
      advantage: 'Nationwide coverage',
    },
    {
      feature: 'Cost Savings',
      mechamo: '30% – 45% less than authorized dealership bills',
      localGarage: 'Appears cheap, but risk of premature part failure',
      dealer: 'Most expensive with heavy overhead markup',
      advantage: 'Direct engineer pricing',
    },
  ];

  return (
    <section id="why-mechamo" className="py-16 sm:py-20 border-b border-[#262B34] bg-[#0B0C0E]">
      <div className="max-w-[1360px] mx-auto px-6 sm:px-10">
        {/* Header */}
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 text-[11px] font-mono-tech tracking-[0.14em] text-[#E5B85B] uppercase">
            <Zap size={13} />
            <span>THE HONEST COMPARISON</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-white mt-2 tracking-tight">
            Why Car Owners Are Ditching Dealership Waiting Rooms.
          </h2>
          <p className="text-sm sm:text-base text-[#A1A7B3] mt-3 leading-relaxed">
            See how Mechamo’s mobile workshop engineering compares to authorized dealerships and
            traditional street garages.
          </p>
        </div>

        {/* Comparison Table */}
        <div className="mt-12 overflow-x-auto border border-[#262B34] bg-[#14161A]">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-[#262B34] bg-[#101216]">
                <th className="p-4 sm:p-5 text-xs font-mono-tech text-[#8E96A4] uppercase tracking-wider w-1/4">
                  DECISION FACTOR
                </th>
                <th className="p-4 sm:p-5 text-xs font-mono-tech text-[#F5A623] uppercase tracking-wider w-1/3 bg-[#1C150A]/70 border-x border-[#332514]">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#F5A623]" />
                    <span>MECHAMO MOBILE BAY</span>
                  </div>
                </th>
                <th className="p-4 sm:p-5 text-xs font-mono-tech text-[#8E96A4] uppercase tracking-wider w-1/5">
                  STREET GARAGES
                </th>
                <th className="p-4 sm:p-5 text-xs font-mono-tech text-[#8E96A4] uppercase tracking-wider w-1/5">
                  DEALER CENTERS
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#22262E]">
              {comparisonRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-[#181B21] transition-colors">
                  <td className="p-4 sm:p-5">
                    <strong className="block text-xs sm:text-sm font-semibold text-white">
                      {row.feature}
                    </strong>
                    <span className="text-[11px] font-mono-tech text-[#E5B85B] mt-0.5 block">
                      {row.advantage}
                    </span>
                  </td>
                  <td className="p-4 sm:p-5 bg-[#171209]/60 border-x border-[#2E2010]">
                    <div className="flex items-start gap-2.5">
                      <div className="w-4 h-4 rounded-full bg-[#271B08] text-[#F5A623] grid place-items-center shrink-0 mt-0.5">
                        <Check size={11} />
                      </div>
                      <span className="text-xs sm:text-sm font-medium text-white">
                        {row.mechamo}
                      </span>
                    </div>
                  </td>
                  <td className="p-4 sm:p-5 text-xs text-[#8E96A4]">
                    <div className="flex items-start gap-2">
                      <div className="w-4 h-4 rounded-full bg-[#1E222A] text-[#666666] grid place-items-center shrink-0 mt-0.5">
                        <X size={10} />
                      </div>
                      <span>{row.localGarage}</span>
                    </div>
                  </td>
                  <td className="p-4 sm:p-5 text-xs text-[#8E96A4]">
                    <div className="flex items-start gap-2">
                      <div className="w-4 h-4 rounded-full bg-[#1E222A] text-[#666666] grid place-items-center shrink-0 mt-0.5">
                        <Minus size={10} />
                      </div>
                      <span>{row.dealer}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Reassurance Banner */}
        <div className="mt-8 p-5 border border-[#22262E] bg-[#101216] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldCheck size={20} className="text-[#E5B85B]" />
            <span className="text-xs sm:text-sm text-[#D1D6E0]">
              All work covered by <strong className="text-white">12-Month / 15,000 km</strong> comprehensive warranty.
            </span>
          </div>
          <a
            href="#book-visit"
            className="text-xs font-mono-tech text-[#F5A623] hover:text-white uppercase tracking-wider underline underline-offset-4"
          >
            Experience Transparent Pricing Today →
          </a>
        </div>
      </div>
    </section>
  );
}
