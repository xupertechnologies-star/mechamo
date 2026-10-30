import React, { useState } from 'react';
import {
  Wrench,
  Disc,
  BatteryCharging,
  Cpu,
  Wind,
  ShieldAlert,
  ArrowRight,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { formatINR } from '../../data/seedData';

export interface ServiceItem {
  id: string;
  name: string;
  category: 'maintenance' | 'brakes' | 'diagnostics' | 'ac' | 'battery' | 'sos' | 'chain';
  categoryLabel: string;
  vehicleType?: '2-Wheeler' | '4-Wheeler' | 'All';
  duration: string;
  startingPrice: number;
  highlightTag?: string;
  summary: string;
  includedPoints: string[];
  suitableFor: string;
}

export const SERVICES_CATALOG: ServiceItem[] = [
  // 2-Wheeler (Bike / Scooter) Services
  {
    id: 'srv-bike-periodic',
    name: 'Doorstep 30-Point Periodic Bike Service & 4T Lube',
    category: 'maintenance',
    categoryLabel: '2-Wheeler Maintenance',
    vehicleType: '2-Wheeler',
    duration: '45–60 mins',
    startingPrice: 1299,
    highlightTag: 'Top Bike Service',
    summary:
      'Doorstep 4T synthetic oil change, spark plug gap check, ultrasonic chain clean & lube, brake pad/shoe tuning, and 30-point safety check.',
    includedPoints: [
      '100% full synthetic 15W-50 / 10W-40 4T bike engine oil refill',
      'OEM oil filter & magnetic sump drain crush washer replacement',
      'Ultrasonic drive chain solvent wash, brass brush degrease & wax lube',
      'Spark plug cleaning, electrode gap calibration & air filter check',
      'Brake cable, clutch lever free-play & throttle response tuning',
      '30-point safety inspection report with tyre pressure & battery voltage',
    ],
    suitableFor: 'Royal Enfield, Yamaha, KTM, Bajaj, TVS, Hero, Honda Two-Wheelers',
  },
  {
    id: 'srv-scooter-overhaul',
    name: 'Doorstep Scooter CVT Overhaul & Periodic Service',
    category: 'maintenance',
    categoryLabel: '2-Wheeler Scooter',
    vehicleType: '2-Wheeler',
    duration: '45–60 mins',
    startingPrice: 1199,
    highlightTag: 'Scooter Special',
    summary:
      'Complete variator roller and drive belt de-dusting, fresh 4T engine oil & gear lubricant refill, air filter replacement, and brake shoe tuning.',
    includedPoints: [
      'Engine oil & final drive gear transmission oil replacement',
      'CVT variator housing opened, clutch bell deglazed & belt checked',
      'Air intake pleated foam filter cleaned or replaced',
      'Front and rear drum brake cam lubricated & play adjusted',
      'Battery terminal cleaning and high-voltage push-button start check',
    ],
    suitableFor: 'Honda Activa, TVS Jupiter, Suzuki Access, Ntorq, Chetak, Ather',
  },
  {
    id: 'srv-bike-chain',
    name: 'Ultrasonic Drive Chain Cleaning, Lube & Tension',
    category: 'chain',
    categoryLabel: '2-Wheeler Drivetrain',
    vehicleType: '2-Wheeler',
    duration: '30–40 mins',
    startingPrice: 450,
    highlightTag: 'Smooth Shifting',
    summary:
      'Pneumatic solvent pressure wash of drive chain links, sprocket tooth pitch check, alignment laser check, and synthetic Teflon wax treatment.',
    includedPoints: [
      'Deep solvent wash removing road grime, tar, and metal shavings',
      'Drive chain slack calibrated to manufacturer 25mm–30mm specification',
      'Front & rear sprocket tooth wear, hooking, and pitch analysis',
      'High-adhesion synthetic chain wax spray preventing high-speed fling',
    ],
    suitableFor: 'All chain-driven motorcycles experiencing chain slap or stiff links',
  },
  {
    id: 'srv-bike-brakes',
    name: 'Motorcycle Disc Brake Caliper & Drum Shoe Service',
    category: 'brakes',
    categoryLabel: '2-Wheeler Brakes',
    vehicleType: '2-Wheeler',
    duration: '35–45 mins',
    startingPrice: 599,
    highlightTag: 'Precision Measured',
    summary:
      'Brembo/Bybre caliper slide pin servicing, ceramic pad inspection, hydraulic fluid boiling point test, and rear drum shoe de-glazing.',
    includedPoints: [
      'Front caliper slide pins lubricated with synthetic silicone grease',
      'Pads de-glazed and rotor disc runout micrometer verified',
      'DOT 4 hydraulic fluid moisture test and line bleeding',
      'Rear drum brake shoe lining measurement & spring return audit',
    ],
    suitableFor: 'Low braking bite, spongy brake lever, squeaking or drum shudder',
  },
  // 4-Wheeler (Car / SUV) Services
  {
    id: 'srv-periodic',
    name: 'Periodic Engine Oil & Filter Maintenance',
    category: 'maintenance',
    categoryLabel: 'Car Maintenance',
    vehicleType: '4-Wheeler',
    duration: '45–60 mins',
    startingPrice: 3800,
    highlightTag: 'Most Popular',
    summary:
      'Complete doorstep oil extraction, OEM synthetic lubricant refill, oil filter replacement, and 50-point safety inspection.',
    includedPoints: [
      'Full synthetic 5W-30 / 5W-40 engine oil refill (up to 4L)',
      'OEM genuine oil filter & copper crush washer replacement',
      'Engine air filter cleaning / replacement check',
      'Battery load & alternator charging voltage check',
      'Coolant, brake fluid, and wiper wash top-ups',
      '50-point multi-system inspection with digital report',
    ],
    suitableFor: 'Hatchbacks, Sedans, Compact & Midsize SUVs',
  },
  {
    id: 'srv-brakes',
    name: 'Ceramic Brake Pad & Rotor Caliper Service',
    category: 'brakes',
    categoryLabel: 'Brakes & Wheels',
    vehicleType: '4-Wheeler',
    duration: '40–50 mins',
    startingPrice: 2800,
    highlightTag: 'Precision Measured',
    summary:
      'Digital micrometer rotor audit, brake caliper slide-pin greasing, ceramic pad installation, and fluid moisture boiling point test.',
    includedPoints: [
      'Digital micrometer measurement of rotor thickness (Min spec check)',
      'Front / rear brake pad wear analysis with photo proof',
      'Caliper slide pins cleaned & treated with synthetic silicone lube',
      'Rotor surface deglazing & anti-rattle clip realignment',
      'DOT 4 brake fluid moisture percentage test',
    ],
    suitableFor: 'All vehicles with squealing, shudder, or low pedal bite',
  },
  {
    id: 'srv-diagnostics',
    name: 'Dealer-Level OBD-II ECU & Sensor Telemetry',
    category: 'diagnostics',
    categoryLabel: 'Diagnostics',
    duration: '35–45 mins',
    startingPrice: 1499,
    highlightTag: '14+ Modules',
    summary:
      'Direct ECU, TCM, ABS, and SRS module interrogation with live fuel trim, boost pressure, and sensor graph telemetry.',
    includedPoints: [
      'Full scan of 14+ onboard electronic control modules',
      'Live engine parameters: short/long term fuel trims, boost, coolant temp',
      'Check engine light (MIL) error code decode and root cause report',
      'O2 sensor, MAF/MAP sensor, and throttle body response check',
      'Exportable PDF telemetry report with cleared historical fault codes',
    ],
    suitableFor: 'Check Engine lights, misfires, sluggish acceleration, limp mode',
  },
  {
    id: 'srv-battery',
    name: 'Battery Diagnostics & On-Spot Replacement',
    category: 'battery',
    categoryLabel: 'Battery & Electrical',
    duration: '25–35 mins',
    startingPrice: 1299,
    summary:
      'Cold cranking amps (CCA) conductance testing, parasitic drain audit, terminal corrosion neutralization, or fresh Amaron/Exide doorstep delivery.',
    includedPoints: [
      'Digital conductance test measuring actual vs rated CCA',
      'Alternator ripple voltage and regulator diode health check',
      'Starter motor cranking current draw measurement',
      'Terminal cleaning, dielectric grease coating, and tight clamp torque',
      '100% genuine fresh-stock batteries with factory warranty registration',
    ],
    suitableFor: 'Slow cranks, dead battery, clicking starter, voltage drops',
  },
  {
    id: 'srv-ac',
    name: 'AC Cooling Diagnostic & Antibacterial Fogging',
    category: 'ac',
    categoryLabel: 'AC & Climate',
    duration: '40–50 mins',
    startingPrice: 2200,
    summary:
      'High/low pressure manifold gauge test, R134a refrigerant density check, activated carbon cabin filter replacement, and vent sanitization.',
    includedPoints: [
      'Dual-gauge manifold pressure test (compressor suction & discharge)',
      'Vent temperature probe verification (sub-8°C target)',
      'Activated carbon pollen & PM2.5 cabin filter inspection/replacement',
      'Condenser coil debris rinse and auxiliary fan relay check',
      'Ozone ultrasonic antimicrobial cabin evaporator mist treatment',
    ],
    suitableFor: 'Weak cooling, unpleasant musty vent odor, high cabin humidity',
  },
  {
    id: 'srv-sos',
    name: 'Doorstep Rapid Emergency Breakdown (SOS)',
    category: 'sos',
    categoryLabel: 'Emergency SOS',
    duration: '30–45 min arrival',
    startingPrice: 999,
    highlightTag: 'Rapid Dispatch',
    summary:
      'Immediate mobile mechanic dispatch for dead battery jumpstarts, puncture tire swaps, emergency coolant overheating, or minor roadside fixes.',
    includedPoints: [
      'High-capacity lithium booster jumpstart (up to 6.0L diesel/petrol)',
      'Spare wheel swap with pneumatic impact wrench and calibrated torque',
      'Emergency coolant refill and radiator hose clamp repair',
      'Fuel delivery / air bleed for diesel stalls',
      'Priority mobile bay routing with live GPS tracking',
    ],
    suitableFor: 'Stranded at home, office basement, or roadside within city limits',
  },
];

interface ServicesShowcaseProps {
  onSelectService: (serviceName: string, serviceCategoryType: string) => void;
  onOpenEstimator?: () => void;
}

export function ServicesShowcase({
  onSelectService,
}: ServicesShowcaseProps) {
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [activeVehicleType, setActiveVehicleType] = useState<'All' | '2-Wheeler' | '4-Wheeler'>('All');

  const categories = [
    { key: 'all', label: 'All Services' },
    { key: 'maintenance', label: 'Periodic Maintenance' },
    { key: 'brakes', label: 'Brakes & Drivetrain' },
    { key: 'diagnostics', label: 'ECU Diagnostics' },
    { key: 'battery', label: 'Battery & Starting' },
    { key: 'ac', label: 'AC & Climate' },
    { key: 'sos', label: 'Emergency SOS' },
  ];

  const filteredServices = SERVICES_CATALOG.filter((s) => {
    const matchesCat =
      activeCategory === 'all' ||
      s.category === activeCategory ||
      (activeCategory === 'brakes' && s.category === 'chain');
    const matchesVehicle =
      activeVehicleType === 'All' ||
      !s.vehicleType ||
      s.vehicleType === 'All' ||
      s.vehicleType === activeVehicleType;
    return matchesCat && matchesVehicle;
  });

  return (
    <section id="services" className="py-16 sm:py-20 border-b border-[#262626] bg-[#0A0A0A]">
      <div className="max-w-[1360px] mx-auto px-6 sm:px-10">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#222222]">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono-tech tracking-[0.14em] text-[#A3E635] uppercase">
              <Wrench size={13} />
              <span>AUTOMOTIVE SERVICE SUITE</span>
              <span aria-hidden="true">·</span>
              <span>CERTIFIED MOBILE WORKSHOPS</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold uppercase text-white mt-2 tracking-tight">
              Precision Care, Performed Where You Park.
            </h2>
            <p className="text-sm sm:text-base text-[#999999] max-w-2xl mt-3 leading-relaxed">
              Every job is performed inside your driveway, parking lot, or office bay by factory-trained
              master technicians carrying dealer-grade equipment, calibrated digital micrometers, and 100%
              OEM parts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href="#book-visit"
              className="px-5 py-2.5 bg-[#FF7A00] hover:bg-[#E66E00] text-xs font-bold text-black tracking-wider uppercase inline-flex items-center gap-2 transition-transform active:scale-98"
            >
              <span>Book Service Visit</span>
              <ArrowRight size={14} />
            </a>
          </div>
        </div>

        {/* Vehicle Category & Segment Switcher */}
        <div className="mt-8 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-mono-tech text-[#888888] uppercase tracking-wider mr-1">
            Vehicle Category:
          </span>
          {(
            [
              { id: 'All', label: 'All Segments' },
              { id: '2-Wheeler', label: '🏍️ 2-Wheeler (Bikes & Scooters)' },
              { id: '4-Wheeler', label: '🚗 4-Wheeler (Cars & SUVs)' },
            ] as const
          ).map((vt) => (
            <button
              key={vt.id}
              type="button"
              onClick={() => setActiveVehicleType(vt.id)}
              className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer border ${
                activeVehicleType === vt.id
                  ? 'bg-[#FF7A00] text-black border-[#FF7A00] shadow-xs'
                  : 'bg-[#141414] text-[#888888] hover:text-white border-[#2A2A2A] hover:border-[#444444]'
              }`}
            >
              {vt.label}
            </button>
          ))}
        </div>

        {/* Category Tabs */}
        <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setActiveCategory(cat.key)}
              className={`px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                activeCategory === cat.key
                  ? 'bg-[#FF7A00] text-black border-[#FF7A00]'
                  : 'bg-[#111111] text-[#888888] hover:text-white border-[#242424] hover:border-[#383838]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Services Grid */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredServices.map((service) => (
            <div
              key={service.id}
              className="border border-[#262626] bg-[#111111] hover:border-[#3A3A3A] transition-all flex flex-col justify-between p-6 sm:p-7 relative group"
            >
              {/* Card Header */}
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 text-[10px] font-mono-tech uppercase text-[#888888]">
                    <span>{service.categoryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="flex items-center gap-1 text-[#CCCCCC]">
                      <Clock size={11} className="text-[#A3E635]" />
                      {service.duration}
                    </span>
                  </div>

                  {service.highlightTag && (
                    <span className="font-mono-tech text-[10px] uppercase tracking-wider px-2 py-0.5 bg-[#1B2611] text-[#A3E635] border border-[#334A1B]">
                      {service.highlightTag}
                    </span>
                  )}
                </div>

                <h3 className="font-display text-xl sm:text-2xl font-semibold text-white mt-3 leading-snug group-hover:text-[#FF7A00] transition-colors">
                  {service.name}
                </h3>

                <p className="text-xs text-[#999999] mt-2.5 leading-relaxed">
                  {service.summary}
                </p>

                {/* Included Checklist */}
                <div className="mt-5 pt-4 border-t border-[#1F1F1F]">
                  <span className="font-mono-tech text-[10px] tracking-wider uppercase text-[#777777] block mb-2.5">
                    WHAT’S INCLUDED:
                  </span>
                  <ul className="space-y-1.5 text-xs text-[#CCCCCC]">
                    {service.includedPoints.slice(0, 4).map((pt, idx) => (
                      <li key={idx} className="flex items-start gap-2 leading-tight">
                        <CheckCircle2 size={13} className="text-[#A3E635] shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Card Footer: Pricing & Action */}
              <div className="mt-6 pt-5 border-t border-[#222222] flex items-center justify-between gap-4">
                <div>
                  <span className="block text-[10px] font-mono-tech uppercase text-[#777777]">
                    Starting from
                  </span>
                  <strong className="block font-display text-2xl font-semibold text-white mt-0.5">
                    {formatINR(service.startingPrice)}
                  </strong>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const mappedType =
                      service.category === 'maintenance'
                        ? 'Regular service'
                        : service.category === 'diagnostics'
                        ? 'Inspection only'
                        : 'Repair & service';
                    onSelectService(service.name, mappedType);
                  }}
                  className="px-4 py-2 bg-[#FF7A00] hover:bg-[#E66E00] text-black text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
                >
                  <span>Select & Book</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Banner for Custom Jobs */}
        <div className="mt-10 p-6 border border-[#262626] bg-[#0E0E0E] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-[#1E140B] text-[#FF7A00] grid place-items-center shrink-0 border border-[#3E250E]">
              <Cpu size={20} />
            </div>
            <div>
              <strong className="block text-sm font-semibold text-white">
                Have a customized or multi-system complaint?
              </strong>
              <span className="text-xs text-[#888888]">
                We service automatic gearboxes, suspension overhauls, cooling radiators, and starter motors.
              </span>
            </div>
          </div>

          <a
            href="#book-visit"
            className="px-4 py-2 border border-[#333333] hover:border-[#A3E635] text-xs font-mono-tech text-[#A3E635] hover:text-white uppercase tracking-wider whitespace-nowrap"
          >
            Describe Your Problem in Custom Booking →
          </a>
        </div>
      </div>
    </section>
  );
}
