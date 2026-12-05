import React, { useState, useMemo } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Boxes,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  CreditCard,
  Download,
  ExternalLink,
  Filter,
  Layers,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Truck,
  User,
  Wrench,
  Car,
  Bike,
  GitBranch,
  ChevronRight,
  X,
} from 'lucide-react';
import {
  CustomerProfile,
  formatINR,
  PartDeliveryOrder,
  PartOrderItem,
} from '../data/seedData';
import {
  CatalogPart,
  CatalogService,
  getStoredCatalogParts,
  getStoredCatalogServices,
  getStoredVehicleModels,
  VehicleSegment,
  VehicleType,
  parseVehicleInfo,
  generatePartModelNumber,
  getPartPriceForPath,
  getServicePriceForPath,
} from '../data/vehicleCatalog';
import {
  RegistrationCardScanner,
  ExtractedRCDetails,
  matchExtractedToCatalog,
} from './RegistrationCardScanner';

interface CustomerPartsStoreProps {
  currentCustomer?: CustomerProfile | null;
  orders: PartDeliveryOrder[];
  onCreateOrder: (order: Omit<PartDeliveryOrder, 'id' | 'orderDate' | 'trackingNumber'>) => Promise<PartDeliveryOrder>;
  onOpenCustomerAuth?: () => void;
  onBackToBooking?: () => void;
}

export function CustomerPartsStore({
  currentCustomer,
  orders,
  onCreateOrder,
  onOpenCustomerAuth,
  onBackToBooking,
}: CustomerPartsStoreProps) {
  const [activeSubTab, setActiveSubTab] = useState<'catalogue' | 'tracker'>('catalogue');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [pathItemKind, setPathItemKind] = useState<'parts' | 'services'>('parts');
  const [selectedOrderId, setSelectedOrderId] = useState<string>(() => orders[0]?.id || '');

  // Load catalogs
  const catalogParts = useMemo(() => getStoredCatalogParts(), []);
  const catalogServices = useMemo(() => getStoredCatalogServices(), []);
  const vehicleModels = useMemo(() => getStoredVehicleModels(), []);

  // 5-LEVEL VEHICLE PATH STATE:
  // [2-Wheeler / 4-Wheeler] ➔ [Brand] ➔ [Model] ➔ [Year of Manufacture] ➔ [Segment]
  const initialParsed = useMemo(() => {
    if (currentCustomer?.default_vehicle) {
      return parseVehicleInfo(currentCustomer.default_vehicle);
    }
    return {
      vehicleType: '4-Wheeler' as VehicleType,
      brand: 'Hyundai',
      model: 'Creta',
      year: 2022,
      segment: 'Midsize Premium' as VehicleSegment,
    };
  }, [currentCustomer]);

  const [pathVehicleType, setPathVehicleType] = useState<VehicleType>(initialParsed.vehicleType || '4-Wheeler');
  const [pathBrand, setPathBrand] = useState<string>(initialParsed.brand || 'Hyundai');
  const [pathModel, setPathModel] = useState<string>(initialParsed.model || 'Creta');
  const [pathYear, setPathYear] = useState<number>(initialParsed.year || 2022);
  const [pathSegment, setPathSegment] = useState<VehicleSegment>(initialParsed.segment || 'Midsize Premium');

  // Sync if customer logs in or default vehicle changes
  React.useEffect(() => {
    if (currentCustomer?.default_vehicle) {
      const parsed = parseVehicleInfo(currentCustomer.default_vehicle);
      if (parsed.vehicleType) setPathVehicleType(parsed.vehicleType);
      if (parsed.brand) setPathBrand(parsed.brand);
      if (parsed.model) setPathModel(parsed.model);
      if (parsed.year) setPathYear(parsed.year);
      if (parsed.segment) setPathSegment(parsed.segment);
    }
  }, [currentCustomer]);

  // Derived available options along the path
  const pathAvailableBrands = useMemo(() => {
    return Array.from(new Set(vehicleModels.filter((m) => m.vehicleType === pathVehicleType).map((m) => m.brand)));
  }, [vehicleModels, pathVehicleType]);

  const pathAvailableModels = useMemo(() => {
    return vehicleModels.filter((m) => m.vehicleType === pathVehicleType && m.brand === pathBrand);
  }, [vehicleModels, pathVehicleType, pathBrand]);

  const currentPathVehicle = useMemo(() => {
    return pathAvailableModels.find((m) => m.model === pathModel) || pathAvailableModels[0] || null;
  }, [pathAvailableModels, pathModel]);

  const pathAvailableYears = useMemo(() => {
    return currentPathVehicle ? currentPathVehicle.years : [2020, 2021, 2022, 2023, 2024];
  }, [currentPathVehicle]);

  const handlePathTypeChange = (type: VehicleType) => {
    setPathVehicleType(type);
    const brands = Array.from(new Set(vehicleModels.filter((m) => m.vehicleType === type).map((m) => m.brand)));
    const firstBrand = brands[0] || (type === '2-Wheeler' ? 'Royal Enfield' : 'Hyundai');
    setPathBrand(firstBrand);
    const models = vehicleModels.filter((m) => m.vehicleType === type && m.brand === firstBrand);
    const firstModel = models[0]?.model || (type === '2-Wheeler' ? 'Classic 350' : 'Creta');
    setPathModel(firstModel);
    const firstDef = models[0];
    if (firstDef) {
      setPathYear(firstDef.years[0] || 2022);
      setPathSegment(firstDef.segment);
    }
  };

  const handlePathBrandChange = (brand: string) => {
    setPathBrand(brand);
    const models = vehicleModels.filter((m) => m.vehicleType === pathVehicleType && m.brand === brand);
    if (models.length > 0) {
      const first = models[0];
      setPathModel(first.model);
      setPathYear(first.years[0] || 2022);
      setPathSegment(first.segment);
    }
  };

  const handlePathModelChange = (modelName: string) => {
    setPathModel(modelName);
    const def = vehicleModels.find((m) => m.vehicleType === pathVehicleType && m.brand === pathBrand && m.model === modelName);
    if (def) {
      setPathYear(def.years[0] || 2022);
      setPathSegment(def.segment);
    }
  };

  const handleRCPathExtracted = (details: ExtractedRCDetails) => {
    const match = matchExtractedToCatalog(details, vehicleModels);
    setPathVehicleType(match.vehicleType);
    if (match.matchedModel) {
      setPathBrand(match.matchedModel.brand);
      setPathModel(match.matchedModel.model);
      const yr = match.matchedModel.years.includes(match.year)
        ? match.year
        : match.matchedModel.years[match.matchedModel.years.length - 1] || match.year;
      setPathYear(yr);
      setPathSegment(match.matchedModel.segment);
    } else {
      const fallbackModels = vehicleModels.filter((m) => m.vehicleType === match.vehicleType);
      if (fallbackModels.length > 0) {
        setPathBrand(fallbackModels[0].brand);
        setPathModel(fallbackModels[0].model);
        setPathYear(fallbackModels[0].years[0] || match.year);
        setPathSegment(fallbackModels[0].segment);
      }
    }
    setCheckoutForm((prev) => ({
      ...prev,
      vehicle: match.formattedVehicleString,
      name: prev.name || details.ownerName || '',
      address: prev.address || details.ownerAddress || '',
    }));
  };

  // Shopping Cart state: partId -> quantity
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartDrawerOpen, setCartDrawerOpen] = useState<boolean>(false);
  const [checkoutModalOpen, setCheckoutModalOpen] = useState<boolean>(false);
  const [isPlacingOrder, setIsPlacingOrder] = useState<boolean>(false);
  const [orderSuccessId, setOrderSuccessId] = useState<string>('');

  // Checkout form
  const [checkoutForm, setCheckoutForm] = useState(() => ({
    name: currentCustomer?.name || '',
    phone: currentCustomer?.phone || '',
    address: currentCustomer?.default_address || '',
    vehicle: currentCustomer?.default_vehicle || `${pathYear} ${pathBrand} ${pathModel} (${pathSegment})`,
    paymentMethod: 'UPI / Online' as 'UPI / Online' | 'Cash on Delivery',
  }));
  const [checkoutError, setCheckoutError] = useState<string>('');

  // Update checkout form if customer logs in or path changes
  React.useEffect(() => {
    if (currentCustomer) {
      setCheckoutForm((prev) => ({
        ...prev,
        name: currentCustomer.name || prev.name,
        phone: currentCustomer.phone || prev.phone,
        address: currentCustomer.default_address || prev.address,
        vehicle: `${pathYear} ${pathBrand} ${pathModel} (${pathSegment})`,
      }));
    } else {
      setCheckoutForm((prev) => ({
        ...prev,
        vehicle: `${pathYear} ${pathBrand} ${pathModel} (${pathSegment})`,
      }));
    }
  }, [currentCustomer, pathYear, pathBrand, pathModel, pathSegment]);

  // Distinct categories
  const categories = useMemo(() => {
    const set = new Set(catalogParts.map((p) => p.category));
    return ['All', ...Array.from(set)];
  }, [catalogParts]);

  // Distinct segments
  const segments: VehicleSegment[] = [
    'Midsize Premium',
    'Compact Standard',
    'Rugged SUV',
    'Luxury European',
    'Commuter Bike',
    'Scooter / Moped',
    'Sports & Tourer',
    'Premium Cruiser',
  ];

  // Filtered parts strictly matching the active path
  const filteredParts = useMemo(() => {
    return catalogParts.filter((part) => {
      if (part.vehicleType && part.vehicleType !== 'All' && part.vehicleType !== pathVehicleType) {
        return false;
      }
      if (part.specificBrand && part.specificBrand !== pathBrand) return false;
      if (part.specificModel && part.specificModel !== pathModel) return false;
      if (part.specificYear && part.specificYear !== pathYear) return false;

      const matchesCategory = selectedCategory === 'All' || part.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        part.name.toLowerCase().includes(q) ||
        part.description.toLowerCase().includes(q) ||
        part.partNumberPattern.toLowerCase().includes(q) ||
        part.category.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [catalogParts, pathVehicleType, pathBrand, pathModel, pathYear, selectedCategory, searchQuery]);

  // Filtered services matching the active path
  const filteredServices = useMemo(() => {
    return catalogServices.filter((serv) => {
      if (serv.vehicleType && serv.vehicleType !== 'All' && serv.vehicleType !== pathVehicleType) {
        return false;
      }
      if (serv.specificBrand && serv.specificBrand !== pathBrand) return false;
      if (serv.specificModel && serv.specificModel !== pathModel) return false;
      if (serv.specificYear && serv.specificYear !== pathYear) return false;

      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        serv.name.toLowerCase().includes(q) ||
        serv.description.toLowerCase().includes(q) ||
        serv.category.toLowerCase().includes(q);
      return matchesSearch;
    });
  }, [catalogServices, pathVehicleType, pathBrand, pathModel, pathYear, searchQuery]);

  // Cart operations
  const addToCart = (partId: string) => {
    setCart((prev) => ({
      ...prev,
      [partId]: (prev[partId] || 0) + 1,
    }));
  };

  const removeFromCart = (partId: string) => {
    setCart((prev) => {
      const copy = { ...prev };
      if (copy[partId] > 1) {
        copy[partId] -= 1;
      } else {
        delete copy[partId];
      }
      return copy;
    });
  };

  const clearPartFromCart = (partId: string) => {
    setCart((prev) => {
      const copy = { ...prev };
      delete copy[partId];
      return copy;
    });
  };

  // Cart totals calibrated to active vehicle path
  const cartItemsDetailed = useMemo(() => {
    return Object.entries(cart)
      .map(([itemId, qty]) => {
        const part = catalogParts.find((p) => p.id === itemId);
        if (part) {
          const unitPrice = getPartPriceForPath(part, pathSegment);
          const modelNumber = generatePartModelNumber(part, {
            vehicleType: pathVehicleType,
            brand: pathBrand,
            model: pathModel,
            year: pathYear,
            segment: pathSegment,
          });
          return {
            id: itemId,
            name: part.name,
            category: part.category,
            isService: false,
            description: part.description,
            quantity: qty,
            unitPrice,
            modelNumber,
            total: unitPrice * qty,
          };
        }
        const serv = catalogServices.find((s) => s.id === itemId);
        if (serv) {
          const unitPrice = getServicePriceForPath(serv, pathSegment);
          const modelNumber =
            serv.serviceCode ||
            `SRV-${serv.category.slice(0, 3).toUpperCase()}-${pathBrand.slice(0, 3).toUpperCase()}-${String(pathYear).slice(-2)}`;
          return {
            id: itemId,
            name: serv.name,
            category: serv.category,
            isService: true,
            description: serv.description,
            quantity: qty,
            unitPrice,
            modelNumber,
            total: unitPrice * qty,
          };
        }
        return null;
      })
      .filter((i) => i !== null) as {
        id: string;
        name: string;
        category: string;
        isService: boolean;
        description: string;
        quantity: number;
        unitPrice: number;
        modelNumber: string;
        total: number;
      }[];
  }, [cart, catalogParts, catalogServices, pathSegment, pathVehicleType, pathBrand, pathModel, pathYear]);

  const totalCartCount = Object.values(cart).reduce((sum, q) => sum + q, 0);
  const cartSubtotal = cartItemsDetailed.reduce((sum, item) => sum + item.total, 0);
  const deliveryFee = cartSubtotal > 1500 || cartSubtotal === 0 ? 0 : 150;
  const grandTotal = cartSubtotal + deliveryFee;

  // Active tracked order
  const activeTrackedOrder = useMemo(() => {
    return orders.find((o) => o.id === selectedOrderId) || orders[0] || null;
  }, [orders, selectedOrderId]);

  // Handle Submit Order
  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cartItemsDetailed.length === 0) return;

    if (!checkoutForm.name.trim() || !checkoutForm.phone.trim() || !checkoutForm.address.trim()) {
      setCheckoutError('Please provide your recipient name, phone number, and delivery address.');
      return;
    }

    setIsPlacingOrder(true);
    setCheckoutError('');

    try {
      const orderItems: PartOrderItem[] = cartItemsDetailed.map((item) => ({
        partId: item.id,
        name: item.name,
        category: item.category,
        partNumber: item.modelNumber,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: item.total,
        warrantyMonths: item.isService ? 6 : pathSegment.includes('Luxury') ? 24 : 12,
      }));

      const targetVeh = checkoutForm.vehicle.trim() || `${pathYear} ${pathBrand} ${pathModel} (${pathSegment})`;

      const newOrder = await onCreateOrder({
        customer_id: currentCustomer?.id,
        customer_name: checkoutForm.name.trim(),
        phone: checkoutForm.phone.trim(),
        delivery_address: checkoutForm.address.trim(),
        vehicle_target: targetVeh,
        items: orderItems,
        subtotal: cartSubtotal,
        deliveryFee,
        totalAmount: grandTotal,
        paymentMethod: checkoutForm.paymentMethod,
        paymentStatus: checkoutForm.paymentMethod === 'UPI / Online' ? 'Paid' : 'Pending',
        status: 'Order Placed',
        estimatedDelivery: 'Dispatched via Mobile Workshop Bay in 45–60 mins',
        assigned_agent: 'Jack',
        assigned_agent_id: 'agent-jack',
        bay_unit: 'Van Unit 05 · Mobile Bay',
        currentStepIndex: 0,
        deliveryNotes: 'Assigned to Mobile Bay Unit 05 for direct dispatch to recipient.',
        otpCode: Math.floor(1000 + Math.random() * 9000).toString(),
      });

      setCart({});
      setCheckoutModalOpen(false);
      setCartDrawerOpen(false);
      setOrderSuccessId(newOrder.id);
      setSelectedOrderId(newOrder.id);
      setActiveSubTab('tracker');
    } catch (err: any) {
      setCheckoutError(err.message || 'Failed to place spare parts order. Please try again.');
    } finally {
      setIsPlacingOrder(false);
    }
  };

  return (
    <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-8 py-8 lg:py-12 space-y-8">
      {/* ============================================================== */}
      {/* 1. TOP HEADER & NAVIGATION SWITCHER                            */}
      {/* ============================================================== */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#222222] pb-6">
        <div>
          <div className="flex items-center gap-2 font-mono-tech text-[10px] tracking-[0.14em] text-[#FF7A00] uppercase font-bold mb-1">
            <Package size={13} />
            <span>OEM SPARE PARTS & EXPRESS DELIVERY DISPATCH</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase text-white tracking-wide">
            Genuine Parts Store & Delivery Tracker
          </h1>
          <p className="text-xs sm:text-sm text-[#888888] mt-1 max-w-2xl">
            Order 100% factory-certified OEM spare parts, filters, ceramic brake pads, and high-performance lubricants. Dispatched via our mobile dispatch bays with 12-Month warranty.
          </p>
        </div>

        {/* Tab Switcher: Store vs Delivery Tracker */}
        <div className="flex items-center gap-2.5">
          <div className="inline-flex border border-[#2B2B2B] bg-[#121212] p-1">
            <button
              type="button"
              onClick={() => setActiveSubTab('catalogue')}
              className={`px-3.5 py-1.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer flex items-center gap-1.5 min-h-[38px] ${
                activeSubTab === 'catalogue'
                  ? 'bg-[#FF7A00] text-black shadow-xs font-bold'
                  : 'text-[#888888] hover:text-white'
              }`}
            >
              <ShoppingBag size={13} />
              <span>Browse Catalogue</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('tracker')}
              className={`px-3.5 py-1.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer flex items-center gap-1.5 min-h-[38px] ${
                activeSubTab === 'tracker'
                  ? 'bg-[#A3E635] text-black shadow-xs font-bold'
                  : 'text-[#888888] hover:text-white'
              }`}
            >
              <Truck size={13} />
              <span>
                Track Deliveries ({orders.length})
              </span>
            </button>
          </div>

          {/* Cart Trigger Button */}
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="relative px-3.5 py-1.5 bg-[#181818] hover:bg-[#222222] border border-[#333333] hover:border-[#FF7A00] text-xs font-mono-tech text-white flex items-center gap-2 cursor-pointer transition-colors min-h-[38px]"
            title="View Spare Parts Cart"
          >
            <ShoppingBag size={14} className="text-[#FF7A00]" />
            <span>Cart</span>
            {totalCartCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-[#FF7A00] text-black font-bold text-[10px] grid place-items-center">
                {totalCartCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. ORDER SUCCESS BANNER                                        */}
      {/* ============================================================== */}
      {orderSuccessId && (
        <div className="p-4 bg-[#121B0A] border border-[#2A4017] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-[#A3E635]">
            <CheckCircle2 size={18} className="shrink-0" />
            <div>
              <strong className="block font-semibold">Spare Parts Order Placed Successfully!</strong>
              <span className="text-[#AAAAAA] text-[11px]">
                Order <span className="font-mono-tech text-white">{orderSuccessId}</span> is now scheduled for express dispatch. You can monitor live tracking below.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOrderSuccessId('')}
            className="text-[#888888] hover:text-white text-xs underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. SUBTAB: BROWSE SPARE PARTS & SERVICES BY 8-LEVEL PATH       */}
      {/* ============================================================== */}
      {activeSubTab === 'catalogue' && (
        <div className="space-y-6">
          {/* VEHICLE PATH DRILL-DOWN SELECTOR (LEVELS 1 TO 5) */}
          <div className="bg-[#111111] border border-[#262626] p-4 sm:p-6 space-y-4 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#202020]">
              <div>
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#FF7A00] font-bold block">
                  8-LEVEL COMPATIBILITY MATRIX
                </span>
                <h2 className="font-display text-lg sm:text-xl font-bold uppercase text-white tracking-wide mt-0.5">
                  Select Vehicle Path to Calibrate Spares & Services
                </h2>
                <p className="text-xs text-[#888888] mt-0.5">
                  Path: <span className="text-[#AAAAAA]">2W/4W ➔ Brand ➔ Model ➔ Year ➔ Segment ➔ Parts/Services ➔ Part Model No ➔ Price</span>
                </p>
              </div>

              {currentCustomer?.default_vehicle && (
                <button
                  type="button"
                  onClick={() => {
                    if (currentCustomer.default_vehicle) {
                      const parsed = parseVehicleInfo(currentCustomer.default_vehicle);
                      if (parsed.vehicleType) setPathVehicleType(parsed.vehicleType);
                      if (parsed.brand) setPathBrand(parsed.brand);
                      if (parsed.model) setPathModel(parsed.model);
                      if (parsed.year) setPathYear(parsed.year);
                      if (parsed.segment) setPathSegment(parsed.segment);
                    }
                  }}
                  className="px-3 py-1.5 bg-[#1F170D] hover:bg-[#2B1F11] border border-[#FF7A00]/50 hover:border-[#FF7A00] text-[#FF7A00] text-xs font-mono-tech flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
                  title="Auto-select path from your registered vehicle"
                >
                  <Sparkles size={12} />
                  <span>Sync My Vehicle: {currentCustomer.default_vehicle.split('·')[0]}</span>
                </button>
              )}
            </div>

            {/* Capture RC Card to Auto-Fill Vehicle Path */}
            <RegistrationCardScanner
              compact
              onExtracted={handleRCPathExtracted}
              label="Upload your vehicle RC to autofill details"
            />

            {/* 5-Step Path Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 text-xs">
              {/* Step 1: 2-Wheeler or 4-Wheeler */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-mono-tech uppercase text-[#888888] font-bold">
                  1. Vehicle Type
                </label>
                <div className="flex border border-[#303030] bg-[#161616] p-0.5">
                  <button
                    type="button"
                    onClick={() => handlePathTypeChange('4-Wheeler')}
                    className={`flex-1 py-1.5 text-center font-bold text-[11px] transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                      pathVehicleType === '4-Wheeler'
                        ? 'bg-[#FF7A00] text-black font-extrabold shadow-xs'
                        : 'text-[#888888] hover:text-white'
                    }`}
                  >
                    <Car size={13} />
                    <span>4-Wheeler</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePathTypeChange('2-Wheeler')}
                    className={`flex-1 py-1.5 text-center font-bold text-[11px] transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                      pathVehicleType === '2-Wheeler'
                        ? 'bg-[#A3E635] text-black font-extrabold shadow-xs'
                        : 'text-[#888888] hover:text-white'
                    }`}
                  >
                    <Bike size={13} />
                    <span>2-Wheeler</span>
                  </button>
                </div>
              </div>

              {/* Step 2: Brand */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-mono-tech uppercase text-[#888888] font-bold">
                  2. Brand of Vehicle
                </label>
                <select
                  value={pathBrand}
                  onChange={(e) => handlePathBrandChange(e.target.value)}
                  className="w-full bg-[#161616] border border-[#303030] focus:border-[#FF7A00] text-white px-2.5 py-1.5 text-xs outline-none cursor-pointer font-mono-tech"
                >
                  {pathAvailableBrands.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              {/* Step 3: Model */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-mono-tech uppercase text-[#888888] font-bold">
                  3. Model of Vehicle
                </label>
                <select
                  value={pathModel}
                  onChange={(e) => handlePathModelChange(e.target.value)}
                  className="w-full bg-[#161616] border border-[#303030] focus:border-[#FF7A00] text-white px-2.5 py-1.5 text-xs outline-none cursor-pointer font-mono-tech"
                >
                  {pathAvailableModels.map((m) => (
                    <option key={m.model} value={m.model}>
                      {m.model}
                    </option>
                  ))}
                </select>
              </div>

              {/* Step 4: Year of Manufacture */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-mono-tech uppercase text-[#888888] font-bold">
                  4. Year of Manufacture
                </label>
                <select
                  value={pathYear}
                  onChange={(e) => setPathYear(Number(e.target.value))}
                  className="w-full bg-[#161616] border border-[#303030] focus:border-[#FF7A00] text-white px-2.5 py-1.5 text-xs outline-none cursor-pointer font-mono-tech"
                >
                  {pathAvailableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr} Model Year
                    </option>
                  ))}
                </select>
              </div>

              {/* Step 5: Vehicle Segment */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-mono-tech uppercase text-[#888888] font-bold">
                  5. Segment
                </label>
                <select
                  value={pathSegment}
                  onChange={(e) => setPathSegment(e.target.value as VehicleSegment)}
                  className="w-full bg-[#161616] border border-[#303030] focus:border-[#FF7A00] text-[#A3E635] px-2.5 py-1.5 text-xs outline-none cursor-pointer font-mono-tech font-semibold"
                >
                  {segments.map((seg) => (
                    <option key={seg} value={seg}>
                      {seg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Path Breadcrumbs Banner */}
            <div className="p-2.5 bg-[#0D0D0D] border border-[#222222] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tech">
              <div className="flex flex-wrap items-center gap-1.5 text-[#AAAAAA]">
                <GitBranch size={13} className="text-[#FF7A00]" />
                <span className="text-[#888888] font-bold">ACTIVE PATH:</span>
                <span className="px-1.5 py-0.5 bg-[#1C1C1C] text-white font-bold border border-[#333333]">
                  {pathVehicleType}
                </span>
                <ChevronRight size={12} className="text-[#555555]" />
                <span className="px-1.5 py-0.5 bg-[#1C1C1C] text-white font-bold border border-[#333333]">
                  {pathBrand}
                </span>
                <ChevronRight size={12} className="text-[#555555]" />
                <span className="px-1.5 py-0.5 bg-[#1C1C1C] text-white font-bold border border-[#333333]">
                  {pathModel}
                </span>
                <ChevronRight size={12} className="text-[#555555]" />
                <span className="px-1.5 py-0.5 bg-[#1C1C1C] text-[#A3E635] font-bold border border-[#333333]">
                  {pathYear}
                </span>
                <ChevronRight size={12} className="text-[#555555]" />
                <span className="px-1.5 py-0.5 bg-[#1F170D] text-[#FF7A00] font-bold border border-[#FF7A00]/40">
                  {pathSegment}
                </span>
              </div>

              <span className="text-[#A3E635] flex items-center gap-1 text-[10px]">
                <CheckCircle2 size={12} />
                <span>OEM Spec & Pricing Calibrated</span>
              </span>
            </div>
          </div>

          {/* STEP 6: TOGGLE SPARES VS SERVICES & SEARCH FILTER */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#111111] border border-[#262626] p-3.5">
            {/* Kind Switcher: Spare Parts vs Services */}
            <div className="inline-flex border border-[#303030] bg-[#161616] p-0.5">
              <button
                type="button"
                onClick={() => setPathItemKind('parts')}
                className={`px-3.5 py-2 text-xs font-bold tracking-wide transition-colors cursor-pointer flex items-center gap-1.5 ${
                  pathItemKind === 'parts'
                    ? 'bg-[#FF7A00] text-black font-extrabold shadow-xs'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                <Package size={14} />
                <span>6. Spare Parts ({filteredParts.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setPathItemKind('services')}
                className={`px-3.5 py-2 text-xs font-bold tracking-wide transition-colors cursor-pointer flex items-center gap-1.5 ${
                  pathItemKind === 'services'
                    ? 'bg-[#A3E635] text-black font-extrabold shadow-xs'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                <Wrench size={14} />
                <span>6. Maintenance Services ({filteredServices.length})</span>
              </button>
            </div>

            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${pathItemKind === 'parts' ? 'spare parts by name, model no, or SKU...' : 'services by title or code...'}`}
                className="w-full bg-[#161616] border border-[#303030] focus:border-[#FF7A00] text-white px-3.5 py-2 pl-9 text-xs outline-none transition-colors"
              />
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#666666]" />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#777777] hover:text-white"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Pills */}
          {pathItemKind === 'parts' && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-mono-tech border transition-all cursor-pointer whitespace-nowrap min-h-[34px] rounded-xs ${
                    selectedCategory === cat
                      ? 'border-[#FF7A00] bg-[#24160A] text-white font-bold'
                      : 'border-[#292929] bg-[#141414] text-[#888888] hover:text-white hover:border-[#3A3A3A]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {/* ITEM CARDS: STEPS 7 (MODEL NO) & 8 (PRICE) */}
          {pathItemKind === 'parts' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredParts.length === 0 ? (
                <div className="col-span-full py-12 text-center border border-[#262626] bg-[#111111] space-y-3">
                  <Package size={32} className="mx-auto text-[#555555]" />
                  <p className="text-xs text-[#888888] font-mono-tech">
                    No spare parts found matching &ldquo;{pathBrand} {pathModel} ({pathYear})&rdquo;. Try choosing a different brand/model or clearing search.
                  </p>
                </div>
              ) : (
                filteredParts.map((part) => {
                  const price = getPartPriceForPath(part, pathSegment);
                  const modelNumber = generatePartModelNumber(part, {
                    vehicleType: pathVehicleType,
                    brand: pathBrand,
                    model: pathModel,
                    year: pathYear,
                    segment: pathSegment,
                  });
                  const inCartQty = cart[part.id] || 0;
                  const isZeroPrice = price === 0;

                  return (
                    <div
                      key={part.id}
                      className="border border-[#262626] bg-[#111111] hover:border-[#3A3A3A] transition-all p-4 flex flex-col justify-between relative group"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-[10px] font-mono-tech">
                          <span className="px-2 py-0.5 bg-[#1F170D] border border-[#FF7A00]/40 text-[#FF7A00] uppercase font-bold">
                            {part.category}
                          </span>
                          <span className="text-[#888888] flex items-center gap-1">
                            {part.vehicleType === '2-Wheeler' ? '🏍️ 2-Wheeler' : '🚗 4-Wheeler'}
                          </span>
                        </div>

                        <h3 className="font-display text-base font-bold text-white group-hover:text-[#FF7A00] transition-colors line-clamp-2">
                          {part.name}
                        </h3>

                        <p className="text-xs text-[#888888] line-clamp-2 leading-relaxed">
                          {part.description}
                        </p>

                        {/* STEP 7: MODEL NUMBER OF PART */}
                        <div className="pt-2 border-t border-[#1C1C1C] space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] font-mono-tech">
                            <span className="text-[#777777] uppercase">7. Part Model Num:</span>
                            <span className="text-[#A3E635] flex items-center gap-1 font-bold">
                              <Check size={10} />
                              <span>In Stock</span>
                            </span>
                          </div>
                          <div className="px-2 py-1 bg-[#161616] border border-[#2E2E2E] text-[11px] font-mono-tech text-[#A3E635] font-bold flex items-center gap-1.5">
                            <Tag size={12} className="text-[#FF7A00] shrink-0" />
                            <span className="truncate">{modelNumber}</span>
                          </div>
                          <span className="block text-[10px] font-mono-tech text-[#666666]">
                            Verified for {pathYear} {pathBrand} {pathModel}
                          </span>
                        </div>
                      </div>

                      {/* STEP 8: PRICE & PURCHASE ACTIONS */}
                      <div className="pt-4 mt-4 border-t border-[#1F1F1F] flex items-center justify-between gap-3">
                        <div>
                          <span className="block text-[9px] font-mono-tech text-[#777777] uppercase font-bold">
                            8. Calibrated Price
                          </span>
                          <strong className="block font-display text-lg font-bold text-[#FF7A00] tabular-nums">
                            {isZeroPrice ? 'N/A' : formatINR(price)}
                          </strong>
                        </div>

                        <div>
                          {isZeroPrice ? (
                            <span className="text-[10px] font-mono-tech text-[#666666]">N/A for model</span>
                          ) : inCartQty > 0 ? (
                            <div className="flex items-center border border-[#FF7A00] bg-[#1E140B]">
                              <button
                                type="button"
                                onClick={() => removeFromCart(part.id)}
                                className="px-2.5 py-1 text-white hover:text-[#FF7A00] font-bold text-xs cursor-pointer"
                              >
                                -
                              </button>
                              <span className="px-2 text-xs font-mono-tech text-white font-bold">{inCartQty}</span>
                              <button
                                type="button"
                                onClick={() => addToCart(part.id)}
                                className="px-2.5 py-1 text-white hover:text-[#FF7A00] font-bold text-xs cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => addToCart(part.id)}
                              className="px-3 py-1.5 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap min-h-[32px] flex items-center gap-1"
                            >
                              <ShoppingBag size={12} />
                              <span>Add to Cart</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            /* SERVICES GRID: STEPS 7 (SERVICE CODE) & 8 (PRICE) */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredServices.length === 0 ? (
                <div className="col-span-full py-12 text-center border border-[#262626] bg-[#111111] space-y-3">
                  <Wrench size={32} className="mx-auto text-[#555555]" />
                  <p className="text-xs text-[#888888] font-mono-tech">
                    No services found matching this vehicle path. Try clearing your search query.
                  </p>
                </div>
              ) : (
                filteredServices.map((serv) => {
                  const price = getServicePriceForPath(serv, pathSegment);
                  const serviceCode =
                    serv.serviceCode ||
                    `SRV-${serv.category.slice(0, 3).toUpperCase()}-${pathBrand.slice(0, 3).toUpperCase()}-${String(pathYear).slice(-2)}`;
                  const inCartQty = cart[serv.id] || 0;
                  const isZeroPrice = price === 0;

                  return (
                    <div
                      key={serv.id}
                      className="border border-[#262626] bg-[#111111] hover:border-[#3A3A3A] transition-all p-4 flex flex-col justify-between relative group"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-[10px] font-mono-tech">
                          <span className="px-2 py-0.5 bg-[#121B0A] border border-[#A3E635]/40 text-[#A3E635] uppercase font-bold">
                            {serv.category}
                          </span>
                          <span className="text-[#888888] font-mono-tech">
                            ⏱️ {serv.laborHours}h labor
                          </span>
                        </div>

                        <h3 className="font-display text-base font-bold text-white group-hover:text-[#A3E635] transition-colors line-clamp-2">
                          {serv.name}
                        </h3>

                        <p className="text-xs text-[#888888] line-clamp-2 leading-relaxed">
                          {serv.description}
                        </p>

                        {/* STEP 7: SERVICE CODE / MODEL NUMBER */}
                        <div className="pt-2 border-t border-[#1C1C1C] space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] font-mono-tech">
                            <span className="text-[#777777] uppercase">7. Service Code:</span>
                            <span className="text-[#A3E635] font-bold">Doorstep Mobile Bay</span>
                          </div>
                          <div className="px-2 py-1 bg-[#161616] border border-[#2E2E2E] text-[11px] font-mono-tech text-[#FF7A00] font-bold flex items-center gap-1.5">
                            <Tag size={12} className="text-[#A3E635] shrink-0" />
                            <span className="truncate">{serviceCode}</span>
                          </div>
                          <span className="block text-[10px] font-mono-tech text-[#666666]">
                            Targeted for {pathYear} {pathBrand} {pathModel}
                          </span>
                        </div>
                      </div>

                      {/* STEP 8: PRICE & PURCHASE ACTIONS */}
                      <div className="pt-4 mt-4 border-t border-[#1F1F1F] flex items-center justify-between gap-3">
                        <div>
                          <span className="block text-[9px] font-mono-tech text-[#777777] uppercase font-bold">
                            8. Calibrated Price
                          </span>
                          <strong className="block font-display text-lg font-bold text-[#A3E635] tabular-nums">
                            {isZeroPrice ? 'N/A' : formatINR(price)}
                          </strong>
                        </div>

                        <div>
                          {isZeroPrice ? (
                            <span className="text-[10px] font-mono-tech text-[#666666]">N/A for model</span>
                          ) : inCartQty > 0 ? (
                            <div className="flex items-center border border-[#A3E635] bg-[#121B0A]">
                              <button
                                type="button"
                                onClick={() => removeFromCart(serv.id)}
                                className="px-2.5 py-1 text-white hover:text-[#A3E635] font-bold text-xs cursor-pointer"
                              >
                                -
                              </button>
                              <span className="px-2 text-xs font-mono-tech text-white font-bold">{inCartQty}</span>
                              <button
                                type="button"
                                onClick={() => addToCart(serv.id)}
                                className="px-2.5 py-1 text-white hover:text-[#A3E635] font-bold text-xs cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => addToCart(serv.id)}
                              className="px-3 py-1.5 bg-[#A3E635] hover:bg-[#8CD323] text-black font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap min-h-[32px] flex items-center gap-1"
                            >
                              <Wrench size={12} />
                              <span>Add Service</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 4. SUBTAB: LIVE PARTS DELIVERY TRACKER                         */}
      {/* ============================================================== */}
      {activeSubTab === 'tracker' && (
        <div className="space-y-6">
          {orders.length === 0 ? (
            <div className="p-12 text-center border border-[#242424] bg-[#111111] space-y-4">
              <div className="w-14 h-14 rounded-full bg-[#181818] border border-[#2E2E2E] flex items-center justify-center mx-auto text-[#FF7A00]">
                <Package size={26} />
              </div>
              <h3 className="font-display text-xl font-bold uppercase text-white">
                No Spare Part Orders Tracked
              </h3>
              <p className="text-xs sm:text-sm text-[#888888] max-w-md mx-auto">
                You do not have any active or previous spare part delivery orders under this session yet. Browse our catalogue to order OEM filters, brake kits, or fluids.
              </p>
              <button
                type="button"
                onClick={() => setActiveSubTab('catalogue')}
                className="px-6 py-2.5 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors"
              >
                Browse Spare Parts
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Order Switcher List */}
              <div className="lg:col-span-4 space-y-3">
                <div className="text-[11px] font-mono-tech text-[#888888] uppercase tracking-wider flex items-center justify-between">
                  <span>Your Part Orders ({orders.length})</span>
                  <span className="text-[#A3E635]">Live Tracking</span>
                </div>

                <div className="space-y-2.5">
                  {orders.map((ord) => {
                    const isSelected = ord.id === activeTrackedOrder?.id;
                    const isDelivered = ord.status === 'Delivered';
                    return (
                      <div
                        key={ord.id}
                        onClick={() => setSelectedOrderId(ord.id)}
                        className={`p-4 border transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[#FF7A00] bg-[#1C1309] shadow-md'
                            : 'border-[#262626] bg-[#121212] hover:border-[#383838]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-mono-tech">
                          <strong className="text-white font-semibold">{ord.id}</strong>
                          <span
                            className={`px-2 py-0.5 text-[10px] uppercase font-bold border ${
                              isDelivered
                                ? 'bg-[#121B0A] text-[#A3E635] border-[#273B17]'
                                : 'bg-[#211409] text-[#FF7A00] border-[#44260F]'
                            }`}
                          >
                            {ord.status}
                          </span>
                        </div>

                        <div className="mt-2 text-xs text-[#AAAAAA] line-clamp-1">
                          {ord.items.map((i) => `${i.name} (x${i.quantity})`).join(', ')}
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-[#202020] flex items-center justify-between text-[11px] font-mono-tech text-[#777777]">
                          <span>{ord.orderDate}</span>
                          <strong className="text-white">{formatINR(ord.totalAmount)}</strong>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Detailed 4-Stage Delivery Tracker */}
              {activeTrackedOrder && (
                <div className="lg:col-span-8 border border-[#262626] bg-[#111111] p-6 sm:p-8 space-y-6">
                  {/* Delivery Top Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#202020] pb-5">
                    <div>
                      <div className="flex items-center gap-2 font-mono-tech text-[10px] text-[#A3E635] uppercase font-bold">
                        <span className="w-2 h-2 rounded-full bg-[#A3E635] animate-pulse" />
                        <span>DISPATCH TELEMETRY · {activeTrackedOrder.trackingNumber}</span>
                      </div>
                      <h2 className="font-display text-2xl font-bold text-white mt-1 uppercase">
                        Order #{activeTrackedOrder.id}
                      </h2>
                      <p className="text-xs text-[#888888] font-mono-tech mt-0.5">
                        Placed: {activeTrackedOrder.orderDate} · Payment: {activeTrackedOrder.paymentStatus} ({activeTrackedOrder.paymentMethod})
                      </p>
                    </div>

                    <div className="text-right sm:text-right">
                      <span className="block text-[10px] font-mono-tech text-[#888888] uppercase">
                        Estimated Delivery
                      </span>
                      <strong className="block text-sm sm:text-base font-semibold text-[#FF7A00] mt-0.5">
                        {activeTrackedOrder.estimatedDelivery}
                      </strong>
                    </div>
                  </div>

                  {/* 4-Stage Visual Delivery Progression */}
                  <div className="p-4 bg-[#0D0D0D] border border-[#222222]">
                    <span className="block text-[10px] font-mono-tech text-[#888888] uppercase mb-4">
                      Real-Time Delivery Milestone Pipeline:
                    </span>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { title: '1. Order Placed', desc: 'Warehouse allocated', index: 0 },
                        { title: '2. QC & Packing', desc: 'OEM seal verified', index: 1 },
                        { title: '3. Out for Delivery', desc: 'Mobile bay in transit', index: 2 },
                        { title: '4. Delivered', desc: 'Handover complete', index: 3 },
                      ].map((step) => {
                        const isDone = activeTrackedOrder.currentStepIndex >= step.index;
                        const isCurrent = activeTrackedOrder.currentStepIndex === step.index;

                        return (
                          <div
                            key={step.title}
                            className={`p-3 border transition-colors ${
                              isCurrent
                                ? 'border-[#FF7A00] bg-[#1E1309]'
                                : isDone
                                ? 'border-[#273B17] bg-[#111A0B]'
                                : 'border-[#202020] bg-[#141414] opacity-50'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 mb-1">
                              {isDone ? (
                                <CheckCircle2 size={13} className="text-[#A3E635]" />
                              ) : (
                                <span className="w-3 h-3 rounded-full border border-[#444444]" />
                              )}
                              <strong className={`text-xs ${isCurrent ? 'text-[#FF7A00]' : isDone ? 'text-white' : 'text-[#777777]'}`}>
                                {step.title}
                              </strong>
                            </div>
                            <span className="text-[10px] font-mono-tech text-[#888888] block">
                              {step.desc}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Assigned Mobile Bay Dispatcher & Telemetry */}
                  <div className="p-4 bg-[#141414] border border-[#222222] grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-mono-tech">
                    <div>
                      <span className="text-[#777777] block text-[10px] uppercase">Assigned Delivery Lead:</span>
                      <strong className="text-white text-sm flex items-center gap-1.5 mt-0.5">
                        <User size={13} className="text-[#A3E635]" />
                        <span>{activeTrackedOrder.assigned_agent}</span>
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#777777] block text-[10px] uppercase">Mobile Bay Unit:</span>
                      <strong className="text-[#FF7A00] text-sm flex items-center gap-1.5 mt-0.5">
                        <Truck size={13} />
                        <span>{activeTrackedOrder.bay_unit}</span>
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#777777] block text-[10px] uppercase">Handover Verification OTP:</span>
                      <strong className="text-[#A3E635] text-sm tracking-widest mt-0.5 block">
                        {activeTrackedOrder.otpCode || '4928'}
                      </strong>
                    </div>
                  </div>

                  {/* Dispatcher Notes */}
                  {activeTrackedOrder.deliveryNotes && (
                    <div className="p-3.5 bg-[#0E0E0E] border border-[#242424]">
                      <span className="text-[10px] font-mono-tech text-[#FF7A00] uppercase font-semibold block mb-1">
                        FIELD DISPATCH LOG & NOTES
                      </span>
                      <p className="text-xs text-[#CCCCCC] leading-relaxed">
                        {activeTrackedOrder.deliveryNotes}
                      </p>
                    </div>
                  )}

                  {/* Order Items Table */}
                  <div className="border border-[#202020] bg-[#0E0E0E]">
                    <div className="p-3 border-b border-[#202020] flex items-center justify-between text-xs font-mono-tech text-[#888888] uppercase">
                      <span>Ordered Spare Parts ({activeTrackedOrder.items.length} SKUs)</span>
                      <span>Itemized Total</span>
                    </div>
                    <div className="divide-y divide-[#1A1A1A]">
                      {activeTrackedOrder.items.map((item, idx) => (
                        <div key={`${item.partId}-${idx}`} className="p-3.5 flex items-center justify-between text-xs">
                          <div>
                            <strong className="text-white block font-medium">{item.name}</strong>
                            <span className="text-[11px] font-mono-tech text-[#888888]">
                              Qty: {item.quantity} · SKU: {item.partNumber} · Warranty: {item.warrantyMonths} Mo
                            </span>
                          </div>
                          <span className="font-mono-tech text-sm text-[#FF7A00] font-semibold tabular-nums">
                            {formatINR(item.totalPrice)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="p-4 border-t border-[#202020] flex items-center justify-between text-xs font-mono-tech">
                      <span className="text-[#888888] uppercase">Grand Total (Incl. Taxes & Express Van Dispatch):</span>
                      <strong className="text-base text-white font-bold">{formatINR(activeTrackedOrder.totalAmount)}</strong>
                    </div>
                  </div>

                  {/* Delivery Destination */}
                  <div className="p-4 bg-[#141414] border border-[#202020] flex items-start gap-3">
                    <MapPin size={18} className="text-[#FF7A00] shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <span className="text-[10px] font-mono-tech text-[#777777] uppercase block">
                        Delivery Destination & Contact
                      </span>
                      <strong className="text-white block mt-0.5">{activeTrackedOrder.customer_name} · {activeTrackedOrder.phone}</strong>
                      <p className="text-[#AAAAAA] mt-0.5">{activeTrackedOrder.delivery_address}</p>
                      {activeTrackedOrder.vehicle_target && (
                        <span className="text-[11px] font-mono-tech text-[#A3E635] block mt-1">
                          Vehicle Compatibility: {activeTrackedOrder.vehicle_target}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 5. SHOPPING CART SLIDE-OVER DRAWER                             */}
      {/* ============================================================== */}
      {cartDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs animate-fadeIn">
          <div className="w-full max-w-md bg-[#101010] border-l border-[#262626] h-full flex flex-col justify-between p-6 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between border-b border-[#202020] pb-4">
                <div className="flex items-center gap-2">
                  <ShoppingBag size={18} className="text-[#FF7A00]" />
                  <h3 className="font-display text-lg font-bold uppercase text-white">Your Spare Parts Cart</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCartDrawerOpen(false)}
                  className="p-1 text-[#888888] hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {cartItemsDetailed.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <ShoppingBag size={32} className="mx-auto text-[#444444]" />
                  <p className="text-xs text-[#888888]">Your spare parts cart is empty.</p>
                </div>
              ) : (
                <div className="py-4 space-y-3">
                  {cartItemsDetailed.map((item) => (
                    <div key={item.id} className="p-3 bg-[#151515] border border-[#222222] space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <strong className="text-xs text-white block">{item.name}</strong>
                          <span className="text-[10px] font-mono-tech text-[#A3E635] flex items-center gap-1 mt-0.5">
                            <Tag size={10} />
                            <span>{item.modelNumber}</span>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => clearPartFromCart(item.id)}
                          className="text-[#666666] hover:text-[#FF7A00] text-xs cursor-pointer"
                        >
                          <X size={13} />
                        </button>
                      </div>

                      <div className="flex items-center justify-between text-xs font-mono-tech">
                        <span className="text-[#888888]">{formatINR(item.unitPrice)} each</span>

                        <div className="flex items-center border border-[#333333] bg-[#1D1D1D]">
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.id)}
                            className="px-2 py-0.5 text-white hover:text-[#FF7A00]"
                          >
                            -
                          </button>
                          <span className="px-2 text-white font-bold">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => addToCart(item.id)}
                            className="px-2 py-0.5 text-white hover:text-[#FF7A00]"
                          >
                            +
                          </button>
                        </div>

                        <strong className="text-[#FF7A00]">{formatINR(item.total)}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Cart Footer */}
            {cartItemsDetailed.length > 0 && (
              <div className="pt-4 border-t border-[#202020] space-y-3">
                <div className="space-y-1.5 text-xs font-mono-tech">
                  <div className="flex justify-between text-[#888888]">
                    <span>Items Subtotal:</span>
                    <strong className="text-white">{formatINR(cartSubtotal)}</strong>
                  </div>
                  <div className="flex justify-between text-[#888888]">
                    <span>Express Mobile Bay Dispatch:</span>
                    <strong className="text-[#A3E635]">
                      {deliveryFee === 0 ? 'FREE' : formatINR(deliveryFee)}
                    </strong>
                  </div>
                  <div className="pt-2 border-t border-[#222222] flex justify-between text-sm">
                    <span className="text-white font-semibold">Total Payable:</span>
                    <strong className="text-[#FF7A00] font-bold text-base">{formatINR(grandTotal)}</strong>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCartDrawerOpen(false);
                    setCheckoutModalOpen(true);
                  }}
                  className="w-full py-3 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors shadow-lg flex items-center justify-center gap-2"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 6. CHECKOUT MODAL                                              */}
      {/* ============================================================== */}
      {checkoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-[#111111] border border-[#2B2B2B] p-6 sm:p-8 space-y-5 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-[#202020] pb-4">
              <div>
                <span className="text-[10px] font-mono-tech text-[#A3E635] uppercase font-bold">
                  EXPRESS PARTS DELIVERY ORDER
                </span>
                <h3 className="font-display text-xl font-bold uppercase text-white">
                  Confirm Dispatch Details
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutModalOpen(false)}
                className="text-[#888888] hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {checkoutError && (
              <div className="p-3 bg-[#24160A] border border-[#FF7A00]/50 text-xs text-[#FFB366]">
                {checkoutError}
              </div>
            )}

            <form onSubmit={handlePlaceOrder} className="space-y-4 text-xs font-mono-tech">
              <div>
                <label className="block text-[#888888] uppercase mb-1">Recipient Full Name *</label>
                <input
                  type="text"
                  required
                  value={checkoutForm.name}
                  onChange={(e) => setCheckoutForm({ ...checkoutForm, name: e.target.value })}
                  placeholder="e.g. Arjun Mehta"
                  className="w-full bg-[#161616] border border-[#2E2E2E] focus:border-[#FF7A00] text-white px-3 py-2 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#888888] uppercase mb-1">Contact Phone *</label>
                  <input
                    type="tel"
                    required
                    value={checkoutForm.phone}
                    onChange={(e) => setCheckoutForm({ ...checkoutForm, phone: e.target.value })}
                    placeholder="e.g. +91 98765 43210"
                    className="w-full bg-[#161616] border border-[#2E2E2E] focus:border-[#FF7A00] text-white px-3 py-2 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[#888888] uppercase mb-1">Target Vehicle (Optional)</label>
                  <input
                    type="text"
                    value={checkoutForm.vehicle}
                    onChange={(e) => setCheckoutForm({ ...checkoutForm, vehicle: e.target.value })}
                    placeholder="e.g. 2021 Hyundai Creta"
                    className="w-full bg-[#161616] border border-[#2E2E2E] focus:border-[#FF7A00] text-white px-3 py-2 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#888888] uppercase mb-1">Delivery Address & Landmark *</label>
                <textarea
                  required
                  rows={2}
                  value={checkoutForm.address}
                  onChange={(e) => setCheckoutForm({ ...checkoutForm, address: e.target.value })}
                  placeholder="Street address, building name, apartment / house number, Bengaluru"
                  className="w-full bg-[#161616] border border-[#2E2E2E] focus:border-[#FF7A00] text-white px-3 py-2 outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-[#888888] uppercase mb-1">Payment Method</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCheckoutForm({ ...checkoutForm, paymentMethod: 'UPI / Online' })}
                    className={`p-2.5 border text-xs text-center cursor-pointer ${
                      checkoutForm.paymentMethod === 'UPI / Online'
                        ? 'border-[#FF7A00] bg-[#1E1309] text-white font-bold'
                        : 'border-[#2B2B2B] bg-[#161616] text-[#888888]'
                    }`}
                  >
                    UPI / Online AutoPay
                  </button>
                  <button
                    type="button"
                    onClick={() => setCheckoutForm({ ...checkoutForm, paymentMethod: 'Cash on Delivery' })}
                    className={`p-2.5 border text-xs text-center cursor-pointer ${
                      checkoutForm.paymentMethod === 'Cash on Delivery'
                        ? 'border-[#FF7A00] bg-[#1E1309] text-white font-bold'
                        : 'border-[#2B2B2B] bg-[#161616] text-[#888888]'
                    }`}
                  >
                    Pay on Delivery
                  </button>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between text-sm border-t border-[#222222]">
                <span className="text-[#888888]">Total Amount:</span>
                <strong className="text-[#FF7A00] text-lg font-bold">{formatINR(grandTotal)}</strong>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setCheckoutModalOpen(false)}
                  className="flex-1 py-2.5 bg-[#1C1C1C] border border-[#333333] text-white font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPlacingOrder}
                  className="flex-1 py-2.5 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {isPlacingOrder ? 'Confirming Dispatch...' : 'Confirm Order & Dispatch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
