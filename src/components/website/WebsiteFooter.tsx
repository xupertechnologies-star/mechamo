import React from 'react';
import {
  Wrench,
  ShieldCheck,
  PhoneCall,
  Mail,
  MapPin,
  Clock,
  ArrowUp,
  Cpu,
  Layers,
} from 'lucide-react';

interface WebsiteFooterProps {
  onSwitchToOps?: () => void;
}

export function WebsiteFooter({ onSwitchToOps }: WebsiteFooterProps) {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="border-t border-[#262626] bg-[#070707] text-[#999999]">
      {/* Upper Brand & Value Strip */}
      <div className="border-b border-[#1E1E1E] bg-[#0A0A0A] py-10 px-6 sm:px-10">
        <div className="max-w-[1360px] mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 bg-[#161616] border border-[#2A2A2A] text-[#FF7A00] grid place-items-center shrink-0">
              <ShieldCheck size={20} />
            </div>
            <div>
              <strong className="text-sm font-semibold text-white block">
                12-Month / 10,000 km Warranty
              </strong>
              <span className="text-xs text-[#777777] leading-relaxed">
                Comprehensive nationwide coverage on all OEM parts and precision technician labor.
              </span>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 bg-[#161616] border border-[#2A2A2A] text-[#A3E635] grid place-items-center shrink-0">
              <Cpu size={20} />
            </div>
            <div>
              <strong className="text-sm font-semibold text-white block">
                100% Digital Telemetry
              </strong>
              <span className="text-xs text-[#777777] leading-relaxed">
                Live brake micrometer photos, ECU scan logs, and video evidence on every service.
              </span>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 bg-[#161616] border border-[#2A2A2A] text-[#FF7A00] grid place-items-center shrink-0">
              <Wrench size={20} />
            </div>
            <div>
              <strong className="text-sm font-semibold text-white block">
                Zero Upfront Commitment
              </strong>
              <span className="text-xs text-[#777777] leading-relaxed">
                Approve or decline line items from your phone. You pay only after completion.
              </span>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 bg-[#161616] border border-[#2A2A2A] text-[#A3E635] grid place-items-center shrink-0">
              <PhoneCall size={20} />
            </div>
            <div>
              <strong className="text-sm font-semibold text-white block">
                24/7 Mobile Dispatch
              </strong>
              <span className="text-xs text-[#777777] leading-relaxed">
                Rapid emergency breakdown assistance across all major Bangalore corridors.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Directory */}
      <div className="max-w-[1360px] mx-auto py-14 px-6 sm:px-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
        {/* Brand Column */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center gap-2">
            <span className="font-display text-2xl font-bold tracking-wider bg-gradient-to-r from-[#FF7A00] via-[#FF9E00] to-[#A3E635] bg-clip-text text-transparent uppercase">
              MECHAPRO
            </span>
            <span className="font-mono-tech text-[10px] text-[#A3E635] border border-[#2C4015] px-2 py-0.5 uppercase">
              DOORSTEP AUTOMOTIVE
            </span>
          </div>

          <p className="text-xs leading-relaxed max-w-sm text-[#888888]">
            Mechapro is India’s modern doorstep automotive maintenance and repair platform. We bring the full capability
            of a dealer workshop directly to your driveway, apartment parking, or office bay with 100% OEM parts,
            transparent itemized pricing, live photo telemetry, and a nationwide 12-month / 10,000 km warranty.
          </p>

          <div className="space-y-2 text-xs font-mono-tech text-[#A0A0A0] pt-2">
            <div className="flex items-center gap-2">
              <PhoneCall size={13} className="text-[#FF7A00]" />
              <a href="tel:18006324277" className="hover:text-white transition-colors">
                1800-MECHAPRO (1800-632-4277)
              </a>
            </div>
            <div className="flex items-center gap-2">
              <Mail size={13} className="text-[#A3E635]" />
              <a href="mailto:dispatch@mechapro.auto" className="hover:text-white transition-colors">
                dispatch@mechapro.auto
              </a>
            </div>
            <div className="flex items-center gap-2">
              <MapPin size={13} className="text-[#888888]" />
              <span>Central Fleet Depot: 14 Outer Ring Road, HSR Sector 2, Bengaluru</span>
            </div>
          </div>
        </div>

        {/* Doorstep Services Links */}
        <div>
          <h4 className="font-mono-tech text-xs uppercase tracking-wider text-white mb-4">
            DOORSTEP SERVICES
          </h4>
          <ul className="space-y-2.5 text-xs">
            <li>
              <a href="#book-visit" className="hover:text-[#FF7A00] transition-colors">
                Periodic Synthetic Oil Service
              </a>
            </li>
            <li>
              <a href="#book-visit" className="hover:text-[#FF7A00] transition-colors">
                Brake Rotor & Caliper Overhaul
              </a>
            </li>
            <li>
              <a href="#book-visit" className="hover:text-[#FF7A00] transition-colors">
                ECU Diagnostics & Fault Code Scan
              </a>
            </li>
            <li>
              <a href="#book-visit" className="hover:text-[#FF7A00] transition-colors">
                Battery Load Test & Replacement
              </a>
            </li>
            <li>
              <a href="#book-visit" className="hover:text-[#FF7A00] transition-colors">
                AC Cooling & Antimicrobial Fogging
              </a>
            </li>
            <li>
              <a href="#sos" className="hover:text-[#FF7A00] transition-colors text-[#FF7A00]">
                Emergency Roadside SOS (30 Mins)
              </a>
            </li>
          </ul>
        </div>

        {/* Coverage Hubs */}
        <div>
          <h4 className="font-mono-tech text-xs uppercase tracking-wider text-white mb-4">
            BENGALURU HUBS
          </h4>
          <ul className="space-y-2 text-xs">
            <li>
              <a href="#coverage" className="hover:text-white transition-colors">
                Koramangala & Indiranagar
              </a>
            </li>
            <li>
              <a href="#coverage" className="hover:text-white transition-colors">
                HSR Layout & BTM
              </a>
            </li>
            <li>
              <a href="#coverage" className="hover:text-white transition-colors">
                Whitefield & ITPL Corridor
              </a>
            </li>
            <li>
              <a href="#coverage" className="hover:text-white transition-colors">
                Electronic City & Sarjapur
              </a>
            </li>
            <li>
              <a href="#coverage" className="hover:text-white transition-colors">
                JP Nagar & Jayanagar
              </a>
            </li>
            <li>
              <a href="#coverage" className="hover:text-white transition-colors">
                Hebbal & Manyata Tech Park
              </a>
            </li>
          </ul>
        </div>

        {/* Operations & Platform Links */}
        <div>
          <h4 className="font-mono-tech text-xs uppercase tracking-wider text-white mb-4">
            QUICK ACCESS
          </h4>
          <ul className="space-y-2.5 text-xs">
            <li>
              <a href="#book-visit" className="hover:text-[#A3E635] transition-colors">
                Book Doorstep Visit
              </a>
            </li>
            <li>
              <a href="#live-tracker" className="hover:text-white transition-colors">
                Track Active Service Record
              </a>
            </li>
            <li>
              <a href="#how-it-works" className="hover:text-white transition-colors">
                The 4-Step Mechapro Protocol
              </a>
            </li>
            <li>
              <a href="#why-mechapro" className="hover:text-white transition-colors">
                Compare With Dealerships
              </a>
            </li>
            <li>
              <a href="#faq" className="hover:text-white transition-colors">
                Help & FAQ
              </a>
            </li>
            {onSwitchToOps && (
              <li className="pt-2 border-t border-[#1C1C1C]">
                <button
                  type="button"
                  onClick={onSwitchToOps}
                  className="font-mono-tech text-xs text-[#FF7A00] hover:underline cursor-pointer text-left"
                >
                  Field Agent & Dispatch Console →
                </button>
              </li>
            )}
          </ul>
        </div>
      </div>

      {/* Bottom Bar: Copyright & Standards */}
      <div className="border-t border-[#181818] py-6 px-6 sm:px-10">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono-tech text-[#666666]">
          <div className="flex items-center gap-3">
            <span>© {new Date().getFullYear()} Mechapro Technologies Inc. All rights reserved.</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">ISO 9001:2015 Automotive Service Standard</span>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={scrollToTop}
              className="flex items-center gap-1.5 text-[#888888] hover:text-white transition-colors cursor-pointer"
            >
              <span>Back to Top</span>
              <ArrowUp size={13} />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
