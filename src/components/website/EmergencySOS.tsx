import React, { useState } from 'react';
import {
  AlertTriangle,
  PhoneCall,
  Zap,
  Gauge,
  LifeBuoy,
  CheckCircle2,
  Clock,
  ArrowRight,
} from 'lucide-react';

interface EmergencySOSProps {
  onTriggerSOS: (issueType: string) => void;
}

export function EmergencySOS({ onTriggerSOS }: EmergencySOSProps) {
  const [selectedIssue, setSelectedIssue] = useState<string>('Battery Jumpstart');
  const [dispatched, setDispatched] = useState<boolean>(false);

  const emergencyOptions = [
    { label: 'Dead Battery Jumpstart', desc: 'Commercial 3000A booster pack for all petrol & diesel engines' },
    { label: 'Puncture / Spare Wheel Swap', desc: 'Pneumatic torque swap, valve stem check & tyre inflation' },
    { label: 'Coolant Overheating & Leak', desc: 'Radiator thermal check, hose clamp fix, organic coolant refill' },
    { label: 'Sudden Engine Stall / No Crank', desc: 'Fuel pump relay check, starter solenoid test & OBD diagnostic' },
  ];

  const handleSOSSubmit = () => {
    setDispatched(true);
    onTriggerSOS(selectedIssue);
  };

  return (
    <section id="sos" className="py-14 border-b border-[#262626] bg-[#140D05]">
      <div className="max-w-[1360px] mx-auto px-6 sm:px-10">
        <div className="border border-[#4A2609] bg-[#1C1106] p-6 sm:p-10 relative overflow-hidden">
          {/* Subtle Ambient Glow */}
          <div className="absolute top-0 right-0 w-96 h-96 bg-[#FF7A00]/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Content */}
            <div className="lg:col-span-7">
              <div className="flex items-center gap-2 text-xs font-mono-tech text-[#FF7A00] tracking-wider uppercase">
                <AlertTriangle size={15} />
                <span>RAPID BREAKDOWN & ROADSIDE ASSISTANCE</span>
              </div>

              <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-semibold uppercase text-white mt-2 leading-tight">
                Stranded With A Dead Battery Or Flat Tyre?
              </h2>

              <p className="text-sm text-[#CCCCCC] mt-3 leading-relaxed max-w-xl">
                Don’t pay exorbitant towing charges to an unfamiliar workshop. A Mechamo mobile rapid bay
                will arrive at your exact curbside or parking basement in 30 to 45 minutes equipped to get you back on the road.
              </p>

              {/* Emergency Options Selector */}
              <div className="mt-6 space-y-2">
                <span className="font-mono-tech text-[10px] text-[#A0A0A0] uppercase block">
                  SELECT IMMEDIATE EMERGENCY ISSUE:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {emergencyOptions.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setSelectedIssue(opt.label)}
                      className={`text-left p-3 border text-xs transition-colors cursor-pointer ${
                        selectedIssue === opt.label
                          ? 'border-[#FF7A00] bg-[#291605] text-white'
                          : 'border-[#331E0C] bg-[#120B04] text-[#A0A0A0] hover:text-white'
                      }`}
                    >
                      <strong className="block text-white font-medium">{opt.label}</strong>
                      <span className="text-[10px] text-[#888888] mt-0.5 block">{opt.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Action Hub */}
            <div className="lg:col-span-5 border border-[#3D2008] bg-[#0F0802] p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-[#2B1707] pb-3">
                  <span className="font-mono-tech text-[10px] text-[#FF7A00] uppercase tracking-wider">
                    24/7 DISPATCH COMMAND
                  </span>
                  <span className="font-mono-tech text-xs text-[#A3E635] flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#A3E635] animate-pulse" />
                    HOTLINE LIVE
                  </span>
                </div>

                <div className="mt-5">
                  <span className="text-xs text-[#888888] block">Emergency Toll-Free Helpline:</span>
                  <a
                    href="tel:18006324266"
                    className="font-display text-3xl font-bold text-white hover:text-[#FF7A00] transition-colors mt-1 block tracking-wider"
                  >
                    1800-MECHAMO
                  </a>
                  <span className="text-[11px] font-mono-tech text-[#777777] block mt-0.5">
                    (1800-632-4266) · Direct connection to mobile dispatcher
                  </span>
                </div>

                <div className="mt-5 pt-4 border-t border-[#2B1707] space-y-1.5 text-xs text-[#CCCCCC]">
                  <div className="flex items-center gap-2">
                    <Clock size={13} className="text-[#FF7A00]" />
                    <span>Average roadside arrival: 32 minutes</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={13} className="text-[#A3E635]" />
                    <span>Fixed upfront pricing: No surge or towing gouging</span>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-[#2B1707]">
                {dispatched ? (
                  <div className="p-3 bg-[#241304] border border-[#FF7A00] text-center">
                    <span className="font-mono-tech text-xs text-[#A3E635] font-semibold block">
                      SOS REQUEST SENT TO NEAREST MOBILE VAN
                    </span>
                    <span className="text-[11px] text-[#CCCCCC] mt-1 block">
                      Dispatching for: {selectedIssue}. Form updated below.
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleSOSSubmit}
                    className="w-full py-3.5 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-display text-base font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-transform active:scale-98 cursor-pointer"
                  >
                    <Zap size={16} />
                    <span>Request Immediate Emergency Van</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
