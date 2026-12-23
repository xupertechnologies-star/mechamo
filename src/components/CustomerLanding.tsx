import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bike,
  Calendar,
  Camera,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  DollarSign,
  FileText,
  Film,
  Layers,
  MapPin,
  Phone,
  PhoneCall,
  Play,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sparkles,
  Upload,
  User,
  Video,
  Wrench,
  X,
  Package,
} from 'lucide-react';
import {
  Booking,
  CostItem,
  CustomerProfile,
  BRAKE_IMAGE_PATH,
  ENGINE_IMAGE_PATH,
  formatINR,
  PartDeliveryOrder,
} from '../data/seedData';
import { StatusIndicator, Timeline } from './Timeline';
import { CalendarPicker, ClockSlotPicker, formatReadableDate } from './DateTimePicker';
import { ServiceHistory } from './ServiceHistory';
import { CustomerPartsStore } from './CustomerPartsStore';
import {
  RegistrationCardScanner,
  ExtractedRCDetails,
  matchExtractedToCatalog,
} from './RegistrationCardScanner';
import { getStoredVehicleModels, VehicleModel, VehicleType, isTwoWheeler } from '../data/vehicleCatalog';
import { ComparisonMatrix } from './website/ComparisonMatrix';
import { Testimonials } from './website/Testimonials';
import { EmergencySOS } from './website/EmergencySOS';
import { FaqSection } from './website/FaqSection';
import { WebsiteFooter } from './website/WebsiteFooter';

interface CustomerLandingProps {
  bookings: Booking[];
  selectedBookingId: string;
  onSelectBookingId: (id: string) => void;
  onCreateBooking: (newBooking: {
    customer_name: string;
    phone: string;
    address: string;
    vehicle: string;
    vehicle_type?: '2-Wheeler' | '4-Wheeler';
    fuel_type?: Booking['fuel_type'];
    service_type: Booking['service_type'];
    preferred_date: string;
    preferred_time: string;
    problem_description: string;
    photoUrl?: string;
    cost_items?: CostItem[];
  }) => Booking | Promise<Booking>;
  onApproveEstimate: (bookingId: string) => void;
  onSwitchToOps: (bookingId?: string) => void;
  currentTab?: 'booking' | 'parts' | 'history';
  onTabChange?: (tab: 'booking' | 'parts' | 'history') => void;
  partOrders?: PartDeliveryOrder[];
  onCreatePartOrder?: (order: Omit<PartDeliveryOrder, 'id' | 'orderDate' | 'trackingNumber'>) => Promise<PartDeliveryOrder>;
  currentCustomer?: CustomerProfile | null;
  onOpenCustomerAuth?: () => void;
  onLogoutCustomer?: () => void;
}

export function CustomerLanding({
  bookings,
  selectedBookingId,
  onSelectBookingId,
  onCreateBooking,
  onApproveEstimate,
  onSwitchToOps,
  currentTab,
  onTabChange,
  partOrders = [],
  onCreatePartOrder,
  currentCustomer,
  onOpenCustomerAuth,
  onLogoutCustomer,
}: CustomerLandingProps) {
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submissionError, setSubmissionError] = useState<string>('');
  const [submittedBooking, setSubmittedBooking] = useState<Booking | null>(null);
  const [formError, setFormError] = useState<string>('');

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const bookingWizardRef = useRef<HTMLDivElement>(null);

  const scrollToWizardTop = () => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = bookingWizardRef.current || document.getElementById('book-visit');
        if (!el) return;
        const header = document.querySelector('header');
        const headerOffset = header ? header.getBoundingClientRect().height + 16 : 80;
        const targetTop = el.getBoundingClientRect().top + window.scrollY - headerOffset;
        window.scrollTo({
          top: Math.max(0, targetTop),
          behavior: 'smooth',
        });
      });
    });
  };

  const goToStep = (step: 1 | 2 | 3 | 4) => {
    setCurrentStep(step);
    scrollToWizardTop();
  };

  // Inline Validation Errors per field
  const [errors, setErrors] = useState<{
    customer_name?: string;
    phone?: string;
    address?: string;
    vehicle?: string;
  }>({});

  const [uploadedPhotoName, setUploadedPhotoName] = useState<string>('');
  const [uploadedPhotoPreview, setUploadedPhotoPreview] = useState<string>('');
  const [uploadedVideos, setUploadedVideos] = useState<
    { id: string; title: string; url: string; duration: string; timestamp: string }[]
  >([]);
  const [videoTitleInput, setVideoTitleInput] = useState<string>('');

  const [preloadedCostItems, setPreloadedCostItems] = useState<CostItem[]>([]);
  const [appliedPackageName, setAppliedPackageName] = useState<string>('');

  // Agent-managed vehicle catalog (customer selects from available vehicles)
  const vehicleCatalog = getStoredVehicleModels();

  // Initial vehicle category (defaults to 2-Wheeler if customer's vehicle is a bike, otherwise 4-Wheeler)
  const initialIsBike = isTwoWheeler(currentCustomer?.default_vehicle || '');
  const [selectedVehicleCategory, setSelectedVehicleCategory] = useState<VehicleType>(
    currentCustomer?.vehicle_type || (initialIsBike ? '2-Wheeler' : '4-Wheeler')
  );

  const filteredCatalog = useMemo(() => {
    return vehicleCatalog.filter((m) => (m.vehicleType || '4-Wheeler') === selectedVehicleCategory);
  }, [vehicleCatalog, selectedVehicleCategory]);

  const availableBrands = useMemo(() => {
    return Array.from(new Set(filteredCatalog.map((m) => m.brand)));
  }, [filteredCatalog]);

  const [selectedBrand, setSelectedBrand] = useState<string>(
    initialIsBike ? 'Royal Enfield' : 'Hyundai'
  );
  const [selectedModel, setSelectedModel] = useState<string>(
    initialIsBike ? 'Classic 350' : 'Creta'
  );
  const [selectedYear, setSelectedYear] = useState<number>(
    initialIsBike ? 2022 : 2021
  );
  const [regPlate, setRegPlate] = useState<string>(() => {
    if (currentCustomer?.default_vehicle) {
      const parts = currentCustomer.default_vehicle.split('·');
      return parts.length > 1 ? parts[1].trim() : '';
    }
    return '';
  });
  const [selectedFuelType, setSelectedFuelType] = useState<Booking['fuel_type']>('Petrol');
  const [manualVehicleMode, setManualVehicleMode] = useState<boolean>(false);

  // Step 1 Validation
  const validateStep1 = (): boolean => {
    if (!form.vehicle.trim() || form.vehicle.trim().length < 3) {
      setErrors((prev) => ({
        ...prev,
        vehicle: 'Please select or enter your vehicle make, model, and registration plate.',
      }));
      setFormError('Please select or enter your vehicle details.');
      return false;
    }
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.vehicle;
      return copy;
    });
    setFormError('');
    return true;
  };

  // Step 3 Validation
  const validateStep3 = (): boolean => {
    const newErrors: typeof errors = {};
    if (!form.customer_name.trim() || form.customer_name.trim().length < 2) {
      newErrors.customer_name = 'Please enter your full name (minimum 2 characters).';
    }
    const digitsOnly = form.phone.replace(/\D/g, '');
    if (digitsOnly.length < 10) {
      newErrors.phone = 'Please enter a valid 10-digit mobile number for dispatch updates.';
    }
    if (!form.address.trim() || form.address.trim().length < 5) {
      newErrors.address = 'Please provide your service location / address for our mobile van.';
    }
    setErrors((prev) => ({ ...prev, ...newErrors }));
    const ok = Object.keys(newErrors).length === 0;
    if (!ok) {
      setFormError('Please complete your name, phone, and address to proceed.');
    } else {
      setFormError('');
    }
    return ok;
  };

  const [form, setForm] = useState(() => {
    const tom = new Date();
    tom.setDate(tom.getDate() + 1);
    const initialCust = currentCustomer || null;
    return {
      customer_name: initialCust?.name || '',
      phone: initialCust?.phone || '',
      address: initialCust?.default_address || '',
      vehicle:
        initialCust?.default_vehicle ||
        (initialIsBike
          ? '2022 Royal Enfield Classic 350'
          : '2021 Hyundai Creta'),
      fuel_type: (initialCust?.fuel_type || 'Petrol') as Booking['fuel_type'],
      service_type: 'Regular service' as Booking['service_type'],
      preferred_date: formatReadableDate(tom),
      preferred_time: '10:00 AM – 12:00 PM',
      problem_description: '',
    };
  });

  useEffect(() => {
    if (currentCustomer) {
      const parts = currentCustomer.default_vehicle?.split('·');
      const plate = parts && parts.length > 1 ? parts[1].trim() : '';
      if (plate) setRegPlate(plate);
      setForm((prev) => ({
        ...prev,
        customer_name: currentCustomer.name,
        phone: currentCustomer.phone,
        address: currentCustomer.default_address,
        vehicle: currentCustomer.default_vehicle || prev.vehicle,
        fuel_type: currentCustomer.fuel_type || prev.fuel_type || 'Petrol',
      }));
    }
  }, [currentCustomer]);

  const activeBooking =
    bookings.find((b) => b.id === selectedBookingId) ||
    (bookings.length > 0 ? bookings[0] : null);

  const activeTotal = (activeBooking?.cost_items || []).reduce(
    (sum, item) => sum + Number(item.amount),
    0
  );

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (formError) setFormError('');
    if (errors[key as keyof typeof errors]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedPhotoName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedPhotoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const clearPhoto = () => {
    setUploadedPhotoName('');
    setUploadedPhotoPreview('');
  };

  // Form validation logic
  const validateForm = (): boolean => {
    const newErrors: typeof errors = {};

    if (!form.customer_name.trim() || form.customer_name.trim().length < 2) {
      newErrors.customer_name = 'Please enter your full name (minimum 2 characters).';
    }
    const digitsOnly = form.phone.replace(/\D/g, '');
    if (digitsOnly.length < 10) {
      newErrors.phone = 'Please enter a valid 10-digit mobile number for dispatch updates.';
    }
    if (!form.address.trim() || form.address.trim().length < 5) {
      newErrors.address = 'Please provide your service address / locality for our mobile van.';
    }
    if (!form.vehicle.trim() || form.vehicle.trim().length < 3) {
      newErrors.vehicle = 'Please specify your vehicle make, model, and registration plate.';
    }

    setErrors(newErrors);
    const isValid = Object.keys(newErrors).length === 0;
    if (!isValid) {
      setFormError('Please resolve the highlighted fields before submitting.');
    } else {
      setFormError('');
    }
    return isValid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    // Check Step 1 (Vehicle)
    if (!validateStep1()) {
      setCurrentStep(1);
      setFormError('Please select or specify your vehicle details.');
      document.getElementById('book-visit')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    // Check Step 3 (Contact & Address)
    if (!validateStep3()) {
      setCurrentStep(3);
      setFormError('Please provide your name, mobile phone, and service location so our mobile workshop can reach you.');
      document.getElementById('book-visit')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    if (!validateForm()) return;

    if (!currentCustomer) {
      setFormError('Please sign in or create an account before confirming your service booking.');
      onOpenCustomerAuth?.();
      return;
    }

    setIsSubmitting(true);
    setSubmissionError('');
    setFormError('');

    try {
      const created = await onCreateBooking({
        ...form,
        vehicle_type: selectedVehicleCategory,
        fuel_type: selectedFuelType,
        photoUrl: uploadedPhotoPreview || undefined,
        cost_items: preloadedCostItems.length > 0 ? preloadedCostItems : undefined,
      });

      setSubmittedBooking(created);
      onSelectBookingId(created.id);
      setTimeout(() => {
        document.getElementById('book-visit')?.scrollIntoView({ behavior: 'smooth' });
      }, 50);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Booking request failed. Please check your connection and try again.';
      setSubmissionError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVehicleCategoryChange = (category: VehicleType) => {
    setSelectedVehicleCategory(category);
    const modelsInCat = vehicleCatalog.filter(
      (m) => (m.vehicleType || '4-Wheeler') === category
    );
    if (category === '2-Wheeler') {
      const defaultBike =
        modelsInCat.find((m) => m.brand === 'Royal Enfield') || modelsInCat[0];
      if (defaultBike) {
        setSelectedBrand(defaultBike.brand);
        setSelectedModel(defaultBike.model);
        const y = defaultBike.years[0] || 2022;
        setSelectedYear(y);
        const plateSuffix = regPlate.trim() ? ` · ${regPlate.trim()}` : '';
        setSelectedFuelType('Petrol');
        updateField('vehicle', `${y} ${defaultBike.brand} ${defaultBike.model}${plateSuffix}`);
      }
    } else {
      const defaultCar =
        modelsInCat.find((m) => m.brand === 'Hyundai') || modelsInCat[0];
      if (defaultCar) {
        setSelectedBrand(defaultCar.brand);
        setSelectedModel(defaultCar.model);
        const y = defaultCar.years[0] || 2021;
        setSelectedYear(y);
        const plateSuffix = regPlate.trim() ? ` · ${regPlate.trim()}` : '';
        setSelectedFuelType('Petrol');
        updateField('vehicle', `${y} ${defaultCar.brand} ${defaultCar.model}${plateSuffix}`);
      }
    }
    setPreloadedCostItems([]);
    setAppliedPackageName('');
  };

  const fillSampleRequest = () => {
    const tom = new Date();
    tom.setDate(tom.getDate() + 1);
    if (selectedVehicleCategory === '2-Wheeler') {
      setForm({
        customer_name: 'Vikram Malhotra',
        phone: '+91 98450 44210',
        address: '42 Jubilee Hills Road No. 36, Hyderabad',
        vehicle: '2022 Royal Enfield Classic 350 · TS 09 RE 3500',
        fuel_type: 'Petrol',
        service_type: 'Regular service',
        preferred_date: formatReadableDate(tom),
        preferred_time: '10:00 AM – 12:00 PM',
        problem_description:
          '10,000 km doorstep bike service. Synthetic 4T oil change, chain cleaning & tension adjustment, Bybre front disc brake check, and clutch lever free-play calibration.',
      });
      setSelectedBrand('Royal Enfield');
      setSelectedModel('Classic 350');
      setSelectedYear(2022);
      setRegPlate('TS 09 RE 3500');
      setSelectedFuelType('Petrol');
      setPreloadedCostItems([
        { id: 'c-bk-1', label: 'Doorstep 30-Point Periodic Motorcycle Service', amount: 1299, kind: 'Service' },
        { id: 'c-bk-2', label: 'Motul 7100 15W-50 4T Full Synthetic (2.2L)', amount: 1550, kind: 'Parts' },
        { id: 'c-bk-3', label: 'OEM Royal Enfield Oil Filter Element', amount: 180, kind: 'Parts' },
        { id: 'c-bk-4', label: 'Rolon Brass Drive Chain Ultrasonic Lube & Tension', amount: 450, kind: 'Service' },
      ]);
      setAppliedPackageName('Bike Annual Doorstep Service & Chain Lube');
    } else {
      setForm({
        customer_name: 'Karan Johar',
        phone: '+91 98450 31900',
        address: '12 Road No. 12, Banjara Hills, Hyderabad',
        vehicle: '2023 Audi Q5 45 TFSI · TS 09 MV 8821',
        fuel_type: 'Petrol',
        service_type: 'Repair & service',
        preferred_date: formatReadableDate(tom),
        preferred_time: '10:00 AM – 12:00 PM',
        problem_description:
          'Front brake pad wear warning on virtual cockpit and annual synthetic oil service.',
      });
      setSelectedBrand('Audi');
      setSelectedModel('Q5 / Q7');
      setSelectedYear(2023);
      setRegPlate('TS 09 MV 8821');
      setSelectedFuelType('Petrol');
      setPreloadedCostItems([
        { id: 'c-aud-1', label: 'OEM Ceramic Front Brake Pad Set [AUD-BRK-Q5]', amount: 11800, kind: 'Parts' },
        { id: 'c-aud-2', label: 'OEM Full Synthetic Engine Oil (6L) [AUD-OIL-SYN]', amount: 7200, kind: 'Parts' },
        { id: 'c-aud-3', label: 'Front Brake Caliper Service & Pad Installation', amount: 4600, kind: 'Service' },
        { id: 'c-aud-4', label: 'Doorstep Periodic Service & Filter Installation', amount: 5800, kind: 'Service' },
      ]);
      setAppliedPackageName('Audi Q5 Pre-Loaded Major Service & Brake Package');
    }
    setFormError('');
    setErrors({});
    setCurrentStep(4);
    setTimeout(() => {
      document.getElementById('booking-submit-area')?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  const [activeTab, setActiveTab] = useState<'booking' | 'parts' | 'history'>(currentTab || 'booking');

  useEffect(() => {
    if (currentTab && currentTab !== activeTab) {
      setActiveTab(currentTab);
    }
  }, [currentTab]);

  const setTab = (newTab: 'booking' | 'parts' | 'history') => {
    setActiveTab(newTab);
    if (onTabChange) onTabChange(newTab);
  };

  const completedCount = useMemo(() => {
    if (!currentCustomer) return 0;
    const custName = currentCustomer.name.trim().toLowerCase();
    const custPhone = currentCustomer.phone.trim();
    return bookings.filter(
      (b) =>
        b.status === 'Completed' &&
        ((b.customer_id && b.customer_id === currentCustomer.id) ||
          b.phone === custPhone ||
          (b.customer_name && b.customer_name.trim().toLowerCase() === custName))
    ).length;
  }, [bookings, currentCustomer]);

  const handleRebookService = (
    serviceType: Booking['service_type'],
    vehicle: string,
    problemNote?: string
  ) => {
    setTab('booking');
    const tom = new Date();
    tom.setDate(tom.getDate() + 1);
    const bikeVehicle = isTwoWheeler(vehicle);
    setSelectedVehicleCategory(bikeVehicle ? '2-Wheeler' : '4-Wheeler');
    setForm((prev) => ({
      ...prev,
      customer_name: currentCustomer?.name || prev.customer_name,
      phone: currentCustomer?.phone || prev.phone,
      address: currentCustomer?.default_address || prev.address,
      vehicle: vehicle || currentCustomer?.default_vehicle || prev.vehicle,
      service_type: serviceType,
      preferred_date: formatReadableDate(tom),
      preferred_time: '10:00 AM – 12:00 PM',
      problem_description: problemNote || `Scheduled mobile ${serviceType}.`,
    }));
    setTimeout(() => {
      document.getElementById('book-visit')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleBrandSelect = (brand: string) => {
    setSelectedBrand(brand);
    const modelsForBrand = filteredCatalog.filter((m) => m.brand === brand);
    if (modelsForBrand.length > 0) {
      const firstModel = modelsForBrand[0];
      setSelectedModel(firstModel.model);
      const chosenYear = firstModel.years.includes(selectedYear) ? selectedYear : firstModel.years[0];
      setSelectedYear(chosenYear);
      const plateSuffix = regPlate.trim() ? ` · ${regPlate.trim()}` : '';
      const formatted = `${chosenYear} ${brand} ${firstModel.model}${plateSuffix}`;
      updateField('vehicle', formatted);
    }
  };

  const handleModelSelect = (modelName: string) => {
    setSelectedModel(modelName);
    const modelDef = filteredCatalog.find((m) => m.brand === selectedBrand && m.model === modelName);
    if (modelDef) {
      const chosenYear = modelDef.years.includes(selectedYear) ? selectedYear : modelDef.years[0];
      setSelectedYear(chosenYear);
      const plateSuffix = regPlate.trim() ? ` · ${regPlate.trim()}` : '';
      const formatted = `${chosenYear} ${selectedBrand} ${modelName}${plateSuffix}`;
      updateField('vehicle', formatted);
    }
  };

  const handleYearSelect = (yearNum: number) => {
    setSelectedYear(yearNum);
    const plateSuffix = regPlate.trim() ? ` · ${regPlate.trim()}` : '';
    const formatted = `${yearNum} ${selectedBrand} ${selectedModel}${plateSuffix}`;
    updateField('vehicle', formatted);
  };

  const handleRegPlateChange = (plateStr: string) => {
    setRegPlate(plateStr);
    const plateSuffix = plateStr.trim() ? ` · ${plateStr.trim()}` : '';
    const formatted = `${selectedYear} ${selectedBrand} ${selectedModel}${plateSuffix}`;
    updateField('vehicle', formatted);
  };

  const handleRCExtracted = (details: ExtractedRCDetails) => {
    const match = matchExtractedToCatalog(details, vehicleCatalog);
    setSelectedVehicleCategory(match.vehicleType);
    setRegPlate(match.registrationNumber);
    setSelectedFuelType(match.fuelType);
    updateField('fuel_type', match.fuelType);

    if (match.usedExactCatalogMatch && match.matchedModel) {
      setManualVehicleMode(false);
      setSelectedBrand(match.matchedModel.brand);
      setSelectedModel(match.matchedModel.model);
      const bestYear = match.matchedModel.years.includes(match.year)
        ? match.year
        : match.matchedModel.years[match.matchedModel.years.length - 1] || match.year;
      setSelectedYear(bestYear);
    } else {
      setManualVehicleMode(true);
      setSelectedYear(match.year);
    }

    updateField('vehicle', match.formattedVehicleString);
    if (details.ownerName && !form.customer_name.trim()) {
      updateField('customer_name', details.ownerName);
    }
    if (details.ownerAddress && !form.address.trim()) {
      updateField('address', details.ownerAddress);
    }
    setPreloadedCostItems([]);
    setAppliedPackageName('');
  };

  const handleTriggerSOS = (issueType: string) => {
    updateField('service_type', 'Repair');
    updateField(
      'problem_description',
      `EMERGENCY BREAKDOWN HOTLINE: ${issueType}. Mobile service bay requested for immediate roadside dispatch for ${selectedVehicleCategory}.`
    );
    setCurrentStep(2);
    document.getElementById('book-visit')?.scrollIntoView({ behavior: 'smooth' });
  };

  // Base pricing calculation helper (calibrated for 2-Wheeler vs 4-Wheeler)
  const getBasePricing = (serviceType: Booking['service_type']) => {
    if (selectedVehicleCategory === '2-Wheeler') {
      switch (serviceType) {
        case 'Regular service':
          return { baseCost: 1299, duration: '45–60 mins', label: 'Periodic 30-Point Bike Service & 4T Lube' };
        case 'Wash & wipe':
          return { baseCost: 499, duration: '30–45 mins', label: 'Bike Snow Foam Wash & Lube' };
        case 'Inspection only':
          return { baseCost: 699, duration: '30–45 mins', label: '30-Point Roadworthiness & Electrical Check' };
        case 'Repair & service':
          return { baseCost: 2499, duration: '60–90 mins', label: 'Brake Overhaul + Chain Renewal + Service' };
        case 'Repair':
        default:
          return { baseCost: 799, duration: '45–60 mins', label: 'Diagnostic Troubleshooting & Cable/Brake Tune' };
      }
    }
    switch (serviceType) {
      case 'Regular service':
        return { baseCost: 4200, duration: '90–120 mins', label: 'Periodic 50-Point Maintenance' };
      case 'Wash & wipe':
        return { baseCost: 1499, duration: '45–60 mins', label: 'Mobile Eco-Wash & Vacuum' };
      case 'Inspection only':
        return { baseCost: 1499, duration: '45–60 mins', label: '50-Point Pre-Purchase & Brake Audit' };
      case 'Repair & service':
        return { baseCost: 5400, duration: '120–150 mins', label: 'Comprehensive Service + Custom Repair' };
      case 'Repair':
      default:
        return { baseCost: 1499, duration: '60–90 mins', label: 'Diagnostic Scan & Mechanical Troubleshooting' };
    }
  };

  const currentServiceMeta = getBasePricing(form.service_type);
  const calculatedEstimatedTotal = preloadedCostItems.length > 0
    ? preloadedCostItems.reduce((sum, item) => sum + item.amount, 0)
    : currentServiceMeta.baseCost;

  // Active bookings list filter (separates ongoing requests from past completed history)
  const activeBookingsList = bookings.filter((b) => b.status !== 'Completed');
  const pastBookingsList = bookings.filter((b) => b.status === 'Completed');

  return (
    <div className="w-full max-w-full overflow-x-hidden">
      {/* ============================================================== */}
      {/* CUSTOMER PORTAL TAB SWITCHER (BOOKING vs SERVICE HISTORY)       */}
      {/* ============================================================== */}
      <div className="border-b border-[#22262E] bg-[#101216] px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="inline-flex border border-[#2D323D] bg-[#181B21] p-1 rounded-sm">
            <button
              type="button"
              onClick={() => setTab('booking')}
              className={`px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer min-h-[38px] flex items-center gap-1.5 ${
                activeTab === 'booking'
                  ? 'bg-[#F5A623] text-black shadow-xs'
                  : 'text-[#8E96A4] hover:text-white'
              }`}
            >
              <Wrench size={13} />
              <span>Service Booking & Live Status</span>
            </button>
            <button
              type="button"
              data-testid="customer-parts-tab-button"
              onClick={() => setTab('parts')}
              className={`px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer min-h-[38px] flex items-center gap-1.5 ${
                activeTab === 'parts'
                  ? 'bg-[#F5A623] text-black shadow-xs'
                  : 'text-[#8E96A4] hover:text-white'
              }`}
            >
              <Package size={13} />
              <span>
                Buy OEM Spare Parts ({partOrders.length})
              </span>
            </button>
            <button
              type="button"
              data-testid="service-history-tab-button"
              onClick={() => setTab('history')}
              className={`px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer min-h-[38px] flex items-center gap-1.5 ${
                activeTab === 'history'
                  ? 'bg-[#E5B85B] text-black shadow-xs'
                  : 'text-[#8E96A4] hover:text-white'
              }`}
            >
              <Clock size={13} />
              <span>
                Service History ({completedCount})
              </span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono-tech text-[#8E96A4]">
          {currentCustomer ? (
            <button
              type="button"
              onClick={onOpenCustomerAuth}
              className="text-[#E5B85B] hover:text-white font-semibold flex items-center gap-1.5 cursor-pointer transition-colors min-h-[38px]"
              title="Click to view Customer Account & Garage"
            >
              <User size={13} className="text-[#E5B85B]" />
              <span>{currentCustomer.name}</span>
              <span className="text-[10px] text-[#7C8594] hidden sm:inline">
                ({currentCustomer.membership_tier.split(' ')[0]})
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenCustomerAuth}
              className="text-[#F5A623] hover:text-white font-semibold flex items-center gap-1.5 cursor-pointer transition-colors px-2.5 py-1.5 bg-[#1A1108] border border-[#F5A623]/40 min-h-[38px]"
            >
              <User size={13} className="text-[#F5A623]" />
              <span>Customer Sign In / Register</span>
            </button>
          )}
          {currentCustomer && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#D1D6E0] hidden md:inline truncate max-w-xs">
                {currentCustomer.default_vehicle}
              </span>
            </>
          )}
        </div>
      </div>

      {activeTab === 'parts' ? (
        <CustomerPartsStore
          orders={partOrders}
          onCreateOrder={onCreatePartOrder || (async (o) => o as any)}
          currentCustomer={currentCustomer}
          onOpenCustomerAuth={onOpenCustomerAuth}
          onBackToBooking={() => setTab('booking')}
        />
      ) : activeTab === 'history' ? (
        <ServiceHistory
          bookings={bookings}
          currentCustomer={currentCustomer}
          onSelectBooking={onSelectBookingId}
          onRebookService={handleRebookService}
          onBookNewVisit={() => setTab('booking')}
          onOpenCustomerAuth={onOpenCustomerAuth}
        />
      ) : (
        <>
          {/* ============================================================== */}
          {/* HERO SECTION: CLEAN, INTERACTIVE & VALUE-DRIVEN               */}
          {/* ============================================================== */}
          <section className="relative border-b border-[#22262E] bg-[#0B0C0E] overflow-hidden">
            <div className="max-w-[1360px] mx-auto px-4 sm:px-8 py-10 sm:py-14">
              <div className="max-w-3xl">
                <div className="flex items-center gap-2 text-xs font-mono-tech text-[#F5A623] uppercase tracking-wider mb-3">
                  <span className="w-2 h-2 rounded-full bg-[#F5A623]" />
                  <span>On-Demand Mobile Workshop · Hyderabad Metro</span>
                </div>
                <h1 className="font-display text-3xl sm:text-4xl md:text-5xl font-bold text-white tracking-tight leading-[1.15]">
                  Automotive Service & Repair, <br className="hidden sm:inline" />
                  <span className="text-[#F5A623]">Delivered Directly to You.</span>
                </h1>
                <p className="mt-4 text-sm sm:text-base text-[#B0B7C3] leading-relaxed max-w-2xl">
                  Dealer-grade mobile workshop vans arrive at your home or workplace equipped with OBD-II diagnostic tablets, certified technicians, OEM spare parts, and transparent upfront pricing.
                </p>

                {/* Primary Booking Call-to-Action Buttons */}
                <div className="mt-7 flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    data-testid="hero-book-service-btn"
                    onClick={() => {
                      setTab('booking');
                      setCurrentStep(1);
                      document.getElementById('book-visit')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="px-7 py-3.5 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs sm:text-sm font-bold uppercase tracking-wider inline-flex items-center gap-2.5 transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer shadow-lg rounded-xs"
                  >
                    <span>Book Service Now</span>
                    <ArrowRight size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('booking');
                      document.getElementById('why-mechamo')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="px-5 py-3.5 border border-[#363D4A] hover:border-white text-white text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer rounded-xs"
                  >
                    Why Mechamo
                  </button>
                </div>

                {/* Interactive Category Starters */}
                <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
                  <button
                    type="button"
                    onClick={() => {
                      handleVehicleCategoryChange('2-Wheeler');
                      setCurrentStep(1);
                      document.getElementById('book-visit')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className={`p-4 border text-left transition-all cursor-pointer rounded-xs flex items-center justify-between group ${
                      selectedVehicleCategory === '2-Wheeler'
                        ? 'border-[#F5A623] bg-[#1F140A]'
                        : 'border-[#262B34] bg-[#14161A] hover:border-[#4A5263]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-xs bg-[#1F190E] text-[#F5A623] grid place-items-center shrink-0">
                        <Bike size={24} />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-white flex items-center gap-2">
                          <span>2-Wheeler Service</span>
                          <span className="text-[10px] font-mono-tech text-[#E5B85B] bg-[#17240E] px-1.5 py-0.5 border border-[#2D451B]">
                            From ₹499
                          </span>
                        </div>
                        <div className="text-xs text-[#8E96A4] mt-0.5">Bikes, Scooters & EV 2-Wheelers</div>
                      </div>
                    </div>
                    <ArrowRight size={16} className="text-[#F5A623] group-hover:translate-x-1 transition-transform shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleVehicleCategoryChange('4-Wheeler');
                      setCurrentStep(1);
                      document.getElementById('book-visit')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className={`p-4 border text-left transition-all cursor-pointer rounded-xs flex items-center justify-between group ${
                      selectedVehicleCategory === '4-Wheeler'
                        ? 'border-[#F5A623] bg-[#1F140A]'
                        : 'border-[#262B34] bg-[#14161A] hover:border-[#4A5263]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-xs bg-[#1F190E] text-[#F5A623] grid place-items-center shrink-0">
                        <Car size={24} />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-white flex items-center gap-2">
                          <span>4-Wheeler Service</span>
                          <span className="text-[10px] font-mono-tech text-[#E5B85B] bg-[#17240E] px-1.5 py-0.5 border border-[#2D451B]">
                            From ₹1,499
                          </span>
                        </div>
                        <div className="text-xs text-[#8E96A4] mt-0.5">Cars, Sedans, SUVs & Luxury</div>
                      </div>
                    </div>
                    <ArrowRight size={16} className="text-[#F5A623] group-hover:translate-x-1 transition-transform shrink-0" />
                  </button>
                </div>

                {/* Unboxed Trust Signals */}
                <div className="mt-8 pt-6 border-t border-[#20242D] flex flex-wrap items-center gap-y-2 gap-x-6 text-xs text-[#7C8594]">
                  <span className="flex items-center gap-1.5 text-[#D1D6E0]">
                    <ShieldCheck size={14} className="text-[#E5B85B]" />
                    <span>6-Month / 10,000 KM Warranty</span>
                  </span>
                  <span aria-hidden="true" className="text-[#363D4A]">·</span>
                  <span className="flex items-center gap-1.5 text-[#D1D6E0]">
                    <Clock size={14} className="text-[#F5A623]" />
                    <span>60-Min Priority Dispatch</span>
                  </span>
                  <span aria-hidden="true" className="text-[#363D4A]">·</span>
                  <span className="flex items-center gap-1.5 text-[#D1D6E0]">
                    <Check size={14} className="text-[#E5B85B]" />
                    <span>100% Upfront Approval Guarantee</span>
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* ============================================================== */}
          {/* SECTION 2: WORKSPACE — 4-STEP WIZARD + SYSTEMATIC TRACKER     */}
          {/* ============================================================== */}
          <section id="book-visit" className="border-b border-[#262B34]">
            <div className="max-w-[1360px] mx-auto grid grid-cols-1 lg:grid-cols-12">
              {/* Left Column: Interactive Guided Wizard */}
              <div className="lg:col-span-7 px-4 sm:px-8 lg:px-10 py-8 lg:py-12 border-b lg:border-b-0 lg:border-r border-[#262B34]">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-6">
                  <div>
                    <span className="font-mono-tech text-[10px] tracking-[0.14em] text-[#F5A623] uppercase block">
                      PROFESSIONAL REPAIR & PERIODIC SERVICE
                    </span>
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1 tracking-wide">
                      Book a service visit
                    </h2>
                  </div>
                  <div className="flex items-center gap-3 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={fillSampleRequest}
                      className="text-xs font-mono-tech text-[#E5B85B] hover:text-white underline underline-offset-4 cursor-pointer whitespace-nowrap min-h-[36px] flex items-center gap-1"
                    >
                      <Sparkles size={13} />
                      <span>Auto-fill sample vehicle</span>
                    </button>
                    <span className="font-mono-tech text-xs text-[#E5B85B] px-2.5 py-1 bg-[#141A0E] border border-[#47391E]">
                      Dealer-Grade Mobile Bay
                    </span>
                  </div>
                </div>

                {submittedBooking ? (
                  /* ================= CONFIRMATION SCREEN ================= */
                  <div
                    data-testid="booking-success-message"
                    className="p-6 sm:p-8 border border-[#262B34] bg-[#14161A] text-center rounded-sm"
                  >
                    <div className="w-14 h-14 rounded-full bg-[#1B1810] text-[#E5B85B] grid place-items-center mx-auto mb-4">
                      <Check size={28} />
                    </div>
                    <span className="font-mono-tech text-xs tracking-[0.14em] text-[#E5B85B] uppercase font-bold block">
                      BOOKING CONFIRMED · {submittedBooking.id}
                    </span>
                    <h3 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-2">
                      Mobile Workshop Dispatched
                    </h3>
                    <p className="text-xs sm:text-sm text-[#A1A7B3] max-w-md mx-auto mt-2 leading-relaxed">
                      Your booking for <strong className="text-white">{submittedBooking.vehicle}</strong> is
                      assigned to <strong className="text-white">{submittedBooking.assigned_agent}</strong> ({submittedBooking.bay_unit}) for{' '}
                      <strong className="text-white">
                        {submittedBooking.preferred_date} ({submittedBooking.preferred_time})
                      </strong>
                      . Confirmation and live GPS tracker sent to {submittedBooking.phone}.
                    </p>

                    <div className="my-5 p-3.5 bg-[#181B21] border border-[#262B34] max-w-md mx-auto text-left text-xs font-mono-tech space-y-1.5">
                      <div className="flex justify-between text-[#8E96A4]">
                        <span>Service Scope:</span>
                        <span className="text-white font-medium">{submittedBooking.service_type}</span>
                      </div>
                      <div className="flex justify-between text-[#8E96A4]">
                        <span>Pickup Location:</span>
                        <span className="text-white truncate max-w-[220px]">{submittedBooking.address}</span>
                      </div>
                      <div className="flex justify-between text-[#8E96A4]">
                        <span>Warranty ID:</span>
                        <span className="text-[#E5B85B] font-semibold">{submittedBooking.warranty?.certificateId || 'MP-WRN-2026-ACTIVE'}</span>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[#22262E] flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        data-testid="track-booking-button"
                        onClick={() => {
                          setSubmittedBooking(null);
                          goToStep(1);
                        }}
                        className="px-4 py-2.5 border border-[#4A5263] hover:border-white text-white text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer min-h-[44px]"
                      >
                        Book another vehicle
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          document.getElementById('live-tracker')?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="px-4 py-2.5 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer min-h-[44px]"
                      >
                        <span>Track in Live Operations</span>
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                ) : (
                  /* ================= INTERACTIVE GUIDED STEP-BY-STEP WIZARD ================= */
                  <div
                    ref={bookingWizardRef}
                    className="border border-[#262B34] bg-[#14161A] overflow-hidden scroll-mt-24"
                  >
                    {/* Stepper Progress Bar */}
                    <div className="border-b border-[#22262E] bg-[#101216] p-3 sm:p-4">
                      <div className="flex items-center justify-between mb-3 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tech text-[10px] text-[#F5A623] font-bold uppercase tracking-wider">
                            Step {currentStep} of 4
                          </span>
                          <span className="text-[#4A5263]">·</span>
                          <span className="text-white font-medium text-xs sm:text-sm">
                            {currentStep === 1 && 'Vehicle & Model'}
                            {currentStep === 2 && 'Service Scope & Symptoms'}
                            {currentStep === 3 && 'Service Address & Contact'}
                            {currentStep === 4 && 'Schedule & Pricing Review'}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono-tech text-[#8E96A4]">
                          {selectedVehicleCategory === '2-Wheeler' ? '🏍️ 2-Wheeler' : '🚗 4-Wheeler'}
                        </span>
                      </div>

                      {/* 4 Interactive Step Navigation Tabs */}
                      <div className="grid grid-cols-4 gap-1 sm:gap-2">
                        {[
                          { step: 1 as const, label: 'Vehicle', icon: selectedVehicleCategory === '2-Wheeler' ? Bike : Car },
                          { step: 2 as const, label: 'Service', icon: Wrench },
                          { step: 3 as const, label: 'Location', icon: MapPin },
                          { step: 4 as const, label: 'Review', icon: Calendar },
                        ].map((s) => {
                          const Icon = s.icon;
                          const isActive = currentStep === s.step;
                          const isPast = currentStep > s.step;
                          return (
                            <button
                              key={s.step}
                              type="button"
                              onClick={() => {
                                if (s.step === 1) goToStep(1);
                                else if (s.step === 2) {
                                  if (validateStep1()) goToStep(2);
                                } else if (s.step === 3) {
                                  if (validateStep1()) goToStep(3);
                                } else if (s.step === 4) {
                                  if (validateStep1() && validateStep3()) goToStep(4);
                                }
                              }}
                              className={`py-2 px-2 text-left border rounded-xs transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2 min-h-[38px] ${
                                isActive
                                  ? 'bg-[#F5A623]/15 border-[#F5A623] text-white shadow-xs'
                                  : isPast
                                  ? 'bg-[#151C10] border-[#2A3C1D] text-[#E5B85B]'
                                  : 'bg-[#181B21] border-[#252932] text-[#666666] hover:text-[#A1A7B3]'
                              }`}
                            >
                              <div
                                className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                                  isActive
                                    ? 'bg-[#F5A623] text-black'
                                    : isPast
                                    ? 'bg-[#E5B85B] text-black'
                                    : 'bg-[#22262E] text-[#8E96A4]'
                                }`}
                              >
                                {isPast ? <Check size={11} /> : s.step}
                              </div>
                              <span className="text-xs font-medium truncate hidden sm:inline">{s.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <form onSubmit={handleSubmit} noValidate className="p-4 sm:p-6 space-y-6">
                      {/* Global Error Notice */}
                      {(formError || submissionError) && (
                        <div className="p-3 border border-[#F5A623]/50 bg-[#1F190E] text-xs text-[#FFB366] flex items-start gap-2.5">
                          <AlertCircle size={16} className="text-[#F5A623] shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <span>{formError || submissionError}</span>
                            {submissionError && (
                              <button
                                type="button"
                                onClick={handleSubmit}
                                className="block text-xs font-bold text-white underline underline-offset-2 mt-1"
                              >
                                Retry Submission →
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {/* ================= STEP 1: VEHICLE SPECIFICATION ================= */}
                      {currentStep === 1 && (
                        <div className="space-y-5 animate-in fade-in duration-200">
                          {/* Photo Capture of Vehicle Registration Card (RC) */}
                          <RegistrationCardScanner
                            onExtracted={handleRCExtracted}
                            label="Upload your vehicle RC to autofill details"
                            onRequireSignIn={onOpenCustomerAuth}
                          />

                          {/* 2-Wheeler vs 4-Wheeler Toggle */}
                          <div className="space-y-2">
                            <span className="block text-xs font-mono-tech text-[#B0B7C3] uppercase">
                              1. Select Vehicle Category:
                            </span>
                            <div className="grid grid-cols-2 gap-3">
                              <button
                                type="button"
                                data-testid="vehicle-category-2-wheeler-button"
                                onClick={() => handleVehicleCategoryChange('2-Wheeler')}
                                className={`p-3 sm:p-3.5 border text-left transition-all cursor-pointer flex items-center gap-3 rounded-xs min-h-[56px] ${
                                  selectedVehicleCategory === '2-Wheeler'
                                    ? 'bg-[#F5A623]/15 border-[#F5A623] text-white shadow-sm'
                                    : 'bg-[#1A1D23] border-[#2C313C] text-[#8E96A4] hover:text-white'
                                }`}
                              >
                                <div
                                  className={`p-2 rounded-xs shrink-0 ${
                                    selectedVehicleCategory === '2-Wheeler'
                                      ? 'bg-[#F5A623] text-black font-bold'
                                      : 'bg-[#22262E] text-[#8E96A4]'
                                  }`}
                                >
                                  <Bike size={20} />
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold text-xs sm:text-sm text-white flex items-center gap-1.5">
                                    <span>2-Wheeler</span>
                                    {selectedVehicleCategory === '2-Wheeler' && (
                                      <span className="text-[9px] bg-[#E5B85B] text-black font-mono-tech px-1.5 py-0.2 uppercase font-bold">
                                        Selected
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[#8E96A4] truncate">Bikes, Scooters & Cruisers</div>
                                </div>
                              </button>

                              <button
                                type="button"
                                data-testid="vehicle-category-4-wheeler-button"
                                onClick={() => handleVehicleCategoryChange('4-Wheeler')}
                                className={`p-3 sm:p-3.5 border text-left transition-all cursor-pointer flex items-center gap-3 rounded-xs min-h-[56px] ${
                                  selectedVehicleCategory === '4-Wheeler'
                                    ? 'bg-[#F5A623]/15 border-[#F5A623] text-white shadow-sm'
                                    : 'bg-[#1A1D23] border-[#2C313C] text-[#8E96A4] hover:text-white'
                                }`}
                              >
                                <div
                                  className={`p-2 rounded-xs shrink-0 ${
                                    selectedVehicleCategory === '4-Wheeler'
                                      ? 'bg-[#F5A623] text-black font-bold'
                                      : 'bg-[#22262E] text-[#8E96A4]'
                                  }`}
                                >
                                  <Car size={20} />
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold text-xs sm:text-sm text-white flex items-center gap-1.5">
                                    <span>4-Wheeler</span>
                                    {selectedVehicleCategory === '4-Wheeler' && (
                                      <span className="text-[9px] bg-[#E5B85B] text-black font-mono-tech px-1.5 py-0.2 uppercase font-bold">
                                        Selected
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[#8E96A4] truncate">Cars, Sedans & SUVs</div>
                                </div>
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <span className="block text-[11px] font-mono-tech text-[#8E96A4] uppercase">
                              Vehicle Details ({selectedVehicleCategory}):
                            </span>
                            <button
                              type="button"
                              onClick={() => setManualVehicleMode((prev) => !prev)}
                              className="text-xs font-mono-tech text-[#E5B85B] hover:underline cursor-pointer"
                            >
                              {manualVehicleMode ? '← Use Dropdowns' : 'Enter Text Manually'}
                            </button>
                          </div>

                          {/* Catalog Dropdowns */}
                          {!manualVehicleMode && (
                            <div className="bg-[#101216] p-3.5 border border-[#262B34] space-y-3">
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                <div>
                                  <label className="block text-[10px] font-mono-tech text-[#8E96A4] uppercase mb-1">
                                    Make / Brand
                                  </label>
                                  <select
                                    value={selectedBrand}
                                    onChange={(e) => handleBrandSelect(e.target.value)}
                                    className="w-full bg-[#1A1D23] border border-[#2D323D] focus:border-[#F5A623] text-white px-2.5 py-2 text-xs outline-none cursor-pointer min-h-[42px]"
                                  >
                                    {availableBrands.map((b) => (
                                      <option key={b} value={b}>{b}</option>
                                    ))}
                                  </select>
                                </div>

                                <div>
                                  <label className="block text-[10px] font-mono-tech text-[#8E96A4] uppercase mb-1">
                                    Model
                                  </label>
                                  <select
                                    value={selectedModel}
                                    onChange={(e) => handleModelSelect(e.target.value)}
                                    className="w-full bg-[#1A1D23] border border-[#2D323D] focus:border-[#F5A623] text-white px-2.5 py-2 text-xs outline-none cursor-pointer min-h-[42px]"
                                  >
                                    {filteredCatalog
                                      .filter((m) => m.brand === selectedBrand)
                                      .map((m) => (
                                        <option key={m.model} value={m.model}>{m.model}</option>
                                      ))}
                                  </select>
                                </div>

                                <div>
                                  <label className="block text-[10px] font-mono-tech text-[#8E96A4] uppercase mb-1">
                                    Year
                                  </label>
                                  <select
                                    value={selectedYear}
                                    onChange={(e) => handleYearSelect(Number(e.target.value))}
                                    className="w-full bg-[#1A1D23] border border-[#2D323D] focus:border-[#F5A623] text-white px-2.5 py-2 text-xs outline-none cursor-pointer min-h-[42px]"
                                  >
                                    {(filteredCatalog.find((m) => m.brand === selectedBrand && m.model === selectedModel)?.years || [2024, 2023, 2022, 2021, 2020]).map((y) => (
                                      <option key={y} value={y}>{y}</option>
                                    ))}
                                  </select>
                                </div>

                                <div>
                                  <label className="block text-[10px] font-mono-tech text-[#8E96A4] uppercase mb-1">
                                    Reg Plate #
                                  </label>
                                  <input
                                    value={regPlate}
                                    onChange={(e) => handleRegPlateChange(e.target.value)}
                                    placeholder={selectedVehicleCategory === '2-Wheeler' ? 'e.g. TS 09 AB 1234' : 'e.g. TS 09 AB 1234'}
                                    className="w-full bg-[#1A1D23] border border-[#2D323D] focus:border-[#F5A623] text-white px-2.5 py-2 text-xs outline-none uppercase font-mono-tech min-h-[42px]"
                                  />
                                </div>
                              </div>

                              {/* Fuel Type Pills */}
                              <div>
                                <span className="block text-[10px] font-mono-tech text-[#8E96A4] uppercase mb-1.5">
                                  {selectedVehicleCategory === '2-Wheeler' ? 'Propulsion / Fuel Type:' : 'Engine Fuel Type:'}
                                </span>
                                <div className="flex flex-wrap gap-2">
                                  {(selectedVehicleCategory === '2-Wheeler'
                                    ? (['Petrol', 'Electric'] as const)
                                    : (['Petrol', 'Diesel', 'CNG', 'Hybrid', 'Electric'] as const)
                                  ).map((fuel) => (
                                    <button
                                      key={fuel}
                                      type="button"
                                      onClick={() => setSelectedFuelType(fuel)}
                                      className={`px-3 py-1 text-xs border cursor-pointer transition-colors min-h-[34px] ${
                                        selectedFuelType === fuel
                                          ? 'bg-[#E5B85B]/20 border-[#E5B85B] text-[#E5B85B] font-semibold'
                                          : 'bg-[#181B21] border-[#262B34] text-[#8E96A4] hover:text-white'
                                      }`}
                                    >
                                      {fuel}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Confirmed Vehicle Input */}
                          <div>
                            <label className="block text-xs text-[#B0B7C3]">
                              <span className="flex items-center justify-between">
                                <span>Vehicle String Dispatched to Technician <strong className="text-[#F5A623]">*</strong></span>
                                {errors.vehicle && (
                                  <span className="text-[#F5A623] text-[10px] font-mono-tech">
                                    {errors.vehicle}
                                  </span>
                                )}
                              </span>
                              <input
                                required
                                data-testid="customer-vehicle-input"
                                value={form.vehicle}
                                onChange={(e) => updateField('vehicle', e.target.value)}
                                placeholder={selectedVehicleCategory === '2-Wheeler' ? 'e.g. 2022 Royal Enfield Classic 350 · TS 09 RE 3500' : 'e.g. 2021 Hyundai Creta · TS 09 MJ 2846'}
                                className={`mt-1.5 block w-full bg-[#181B21] border ${
                                  errors.vehicle ? 'border-[#F5A623]' : 'border-[#2C313C]'
                                } focus:border-[#F5A623] text-white px-3.5 py-2.5 text-xs outline-none transition-colors min-h-[44px]`}
                              />
                            </label>
                          </div>

                          {/* Step 1 Continue Button */}
                          <div className="pt-3 border-t border-[#22262E] flex justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                if (validateStep1()) {
                                  goToStep(2);
                                }
                              }}
                              className="px-6 py-3 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer min-h-[44px] transition-colors"
                            >
                              <span>Next: Select Service Scope</span>
                              <ArrowRight size={15} />
                            </button>
                          </div>
                        </div>
                      )}

                      {/* ================= STEP 2: SERVICE SCOPE & SYMPTOMS ================= */}
                      {currentStep === 2 && (
                        <div className="space-y-5 animate-in fade-in duration-200">
                          <div>
                            <span className="block text-xs font-mono-tech text-[#B0B7C3] uppercase">
                              2. Select Service Package ({selectedVehicleCategory}):
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                              {(selectedVehicleCategory === '2-Wheeler'
                                ? [
                                    {
                                      type: 'Regular service' as const,
                                      testId: 'service-type-regular-service-button',
                                      title: 'Periodic 30-Point Bike Service',
                                      price: '₹1,299',
                                      duration: '45–60 mins',
                                      desc: 'Synthetic 4T oil refill, spark plug check, ultrasonic chain clean & lube, brake pad adjustment.',
                                    },
                                    {
                                      type: 'Repair' as const,
                                      testId: 'service-type-repair-button',
                                      title: 'Diagnostic & Mechanical Repair',
                                      price: '₹799',
                                      duration: '45–60 mins',
                                      desc: 'Stalling troubleshooting, injector clean, stator health, clutch & throttle cable adjustment.',
                                    },
                                    {
                                      type: 'Wash & wipe' as const,
                                      testId: 'service-type-wash-&-wipe-button',
                                      title: 'Bike Foam Wash & Wax',
                                      price: '₹499',
                                      duration: '30–45 mins',
                                      desc: 'Snow foam wash, engine block degrease, wheel decontamination, ultrasonic lube & wax.',
                                    },
                                    {
                                      type: 'Repair & service' as const,
                                      testId: 'service-type-repair-&-service-button',
                                      title: 'Comprehensive Overhaul Package',
                                      price: '₹2,499',
                                      duration: '60–90 mins',
                                      desc: 'Full periodic service plus brake overhaul and chain sprocket renewal in a single visit.',
                                    },
                                  ]
                                : [
                                    {
                                      type: 'Regular service' as const,
                                      testId: 'service-type-regular-service-button',
                                      title: 'Regular Periodic Service',
                                      price: '₹4,200',
                                      duration: '90–120 mins',
                                      desc: '50-point micrometer inspection, synthetic oil top-up, air & oil filter audit, battery CCA check.',
                                    },
                                    {
                                      type: 'Repair' as const,
                                      testId: 'service-type-repair-button',
                                      title: 'Diagnostic & Repair',
                                      price: '₹1,499',
                                      duration: '60–90 mins',
                                      desc: 'OBD-II error scanning, fault code analysis, electrical check, upfront quote before parts replacement.',
                                    },
                                    {
                                      type: 'Wash & wipe' as const,
                                      testId: 'service-type-wash-&-wipe-button',
                                      title: 'Wash & Detailing',
                                      price: '₹1,499',
                                      duration: '45–60 mins',
                                      desc: 'High-pressure eco-wash, interior deep vacuum, glass polish, dashboard conditioning.',
                                    },
                                    {
                                      type: 'Repair & service' as const,
                                      testId: 'service-type-repair-&-service-button',
                                      title: 'Comprehensive Package',
                                      price: '₹5,400',
                                      duration: '120–150 mins',
                                      desc: 'Complete periodic service plus targeted mechanical repair diagnostics in a single mobile visit.',
                                    },
                                  ]
                              ).map((item) => {
                                const isSelected = form.service_type === item.type;
                                return (
                                  <button
                                    key={item.type}
                                    type="button"
                                    data-testid={item.testId}
                                    onClick={() => updateField('service_type', item.type)}
                                    className={`p-3.5 border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 rounded-xs min-h-[96px] ${
                                      isSelected
                                        ? 'border-[#F5A623] bg-[#1F190E] shadow-xs'
                                        : 'border-[#262B34] bg-[#181B21] hover:border-[#4A5263]'
                                    }`}
                                  >
                                    <div>
                                      <div className="flex items-center justify-between gap-2">
                                        <strong className={`text-xs font-semibold ${isSelected ? 'text-[#F5A623]' : 'text-white'}`}>
                                          {item.title}
                                        </strong>
                                        <span className="font-mono-tech text-xs text-white font-bold">
                                          {item.price}
                                        </span>
                                      </div>
                                      <p className="text-[11px] text-[#8E96A4] mt-1 leading-relaxed">
                                        {item.desc}
                                      </p>
                                    </div>
                                    <div className="flex items-center justify-between text-[10px] font-mono-tech text-[#7C8594] pt-2 border-t border-[#20242D]">
                                      <span>EST: {item.duration}</span>
                                      <span className={isSelected ? 'text-[#E5B85B] font-semibold' : ''}>
                                        {isSelected ? '✓ SELECTED' : 'SELECT'}
                                      </span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Problem Description with Quick Hints */}
                          <div className="space-y-2">
                            <label className="block text-xs text-[#B0B7C3]">
                              Describe vehicle issues or symptoms (Optional):
                              <textarea
                                data-testid="problem-description-input"
                                value={form.problem_description}
                                onChange={(e) => updateField('problem_description', e.target.value)}
                                placeholder={
                                  selectedVehicleCategory === '2-Wheeler'
                                    ? 'e.g. Chain rattle, hard gear shifting, brake shudder, cold start stalling, or scheduled 4T oil service...'
                                    : 'e.g. Brake squeal, engine check light, AC cooling drop, suspension noise, or scheduled 50-point service...'
                                }
                                rows={2}
                                className="mt-1.5 block w-full bg-[#181B21] border border-[#2C313C] focus:border-[#F5A623] text-white p-3 text-xs outline-none resize-y transition-colors"
                              />
                            </label>

                            {/* Quick Hint Chips */}
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              <span className="text-[10px] font-mono-tech text-[#7C8594] uppercase">Common hints:</span>
                              {(selectedVehicleCategory === '2-Wheeler'
                                ? [
                                    'Loose or dry drive chain',
                                    'Engine stalling at idle',
                                    'Hard gear shift / clutch drag',
                                    'Low brake bite or squeal',
                                    'Scheduled 4T oil change',
                                  ]
                                : [
                                    'Brake squeal when stopping',
                                    'Check engine warning light',
                                    'AC cooling weak / low airflow',
                                    'Annual synthetic oil service',
                                    'Battery weak / slow crank',
                                  ]
                              ).map((hint) => (
                                <button
                                  key={hint}
                                  type="button"
                                  onClick={() => {
                                    const cur = form.problem_description.trim();
                                    updateField('problem_description', cur ? `${cur}. ${hint}` : hint);
                                  }}
                                  className="px-2 py-0.5 bg-[#181B21] hover:bg-[#21252E] border border-[#262B34] text-[10px] font-mono-tech text-[#B0B7C3] hover:text-white transition-colors cursor-pointer"
                                >
                                  + {hint}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Optional Photo Attachment */}
                          <div className="p-3 bg-[#181B21] border border-[#262B34] flex flex-wrap items-center justify-between gap-3">
                            <label
                              data-testid="vehicle-photo-upload-button"
                              className="inline-flex items-center gap-2.5 text-xs text-[#D1D6E0] hover:text-white cursor-pointer min-h-[36px]"
                            >
                              <Camera size={16} className="text-[#E5B85B]" />
                              <span>
                                {uploadedPhotoName ? `Attached: ${uploadedPhotoName}` : 'Attach vehicle photo or warning lamp'}
                              </span>
                              <span className="text-[#666666] font-mono-tech text-[10px]">(Optional)</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handlePhotoSelect}
                                className="hidden"
                              />
                            </label>

                            {uploadedPhotoPreview && (
                              <div className="flex items-center gap-2">
                                <img
                                  src={uploadedPhotoPreview}
                                  alt="Vehicle upload preview"
                                  className="w-9 h-9 object-cover border border-[#4A5263]"
                                />
                                <button
                                  type="button"
                                  onClick={clearPhoto}
                                  className="text-xs text-[#F5A623] hover:text-white underline cursor-pointer"
                                >
                                  Remove
                                </button>
                              </div>
                            )}

                            {/* Hidden Diagnostic Video Upload affordance with test id */}
                            <label data-testid="add-video-upload-box" className="hidden">
                              <input
                                type="file"
                                accept="video/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    setUploadedVideos((prev) => [
                                      {
                                        id: `vid-${Date.now()}`,
                                        title: file.name,
                                        url: URL.createObjectURL(file),
                                        duration: 'Video clip',
                                        timestamp: 'Just now',
                                      },
                                      ...prev,
                                    ]);
                                  }
                                }}
                              />
                            </label>
                          </div>

                          {/* Step 2 Navigation Buttons */}
                          <div className="pt-3 border-t border-[#22262E] flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => goToStep(1)}
                              className="px-4 py-2.5 border border-[#363D4A] hover:border-white text-white text-xs font-semibold uppercase tracking-wider cursor-pointer min-h-[44px] transition-colors"
                            >
                              ← Back to Vehicle
                            </button>
                            <button
                              type="button"
                              onClick={() => goToStep(3)}
                              className="px-6 py-3 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer min-h-[44px] transition-colors"
                            >
                              <span>Next: Service Address</span>
                              <ArrowRight size={15} />
                            </button>
                          </div>
                        </div>
                      )}

                      {/* ================= STEP 3: LOCATION & CONTACT ================= */}
                      {currentStep === 3 && (
                        <div className="space-y-4 animate-in fade-in duration-200">
                          <div>
                            <span className="block text-xs font-mono-tech text-[#B0B7C3] uppercase">
                              3. Where should our mobile workshop van meet you?
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <label className="block text-xs text-[#B0B7C3]">
                              <span className="flex items-center justify-between">
                                <span>Full Name <strong className="text-[#F5A623]">*</strong></span>
                                {errors.customer_name && (
                                  <span className="text-[#F5A623] text-[10px] font-mono-tech">
                                    {errors.customer_name}
                                  </span>
                                )}
                              </span>
                              <input
                                required
                                data-testid="customer-name-input"
                                value={form.customer_name}
                                onChange={(e) => updateField('customer_name', e.target.value)}
                                placeholder="e.g. Rahul Sharma"
                                className={`mt-1.5 block w-full bg-[#181B21] border ${
                                  errors.customer_name ? 'border-[#F5A623]' : 'border-[#2C313C]'
                                } focus:border-[#F5A623] text-white px-3.5 py-2.5 text-xs outline-none transition-colors min-h-[44px]`}
                              />
                            </label>

                            <label className="block text-xs text-[#B0B7C3]">
                              <span className="flex items-center justify-between">
                                <span>Mobile Phone <strong className="text-[#F5A623]">*</strong></span>
                                {errors.phone && (
                                  <span className="text-[#F5A623] text-[10px] font-mono-tech">
                                    {errors.phone}
                                  </span>
                                )}
                              </span>
                              <input
                                required
                                type="tel"
                                data-testid="customer-phone-input"
                                value={form.phone}
                                onChange={(e) => updateField('phone', e.target.value)}
                                placeholder="+91 98765 43210"
                                className={`mt-1.5 block w-full bg-[#181B21] border ${
                                  errors.phone ? 'border-[#F5A623]' : 'border-[#2C313C]'
                                } focus:border-[#F5A623] text-white px-3.5 py-2.5 text-xs font-mono-tech outline-none transition-colors min-h-[44px]`}
                              />
                              <span className="block text-[10px] font-mono-tech text-[#666666] mt-1">
                                Used for SMS live GPS van tracking & electronic invoice.
                              </span>
                            </label>

                            <label className="block text-xs text-[#B0B7C3] sm:col-span-2">
                              <span className="flex items-center justify-between">
                                <span>Service Address / Location <strong className="text-[#F5A623]">*</strong></span>
                                {errors.address && (
                                  <span className="text-[#F5A623] text-[10px] font-mono-tech">
                                    {errors.address}
                                  </span>
                                )}
                              </span>
                              <input
                                required
                                data-testid="customer-address-input"
                                value={form.address}
                                onChange={(e) => updateField('address', e.target.value)}
                                placeholder="Apartment / villa #, street, locality, pincode — where van will park"
                                className={`mt-1.5 block w-full bg-[#181B21] border ${
                                  errors.address ? 'border-[#F5A623]' : 'border-[#2C313C]'
                                } focus:border-[#F5A623] text-white px-3.5 py-2.5 text-xs outline-none transition-colors min-h-[44px]`}
                              />
                            </label>
                          </div>

                          {currentCustomer && (
                            <div className="p-3 bg-[#141A0E] border border-[#47391E] text-xs text-[#E5B85B] flex items-center justify-between">
                              <span className="flex items-center gap-2">
                                <CheckCircle2 size={14} />
                                <span>Autofilled from verified account: <strong>{currentCustomer.name}</strong></span>
                              </span>
                              <span className="font-mono-tech text-[10px] text-[#8E96A4]">{currentCustomer.phone}</span>
                            </div>
                          )}

                          {/* Step 3 Error Notice */}
                          {formError && (
                            <div className="p-2.5 bg-[#1F190E] border border-[#F5A623]/80 text-xs text-[#FFB366] flex items-center gap-2">
                              <AlertCircle size={14} className="text-[#F5A623] shrink-0" />
                              <span>{formError}</span>
                            </div>
                          )}

                          {/* Step 3 Navigation Buttons */}
                          <div className="pt-3 border-t border-[#22262E] flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => goToStep(2)}
                              className="px-4 py-2.5 border border-[#363D4A] hover:border-white text-white text-xs font-semibold uppercase tracking-wider cursor-pointer min-h-[44px] transition-colors"
                            >
                              ← Back to Service
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (validateStep3()) {
                                  goToStep(4);
                                }
                              }}
                              className="px-6 py-3 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer min-h-[44px] transition-colors"
                            >
                              <span>Next: Schedule & Review</span>
                              <ArrowRight size={15} />
                            </button>
                          </div>
                        </div>
                      )}

                      {/* ================= STEP 4: SCHEDULE & UPFRONT PRICING REVIEW ================= */}
                      {currentStep === 4 && (
                        <div id="booking-submit-area" className="space-y-5 animate-in fade-in duration-200">
                          {/* Arrival Slot Pickers */}
                          <div className="space-y-3">
                            <span className="block text-xs font-mono-tech text-[#B0B7C3] uppercase">
                              4. Select Preferred Arrival Window:
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <CalendarPicker
                                label="Preferred Visit Date"
                                testId="customer-date-input"
                                value={form.preferred_date}
                                onChange={(dateStr) => updateField('preferred_date', dateStr)}
                              />

                              <ClockSlotPicker
                                label="Preferred Arrival Slot"
                                testId="customer-time-input"
                                value={form.preferred_time}
                                onChange={(slotStr) => updateField('preferred_time', slotStr)}
                              />
                            </div>
                          </div>

                          {/* Transparent Order Summary Box */}
                          <div className="p-3.5 bg-[#101216] border border-[#262B34] space-y-2 text-xs">
                            <span className="font-mono-tech text-[10px] text-[#E5B85B] uppercase font-bold block">
                              BOOKING SUMMARY · MOBILE SERVICE BAY
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
                              <div className="bg-[#181B21] p-2.5 border border-[#22262E]">
                                <span className="block text-[10px] text-[#7C8594] uppercase font-mono-tech">Vehicle</span>
                                <div className="text-white font-medium truncate mt-0.5">{form.vehicle || 'Not specified'}</div>
                                <button
                                  type="button"
                                  onClick={() => goToStep(1)}
                                  className="text-[10px] text-[#F5A623] hover:underline cursor-pointer mt-1 font-mono-tech"
                                >
                                  Edit Vehicle →
                                </button>
                              </div>
                              <div className="bg-[#181B21] p-2.5 border border-[#22262E]">
                                <span className="block text-[10px] text-[#7C8594] uppercase font-mono-tech">Service</span>
                                <div className="text-white font-medium truncate mt-0.5">{form.service_type}</div>
                                <button
                                  type="button"
                                  onClick={() => goToStep(2)}
                                  className="text-[10px] text-[#F5A623] hover:underline cursor-pointer mt-1 font-mono-tech"
                                >
                                  Edit Service →
                                </button>
                              </div>
                              <div className="bg-[#181B21] p-2.5 border border-[#22262E]">
                                <span className="block text-[10px] text-[#7C8594] uppercase font-mono-tech">Location</span>
                                <div className="text-white font-medium truncate mt-0.5">{form.address || 'Address pending'}</div>
                                <button
                                  type="button"
                                  onClick={() => goToStep(3)}
                                  className="text-[10px] text-[#F5A623] hover:underline cursor-pointer mt-1 font-mono-tech"
                                >
                                  Edit Address →
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Itemized Pricing Breakdown */}
                          <div className="p-4 bg-[#101216] border border-[#262B34] space-y-3">
                            <div className="flex items-center justify-between border-b border-[#22262E] pb-2 text-[11px] font-mono-tech text-[#8E96A4] uppercase">
                              <span>ITEMIZED PRICING ESTIMATE</span>
                              <span className="text-[#E5B85B]">UPFRONT TRANSPARENT QUOTE</span>
                            </div>

                            <div className="space-y-1.5 text-xs">
                              {preloadedCostItems.length > 0 ? (
                                preloadedCostItems.map((item, idx) => (
                                  <div key={item.id || idx} className="flex justify-between items-center text-[#D1D6E0]">
                                    <span>{item.label}</span>
                                    <span className="font-mono-tech tabular-nums font-semibold text-white">
                                      {formatINR(item.amount)}
                                    </span>
                                  </div>
                                ))
                              ) : (
                                <>
                                  <div className="flex justify-between items-center text-[#D1D6E0]">
                                    <span>{currentServiceMeta.label}</span>
                                    <span className="font-mono-tech tabular-nums font-semibold text-white">
                                      {formatINR(currentServiceMeta.baseCost)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between items-center text-[#8E96A4]">
                                    <span>Genuine OEM Spare Parts & Consumables</span>
                                    <span className="font-mono-tech text-[11px] text-[#E5B85B]">
                                      Quoted on-site with your approval
                                    </span>
                                  </div>
                                </>
                              )}
                            </div>

                            <div className="pt-3 border-t border-[#22262E] flex items-center justify-between">
                              <div>
                                <span className="text-xs text-[#8E96A4] block">Estimated Total (Incl. 18% GST)</span>
                                <strong className="font-display text-2xl text-[#F5A623] font-bold tabular-nums">
                                  {formatINR(calculatedEstimatedTotal)}
                                </strong>
                              </div>
                              <span className="text-[10px] font-mono-tech text-[#8E96A4] text-right max-w-xs">
                                Zero hidden callout charges · Transparent pricing guarantee
                              </span>
                            </div>

                            <div className="p-2.5 bg-[#181B21] border border-[#22262E] text-[11px] text-[#8E96A4] flex items-start gap-2">
                              <ShieldCheck size={14} className="text-[#E5B85B] shrink-0 mt-0.5" />
                              <span>
                                <strong className="text-white">Customer Approval Guarantee:</strong> No repair or parts replacement takes place without your written approval after physical inspection.
                              </span>
                            </div>
                          </div>

                          {/* Step 4 Submission Feedback / Error Notice */}
                          {(formError || submissionError) && (
                            <div className="p-3 bg-[#1F190E] border border-[#F5A623] text-xs text-[#FFB366] flex items-start gap-2.5">
                              <AlertCircle size={16} className="text-[#F5A623] shrink-0 mt-0.5" />
                              <div className="space-y-1">
                                <span className="font-semibold block">{formError || submissionError}</span>
                                {submissionError && (
                                  <span className="text-[11px] text-[#DDAA77] block">
                                    Need assistance? Call mobile dispatch directly at 1800-419-MECHA.
                                  </span>
                                )}
                              </div>
                            </div>
                          )}

                          {!currentCustomer && (
                            <div className="p-3.5 border border-[#F5A623]/40 bg-[#1B160D] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="text-xs text-[#E5B85B] flex items-center gap-2">
                                <ShieldCheck size={16} className="shrink-0 text-[#F5A623]" />
                                <span>Sign in required to save and track your service booking.</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => onOpenCustomerAuth?.()}
                                className="px-4 py-2 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold uppercase tracking-wider shrink-0 cursor-pointer"
                              >
                                Sign In / Register
                              </button>
                            </div>
                          )}

                          {/* Submission Controls */}
                          <div className="pt-3 border-t border-[#22262E] flex flex-wrap items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => goToStep(3)}
                              className="px-4 py-2.5 border border-[#363D4A] hover:border-white text-white text-xs font-semibold uppercase tracking-wider cursor-pointer min-h-[44px] transition-colors"
                            >
                              ← Back to Details
                            </button>
                            <button
                              type="submit"
                              data-testid="submit-booking-button"
                              disabled={isSubmitting}
                              className={`w-full sm:w-auto px-8 py-3.5 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2.5 transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer min-h-[46px] ${
                                isSubmitting ? 'opacity-60 cursor-not-allowed' : ''
                              }`}
                            >
                              {isSubmitting ? (
                                <>
                                  <RefreshCw size={15} className="animate-spin" />
                                  <span>Scheduling Service Visit...</span>
                                </>
                              ) : (
                                <>
                                  <span>{currentCustomer ? 'Confirm Service Booking' : 'Sign In & Confirm Booking'}</span>
                                  <ArrowRight size={16} />
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </form>
                  </div>
                )}
              </div>

              {/* Right Column: Live Tracking Panel (Your Active Request) */}
              <div id="live-tracker" className="lg:col-span-5 px-4 sm:px-8 py-8 lg:py-12 bg-[#101216]">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono-tech text-[10px] tracking-[0.14em] text-[#E5B85B] uppercase font-bold">
                    YOUR ACTIVE REQUEST
                  </span>
                  {activeBooking && <StatusIndicator status={activeBooking.status} />}
                </div>

                {!activeBooking ? (
                  <div className="mt-6 border border-[#22262E] bg-[#14161A] p-6 sm:p-8 text-center space-y-4 shadow-xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-[#F5A623]/10 to-transparent pointer-events-none" />
                    <div className="w-14 h-14 rounded-full bg-[#1B1F26] border border-[#313744] flex items-center justify-center mx-auto text-[#F5A623]">
                      <ShieldCheck size={26} />
                    </div>
                    <div>
                      <h3 className="font-display text-lg sm:text-xl font-bold text-white uppercase tracking-wide">
                        Track Your Vehicle Service
                      </h3>
                      <p className="text-xs text-[#8E96A4] mt-2 leading-relaxed max-w-sm mx-auto">
                        Diagnostic inspection telemetry, live 6-stage milestone tracking, and estimate authorization are strictly restricted to the registered vehicle owner.
                      </p>
                    </div>
                    <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                      {onOpenCustomerAuth && (
                        <button
                          type="button"
                          onClick={onOpenCustomerAuth}
                          className="w-full sm:w-auto px-5 py-2.5 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors shadow-md"
                        >
                          Customer Sign In
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentStep(1);
                          document.getElementById('book-visit')?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="w-full sm:w-auto px-5 py-2.5 bg-[#20242D] hover:bg-[#2B303A] border border-[#363D4A] text-white text-xs font-semibold cursor-pointer transition-colors"
                      >
                        Book Service On Left
                      </button>
                    </div>
                    <div className="pt-4 border-t border-[#20242D] text-[10px] font-mono-tech text-[#666666] flex items-center justify-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#E5B85B]" />
                      <span>Zero cross-customer data exposure · Verified owner access only</span>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Customer's Multiple Active Bookings Switcher (Only if customer has > 1 booking) */}
                    {bookings.length > 1 && (
                      <div className="mt-4 space-y-2">
                        <div className="flex items-center justify-between text-[10px] font-mono-tech text-[#7C8594] uppercase">
                          <span className="flex items-center gap-1.5 text-[#D1D6E0]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#E5B85B]" />
                            <span>Your Registered Bookings ({bookings.length})</span>
                          </span>
                          <span className="text-[#8E96A4]">Switch Vehicle</span>
                        </div>
                        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                          {[...bookings]
                            .sort((a, b) => {
                              if (a.status !== 'Completed' && b.status === 'Completed') return -1;
                              if (a.status === 'Completed' && b.status !== 'Completed') return 1;
                              return b.id.localeCompare(a.id);
                            })
                            .map((b, idx) => {
                              const isSelected = b.id === activeBooking?.id;
                              const isCompleted = b.status === 'Completed';
                              const isBike = b.vehicle_type === '2-Wheeler' || isTwoWheeler(b.vehicle);
                              return (
                                <button
                                  key={b.id}
                                  type="button"
                                  onClick={() => onSelectBookingId(b.id)}
                                  className={`px-3 py-2 font-mono-tech text-xs border transition-all cursor-pointer whitespace-nowrap min-h-[38px] flex items-center gap-2 rounded-xs ${
                                    isSelected
                                      ? 'border-[#F5A623] bg-[#1F190E] text-white font-bold shadow-sm'
                                      : isCompleted
                                      ? 'border-[#262B34] bg-[#14161A] text-[#8E96A4] hover:text-white hover:border-[#3F4756]'
                                      : 'border-[#363D4A] bg-[#1A1D23] text-[#D1D6E0] hover:border-[#F5A623]'
                                  }`}
                                >
                                  <span className="text-[10px] text-[#F5A623] font-bold">#{String(idx + 1).padStart(2, '0')}</span>
                                  <span>{isBike ? '🏍️' : '🚗'}</span>
                                  <span className="font-semibold">{b.id}</span>
                                  {isCompleted ? (
                                    <span className="text-[9px] text-[#E5B85B] uppercase font-bold">(Delivered)</span>
                                  ) : (
                                    <span className="text-[9px] text-[#FBBF24] uppercase font-bold">({b.status})</span>
                                  )}
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}

                    <div className="mt-5 space-y-4">
                      <div>
                        <h3 className="font-display text-xl sm:text-2xl font-semibold text-white tracking-wide leading-tight">
                          {activeBooking.vehicle}
                        </h3>
                        <p className="text-xs text-[#8E96A4] mt-1 font-mono-tech flex flex-wrap items-center gap-2">
                          <span className="text-[#F5A623]">{activeBooking.service_type}</span>
                          <span aria-hidden="true">·</span>
                          <span>{activeBooking.id}</span>
                          <span aria-hidden="true">·</span>
                          <span>{activeBooking.assigned_agent}</span>
                        </p>
                      </div>

                    {/* 6-Stage Vertical Timeline */}
                    <Timeline booking={activeBooking} />

                    {/* Inspector Findings Note */}
                    {activeBooking.issue_note && (
                      <div className="p-3.5 border border-[#262B34] bg-[#14161A]">
                        <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#F5A623] block font-semibold">
                          FIELD ENGINEER REPORT · {activeBooking.bay_unit}
                        </span>
                        <p className="text-xs text-[#D1D6E0] mt-1 leading-relaxed">
                          {activeBooking.issue_note}
                        </p>
                      </div>
                    )}

                    {/* Itemized Cost Breakdown Preview */}
                    <div className="pt-3 border-t border-[#262B34]">
                      <div className="flex items-center justify-between text-[11px] font-mono-tech text-[#8E96A4] uppercase mb-2">
                        <span>ITEMIZED ESTIMATE</span>
                        <span>{activeBooking.cost_items.length} LINE ITEMS</span>
                      </div>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                        {activeBooking.cost_items.map((item, idx) => (
                          <div
                            key={`${item.id || 'ci'}-${idx}`}
                            className="flex items-center justify-between text-xs py-1 border-b border-[#20242D]"
                          >
                            <div className="flex items-center gap-2 text-[#C5CBD6] min-w-0 pr-2">
                              <span className="text-white truncate">{item.label}</span>
                              <span className="font-mono-tech text-[9px] text-[#7C8594] uppercase shrink-0">
                                [{item.kind}]
                              </span>
                            </div>
                            <strong className="font-mono-tech text-xs text-[#E5E5E5] tabular-nums shrink-0">
                              {formatINR(item.amount)}
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Estimated Total & Ready By */}
                    <div className="border-t border-[#262B34] pt-4 flex items-center justify-between gap-4">
                      <div>
                        <span className="block text-[11px] text-[#7C8594]">Estimated total</span>
                        <strong className="block font-display text-2xl font-semibold text-[#F5A623] mt-0.5 tabular-nums">
                          {formatINR(activeTotal)}
                        </strong>
                      </div>
                      <div className="text-right">
                        <span className="block text-[11px] text-[#7C8594]">Ready by</span>
                        <strong className="block font-display text-base sm:text-lg font-semibold text-white mt-0.5">
                          {activeBooking.estimated_completion || 'To be confirmed'}
                        </strong>
                      </div>
                    </div>

                    {/* Customer Approval Action */}
                    <div className="pt-3 border-t border-[#262B34]">
                      {activeBooking.customer_approved ? (
                        <div className="flex items-center gap-2 text-xs text-[#E5B85B] p-2 bg-[#1A1710] border border-[#47391E]">
                          <ShieldCheck size={16} />
                          <span>Estimate approved by customer · Repair work authorized</span>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 bg-[#1A1208] border border-[#4A3716]">
                          <span className="text-xs text-[#F5A623] font-medium">
                            Awaiting customer authorization
                          </span>
                          <button
                            type="button"
                            onClick={() => onApproveEstimate(activeBooking.id)}
                            className="px-3 py-2 bg-[#E5B85B] hover:bg-[#D4A547] text-black font-bold text-xs uppercase tracking-wider cursor-pointer whitespace-nowrap min-h-[36px]"
                          >
                            Approve {formatINR(activeTotal)}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Direct Link to Past Service History */}
                    <div className="pt-3 border-t border-[#22262E] flex items-center justify-between">
                      <span className="text-[11px] font-mono-tech text-[#7C8594] uppercase">
                        PAST COMPLETED JOBS
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setTab('history');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="text-xs font-mono-tech text-[#E5B85B] hover:text-[#Bbf253] flex items-center gap-1.5 cursor-pointer underline underline-offset-4 min-h-[36px]"
                      >
                        <Clock size={12} />
                        <span>View Service History ({completedCount}) →</span>
                      </button>
                    </div>
                  </div>
                  </>
                )}
              </div>
            </div>
          </section>

          {/* ============================================================== */}
          {/* WEBSITE SHOWCASE COMPONENTS                                    */}
          {/* ============================================================== */}
          <ComparisonMatrix />
          <EmergencySOS onTriggerSOS={handleTriggerSOS} />
          <Testimonials />
          <FaqSection />
        </>
      )}

      {/* FULL AUTOMOTIVE WEBSITE FOOTER */}
      <WebsiteFooter onSwitchToOps={onSwitchToOps} />
    </div>
  );
}
