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
  const [selectedHubId, setSelectedHubId] = useState<string>('hub-hsr');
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
      id: 'hub-hsr',
      name: 'HSR Layout & BTM Hub',
      vanUnit: 'Van Unit 04',
      avgDispatchTime: '35 mins',
      coverageAreas: ['HSR Sector 1–7', 'BTM Layout', 'Kudlu Gate', 'Haralur Road', 'Bellandur West'],
      status: 'Ready',
      leadMechanic: 'Arjun Kapoor (Master Tech)',
      popularModels: 'Hyundai Creta, Kia Seltos, Honda City',
    },
    {
      id: 'hub-kora',
      name: 'Koramangala & Indiranagar Hub',
      vanUnit: 'Van Unit 01 & 02',
      avgDispatchTime: '30 mins',
      coverageAreas: ['Koramangala 1st–8th Block', 'Indiranagar 100ft Rd', 'Domlur', 'HAL 2nd Stage', 'Ulsoor'],
      status: 'Ready',
      leadMechanic: 'Ramesh Sundaram (OBD Specialist)',
      popularModels: 'BMW 3-Series, Audi A4, Volkswagen Taigun',
    },
    {
      id: 'hub-wf',
      name: 'Whitefield & Marathahalli Tech Hub',
      vanUnit: 'Van Unit 06',
      avgDispatchTime: '40 mins',
      coverageAreas: ['ITPL', 'EPIP Zone', 'Brookefield', 'Varthur Road', 'Marathahalli ORR', 'Kadugodi'],
      status: 'Ready',
      leadMechanic: 'Karthik Raja (Suspension Lead)',
      popularModels: 'Tata Harrier, Mahindra XUV700, Skoda Slavia',
    },
    {
      id: 'hub-ecity',
      name: 'Electronic City & Sarjapur Corridor',
      vanUnit: 'Van Unit 08',
      avgDispatchTime: '42 mins',
      coverageAreas: ['E-City Phase 1 & 2', 'Sarjapur Road', 'Carmelaram', 'Kasavanahalli', 'Begur'],
      status: 'Ready',
      leadMechanic: 'Vikram Joshi (Electrical Lead)',
      popularModels: 'Maruti Grand Vitara, Hyundai Venue, MG Hector',
    },
    {
      id: 'hub-north',
      name: 'Hebbal, Manyata & Yelahanka Hub',
      vanUnit: 'Van Unit 09',
      avgDispatchTime: '38 mins',
      coverageAreas: ['Hebbal Flyover', 'Manyata Tech Park', 'Thanisandra', 'Sahakara Nagar', 'Yelahanka'],
      status: 'Ready',
      leadMechanic: 'Deepak Rao (Engine Rebuild Lead)',
      popularModels: 'Toyota Fortuner, Innova Crysta, Honda Elevate',
    },
    {
      id: 'hub-south',
      name: 'JP Nagar & Jayanagar Hub',
      vanUnit: 'Van Unit 03',
      avgDispatchTime: '32 mins',
      coverageAreas: ['JP Nagar 1st–9th Phase', 'Jayanagar 4th Block', 'Banashankari', 'Kanakapura Rd', 'Bannerghatta Rd'],
      status: 'Ready',
      leadMechanic: 'Pradeep Gowda (Diagnostics Specialist)',
      popularModels: 'Tata Nexon EV, Maruti Swift, Hyundai i20',
    },
  ];

  const selectedHub = hubs.find((h) => h.id === selectedHubId) || hubs[0];

  const validBangalorePincodes: Record<string, { hub: string; eta: string }> = {
    '560102': { hub: 'HSR Layout & BTM Hub', eta: '30–35 mins' },
    '560034': { hub: 'Koramangala & Indiranagar Hub', eta: '25–30 mins' },
    '560038': { hub: 'Koramangala & Indiranagar Hub', eta: '30–35 mins' },
    '560066': { hub: 'Whitefield & Marathahalli Tech Hub', eta: '35–45 mins' },
    '560100': { hub: 'Electronic City & Sarjapur Corridor', eta: '35–40 mins' },
    '560035': { hub: 'Electronic City & Sarjapur Corridor', eta: '30–40 mins' },
    '560078': { hub: 'JP Nagar & Jayanagar Hub', eta: '30–35 mins' },
    '560041': { hub: 'JP Nagar & Jayanagar Hub', eta: '25–30 mins' },
    '560045': { hub: 'Hebbal, Manyata & Yelahanka Hub', eta: '35–40 mins' },
    '560092': { hub: 'Hebbal, Manyata & Yelahanka Hub', eta: '35–45 mins' },
    '560103': { hub: 'HSR Layout & BTM Hub', eta: '30–40 mins' },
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

    if (validBangalorePincodes[cleanPin]) {
      const info = validBangalorePincodes[cleanPin];
      setPincodeResult({
        tested: true,
        available: true,
        hubName: info.hub,
        eta: info.eta,
        message: `High-priority mobile workshop coverage active in pincode ${cleanPin}.`,
      });
    } else if (cleanPin.startsWith('560')) {
      // General Bangalore coverage
      setPincodeResult({
        tested: true,
        available: true,
        hubName: 'Bengaluru Metro Mobile Fleet',
        eta: '45–55 mins',
        message: `Full mobile workshop service available for Bengaluru pincode ${cleanPin}.`,
      });
    } else {
      setPincodeResult({
        tested: true,
        available: false,
        message: `Pincode ${cleanPin} is currently outside our primary Bengaluru mobile workshop radius. We expand to Hyderabad and Mumbai next!`,
      });
    }
  };

  return (
    <section id="coverage" className="py-16 sm:py-20 border-b border-[#262626] bg-[#0E0E0E]">
      <div className="max-w-[1360px] mx-auto px-6 sm:px-10">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#222222]">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono-tech tracking-[0.14em] text-[#A3E635] uppercase">
              <MapPin size={13} />
              <span>ACTIVE CITY DISPATCH GRID</span>
              <span aria-hidden="true">·</span>
              <span>BENGALURU METRO</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold uppercase text-white mt-2 tracking-tight">
              Rapid Response Mobile Workshop Hubs.
            </h2>
            <p className="text-sm sm:text-base text-[#999999] max-w-2xl mt-3 leading-relaxed">
              We station dedicated mobile engineering vans across Bengaluru’s major tech corridors and
              residential sectors to ensure an average arrival window of 35 to 45 minutes.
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
                  placeholder="Enter 6-digit Pincode (e.g. 560102)"
                  className="w-full bg-[#141414] border border-[#2E2E2E] focus:border-[#FF7A00] text-white px-3.5 py-2.5 text-xs outline-none font-mono-tech"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 bg-[#FF7A00] hover:bg-[#E66E00] text-black text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Search size={13} />
                <span>Check</span>
              </button>
            </form>

            {pincodeResult?.tested && (
              <div
                className={`mt-2 p-2.5 border text-xs ${
                  pincodeResult.available
                    ? 'border-[#2D4515] bg-[#141F0B] text-[#A3E635]'
                    : 'border-[#4A2410] bg-[#211107] text-[#FF9E00]'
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
            <span className="font-mono-tech text-[10px] tracking-wider uppercase text-[#777777] block mb-2">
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
                      ? 'border-[#FF7A00] bg-[#1A130A]'
                      : 'border-[#242424] bg-[#111111] hover:border-[#383838]'
                  }`}
                >
                  <div className="min-w-0 pr-3">
                    <div className="flex items-center gap-2">
                      <strong className="text-xs sm:text-sm font-semibold text-white truncate">
                        {h.name}
                      </strong>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-mono-tech text-[#888888] mt-1">
                      <span>{h.vanUnit}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#A3E635]">Avg ETA: {h.avgDispatchTime}</span>
                    </div>
                  </div>

                  <span
                    className={`font-mono-tech text-[10px] uppercase px-2 py-0.5 shrink-0 ${
                      isSelected
                        ? 'bg-[#FF7A00] text-black font-bold'
                        : 'bg-[#181818] text-[#777777]'
                    }`}
                  >
                    Active Bay
                  </span>
                </div>
              );
            })}
          </div>

          {/* Active Hub Deep Dive Card */}
          <div className="lg:col-span-7 border border-[#262626] bg-[#111111] p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-[#222222] pb-4">
                <div>
                  <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#FF7A00] block">
                    CURRENT SECTOR FOCUS
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1">
                    {selectedHub.name}
                  </h3>
                </div>

                <div className="text-right">
                  <span className="font-mono-tech text-[10px] text-[#777777] uppercase block">
                    FLEET TELEMETRY
                  </span>
                  <span className="font-mono-tech text-xs text-[#A3E635] font-semibold flex items-center gap-1.5 justify-end mt-0.5">
                    <span className="w-2 h-2 rounded-full bg-[#A3E635] animate-pulse" />
                    ONLINE & DISPATCHING
                  </span>
                </div>
              </div>

              {/* Hub Specs */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 my-6">
                <div className="p-3 border border-[#202020] bg-[#0C0C0C]">
                  <span className="text-[10px] font-mono-tech text-[#777777] uppercase block">
                    Mobile Bay
                  </span>
                  <strong className="text-xs sm:text-sm text-white mt-0.5 block">
                    {selectedHub.vanUnit}
                  </strong>
                </div>
                <div className="p-3 border border-[#202020] bg-[#0C0C0C]">
                  <span className="text-[10px] font-mono-tech text-[#777777] uppercase block">
                    Average Arrival
                  </span>
                  <strong className="text-xs sm:text-sm text-[#FF7A00] mt-0.5 block font-mono-tech">
                    {selectedHub.avgDispatchTime}
                  </strong>
                </div>
                <div className="p-3 border border-[#202020] bg-[#0C0C0C] col-span-2 sm:col-span-1">
                  <span className="text-[10px] font-mono-tech text-[#777777] uppercase block">
                    Field Lead
                  </span>
                  <strong className="text-xs sm:text-sm text-[#CCCCCC] mt-0.5 block truncate">
                    {selectedHub.leadMechanic}
                  </strong>
                </div>
              </div>

              {/* Covered Micro-Markets */}
              <div className="pt-2">
                <span className="font-mono-tech text-[10px] text-[#888888] uppercase tracking-wider block mb-2">
                  COVERED NEIGHBORHOODS & TECH PARKS:
                </span>
                <div className="flex flex-wrap gap-2">
                  {selectedHub.coverageAreas.map((area, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 text-xs bg-[#171717] border border-[#2B2B2B] text-[#CCCCCC]"
                    >
                      {area}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[#202020] text-xs text-[#888888]">
                <span>Frequently serviced in this hub: </span>
                <strong className="text-white">{selectedHub.popularModels}</strong>
              </div>
            </div>

            <div className="mt-8 pt-5 border-t border-[#222222] flex flex-wrap items-center justify-between gap-4">
              <span className="text-xs font-mono-tech text-[#888888]">
                Self-contained vans · Zero power or water required from host
              </span>
              <a
                href="#book-visit"
                className="px-4 py-2 bg-[#A3E635] hover:bg-[#8FD129] text-black text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-transform active:scale-95"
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
