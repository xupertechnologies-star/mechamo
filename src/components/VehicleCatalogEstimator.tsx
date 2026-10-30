import React, { useState, useMemo } from 'react';
import {
  Bike,
  Car,
  Check,
  ChevronDown,
  Layers,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Wrench,
  X,
  CheckCircle2,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CATALOG_PARTS,
  CATALOG_SERVICES,
  PRELOADED_PACKAGES,
  VEHICLE_MODELS,
  VehicleModel,
  VehicleType,
  CatalogPart,
  CatalogService,
  formatINR,
  getPartPriceForVehicle,
  getServicePriceForVehicle,
  parseVehicleInfo,
  buildPackageCostItems,
  getStoredVehicleModels,
  getStoredCatalogParts,
  getStoredCatalogServices,
} from '../data/vehicleCatalog';
import { CostItem } from '../data/seedData';
import { CatalogManagerModal } from './CatalogManagerModal';

interface VehicleCatalogEstimatorProps {
  initialVehicle?: string;
  onSelectEstimateItems?: (
    items: CostItem[],
    vehicleFormatted: string,
    packageSelected?: string
  ) => void;
  mode?: 'customer-embedded' | 'agent-modal';
  canManageCatalog?: boolean;
  onCloseModal?: () => void;
}

export function VehicleCatalogEstimator({
  initialVehicle = '2021 Hyundai Creta · KA 01 MJ 2846',
  onSelectEstimateItems,
  mode = 'customer-embedded',
  canManageCatalog = mode === 'agent-modal',
  onCloseModal,
}: VehicleCatalogEstimatorProps) {
  // Dynamic catalogs loaded from storage or defaults
  const [vehicleModelsList, setVehicleModelsList] = useState<VehicleModel[]>(getStoredVehicleModels());
  const [catalogPartsList, setCatalogPartsList] = useState<CatalogPart[]>(getStoredCatalogParts());
  const [catalogServicesList, setCatalogServicesList] = useState<CatalogService[]>(getStoredCatalogServices());
  const [catalogManagerOpen, setCatalogManagerOpen] = useState(false);

  // Reload catalogs when modified in CatalogManagerModal
  const handleCatalogUpdated = () => {
    setVehicleModelsList(getStoredVehicleModels());
    setCatalogPartsList(getStoredCatalogParts());
    setCatalogServicesList(getStoredCatalogServices());
  };

  // Parse initial vehicle
  const parsedInit = useMemo(() => parseVehicleInfo(initialVehicle), [initialVehicle]);

  // Vehicle selector state
  const [selectedVehicleType, setSelectedVehicleType] = useState<VehicleType>(
    parsedInit.vehicleType || '4-Wheeler'
  );
  const [selectedBrand, setSelectedBrand] = useState<string>(parsedInit.brand);
  const [selectedModel, setSelectedModel] = useState<string>(parsedInit.model);
  const [selectedYear, setSelectedYear] = useState<number>(parsedInit.year);
  const [regNumber, setRegNumber] = useState<string>(parsedInit.registration || 'KA 01 MJ 2846');

  // Filter models for chosen category and brand
  const filteredModelsByCategory = useMemo(() => {
    return vehicleModelsList.filter((vm) => (vm.vehicleType || '4-Wheeler') === selectedVehicleType);
  }, [vehicleModelsList, selectedVehicleType]);

  const availableBrands = useMemo(() => {
    return Array.from(new Set(filteredModelsByCategory.map((vm) => vm.brand)));
  }, [filteredModelsByCategory]);

  const availableModels = useMemo(() => {
    return filteredModelsByCategory.filter((vm) => vm.brand === selectedBrand);
  }, [filteredModelsByCategory, selectedBrand]);

  // Current active vehicle model definition
  const currentModelDef: VehicleModel = useMemo(() => {
    return (
      availableModels.find((m) => m.model === selectedModel) ||
      availableModels[0] ||
      filteredModelsByCategory[0] ||
      vehicleModelsList[0] ||
      VEHICLE_MODELS[0]
    );
  }, [availableModels, selectedModel, filteredModelsByCategory, vehicleModelsList]);

  // Available years for chosen model
  const availableYears = currentModelDef.years;

  const segment = currentModelDef.segment;

  // Formatted vehicle string
  const currentVehicleString = `${selectedYear} ${selectedBrand} ${currentModelDef.model} · ${regNumber.trim() || currentModelDef.defaultRegPrefix + ' 1001'}`;

  // Tab view inside catalog: 'packages' or 'custom-items'
  const [catalogTab, setCatalogTab] = useState<'packages' | 'custom'>('packages');
  const [selectedPackageId, setSelectedPackageId] = useState<string>(
    parsedInit.vehicleType === '2-Wheeler' ? 'pkg-bike-annual' : 'pkg-annual-service'
  );

  // Selected individual parts and services
  const [selectedPartIds, setSelectedPartIds] = useState<string[]>([
    'part-oil-full-synth',
    'part-oil-filter',
    'part-cabin-filter',
  ]);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([
    'serv-periodic-doorstep',
    'serv-obd-telemetry',
  ]);

  // Search query within parts
  const [itemSearch, setItemSearch] = useState<string>('');
  const [itemCategoryFilter, setItemCategoryFilter] = useState<string>('All');

  // When vehicle type changes (2-Wheeler vs 4-Wheeler)
  const handleVehicleTypeChange = (type: VehicleType) => {
    setSelectedVehicleType(type);
    const modelsInType = vehicleModelsList.filter((vm) => (vm.vehicleType || '4-Wheeler') === type);
    if (modelsInType.length > 0) {
      const defaultModel =
        type === '2-Wheeler'
          ? modelsInType.find((m) => m.brand === 'Royal Enfield') || modelsInType[0]
          : modelsInType.find((m) => m.brand === 'Hyundai') || modelsInType[0];
      setSelectedBrand(defaultModel.brand);
      setSelectedModel(defaultModel.model);
      setSelectedYear(defaultModel.years[0] || 2022);
      setRegNumber(defaultModel.defaultRegPrefix + ' 1001');
    }
    if (type === '2-Wheeler') {
      setSelectedPackageId('pkg-bike-annual');
    } else {
      setSelectedPackageId('pkg-annual-service');
    }
  };

  // When brand changes, set first available model
  const handleBrandChange = (brand: string) => {
    setSelectedBrand(brand);
    const newModels = filteredModelsByCategory.filter((vm) => vm.brand === brand);
    if (newModels.length > 0) {
      setSelectedModel(newModels[0].model);
      if (!newModels[0].years.includes(selectedYear)) {
        setSelectedYear(newModels[0].years[0]);
      }
    }
  };

  // Quick switch vehicle presets
  const handleQuickPreset = (presetString: string) => {
    const p = parseVehicleInfo(presetString);
    setSelectedVehicleType(p.vehicleType);
    setSelectedBrand(p.brand);
    setSelectedModel(p.model);
    setSelectedYear(p.year);
    setRegNumber(p.registration);
    if (p.vehicleType === '2-Wheeler') {
      setSelectedPackageId('pkg-bike-annual');
    } else {
      setSelectedPackageId('pkg-annual-service');
    }
  };

  // Calculate items for selected package
  const packageItems = useMemo(() => {
    return buildPackageCostItems(selectedPackageId, segment, `${selectedBrand} ${selectedModel}`);
  }, [selectedPackageId, segment, selectedBrand, selectedModel]);

  // Calculate custom items
  const customItems: CostItem[] = useMemo(() => {
    const items: CostItem[] = [];

    selectedServiceIds.forEach((sId, sIdx) => {
      const s = catalogServicesList.find((serv) => serv.id === sId);
      if (s) {
        items.push({
          id: `ci-s-${s.id}-${sIdx}`,
          label: `${s.name} (${selectedBrand} ${currentModelDef.model})`,
          amount: getServicePriceForVehicle(s.id, segment),
          kind: 'Service',
        });
      }
    });

    selectedPartIds.forEach((pId, pIdx) => {
      const p = catalogPartsList.find((part) => part.id === pId);
      if (p) {
        items.push({
          id: `ci-p-${p.id}-${pIdx}`,
          label: `${p.name} [OEM ${p.partNumberPattern}]`,
          amount: getPartPriceForVehicle(p.id, segment),
          kind: 'Parts',
        });
      }
    });

    return items;
  }, [selectedServiceIds, selectedPartIds, segment, selectedBrand, currentModelDef.model, catalogServicesList, catalogPartsList]);

  // Active items based on tab
  const activeItems = catalogTab === 'packages' ? packageItems : customItems;

  const partsTotal = activeItems
    .filter((i) => i.kind === 'Parts')
    .reduce((sum, i) => sum + i.amount, 0);

  const servicesTotal = activeItems
    .filter((i) => i.kind === 'Service')
    .reduce((sum, i) => sum + i.amount, 0);

  const grandTotal = partsTotal + servicesTotal;

  // Toggle custom part
  const togglePart = (partId: string) => {
    setSelectedPartIds((prev) =>
      prev.includes(partId) ? prev.filter((id) => id !== partId) : [...prev, partId]
    );
  };

  // Toggle custom service
  const toggleService = (serviceId: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [...prev, serviceId]
    );
  };

  const handleApply = () => {
    if (onSelectEstimateItems) {
      const uniqueItems: CostItem[] = activeItems.map((item, index) => ({
        ...item,
        id: `est-${item.kind.toLowerCase()}-${Date.now()}-${index}-${Math.random().toString(36).substring(2, 6)}`,
      }));
      onSelectEstimateItems(
        uniqueItems,
        currentVehicleString,
        catalogTab === 'packages'
          ? PRELOADED_PACKAGES.find((p) => p.id === selectedPackageId)?.name
          : undefined
      );
    }
    if (onCloseModal) {
      onCloseModal();
    }
  };

  // Filtered parts for custom tab
  const filteredParts = catalogPartsList.filter((part) => {
    const matchesSearch =
      !itemSearch ||
      part.name.toLowerCase().includes(itemSearch.toLowerCase()) ||
      part.description.toLowerCase().includes(itemSearch.toLowerCase()) ||
      part.category.toLowerCase().includes(itemSearch.toLowerCase());

    const matchesCat = itemCategoryFilter === 'All' || part.category === itemCategoryFilter;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="vehicle-catalog-estimator space-y-6">
      {/* HEADER BAR & VEHICLE SELECTOR */}
      <div className="border border-[#262626] bg-[#111111] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#222222]">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#FF7A00]" />
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#FF7A00]">
                VEHICLE-CALIBRATED PRICING MATRIX
              </span>
            </div>
            <h3 className="font-display text-xl sm:text-2xl font-bold uppercase text-white mt-1">
              Select Vehicle Model & Year
            </h3>
            <p className="text-xs text-[#888888] mt-0.5">
              Spare parts and labor costs automatically calibrate to exact OEM engineering specs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-2.5 py-1 text-[10px] font-mono-tech font-bold uppercase tracking-wider border ${
                segment === 'Luxury European'
                  ? 'bg-[#291B0F] border-[#663A16] text-[#FF9E00]'
                  : segment === 'Rugged SUV'
                  ? 'bg-[#192211] border-[#374E20] text-[#A3E635]'
                  : segment === 'Midsize Premium'
                  ? 'bg-[#151D29] border-[#253A5A] text-[#60A5FA]'
                  : 'bg-[#1A1A1A] border-[#333333] text-[#CCCCCC]'
              }`}
            >
              {segment} Segment
            </span>

            {canManageCatalog ? (
              <button
                type="button"
                onClick={() => setCatalogManagerOpen(true)}
                className="px-2.5 py-1 bg-[#161616] hover:bg-[#202020] border border-[#333333] hover:border-[#A3E635] text-[#A3E635] text-[10px] font-mono-tech uppercase font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Manage brand catalog, models, parts and rates (Agent only)"
              >
                <SlidersHorizontal size={11} />
                <span>+ Add / Manage Brands & Parts</span>
              </button>
            ) : (
              <span
                className="px-2.5 py-1 bg-[#121212] border border-[#262626] text-[#888888] text-[10px] font-mono-tech uppercase flex items-center gap-1.5"
                title="Pre-loaded catalog rates are verified and maintained by Mechamo Field Agents"
              >
                <ShieldCheck size={11} className="text-[#FF7A00]" />
                <span>OEM Verified · Agent Managed</span>
              </span>
            )}
          </div>
        </div>

        {/* 3-Column Cascading Selectors: Brand -> Model -> Year */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
          {/* Brand */}
          <div className="sm:col-span-4">
            <label className="block text-[11px] font-mono-tech uppercase text-[#888888] mb-1.5">
              1. Brand
            </label>
            <select
              value={selectedBrand}
              onChange={(e) => handleBrandChange(e.target.value)}
              className="w-full bg-[#0C0C0C] border border-[#2A2A2A] focus:border-[#FF7A00] text-xs text-white px-3 py-2.5 outline-none font-medium cursor-pointer"
            >
              {Array.from(new Set(vehicleModelsList.map((m) => m.brand))).map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
            </select>
          </div>

          {/* Model */}
          <div className="sm:col-span-5">
            <label className="block text-[11px] font-mono-tech uppercase text-[#888888] mb-1.5">
              2. Vehicle Model
            </label>
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="w-full bg-[#0C0C0C] border border-[#2A2A2A] focus:border-[#FF7A00] text-xs text-white px-3 py-2.5 outline-none font-medium cursor-pointer"
            >
              {availableModels.map((m) => (
                <option key={m.model} value={m.model}>
                  {m.model}
                </option>
              ))}
            </select>
          </div>

          {/* Year */}
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-mono-tech uppercase text-[#888888] mb-1.5">
              3. Model Year
            </label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
              className="w-full bg-[#0C0C0C] border border-[#2A2A2A] focus:border-[#FF7A00] text-xs text-white px-3 py-2.5 outline-none font-medium cursor-pointer"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick Popular Model Presets */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
          <span className="font-mono-tech text-[10px] text-[#777777] uppercase mr-1">
            Quick Presets:
          </span>
          {[
            '2021 Hyundai Creta · KA 01 MJ 2846',
            '2022 BMW 330Li · KA 04 NB 9011',
            '2023 VW Virtus GT · KA 03 MP 4410',
            '2020 Mercedes C220d · KA 51 MF 7700',
            '2022 Honda City · KA 04 MH 2290',
            '2023 Tata Nexon EV · KA 01 TN 8431',
          ].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => handleQuickPreset(preset)}
              className="px-2.5 py-1 text-[11px] bg-[#161616] hover:bg-[#202020] border border-[#262626] hover:border-[#FF7A00] text-[#AAAAAA] hover:text-white font-mono-tech transition-colors cursor-pointer"
            >
              {preset.split('·')[0].trim()}
            </button>
          ))}
        </div>
      </div>

      {/* CATALOG ESTIMATION MODE SWITCHER: PRELOADED PACKAGES vs CUSTOM PARTS */}
      <div className="border border-[#262626] bg-[#101010] p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex border border-[#2A2A2A] bg-[#0A0A0A] p-0.5">
            <button
              type="button"
              onClick={() => setCatalogTab('packages')}
              className={`px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-2 ${
                catalogTab === 'packages'
                  ? 'bg-[#FF7A00] text-black'
                  : 'text-[#888888] hover:text-white'
              }`}
            >
              <Package size={14} />
              <span>Pre-Loaded Service Packages</span>
            </button>
            <button
              type="button"
              onClick={() => setCatalogTab('custom')}
              className={`px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-2 ${
                catalogTab === 'custom'
                  ? 'bg-[#FF7A00] text-black'
                  : 'text-[#888888] hover:text-white'
              }`}
            >
              <SlidersHorizontal size={14} />
              <span>Custom Spare Parts & Services</span>
            </button>
          </div>

          <div className="text-right">
            <span className="font-mono-tech text-[10px] text-[#777777] uppercase block">
              Calculated Vehicle Estimate
            </span>
            <strong className="font-display text-2xl font-bold text-[#A3E635] tabular-nums">
              {formatINR(grandTotal)}
            </strong>
          </div>
        </div>

        {/* TAB 1: PRELOADED PACKAGES */}
        {catalogTab === 'packages' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PRELOADED_PACKAGES.map((pkg) => {
              const isSelected = selectedPackageId === pkg.id;
              const items = buildPackageCostItems(pkg.id, segment, `${selectedBrand} ${selectedModel}`);
              const pkgTotal = items.reduce((sum, i) => sum + i.amount, 0);

              return (
                <div
                  key={pkg.id}
                  onClick={() => setSelectedPackageId(pkg.id)}
                  className={`p-4 border transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'border-[#FF7A00] bg-[#1F170A] shadow-md'
                      : 'border-[#262626] bg-[#0D0D0D] hover:border-[#3A3A3A]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="px-2 py-0.5 bg-[#141414] border border-[#2B2B2B] text-[10px] font-mono-tech text-[#FF7A00] uppercase font-semibold">
                        {pkg.serviceType}
                      </span>
                      <strong className="font-display text-xl font-bold text-white tabular-nums">
                        {formatINR(pkgTotal)}
                      </strong>
                    </div>

                    <h4 className="font-display text-lg font-bold text-white uppercase tracking-wide">
                      {pkg.name}
                    </h4>
                    <p className="text-xs text-[#999999] leading-relaxed">{pkg.description}</p>
                  </div>

                  {/* Included line items preview */}
                  <div className="mt-4 pt-3 border-t border-[#262626] space-y-1">
                    <span className="text-[10px] font-mono-tech text-[#777777] uppercase block mb-1">
                      Included for {selectedBrand} {selectedModel}:
                    </span>
                    {items.map((item, itemIdx) => (
                      <div
                        key={`${item.id || 'pkg-item'}-${itemIdx}`}
                        className="flex items-center justify-between text-[11px] font-mono-tech text-[#CCCCCC]"
                      >
                        <span className="truncate max-w-[240px]">
                          • {item.label.split('(')[0].trim()}
                        </span>
                        <span className="text-white shrink-0">{formatINR(item.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 2: CUSTOM SPARE PARTS & SERVICES SELECTOR */}
        {catalogTab === 'custom' && (
          <div className="space-y-6">
            {/* Search and Category Filter */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pb-3 border-b border-[#222222]">
              <div className="relative w-full sm:max-w-xs">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#777777]" />
                <input
                  type="text"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder="Filter parts or services..."
                  className="w-full bg-[#0C0C0C] border border-[#262626] text-xs text-white pl-9 pr-3 py-2 outline-none focus:border-[#FF7A00]"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
                {['All', 'Braking', 'Filters', 'Fluids & Lubricants', 'Engine & Cooling'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setItemCategoryFilter(cat)}
                    className={`px-2.5 py-1 text-[11px] font-mono-tech uppercase cursor-pointer whitespace-nowrap ${
                      itemCategoryFilter === cat
                        ? 'bg-[#FF7A00] text-black font-bold'
                        : 'bg-[#141414] border border-[#262626] text-[#888888] hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Services Section */}
            <div className="space-y-3">
              <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[#A3E635] block">
                LABOR & TECHNICAL SERVICES ({selectedBrand} {selectedModel})
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {catalogServicesList.map((serv) => {
                  const isChecked = selectedServiceIds.includes(serv.id);
                  const price = getServicePriceForVehicle(serv.id, segment);

                  return (
                    <label
                      key={serv.id}
                      className={`p-3 border flex items-start gap-3 cursor-pointer transition-colors ${
                        isChecked
                          ? 'border-[#A3E635] bg-[#162112]'
                          : 'border-[#262626] bg-[#0C0C0C] hover:border-[#383838]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleService(serv.id)}
                        className="mt-1 accent-[#A3E635]"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-xs text-white font-medium truncate">
                            {serv.name}
                          </strong>
                          <span className="font-mono-tech text-xs text-[#A3E635] font-bold">
                            {formatINR(price)}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#888888] mt-0.5 leading-snug">
                          {serv.description}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Spare Parts Section */}
            <div className="space-y-3 pt-3 border-t border-[#222222]">
              <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[#FF7A00] block">
                OEM SPARE PARTS & REPLACEMENTS ({selectedBrand} {selectedModel})
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredParts.map((part) => {
                  const isChecked = selectedPartIds.includes(part.id);
                  const price = getPartPriceForVehicle(part.id, segment);

                  return (
                    <label
                      key={part.id}
                      className={`p-3 border flex items-start gap-3 cursor-pointer transition-colors ${
                        isChecked
                          ? 'border-[#FF7A00] bg-[#24160A]'
                          : 'border-[#262626] bg-[#0C0C0C] hover:border-[#383838]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => togglePart(part.id)}
                        className="mt-1 accent-[#FF7A00]"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-xs text-white font-medium truncate">
                            {part.name}
                          </strong>
                          <span className="font-mono-tech text-xs text-[#FF7A00] font-bold">
                            {formatINR(price)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="font-mono-tech text-[10px] text-[#777777]">
                            [{part.category}]
                          </span>
                          <span className="font-mono-tech text-[10px] text-[#555555]">
                            OEM {part.partNumberPattern}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#888888] mt-1 leading-snug">
                          {part.description}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ACTIVE ESTIMATE SUMMARY STRIP & APPLY BUTTON */}
        <div className="pt-4 border-t border-[#222222] flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0A0A0A] p-4 border border-[#222222]">
          <div className="space-y-1">
            <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#888888] block">
              ESTIMATE DETAILS · {activeItems.length} ITEMS SELECTED
            </span>
            <div className="flex items-center gap-4 text-xs font-mono-tech">
              <span>
                Parts: <strong className="text-[#FF7A00]">{formatINR(partsTotal)}</strong>
              </span>
              <span aria-hidden="true" className="text-[#444444]">·</span>
              <span>
                Labor & Services: <strong className="text-[#A3E635]">{formatINR(servicesTotal)}</strong>
              </span>
              <span aria-hidden="true" className="text-[#444444]">·</span>
              <span>
                Total:{' '}
                <strong className="text-white text-sm font-display font-bold">
                  {formatINR(grandTotal)}
                </strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onCloseModal && (
              <button
                type="button"
                onClick={onCloseModal}
                className="px-4 py-2.5 border border-[#444444] hover:border-white text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Cancel
              </button>
            )}

            <button
              type="button"
              onClick={handleApply}
              className="px-6 py-2.5 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-bold text-xs uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Check size={14} />
              <span>
                {mode === 'agent-modal'
                  ? `Add ${activeItems.length} Items to Estimate (${formatINR(grandTotal)})`
                  : `Apply Vehicle Estimate (${formatINR(grandTotal)})`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* CATALOG & PRICING MANAGER MODAL (AGENT ONLY) */}
      {canManageCatalog && (
        <CatalogManagerModal
          isOpen={catalogManagerOpen}
          onClose={() => setCatalogManagerOpen(false)}
          onCatalogUpdated={handleCatalogUpdated}
        />
      )}
    </div>
  );
}
