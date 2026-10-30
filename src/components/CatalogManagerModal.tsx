import React, { useState } from 'react';
import {
  Bike,
  Car,
  Check,
  Copy,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  Wrench,
  X,
  Layers,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import {
  CatalogPart,
  CatalogService,
  VehicleModel,
  VehicleType,
  VehicleSegment,
  formatINR,
  getStoredCatalogParts,
  getStoredCatalogServices,
  getStoredVehicleModels,
  resetCatalogToDefault,
  saveStoredCatalogParts,
  saveStoredCatalogServices,
  saveStoredVehicleModels,
} from '../data/vehicleCatalog';

interface CatalogManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCatalogUpdated?: () => void;
}

export function CatalogManagerModal({
  isOpen,
  onClose,
  onCatalogUpdated,
}: CatalogManagerModalProps) {
  if (!isOpen) return null;

  const [activeTab, setActiveTab] = useState<'vehicles' | 'parts' | 'services' | 'code-guide'>(
    'vehicles'
  );

  // Loaded catalogs
  const [vehicleModels, setVehicleModels] = useState<VehicleModel[]>(getStoredVehicleModels());
  const [catalogParts, setCatalogParts] = useState<CatalogPart[]>(getStoredCatalogParts());
  const [catalogServices, setCatalogServices] = useState<CatalogService[]>(getStoredCatalogServices());

  // Search filter
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  // Form states for New Vehicle Model
  const [newVehicleType, setNewVehicleType] = useState<VehicleType>('4-Wheeler');
  const [newBrand, setNewBrand] = useState('Kia');
  const [customBrandInput, setCustomBrandInput] = useState('');
  const [newModel, setNewModel] = useState('');
  const [newYears, setNewYears] = useState('2020, 2021, 2022, 2023, 2024');
  const [newSegment, setNewSegment] = useState<VehicleSegment>('Midsize Premium');
  const [newRegPrefix, setNewRegPrefix] = useState('KA 01 KL');

  // Form states for New Spare Part
  const [newPartName, setNewPartName] = useState('');
  const [newPartCategory, setNewPartCategory] = useState<CatalogPart['category']>('Braking');
  const [newPartNumber, setNewPartNumber] = useState('');
  const [newPartDesc, setNewPartDesc] = useState('');
  const [partPriceCompact, setPartPriceCompact] = useState(2500);
  const [partPriceMidsize, setPartPriceMidsize] = useState(4500);
  const [partPriceSUV, setPartPriceSUV] = useState(5500);
  const [partPriceLuxury, setPartPriceLuxury] = useState(9000);

  // Form states for New Service
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceCategory, setNewServiceCategory] = useState<CatalogService['category']>(
    'Scheduled Maintenance'
  );
  const [newLaborHours, setNewLaborHours] = useState(1.5);
  const [newServiceDesc, setNewServiceDesc] = useState('');
  const [servPriceCompact, setServPriceCompact] = useState(1800);
  const [servPriceMidsize, setServPriceMidsize] = useState(3200);
  const [servPriceSUV, setServPriceSUV] = useState(4000);
  const [servPriceLuxury, setServPriceLuxury] = useState(5800);

  // Existing brands list
  const existingBrands = Array.from(new Set(vehicleModels.map((m) => m.brand)));

  // Add Vehicle Model
  const handleAddVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveBrand = newBrand === '__NEW__' ? customBrandInput.trim() : newBrand.trim();
    if (!effectiveBrand || !newModel.trim()) {
      showFeedback('Please provide both brand and model name');
      return;
    }

    const parsedYears = newYears
      .split(',')
      .map((y) => parseInt(y.trim(), 10))
      .filter((y) => !isNaN(y) && y > 1990 && y < 2035);

    if (parsedYears.length === 0) {
      showFeedback('Please enter at least one valid year (e.g. 2021, 2022, 2023)');
      return;
    }

    const newVehicleEntry: VehicleModel = {
      brand: effectiveBrand,
      model: newModel.trim(),
      years: parsedYears,
      segment: newSegment,
      vehicleType: newVehicleType,
      defaultRegPrefix: newRegPrefix.trim() || (newVehicleType === '2-Wheeler' ? 'KA 05 RE' : 'KA 01 AB'),
    };

    const updated = [newVehicleEntry, ...vehicleModels];
    setVehicleModels(updated);
    saveStoredVehicleModels(updated);
    setNewModel('');
    if (newBrand === '__NEW__') {
      setNewBrand(effectiveBrand);
      setCustomBrandInput('');
    }
    showFeedback(`Vehicle ${effectiveBrand} ${newModel} (${newVehicleType}) added to catalog!`);
    if (onCatalogUpdated) onCatalogUpdated();
  };

  // Add Spare Part
  const handleAddPart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPartName.trim()) {
      showFeedback('Please provide a spare part name');
      return;
    }

    const id = `part-custom-${Date.now()}`;
    const pCompact = Number(partPriceCompact) || 1500;
    const pMidsize = Number(partPriceMidsize) || 3000;
    const pSUV = Number(partPriceSUV) || 4000;
    const pLuxury = Number(partPriceLuxury) || 7500;

    const newPart: CatalogPart = {
      id,
      name: newPartName.trim(),
      category: newPartCategory,
      partNumberPattern: newPartNumber.trim() || 'OEM-SPEC',
      description: newPartDesc.trim() || 'OEM certified replacement spare part with warranty.',
      pricesBySegment: {
        'Compact Standard': pCompact,
        'Midsize Premium': pMidsize,
        'Rugged SUV': pSUV,
        'Luxury European': pLuxury,
        'Commuter Bike': Math.round(pCompact * 0.4),
        'Scooter / Moped': Math.round(pCompact * 0.35),
        'Sports & Tourer': Math.round(pMidsize * 0.45),
        'Premium Cruiser': Math.round(pMidsize * 0.55),
      },
    };

    const updated = [newPart, ...catalogParts];
    setCatalogParts(updated);
    saveStoredCatalogParts(updated);
    setNewPartName('');
    setNewPartNumber('');
    setNewPartDesc('');
    showFeedback(`Spare part "${newPart.name}" added to pricing matrix across all 8 segments!`);
    if (onCatalogUpdated) onCatalogUpdated();
  };

  // Add Service
  const handleAddService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newServiceName.trim()) {
      showFeedback('Please provide a service name');
      return;
    }

    const id = `serv-custom-${Date.now()}`;
    const sCompact = Number(servPriceCompact) || 1500;
    const sMidsize = Number(servPriceMidsize) || 2800;
    const sSUV = Number(servPriceSUV) || 3500;
    const sLuxury = Number(servPriceLuxury) || 5200;

    const newServ: CatalogService = {
      id,
      name: newServiceName.trim(),
      category: newServiceCategory,
      laborHours: Number(newLaborHours) || 1.0,
      description: newServiceDesc.trim() || 'Precision certified technician procedure with audit log.',
      pricesBySegment: {
        'Compact Standard': sCompact,
        'Midsize Premium': sMidsize,
        'Rugged SUV': sSUV,
        'Luxury European': sLuxury,
        'Commuter Bike': Math.round(sCompact * 0.4),
        'Scooter / Moped': Math.round(sCompact * 0.35),
        'Sports & Tourer': Math.round(sMidsize * 0.45),
        'Premium Cruiser': Math.round(sMidsize * 0.55),
      },
    };

    const updated = [newServ, ...catalogServices];
    setCatalogServices(updated);
    saveStoredCatalogServices(updated);
    setNewServiceName('');
    setNewServiceDesc('');
    showFeedback(`Service "${newServ.name}" added to catalog across all 8 segments!`);
    if (onCatalogUpdated) onCatalogUpdated();
  };

  // Delete items
  const handleDeleteVehicle = (modelName: string, brand: string) => {
    const updated = vehicleModels.filter((m) => !(m.model === modelName && m.brand === brand));
    setVehicleModels(updated);
    saveStoredVehicleModels(updated);
    showFeedback(`Removed ${brand} ${modelName}`);
    if (onCatalogUpdated) onCatalogUpdated();
  };

  const handleDeletePart = (id: string) => {
    const updated = catalogParts.filter((p) => p.id !== id);
    setCatalogParts(updated);
    saveStoredCatalogParts(updated);
    showFeedback('Removed spare part from catalog');
    if (onCatalogUpdated) onCatalogUpdated();
  };

  const handleDeleteService = (id: string) => {
    const updated = catalogServices.filter((s) => s.id !== id);
    setCatalogServices(updated);
    saveStoredCatalogServices(updated);
    showFeedback('Removed service from catalog');
    if (onCatalogUpdated) onCatalogUpdated();
  };

  // Reset
  const handleReset = () => {
    if (window.confirm('Reset all catalog customizations back to default factory seed data?')) {
      resetCatalogToDefault();
      setVehicleModels(getStoredVehicleModels());
      setCatalogParts(getStoredCatalogParts());
      setCatalogServices(getStoredCatalogServices());
      showFeedback('Catalog reset to factory defaults.');
      if (onCatalogUpdated) onCatalogUpdated();
    }
  };

  // Copy code helper
  const copyCodeToClipboard = () => {
    const sampleCode = `// Add to src/data/vehicleCatalog.ts

// 1. VEHICLE MODEL EXAMPLE:
{
  brand: 'Kia',
  model: 'Seltos / Seltos Facelift',
  years: [2020, 2021, 2022, 2023, 2024],
  segment: 'Midsize Premium',
  defaultRegPrefix: 'KA 01 KS',
},

// 2. SPARE PART EXAMPLE:
{
  id: 'part-brake-rotors-front',
  name: 'Front Ventilated Brake Disc Rotors (Pair)',
  category: 'Braking',
  partNumberPattern: 'BRK-ROTOR-VENT',
  description: 'High-carbon anti-rust coated ventilated rotors balancing thermal heat soak.',
  pricesBySegment: {
    'Compact Standard': 3800,
    'Midsize Premium': 6900,
    'Rugged SUV': 8500,
    'Luxury European': 14800,
  },
},

// 3. SERVICE EXAMPLE:
{
  id: 'serv-wheel-alignment-laser',
  name: 'Laser 4-Wheel Alignment & Road-Force Balancing',
  category: 'Braking & Suspension',
  laborHours: 1.0,
  description: 'Precision digital camber, toe and thrust-angle alignment with wheel balancing.',
  pricesBySegment: {
    'Compact Standard': 1200,
    'Midsize Premium': 1800,
    'Rugged SUV': 2200,
    'Luxury European': 3400,
  },
},`;

    navigator.clipboard.writeText(sampleCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 3000);
  };

  // Filter lists
  const filteredVehicles = vehicleModels.filter(
    (v) =>
      v.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.model.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.segment.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredParts = catalogParts.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.partNumberPattern.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredServices = catalogServices.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-xs p-4 sm:p-6 overflow-y-auto animate-fadeIn">
      <div className="relative w-full max-w-5xl bg-[#0D0D0D] border border-[#333333] shadow-2xl p-6 sm:p-7 space-y-6 max-h-[92vh] flex flex-col">
        {/* MODAL HEADER */}
        <div className="flex items-start justify-between pb-4 border-b border-[#222222] shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#A3E635]" />
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#A3E635]">
                MECHAMO CATALOG & PRICING ENGINE
              </span>
            </div>
            <h2 className="font-display text-2xl font-bold uppercase text-white mt-1">
              Add New Brands, Vehicles, Parts & Services
            </h2>
            <p className="text-xs text-[#888888] mt-0.5">
              Manage pre-loaded engineering models, segment price multipliers, OEM spare parts, and labor services.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              title="Reset to factory seed catalog"
              className="px-2.5 py-1.5 bg-[#141414] hover:bg-[#1E1E1E] border border-[#2B2B2B] text-[11px] font-mono-tech text-[#888888] hover:text-white flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={12} />
              <span className="hidden sm:inline">Reset Defaults</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#888888] hover:text-white cursor-pointer"
              aria-label="Close catalog manager"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* FEEDBACK BANNER */}
        {feedback && (
          <div className="p-3 bg-[#172210] border border-[#36541D] text-xs font-mono-tech text-[#A3E635] flex items-center gap-2 shrink-0">
            <Check size={14} />
            <span>{feedback}</span>
          </div>
        )}

        {/* TOP TAB CONTROLS */}
        <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="inline-flex border border-[#2A2A2A] bg-[#0A0A0A] p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('vehicles')}
              className={`px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'vehicles' ? 'bg-[#FF7A00] text-black' : 'text-[#888888] hover:text-white'
              }`}
            >
              <Car size={13} />
              <span>1. Vehicle Models ({vehicleModels.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('parts')}
              className={`px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'parts' ? 'bg-[#FF7A00] text-black' : 'text-[#888888] hover:text-white'
              }`}
            >
              <Layers size={13} />
              <span>2. Spare Parts ({catalogParts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('services')}
              className={`px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'services' ? 'bg-[#FF7A00] text-black' : 'text-[#888888] hover:text-white'
              }`}
            >
              <Wrench size={13} />
              <span>3. Services & Labor ({catalogServices.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('code-guide')}
              className={`px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'code-guide' ? 'bg-[#A3E635] text-black' : 'text-[#888888] hover:text-white'
              }`}
            >
              <Sparkles size={13} />
              <span>Code Structure Guide</span>
            </button>
          </div>

          <div className="relative w-full sm:w-60">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#666666]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search catalog..."
              className="w-full bg-[#111111] border border-[#262626] text-xs text-white pl-8 pr-3 py-1.5 outline-none focus:border-[#FF7A00]"
            />
          </div>
        </div>

        {/* TAB CONTENTS (SCROLLABLE) */}
        <div className="flex-1 overflow-y-auto space-y-6 pr-1">
          {/* ======================================================== */}
          {/* TAB 1: VEHICLE MODELS */}
          {/* ======================================================== */}
          {activeTab === 'vehicles' && (
            <div className="space-y-6">
              {/* Form: Add New Vehicle */}
              <form
                onSubmit={handleAddVehicle}
                className="p-4 sm:p-5 bg-[#111111] border border-[#262626] space-y-4"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[#1E1E1E]">
                  <strong className="text-xs uppercase font-mono-tech text-[#FF7A00] flex items-center gap-1.5">
                    <Plus size={14} /> Add Brand, Model & Years to Catalog
                  </strong>
                  <span className="text-[10px] font-mono-tech text-[#666666]">
                    Instantly available in customer & agent estimator
                  </span>
                </div>

                {/* Vehicle Category Selector Toggle */}
                <div className="flex items-center gap-2.5 pt-1">
                  <span className="text-[11px] font-mono-tech text-[#888888] uppercase">Category:</span>
                  <div className="inline-flex border border-[#2B2B2B] p-0.5 bg-[#0A0A0A]">
                    <button
                      type="button"
                      onClick={() => {
                        setNewVehicleType('2-Wheeler');
                        setNewSegment('Commuter Bike');
                        if (newBrand === 'Kia') setNewBrand('Royal Enfield');
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold uppercase flex items-center gap-1.5 cursor-pointer ${
                        newVehicleType === '2-Wheeler'
                          ? 'bg-[#FF7A00] text-black font-bold shadow-xs'
                          : 'text-[#888888] hover:text-white'
                      }`}
                    >
                      <Bike size={14} />
                      <span>2-Wheeler (Bikes & Scooters)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNewVehicleType('4-Wheeler');
                        setNewSegment('Midsize Premium');
                        if (newBrand === 'Royal Enfield') setNewBrand('Hyundai');
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold uppercase flex items-center gap-1.5 cursor-pointer ${
                        newVehicleType === '4-Wheeler'
                          ? 'bg-[#FF7A00] text-black font-bold shadow-xs'
                          : 'text-[#888888] hover:text-white'
                      }`}
                    >
                      <Car size={14} />
                      <span>4-Wheeler (Cars & SUVs)</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
                  {/* Brand Selector or Custom Brand */}
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Brand
                    </label>
                    <select
                      value={newBrand}
                      onChange={(e) => setNewBrand(e.target.value)}
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#FF7A00]"
                    >
                      {existingBrands.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                      <option value="__NEW__">+ Enter New Brand Name...</option>
                    </select>
                    {newBrand === '__NEW__' && (
                      <input
                        required
                        type="text"
                        value={customBrandInput}
                        onChange={(e) => setCustomBrandInput(e.target.value)}
                        placeholder="e.g. Kia, Skoda, Volvo"
                        className="mt-1.5 w-full bg-[#0A0A0A] border border-[#FF7A00] text-white p-2 outline-none"
                      />
                    )}
                  </div>

                  {/* Model */}
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Model Name
                    </label>
                    <input
                      required
                      type="text"
                      value={newModel}
                      onChange={(e) => setNewModel(e.target.value)}
                      placeholder={newVehicleType === '2-Wheeler' ? 'e.g. Hunter 350 / Activa 6G' : 'e.g. Seltos / Sonet'}
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#FF7A00]"
                    />
                  </div>

                  {/* Years */}
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Available Years (comma-separated)
                    </label>
                    <input
                      required
                      type="text"
                      value={newYears}
                      onChange={(e) => setNewYears(e.target.value)}
                      placeholder="2020, 2021, 2022, 2023, 2024"
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#FF7A00]"
                    />
                  </div>

                  {/* Segment */}
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Segment Multiplier
                    </label>
                    <select
                      value={newSegment}
                      onChange={(e) => setNewSegment(e.target.value as VehicleSegment)}
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#FF7A00]"
                    >
                      {newVehicleType === '2-Wheeler' ? (
                        <>
                          <option value="Commuter Bike">Commuter Bike (e.g. Splendor, Shine, Pulsar 125)</option>
                          <option value="Scooter / Moped">Scooter / Moped (e.g. Activa, Jupiter, Access, Ather, Ola)</option>
                          <option value="Sports & Tourer">Sports & Tourer (e.g. KTM Duke, Yamaha MT-15 / R15)</option>
                          <option value="Premium Cruiser">Premium Cruiser (e.g. Royal Enfield Classic 350, Hunter)</option>
                        </>
                      ) : (
                        <>
                          <option value="Compact Standard">Compact Standard (e.g. Swift, i20, Baleno)</option>
                          <option value="Midsize Premium">Midsize Premium (e.g. Creta, City, Seltos)</option>
                          <option value="Rugged SUV">Rugged SUV (e.g. Thar, Scorpio-N, Fortuner)</option>
                          <option value="Luxury European">Luxury European (e.g. BMW, Mercedes, Audi)</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <div className="w-1/2 max-w-xs">
                    <label className="block text-[10px] font-mono-tech text-[#777777] mb-1">
                      Default Plate Prefix (e.g. KA 01 KS)
                    </label>
                    <input
                      type="text"
                      value={newRegPrefix}
                      onChange={(e) => setNewRegPrefix(e.target.value)}
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white px-2 py-1 text-xs outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-bold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    + Save Vehicle Model
                  </button>
                </div>
              </form>

              {/* Existing Vehicles Table */}
              <div className="border border-[#222222] bg-[#0E0E0E] overflow-hidden">
                <div className="p-3 bg-[#141414] border-b border-[#222222] flex items-center justify-between text-xs font-mono-tech">
                  <span className="text-[#CCCCCC] uppercase">Active Vehicle Catalog</span>
                  <span className="text-[#888888]">{filteredVehicles.length} Models registered</span>
                </div>

                <div className="divide-y divide-[#1A1A1A] max-h-80 overflow-y-auto">
                  {filteredVehicles.map((vm) => (
                    <div
                      key={`${vm.brand}-${vm.model}`}
                      className="p-3 flex items-center justify-between hover:bg-[#121212] transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <strong className="text-white text-xs font-semibold">
                            {vm.brand} {vm.model}
                          </strong>
                          <span
                            className={`px-2 py-0.5 text-[9px] font-mono-tech uppercase ${
                              vm.segment === 'Luxury European'
                                ? 'bg-[#291B0F] text-[#FF9E00]'
                                : vm.segment === 'Rugged SUV'
                                ? 'bg-[#192211] text-[#A3E635]'
                                : vm.segment === 'Midsize Premium'
                                ? 'bg-[#151D29] text-[#60A5FA]'
                                : 'bg-[#1F1F1F] text-[#CCCCCC]'
                            }`}
                          >
                            {vm.segment}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono-tech text-[#777777]">
                          Years: {vm.years.join(', ')} · Prefix: {vm.defaultRegPrefix}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteVehicle(vm.model, vm.brand)}
                        className="p-1.5 text-[#555555] hover:text-[#FF4444] cursor-pointer"
                        title="Delete vehicle model"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 2: SPARE PARTS */}
          {/* ======================================================== */}
          {activeTab === 'parts' && (
            <div className="space-y-6">
              {/* Form: Add New Spare Part */}
              <form
                onSubmit={handleAddPart}
                className="p-4 sm:p-5 bg-[#111111] border border-[#262626] space-y-4"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[#1E1E1E]">
                  <strong className="text-xs uppercase font-mono-tech text-[#FF7A00] flex items-center gap-1.5">
                    <Plus size={14} /> Add OEM Spare Part & Pricing By Segment
                  </strong>
                  <span className="text-[10px] font-mono-tech text-[#666666]">
                    Prices automatically calibrate to chosen vehicle
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Part Name
                    </label>
                    <input
                      required
                      type="text"
                      value={newPartName}
                      onChange={(e) => setNewPartName(e.target.value)}
                      placeholder="e.g. Front Ventilated Brake Rotors (Pair)"
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#FF7A00]"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Category
                    </label>
                    <select
                      value={newPartCategory}
                      onChange={(e) => setNewPartCategory(e.target.value as CatalogPart['category'])}
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#FF7A00]"
                    >
                      <option value="Braking">Braking</option>
                      <option value="Filters">Filters</option>
                      <option value="Fluids & Lubricants">Fluids & Lubricants</option>
                      <option value="Engine & Cooling">Engine & Cooling</option>
                      <option value="Electrical">Electrical</option>
                      <option value="Wipers & Exterior">Wipers & Exterior</option>
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      OEM Part Code Pattern
                    </label>
                    <input
                      type="text"
                      value={newPartNumber}
                      onChange={(e) => setNewPartNumber(e.target.value)}
                      placeholder="e.g. BRK-ROTOR-SPEC"
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#FF7A00]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-mono-tech text-[#888888]">
                    Description & Technical Specifications
                  </label>
                  <input
                    type="text"
                    value={newPartDesc}
                    onChange={(e) => setNewPartDesc(e.target.value)}
                    placeholder="e.g. High-carbon vented metallurgy with anti-rust coating and balanced runout."
                    className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 text-xs outline-none focus:border-[#FF7A00]"
                  />
                </div>

                {/* Pricing by Vehicle Segment */}
                <div className="pt-2">
                  <span className="block text-[11px] font-mono-tech text-[#A3E635] uppercase mb-2">
                    Segment Pricing (INR ₹)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block text-[10px] text-[#888888] font-mono-tech">
                        Compact Standard ₹
                      </label>
                      <input
                        type="number"
                        value={partPriceCompact}
                        onChange={(e) => setPartPriceCompact(Number(e.target.value))}
                        className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 font-mono-tech text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#888888] font-mono-tech">
                        Midsize Premium ₹
                      </label>
                      <input
                        type="number"
                        value={partPriceMidsize}
                        onChange={(e) => setPartPriceMidsize(Number(e.target.value))}
                        className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 font-mono-tech text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#888888] font-mono-tech">
                        Rugged SUV ₹
                      </label>
                      <input
                        type="number"
                        value={partPriceSUV}
                        onChange={(e) => setPartPriceSUV(Number(e.target.value))}
                        className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 font-mono-tech text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#888888] font-mono-tech">
                        Luxury European ₹
                      </label>
                      <input
                        type="number"
                        value={partPriceLuxury}
                        onChange={(e) => setPartPriceLuxury(Number(e.target.value))}
                        className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 font-mono-tech text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-bold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    + Save Spare Part to Matrix
                  </button>
                </div>
              </form>

              {/* Parts Table */}
              <div className="border border-[#222222] bg-[#0E0E0E] overflow-hidden">
                <div className="p-3 bg-[#141414] border-b border-[#222222] flex items-center justify-between text-xs font-mono-tech">
                  <span className="text-[#CCCCCC] uppercase">Active Spare Parts</span>
                  <span className="text-[#888888]">{filteredParts.length} Parts registered</span>
                </div>

                <div className="divide-y divide-[#1A1A1A] max-h-80 overflow-y-auto">
                  {filteredParts.map((part) => (
                    <div
                      key={part.id}
                      className="p-3 flex items-start justify-between gap-3 hover:bg-[#121212] transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <strong className="text-white text-xs font-medium">{part.name}</strong>
                          <span className="text-[10px] font-mono-tech text-[#FF7A00]">
                            [{part.category}]
                          </span>
                          <span className="text-[10px] font-mono-tech text-[#666666]">
                            OEM {part.partNumberPattern}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#888888] leading-tight">{part.description}</p>
                        <div className="flex flex-wrap gap-2 text-[10px] font-mono-tech pt-1">
                          <span className="text-[#AAAAAA]">
                            Compact: {formatINR(part.pricesBySegment['Compact Standard'])}
                          </span>
                          <span className="text-[#60A5FA]">
                            Midsize: {formatINR(part.pricesBySegment['Midsize Premium'])}
                          </span>
                          <span className="text-[#A3E635]">
                            SUV: {formatINR(part.pricesBySegment['Rugged SUV'])}
                          </span>
                          <span className="text-[#FF9E00]">
                            Luxury: {formatINR(part.pricesBySegment['Luxury European'])}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeletePart(part.id)}
                        className="p-1.5 text-[#555555] hover:text-[#FF4444] cursor-pointer shrink-0"
                        title="Delete part"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 3: TECHNICAL SERVICES */}
          {/* ======================================================== */}
          {activeTab === 'services' && (
            <div className="space-y-6">
              {/* Form: Add New Service */}
              <form
                onSubmit={handleAddService}
                className="p-4 sm:p-5 bg-[#111111] border border-[#262626] space-y-4"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[#1E1E1E]">
                  <strong className="text-xs uppercase font-mono-tech text-[#A3E635] flex items-center gap-1.5">
                    <Plus size={14} /> Add Technical Service & Labor Pricing
                  </strong>
                  <span className="text-[10px] font-mono-tech text-[#666666]">
                    Configures labor hours & segment pricing
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Service Name
                    </label>
                    <input
                      required
                      type="text"
                      value={newServiceName}
                      onChange={(e) => setNewServiceName(e.target.value)}
                      placeholder="e.g. Throttle Body & Intake Decarbonization"
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#A3E635]"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Category
                    </label>
                    <select
                      value={newServiceCategory}
                      onChange={(e) =>
                        setNewServiceCategory(e.target.value as CatalogService['category'])
                      }
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#A3E635]"
                    >
                      <option value="Scheduled Maintenance">Scheduled Maintenance</option>
                      <option value="Diagnostic & Inspection">Diagnostic & Inspection</option>
                      <option value="Braking & Suspension">Braking & Suspension</option>
                      <option value="Detailing & Wash">Detailing & Wash</option>
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Labor Duration (Hours)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={newLaborHours}
                      onChange={(e) => setNewLaborHours(Number(e.target.value))}
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none font-mono-tech"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-mono-tech text-[#888888]">
                    Description & Technician Scope
                  </label>
                  <input
                    type="text"
                    value={newServiceDesc}
                    onChange={(e) => setNewServiceDesc(e.target.value)}
                    placeholder="e.g. Ultrasonic valve and intake manifold cleaning with air-fuel adaptation reset."
                    className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 text-xs outline-none focus:border-[#A3E635]"
                  />
                </div>

                {/* Service Pricing by Segment */}
                <div className="pt-2">
                  <span className="block text-[11px] font-mono-tech text-[#A3E635] uppercase mb-2">
                    Labor Price By Segment (INR ₹)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block text-[10px] text-[#888888] font-mono-tech">
                        Compact Standard ₹
                      </label>
                      <input
                        type="number"
                        value={servPriceCompact}
                        onChange={(e) => setServPriceCompact(Number(e.target.value))}
                        className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 font-mono-tech text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#888888] font-mono-tech">
                        Midsize Premium ₹
                      </label>
                      <input
                        type="number"
                        value={servPriceMidsize}
                        onChange={(e) => setServPriceMidsize(Number(e.target.value))}
                        className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 font-mono-tech text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#888888] font-mono-tech">
                        Rugged SUV ₹
                      </label>
                      <input
                        type="number"
                        value={servPriceSUV}
                        onChange={(e) => setServPriceSUV(Number(e.target.value))}
                        className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 font-mono-tech text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#888888] font-mono-tech">
                        Luxury European ₹
                      </label>
                      <input
                        type="number"
                        value={servPriceLuxury}
                        onChange={(e) => setServPriceLuxury(Number(e.target.value))}
                        className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 font-mono-tech text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#A3E635] hover:bg-[#8CD323] text-black font-bold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    + Save Service to Catalog
                  </button>
                </div>
              </form>

              {/* Services Table */}
              <div className="border border-[#222222] bg-[#0E0E0E] overflow-hidden">
                <div className="p-3 bg-[#141414] border-b border-[#222222] flex items-center justify-between text-xs font-mono-tech">
                  <span className="text-[#CCCCCC] uppercase">Active Labor Services</span>
                  <span className="text-[#888888]">{filteredServices.length} Services registered</span>
                </div>

                <div className="divide-y divide-[#1A1A1A] max-h-80 overflow-y-auto">
                  {filteredServices.map((serv) => (
                    <div
                      key={serv.id}
                      className="p-3 flex items-start justify-between gap-3 hover:bg-[#121212] transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <strong className="text-white text-xs font-medium">{serv.name}</strong>
                          <span className="text-[10px] font-mono-tech text-[#A3E635]">
                            [{serv.category}]
                          </span>
                          <span className="text-[10px] font-mono-tech text-[#666666]">
                            {serv.laborHours}h labor
                          </span>
                        </div>
                        <p className="text-[11px] text-[#888888] leading-tight">{serv.description}</p>
                        <div className="flex flex-wrap gap-2 text-[10px] font-mono-tech pt-1">
                          <span className="text-[#AAAAAA]">
                            Compact: {formatINR(serv.pricesBySegment['Compact Standard'])}
                          </span>
                          <span className="text-[#60A5FA]">
                            Midsize: {formatINR(serv.pricesBySegment['Midsize Premium'])}
                          </span>
                          <span className="text-[#A3E635]">
                            SUV: {formatINR(serv.pricesBySegment['Rugged SUV'])}
                          </span>
                          <span className="text-[#FF9E00]">
                            Luxury: {formatINR(serv.pricesBySegment['Luxury European'])}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteService(serv.id)}
                        className="p-1.5 text-[#555555] hover:text-[#FF4444] cursor-pointer shrink-0"
                        title="Delete service"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 4: CODE STRUCTURE & DEVELOPER GUIDE */}
          {/* ======================================================== */}
          {activeTab === 'code-guide' && (
            <div className="space-y-5 text-xs text-[#CCCCCC] bg-[#101010] p-5 border border-[#222222]">
              <div className="flex items-center justify-between pb-3 border-b border-[#222222]">
                <div>
                  <h3 className="font-display text-lg font-bold text-white uppercase">
                    Codebase Integration: src/data/vehicleCatalog.ts
                  </h3>
                  <p className="text-xs text-[#888888]">
                    How the TypeScript data model works and how to add entries permanently to git.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={copyCodeToClipboard}
                  className="px-3 py-1.5 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-mono-tech text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedCode ? 'Copied Snippet!' : 'Copy Example Code'}</span>
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <strong className="text-white block font-mono-tech text-xs uppercase mb-1">
                    1. Architecture Overview
                  </strong>
                  <p className="text-[#999999] leading-relaxed">
                    Vehicles are classified into 4 engineering segments:
                    <br />
                    <span className="font-mono-tech text-[#A3E635]">• Compact Standard</span> (Swift, Baleno, Nexon, Venue)
                    <br />
                    <span className="font-mono-tech text-[#60A5FA]">• Midsize Premium</span> (Creta, Seltos, City, Virtus)
                    <br />
                    <span className="font-mono-tech text-[#A3E635]">• Rugged SUV</span> (Thar, Scorpio-N, XUV700, Fortuner, Safari)
                    <br />
                    <span className="font-mono-tech text-[#FF9E00]">• Luxury European</span> (BMW 3/5 Series, Mercedes C/E-Class, Audi A4/Q5)
                  </p>
                </div>

                <div>
                  <strong className="text-white block font-mono-tech text-xs uppercase mb-1">
                    2. Adding a Vehicle Model in Code
                  </strong>
                  <pre className="p-3 bg-[#080808] border border-[#222222] text-[11px] font-mono-tech text-[#A3E635] overflow-x-auto">
{`// Inside src/data/vehicleCatalog.ts -> VEHICLE_MODELS array:
{
  brand: 'Kia',
  model: 'Seltos',
  years: [2020, 2021, 2022, 2023, 2024],
  segment: 'Midsize Premium',
  defaultRegPrefix: 'KA 01 KS',
},`}
                  </pre>
                </div>

                <div>
                  <strong className="text-white block font-mono-tech text-xs uppercase mb-1">
                    3. Adding a Spare Part with Segment Pricing
                  </strong>
                  <pre className="p-3 bg-[#080808] border border-[#222222] text-[11px] font-mono-tech text-[#FF7A00] overflow-x-auto">
{`// Inside src/data/vehicleCatalog.ts -> CATALOG_PARTS array:
{
  id: 'part-spark-plugs',
  name: 'Laser Iridium Spark Plug Set (Pack of 4)',
  category: 'Engine & Cooling',
  partNumberPattern: 'IGN-PLUG-IRID',
  description: 'Fine-wire laser-welded iridium electrode providing optimal flame kernel.',
  pricesBySegment: {
    'Compact Standard': 1800,
    'Midsize Premium': 3200,
    'Rugged SUV': 3800,
    'Luxury European': 6400,
  },
},`}
                  </pre>
                </div>

                <div>
                  <strong className="text-white block font-mono-tech text-xs uppercase mb-1">
                    4. Adding a Technical Service
                  </strong>
                  <pre className="p-3 bg-[#080808] border border-[#222222] text-[11px] font-mono-tech text-[#CCCCCC] overflow-x-auto">
{`// Inside src/data/vehicleCatalog.ts -> CATALOG_SERVICES array:
{
  id: 'serv-radiator-flush',
  name: 'Closed-Loop Radiator Coolant Flush & Air Bleeding',
  category: 'Engine & Cooling',
  laborHours: 1.0,
  description: 'Vacuum filling and evacuation preventing airlocks in heater matrix.',
  pricesBySegment: {
    'Compact Standard': 1600,
    'Midsize Premium': 2400,
    'Rugged SUV': 2900,
    'Luxury European': 4200,
  },
},`}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* MODAL FOOTER */}
        <div className="pt-3 border-t border-[#222222] flex items-center justify-between shrink-0">
          <span className="font-mono-tech text-[10px] text-[#666666]">
            All changes persist in browser storage and apply across customer bookings & agent job sheets.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-bold text-xs uppercase tracking-wider cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
