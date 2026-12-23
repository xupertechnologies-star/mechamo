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
import { BrandLogo } from '../BrandLogo';

interface WebsiteFooterProps {
  onSwitchToOps?: () => void;
}

export function WebsiteFooter({ onSwitchToOps }: WebsiteFooterProps) {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="border-t border-[#262B34] bg-[#090A0C] text-[#A1A7B3]">
      {/* Upper Brand & Value Strip */}
      <div className="border-b border-[#21252E] bg-[#0B0C0E] py-10 px-6 sm:px-10">
        <div className="max-w-[1360px] mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 bg-[#1A1D23] border border-[#2C313C] text-[#F5A623] grid place-items-center shrink-0">
              <ShieldCheck size={20} />
            </div>
            <div>
              <strong className="text-sm font-semibold text-white block">
                12-Month / 10,000 km Warranty
              </strong>
              <span className="text-xs text-[#7C8594] leading-relaxed">
                Comprehensive nationwide coverage on all OEM parts and precision technician labor.
              </span>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 bg-[#1A1D23] border border-[#2C313C] text-[#E5B85B] grid place-items-center shrink-0">
              <Cpu size={20} />
            </div>
            <div>
              <strong className="text-sm font-semibold text-white block">
                100% Digital Telemetry
              </strong>
              <span className="text-xs text-[#7C8594] leading-relaxed">
                Live brake micrometer photos, ECU scan logs, and video evidence on every service.
              </span>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 bg-[#1A1D23] border border-[#2C313C] text-[#F5A623] grid place-items-center shrink-0">
              <Wrench size={20} />
            </div>
            <div>
              <strong className="text-sm font-semibold text-white block">
                Zero Upfront Commitment
              </strong>
              <span className="text-xs text-[#7C8594] leading-relaxed">
                Approve or decline line items from your phone. You pay only after completion.
              </span>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 bg-[#1A1D23] border border-[#2C313C] text-[#E5B85B] grid place-items-center shrink-0">
              <PhoneCall size={20} />
            </div>
            <div>
              <strong className="text-sm font-semibold text-white block">
                24/7 Mobile Dispatch
              </strong>
              <span className="text-xs text-[#7C8594] leading-relaxed">
                Rapid emergency breakdown assistance across all major Hyderabad corridors.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Directory */}
      <div className="max-w-[1360px] mx-auto py-14 px-6 sm:px-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Brand Column */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center gap-3">
            <BrandLogo size="lg" />
            <span className="font-mono-tech text-[10px] text-[#E5B85B] border border-[#47391E] px-2 py-0.5 uppercase">
              MOBILE AUTOMOTIVE CARE
            </span>
          </div>

          <p className="text-xs leading-relaxed max-w-sm text-[#8E96A4]">
            Mechamo is India’s modern on-demand automotive maintenance and repair platform. We bring the full capability
            of a dealer workshop directly to your driveway, parking bay, or workplace with 100% OEM parts,
            transparent itemized pricing, live photo telemetry, and a nationwide 12-month / 10,000 km warranty.
          </p>

          <div className="space-y-2 text-xs font-mono-tech text-[#A6AEBA] pt-2">
            <div className="flex items-center gap-2">
              <PhoneCall size={13} className="text-[#F5A623]" />
              <a href="tel:18006324266" className="hover:text-white transition-colors">
                1800-MECHAMO (1800-632-4266)
              </a>
            </div>
            <div className="flex items-center gap-2">
              <Mail size={13} className="text-[#E5B85B]" />
              <a href="mailto:dispatch@mechamo.auto" className="hover:text-white transition-colors">
                dispatch@mechamo.auto
              </a>
            </div>
            <div className="flex items-center gap-2">
              <MapPin size={13} className="text-[#8E96A4]" />
              <span>Central Fleet Depot: 14 Road No. 12, Banjara Hills, Hyderabad</span>
            </div>
          </div>
        </div>

        {/* Mobile Workshop Services Links */}
        <div>
          <h4 className="font-mono-tech text-xs uppercase tracking-wider text-white mb-4">
            MOBILE WORKSHOP SERVICES
          </h4>
          <ul className="space-y-2.5 text-xs">
            <li>
              <a href="#book-visit" className="hover:text-[#F5A623] transition-colors">
                Periodic Synthetic Oil Service
              </a>
            </li>
            <li>
              <a href="#book-visit" className="hover:text-[#F5A623] transition-colors">
                Brake Rotor & Caliper Overhaul
              </a>
            </li>
            <li>
              <a href="#book-visit" className="hover:text-[#F5A623] transition-colors">
                ECU Diagnostics & Fault Code Scan
              </a>
            </li>
            <li>
              <a href="#book-visit" className="hover:text-[#F5A623] transition-colors">
                Battery Load Test & Replacement
              </a>
            </li>
            <li>
              <a href="#book-visit" className="hover:text-[#F5A623] transition-colors">
                AC Cooling & Antimicrobial Fogging
              </a>
            </li>
            <li>
              <a href="#sos" className="hover:text-[#F5A623] transition-colors text-[#F5A623]">
                Emergency Roadside SOS (30 Mins)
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
              <a href="#book-visit" className="hover:text-[#E5B85B] transition-colors">
                Book Service Visit
              </a>
            </li>
            <li>
              <a href="#live-tracker" className="hover:text-white transition-colors">
                Track Active Service Record
              </a>
            </li>
            <li>
              <a href="#why-mechamo" className="hover:text-white transition-colors">
                Compare With Dealerships
              </a>
            </li>
            <li>
              <a href="#faq" className="hover:text-white transition-colors">
                Help & FAQ
              </a>
            </li>
            {onSwitchToOps && (
              <li className="pt-2 border-t border-[#20242D]">
                <button
                  type="button"
                  onClick={onSwitchToOps}
                  className="font-mono-tech text-xs text-[#F5A623] hover:underline cursor-pointer text-left"
                >
                  Field Agent & Dispatch Console →
                </button>
              </li>
            )}
          </ul>
        </div>
      </div>

      {/* Bottom Bar: Copyright & Standards */}
      <div className="border-t border-[#1B1F26] py-6 px-6 sm:px-10">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono-tech text-[#666666]">
          <div className="flex items-center gap-3">
            <span>© {new Date().getFullYear()} Mechamo Technologies Inc. All rights reserved.</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">ISO 9001:2015 Automotive Service Standard</span>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={scrollToTop}
              className="flex items-center gap-1.5 text-[#8E96A4] hover:text-white transition-colors cursor-pointer"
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
