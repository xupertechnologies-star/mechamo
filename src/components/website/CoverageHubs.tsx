import React, { useState } from 'react';
import {
  MapPin,
  Truck,
  Clock,
  CheckCircle2,
  AlertCircle,
  Search,
  Navigation,
} from 'lucide-react';

interface Hub {
  id: string;
  name: string;
  vanUnit: string;
  avgDispatchTime: string;
  coverageAreas: string[];
  status: 'Ready' | 'On Route' | 'Busy';
  leadMechanic: string;
  popularModels: string;
}

export function CoverageHubs() {
  const [selectedHubId, setSelectedHubId] = useState<string>('hub-banjara');
  const [pincodeInput, setPincodeInput] = useState<string>('');
  const [pincodeResult, setPincodeResult] = useState<{
    tested: boolean;
    available: boolean;
    message: string;
    hubName?: string;
    eta?: string;
  } | null>(null);

  const hubs: Hub[] = [
    {
      id: 'hub-banjara',
      name: 'Banjara Hills & Jubilee Hills Hub',
      vanUnit: 'Van Unit 04',
      avgDispatchTime: '32 mins',
      coverageAreas: ['Banjara Hills Rd 1–14', 'Jubilee Hills', 'Panjagutta', 'Somajiguda', 'Film Nagar'],
      status: 'Ready',
      leadMechanic: 'Arjun Kapoor (Master Tech)',
      popularModels: 'Hyundai Creta, Kia Seltos, Honda City',
    },
    {
      id: 'hub-sec',
      name: 'Secunderabad & Begumpet Hub',
      vanUnit: 'Van Unit 01 & 02',
      avgDispatchTime: '30 mins',
      coverageAreas: ['Secunderabad', 'Begumpet', 'Marredpally', 'Tarnaka', 'Himayatnagar'],
      status: 'Ready',
      leadMechanic: 'Ramesh Sundaram (OBD Specialist)',
      popularModels: 'BMW 3-Series, Audi A4, Volkswagen Taigun',
    },
    {
      id: 'hub-hitec',
      name: 'Gachibowli & HITEC City Tech Hub',
      vanUnit: 'Van Unit 06',
      avgDispatchTime: '35 mins',
      coverageAreas: ['HITEC City', 'Gachibowli', 'Raidurg', 'Financial District', 'Nanakramguda', 'Kokapet'],
      status: 'Ready',
      leadMechanic: 'Karthik Raja (Suspension Lead)',
      popularModels: 'Tata Harrier, Mahindra XUV700, Skoda Slavia',
    },
    {
      id: 'hub-madhapur',
      name: 'Madhapur & Kondapur Hub',
      vanUnit: 'Van Unit 08',
      avgDispatchTime: '34 mins',
      coverageAreas: ['Madhapur', 'Kondapur', 'Kothaguda', 'Hafeezpet', 'Shilparamam'],
      status: 'Ready',
      leadMechanic: 'Vikram Joshi (Electrical Lead)',
      popularModels: 'Maruti Grand Vitara, Hyundai Venue, MG Hector',
    },
    {
      id: 'hub-kphb',
      name: 'Kukatpally & Miyapur Hub',
      vanUnit: 'Van Unit 09',
      avgDispatchTime: '38 mins',
      coverageAreas: ['Kukatpally', 'KPHB Colony', 'Miyapur', 'Moosapet', 'Nizampet'],
      status: 'Ready',
      leadMechanic: 'Deepak Rao (Engine Rebuild Lead)',
      popularModels: 'Toyota Fortuner, Innova Crysta, Honda Elevate',
    },
    {
      id: 'hub-east',
      name: 'LB Nagar & Dilsukhnagar Hub',
      vanUnit: 'Van Unit 03',
      avgDispatchTime: '36 mins',
      coverageAreas: ['LB Nagar', 'Dilsukhnagar', 'Uppal', 'Nagole', 'Kothapet'],
      status: 'Ready',
      leadMechanic: 'Pradeep Reddy (Diagnostics Specialist)',
      popularModels: 'Tata Nexon EV, Maruti Swift, Hyundai i20',
    },
  ];

  const selectedHub = hubs.find((h) => h.id === selectedHubId) || hubs[0];

  const validHyderabadPincodes: Record<string, { hub: string; eta: string }> = {
    '500034': { hub: 'Banjara Hills & Jubilee Hills Hub', eta: '25–35 mins' },
    '500033': { hub: 'Banjara Hills & Jubilee Hills Hub', eta: '25–35 mins' },
    '500082': { hub: 'Banjara Hills & Jubilee Hills Hub', eta: '25–30 mins' },
    '500003': { hub: 'Secunderabad & Begumpet Hub', eta: '25–35 mins' },
    '500016': { hub: 'Secunderabad & Begumpet Hub', eta: '25–35 mins' },
    '500032': { hub: 'Gachibowli & HITEC City Tech Hub', eta: '30–40 mins' },
    '500081': { hub: 'Madhapur & Kondapur Hub', eta: '25–35 mins' },
    '500084': { hub: 'Madhapur & Kondapur Hub', eta: '30–40 mins' },
    '500072': { hub: 'Kukatpally & Miyapur Hub', eta: '35–40 mins' },
    '500049': { hub: 'Kukatpally & Miyapur Hub', eta: '35–45 mins' },
    '500074': { hub: 'LB Nagar & Dilsukhnagar Hub', eta: '30–40 mins' },
    '500060': { hub: 'LB Nagar & Dilsukhnagar Hub', eta: '30–40 mins' },
    '500048': { hub: 'Banjara Hills & Jubilee Hills Hub', eta: '35–45 mins' },
  };

  const handlePincodeCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = pincodeInput.trim();
    if (!cleanPin || cleanPin.length !== 6 || !/^\d+$/.test(cleanPin)) {
      setPincodeResult({
        tested: true,
        available: false,
        message: 'Please enter a valid 6-digit Indian postal code.',
      });
      return;
    }

    if (validHyderabadPincodes[cleanPin]) {
      const info = validHyderabadPincodes[cleanPin];
      setPincodeResult({
        tested: true,
        available: true,
        hubName: info.hub,
        eta: info.eta,
        message: `High-priority mobile workshop coverage active in pincode ${cleanPin}.`,
      });
    } else if (cleanPin.startsWith('500')) {
      // General Hyderabad coverage
      setPincodeResult({
        tested: true,
        available: true,
        hubName: 'Hyderabad Metro Mobile Fleet',
        eta: '40–50 mins',
        message: `Full mobile workshop service available for Hyderabad pincode ${cleanPin}.`,
      });
    } else {
      setPincodeResult({
        tested: true,
        available: false,
        message: `Pincode ${cleanPin} is currently outside our primary Hyderabad mobile workshop radius. Expanding across Telangana & neighboring metros next!`,
      });
    }
  };

  return (
    <section id="coverage" className="py-16 sm:py-20 border-b border-[#262B34] bg-[#101216]">
      <div className="max-w-[1360px] mx-auto px-6 sm:px-10">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#22262E]">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono-tech tracking-[0.14em] text-[#E5B85B] uppercase">
              <MapPin size={13} />
              <span>ACTIVE CITY DISPATCH GRID</span>
              <span aria-hidden="true">·</span>
              <span>HYDERABAD METRO</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-white mt-2 tracking-tight">
              Rapid Response Mobile Workshop Hubs.
            </h2>
            <p className="text-sm sm:text-base text-[#A1A7B3] max-w-2xl mt-3 leading-relaxed">
              We station dedicated mobile engineering vans across Hyderabad’s major IT corridors and
              residential sectors to ensure an average arrival window of 30 to 45 minutes.
            </p>
          </div>

          {/* Quick Pincode Tool */}
          <div className="w-full lg:w-auto shrink-0">
            <form onSubmit={handlePincodeCheck} className="flex items-stretch gap-2 max-w-md">
              <div className="relative flex-1">
                <input
                  type="text"
                  maxLength={6}
                  value={pincodeInput}
                  onChange={(e) => setPincodeInput(e.target.value)}
                  placeholder="Enter 6-digit Pincode (e.g. 500034)"
                  className="w-full bg-[#181B21] border border-[#313744] focus:border-[#F5A623] text-white px-3.5 py-2.5 text-xs outline-none font-mono-tech"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Search size={13} />
                <span>Check</span>
              </button>
            </form>

            {pincodeResult?.tested && (
              <div
                className={`mt-2 p-2.5 border text-xs ${
                  pincodeResult.available
                    ? 'border-[#47391E] bg-[#1A1710] text-[#E5B85B]'
                    : 'border-[#4A3716] bg-[#1D170E] text-[#FBBF24]'
                }`}
              >
                <div className="flex items-start gap-2">
                  {pincodeResult.available ? (
                    <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  )}
                  <div>
                    <span className="font-semibold block">{pincodeResult.message}</span>
                    {pincodeResult.hubName && (
                      <span className="text-[11px] opacity-90 block mt-0.5">
                        Assigned Hub: {pincodeResult.hubName} · Dispatch ETA: {pincodeResult.eta}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Hub Selector and Map Showcase */}
        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Hub Buttons List */}
          <div className="lg:col-span-5 space-y-2.5">
            <span className="font-mono-tech text-[10px] tracking-wider uppercase text-[#7C8594] block mb-2">
              SELECT ACTIVE METRO DISPATCH HUB:
            </span>
            {hubs.map((h) => {
              const isSelected = h.id === selectedHubId;
              return (
                <div
                  key={h.id}
                  onClick={() => setSelectedHubId(h.id)}
                  className={`p-4 border transition-all cursor-pointer flex items-center justify-between ${
                    isSelected
                      ? 'border-[#F5A623] bg-[#1B160E]'
                      : 'border-[#252932] bg-[#14161A] hover:border-[#3C4352]'
                  }`}
                >
                  <div className="min-w-0 pr-3">
                    <div className="flex items-center gap-2">
                      <strong className="text-xs sm:text-sm font-semibold text-white truncate">
                        {h.name}
                      </strong>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-mono-tech text-[#8E96A4] mt-1">
                      <span>{h.vanUnit}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#E5B85B]">Avg ETA: {h.avgDispatchTime}</span>
                    </div>
                  </div>

                  <span
                    className={`font-mono-tech text-[10px] uppercase px-2 py-0.5 shrink-0 ${
                      isSelected
                        ? 'bg-[#F5A623] text-black font-bold'
                        : 'bg-[#1B1F26] text-[#7C8594]'
                    }`}
                  >
                    Active Bay
                  </span>
                </div>
              );
            })}
          </div>

          {/* Active Hub Deep Dive Card */}
          <div className="lg:col-span-7 border border-[#262B34] bg-[#14161A] p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-[#22262E] pb-4">
                <div>
                  <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#F5A623] block">
                    CURRENT SECTOR FOCUS
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1">
                    {selectedHub.name}
                  </h3>
                </div>

                <div className="text-right">
                  <span className="font-mono-tech text-[10px] text-[#7C8594] uppercase block">
                    FLEET TELEMETRY
                  </span>
                  <span className="font-mono-tech text-xs text-[#E5B85B] font-semibold flex items-center gap-1.5 justify-end mt-0.5">
                    <span className="w-2 h-2 rounded-full bg-[#E5B85B] animate-pulse" />
                    ONLINE & DISPATCHING
                  </span>
                </div>
              </div>

              {/* Hub Specs */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 my-6">
                <div className="p-3 border border-[#222730] bg-[#101216]">
                  <span className="text-[10px] font-mono-tech text-[#7C8594] uppercase block">
                    Mobile Bay
                  </span>
                  <strong className="text-xs sm:text-sm text-white mt-0.5 block">
                    {selectedHub.vanUnit}
                  </strong>
                </div>
                <div className="p-3 border border-[#222730] bg-[#101216]">
                  <span className="text-[10px] font-mono-tech text-[#7C8594] uppercase block">
                    Average Arrival
                  </span>
                  <strong className="text-xs sm:text-sm text-[#F5A623] mt-0.5 block font-mono-tech">
                    {selectedHub.avgDispatchTime}
                  </strong>
                </div>
                <div className="p-3 border border-[#222730] bg-[#101216] col-span-2 sm:col-span-1">
                  <span className="text-[10px] font-mono-tech text-[#7C8594] uppercase block">
                    Field Lead
                  </span>
                  <strong className="text-xs sm:text-sm text-[#D1D6E0] mt-0.5 block truncate">
                    {selectedHub.leadMechanic}
                  </strong>
                </div>
              </div>

              {/* Covered Micro-Markets */}
              <div className="pt-2">
                <span className="font-mono-tech text-[10px] text-[#8E96A4] uppercase tracking-wider block mb-2">
                  COVERED NEIGHBORHOODS & TECH PARKS:
                </span>
                <div className="flex flex-wrap gap-2">
                  {selectedHub.coverageAreas.map((area, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 text-xs bg-[#1A1D23] border border-[#2D323D] text-[#D1D6E0]"
                    >
                      {area}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[#222730] text-xs text-[#8E96A4]">
                <span>Frequently serviced in this hub: </span>
                <strong className="text-white">{selectedHub.popularModels}</strong>
              </div>
            </div>

            <div className="mt-8 pt-5 border-t border-[#22262E] flex flex-wrap items-center justify-between gap-4">
              <span className="text-xs font-mono-tech text-[#8E96A4]">
                Self-contained vans · Zero power or water required from host
              </span>
              <a
                href="#book-visit"
                className="px-4 py-2 bg-[#E5B85B] hover:bg-[#D4A547] text-black text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-transform active:scale-95"
              >
                <span>Dispatch to My Address</span>
                <Navigation size={13} />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
