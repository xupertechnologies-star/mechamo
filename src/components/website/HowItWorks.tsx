import React, { useState } from 'react';
import {
  CalendarCheck,
  Truck,
  ScanEye,
  ShieldCheck,
  CheckCircle,
  FileCheck2,
  Cpu,
  Layers,
  ChevronRight,
} from 'lucide-react';

export function HowItWorks() {
  const [activeStep, setActiveStep] = useState<number>(0);

  const steps = [
    {
      stepNumber: '01',
      title: 'Schedule In 60 Seconds',
      headline: 'Choose your vehicle & parking location.',
      description:
        'Select your brand, model, and year, pick your preferred 2-hour appointment window, and tell us the symptoms. No advance payment required.',
      details: [
        'Service booking at home, apartment basement, or office parking',
        'Automatic calendar reminder via SMS & WhatsApp',
        'Instant cost estimate with zero commitment',
      ],
      icon: CalendarCheck,
    },
    {
      stepNumber: '02',
      title: 'Mobile Workshop Dispatches',
      headline: 'A fully equipped mobile engineering bay arrives.',
      description:
        'Our customized Mercedes Sprinter / Force Urbania mobile workshops arrive on time. Every van carries hydraulic lifts, digital rotor micrometers, ECU tablets, and genuine parts.',
      details: [
        'Factory-trained master technician with 8+ years experience',
        'Zero power or water required from you — van is 100% self-powered',
        'Spill-proof floor mats & environmental fluid recycling catchers',
      ],
      icon: Truck,
    },
    {
      stepNumber: '03',
      title: '50-Point Digital Diagnostic',
      headline: 'Photo & video proof before any work begins.',
      description:
        'We plug into your vehicle’s OBD-II bus, measure brake pads with digital calipers, and test battery health. Every finding is photographed and sent to your phone with itemized parts & labor costs.',
      details: [
        'Before & after micrometer photographs sent directly to your phone',
        '100% itemized line items with separate parts & labor pricing',
        'You approve or decline each item with one tap from your device',
      ],
      icon: ScanEye,
    },
    {
      stepNumber: '04',
      title: 'Tested & 12-Month Certified',
      headline: 'Test drive, torque audit & digital warranty card.',
      description:
        'Every lug nut is torqued to manufacturer spec using digital torque wrenches. We complete a road test, reset service reminders, and issue a digital 12-month / 15,000 km warranty.',
      details: [
        'Digital service book stamped with full job history and part serials',
        'Contactless UPI / Card / NetBanking payment only after satisfaction',
        'Nationwide warranty honored across all Mechamo mobile fleet units',
      ],
      icon: ShieldCheck,
    },
  ];

  const vanEquipment = [
    { name: 'Autel MaxiSys Dealer OBD-II Scanner', spec: '14+ modules, live telemetry & coding' },
    { name: 'Mitutoyo Digital Brake Micrometers', spec: '0.01mm resolution rotor & pad audit' },
    { name: 'Pneumatic Fluid Extraction Systems', spec: 'Clean, zero-spill synthetic oil change' },
    { name: 'Digital Torque Wrench Telemetry', spec: 'ISO 6789 calibrated wheel & caliper torque' },
    { name: 'Midtronics Conductance Battery Tester', spec: 'Cold Cranking Amps & diode ripple test' },
    { name: 'Sealed OEM / OES Spare Parts Bin', spec: 'Brembo, Bosch, Mann, Motul, Mobil 1' },
  ];

  return (
    <section id="how-it-works" className="py-16 sm:py-20 border-b border-[#262B34] bg-[#101216]">
      <div className="max-w-[1360px] mx-auto px-6 sm:px-10">
        {/* Header */}
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 text-[11px] font-mono-tech tracking-[0.14em] text-[#F5A623] uppercase">
            <span>THE MECHAMO PROTOCOL</span>
            <span aria-hidden="true">·</span>
            <span>TRANSPARENT FROM ARRIVAL TO HANDOVER</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-white mt-2 tracking-tight">
            How Mobile Automotive Care Actually Works.
          </h2>
          <p className="text-sm sm:text-base text-[#A1A7B3] mt-3 leading-relaxed">
            We eliminated the greasy waiting room, mystery telephone bills, and unauthorized parts swaps.
            Here is the step-by-step workflow behind every Mechamo mobile bay dispatch.
          </p>
        </div>

        {/* 4 Steps Grid */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((st, idx) => {
            const Icon = st.icon;
            const isSelected = activeStep === idx;
            return (
              <div
                key={st.stepNumber}
                onClick={() => setActiveStep(idx)}
                className={`border transition-all p-6 sm:p-7 flex flex-col justify-between cursor-pointer ${
                  isSelected
                    ? 'border-[#F5A623] bg-[#16120B]'
                    : 'border-[#252932] bg-[#14161A] hover:border-[#3C4352]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tech text-xs tracking-wider font-bold text-[#F5A623]">
                      STEP {st.stepNumber}
                    </span>
                    <div
                      className={`w-9 h-9 grid place-items-center ${
                        isSelected
                          ? 'bg-[#F5A623] text-black'
                          : 'bg-[#1B1F26] text-[#8E96A4]'
                      }`}
                    >
                      <Icon size={18} />
                    </div>
                  </div>

                  <h3 className="font-display text-xl sm:text-2xl font-semibold text-white mt-4">
                    {st.title}
                  </h3>

                  <p className="text-xs text-[#8E96A4] mt-2 font-medium">
                    {st.headline}
                  </p>

                  <p className="text-xs text-[#D1D6E0] mt-3 leading-relaxed">
                    {st.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-[#22262E]">
                  <ul className="space-y-1.5 text-[11px] text-[#A6AEBA]">
                    {st.details.map((d, dIdx) => (
                      <li key={dIdx} className="flex items-start gap-1.5">
                        <CheckCircle size={12} className="text-[#E5B85B] shrink-0 mt-0.5" />
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>

        {/* Inside The Mobile Bay Van Box */}
        <div className="mt-14 p-6 sm:p-8 border border-[#262B34] bg-[#14161A]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-[#22262E]">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-mono-tech uppercase text-[#E5B85B]">
                <Cpu size={12} />
                <span>MECHAMO MOBILE FLEET SPECIFICATION</span>
              </div>
              <h3 className="font-display text-2xl font-semibold text-white mt-1">
                Inside Van Unit 04: Industrial-Grade Mobile Equipment
              </h3>
              <p className="text-xs text-[#8E96A4] mt-1 max-w-xl">
                We don’t arrive with a basic toolbox in a hatchback boot. Every Mechamo van is a
                custom-fabricated mobile workshop compliant with ARAI and ISO 9001 automotive safety standards.
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs font-mono-tech text-[#D1D6E0] shrink-0">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#E5B85B]" />
                100% Self-Powered (3.5kW Inverter)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#F5A623]" />
                Zero Site Mess Guarantee
              </span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {vanEquipment.map((eq, i) => (
              <div
                key={i}
                className="p-3.5 border border-[#22262E] bg-[#0B0C0E] flex items-start gap-3"
              >
                <div className="w-7 h-7 bg-[#20242D] text-[#F5A623] grid place-items-center shrink-0 text-xs font-mono-tech font-bold">
                  0{i + 1}
                </div>
                <div>
                  <strong className="block text-xs font-semibold text-white">
                    {eq.name}
                  </strong>
                  <span className="text-[11px] text-[#8E96A4] font-mono-tech">
                    {eq.spec}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
