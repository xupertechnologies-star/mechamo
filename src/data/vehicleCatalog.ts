export type VehicleType = '2-Wheeler' | '4-Wheeler';

export type VehicleSegment =
  | 'Luxury European'
  | 'Midsize Premium'
  | 'Compact Standard'
  | 'Rugged SUV'
  | 'Commuter Bike'
  | 'Scooter / Moped'
  | 'Sports & Tourer'
  | 'Premium Cruiser';

export interface VehicleModel {
  brand: string;
  model: string;
  years: number[];
  segment: VehicleSegment;
  vehicleType: VehicleType;
  defaultRegPrefix: string;
}

export interface CatalogPart {
  id: string;
  name: string;
  category:
    | 'Braking'
    | 'Filters'
    | 'Fluids & Lubricants'
    | 'Engine & Cooling'
    | 'Electrical'
    | 'Wipers & Exterior'
    | 'Drivetrain & Chain';
  partNumberPattern: string;
  pricesBySegment: Record<VehicleModel['segment'], number>;
  description: string;
  vehicleType?: VehicleType | 'All';
  specificBrand?: string;
  specificModel?: string;
  specificYear?: number;
  specificSegment?: VehicleSegment;
  customPrice?: number;
}

export interface CatalogService {
  id: string;
  name: string;
  category:
    | 'Scheduled Maintenance'
    | 'Diagnostic & Inspection'
    | 'Braking & Suspension'
    | 'Detailing & Wash'
    | 'Chain & Drivetrain';
  laborHours: number;
  serviceCode?: string;
  pricesBySegment: Record<VehicleModel['segment'], number>;
  description: string;
  vehicleType?: VehicleType | 'All';
  specificBrand?: string;
  specificModel?: string;
  specificYear?: number;
  specificSegment?: VehicleSegment;
  customPrice?: number;
}

export interface PreloadedPackage {
  id: string;
  name: string;
  description: string;
  serviceType: 'Major service' | 'Repair & service' | 'Inspection only' | 'Wash & wipe' | 'Regular service';
  partIds: string[];
  serviceIds: string[];
  vehicleType?: VehicleType | 'All';
}

export const VEHICLE_MODELS: VehicleModel[] = [
  // ================= 4-WHEELERS (CARS & SUVS) =================
  {
    brand: 'Hyundai',
    model: 'Creta',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Midsize Premium',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 09 MJ',
  },
  {
    brand: 'Hyundai',
    model: 'Venue',
    years: [2019, 2020, 2021, 2022, 2023, 2024],
    segment: 'Compact Standard',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 07 MR',
  },
  {
    brand: 'Hyundai',
    model: 'Verna',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Midsize Premium',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 09 MN',
  },
  {
    brand: 'BMW',
    model: '330Li / 3 Series',
    years: [2019, 2020, 2021, 2022, 2023, 2024],
    segment: 'Luxury European',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 09 NB',
  },
  {
    brand: 'BMW',
    model: '5 Series / 520d',
    years: [2018, 2019, 2020, 2021, 2022, 2023, 2024],
    segment: 'Luxury European',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 09 MW',
  },
  {
    brand: 'BMW',
    model: 'X1 / X3',
    years: [2019, 2020, 2021, 2022, 2023, 2024],
    segment: 'Luxury European',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 07 NX',
  },
  {
    brand: 'Volkswagen',
    model: 'Virtus GT',
    years: [2022, 2023, 2024],
    segment: 'Midsize Premium',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 07 MP',
  },
  {
    brand: 'Volkswagen',
    model: 'Taigun',
    years: [2021, 2022, 2023, 2024],
    segment: 'Midsize Premium',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 09 MT',
  },
  {
    brand: 'Mercedes-Benz',
    model: 'C-Class / C220d',
    years: [2018, 2019, 2020, 2021, 2022, 2023, 2024],
    segment: 'Luxury European',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 07 MF',
  },
  {
    brand: 'Mercedes-Benz',
    model: 'E-Class / E220d',
    years: [2018, 2019, 2020, 2021, 2022, 2023, 2024],
    segment: 'Luxury European',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 09 ME',
  },
  {
    brand: 'Honda Cars',
    model: 'City 5th Gen',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Midsize Premium',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 09 MH',
  },
  {
    brand: 'Honda Cars',
    model: 'Elevate',
    years: [2023, 2024],
    segment: 'Midsize Premium',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 09 ME',
  },
  {
    brand: 'Toyota',
    model: 'Fortuner',
    years: [2018, 2019, 2020, 2021, 2022, 2023, 2024],
    segment: 'Rugged SUV',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 09 TF',
  },
  {
    brand: 'Toyota',
    model: 'Innova Crysta / Hycross',
    years: [2018, 2019, 2020, 2021, 2022, 2023, 2024],
    segment: 'Midsize Premium',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 08 TI',
  },
  {
    brand: 'Tata',
    model: 'Nexon / Nexon EV',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Compact Standard',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 09 TN',
  },
  {
    brand: 'Tata',
    model: 'Harrier / Safari',
    years: [2019, 2020, 2021, 2022, 2023, 2024],
    segment: 'Rugged SUV',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 07 TH',
  },
  {
    brand: 'Maruti Suzuki',
    model: 'Swift / Baleno',
    years: [2018, 2019, 2020, 2021, 2022, 2023, 2024],
    segment: 'Compact Standard',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 09 MS',
  },
  {
    brand: 'Maruti Suzuki',
    model: 'Grand Vitara / Brezza',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Compact Standard',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 09 GV',
  },
  {
    brand: 'Mahindra',
    model: 'XUV700',
    years: [2021, 2022, 2023, 2024],
    segment: 'Rugged SUV',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 09 MX',
  },
  {
    brand: 'Mahindra',
    model: 'Thar / Scorpio-N',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Rugged SUV',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 08 MT',
  },
  {
    brand: 'Audi',
    model: 'A4 / A6',
    years: [2019, 2020, 2021, 2022, 2023, 2024],
    segment: 'Luxury European',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 09 MV',
  },
  {
    brand: 'Audi',
    model: 'Q5 / Q7',
    years: [2019, 2020, 2021, 2022, 2023, 2024],
    segment: 'Luxury European',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 09 MV',
  },

  // ================= 2-WHEELERS (BIKES & SCOOTERS) =================
  {
    brand: 'Royal Enfield',
    model: 'Classic 350',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Premium Cruiser',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 RE',
  },
  {
    brand: 'Royal Enfield',
    model: 'Hunter 350',
    years: [2022, 2023, 2024],
    segment: 'Premium Cruiser',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 RH',
  },
  {
    brand: 'Royal Enfield',
    model: 'Himalayan 450',
    years: [2021, 2022, 2023, 2024],
    segment: 'Sports & Tourer',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 HM',
  },
  {
    brand: 'Royal Enfield',
    model: 'Meteor 350',
    years: [2021, 2022, 2023, 2024],
    segment: 'Premium Cruiser',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 07 RM',
  },
  {
    brand: 'Honda Two-Wheelers',
    model: 'Activa 6G / 125',
    years: [2019, 2020, 2021, 2022, 2023, 2024],
    segment: 'Scooter / Moped',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 08 HA',
  },
  {
    brand: 'Honda Two-Wheelers',
    model: 'Shine 125',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Commuter Bike',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 HS',
  },
  {
    brand: 'Honda Two-Wheelers',
    model: 'CB350 H\'ness / RS',
    years: [2021, 2022, 2023, 2024],
    segment: 'Premium Cruiser',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 HC',
  },
  {
    brand: 'Yamaha',
    model: 'MT-15 V2',
    years: [2021, 2022, 2023, 2024],
    segment: 'Sports & Tourer',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 YM',
  },
  {
    brand: 'Yamaha',
    model: 'YZF-R15 V4',
    years: [2021, 2022, 2023, 2024],
    segment: 'Sports & Tourer',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 YR',
  },
  {
    brand: 'Yamaha',
    model: 'FZ-S FI V4',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Sports & Tourer',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 07 YF',
  },
  {
    brand: 'Yamaha',
    model: 'Aerox 155',
    years: [2022, 2023, 2024],
    segment: 'Scooter / Moped',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 YA',
  },
  {
    brand: 'TVS',
    model: 'Jupiter 110 / 125',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Scooter / Moped',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 07 TJ',
  },
  {
    brand: 'TVS',
    model: 'Apache RTR 160 / 200 4V',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Sports & Tourer',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 TA',
  },
  {
    brand: 'TVS',
    model: 'Raider 125',
    years: [2022, 2023, 2024],
    segment: 'Commuter Bike',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 TR',
  },
  {
    brand: 'TVS',
    model: 'Ntorq 125',
    years: [2021, 2022, 2023, 2024],
    segment: 'Scooter / Moped',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 TN',
  },
  {
    brand: 'Bajaj',
    model: 'Pulsar 150 / NS200',
    years: [2019, 2020, 2021, 2022, 2023, 2024],
    segment: 'Sports & Tourer',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 BP',
  },
  {
    brand: 'Bajaj',
    model: 'Dominar 400',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Sports & Tourer',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 07 BD',
  },
  {
    brand: 'Bajaj',
    model: 'Platina 110',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Commuter Bike',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 08 BP',
  },
  {
    brand: 'Bajaj',
    model: 'Chetak EV',
    years: [2022, 2023, 2024],
    segment: 'Scooter / Moped',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 BC',
  },
  {
    brand: 'KTM',
    model: 'Duke 200 / 250 / 390',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Sports & Tourer',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 KD',
  },
  {
    brand: 'KTM',
    model: 'RC 200 / 390',
    years: [2021, 2022, 2023, 2024],
    segment: 'Sports & Tourer',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 KR',
  },
  {
    brand: 'Hero MotoCorp',
    model: 'Splendor Plus',
    years: [2019, 2020, 2021, 2022, 2023, 2024],
    segment: 'Commuter Bike',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 08 HS',
  },
  {
    brand: 'Hero MotoCorp',
    model: 'HF Deluxe',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Commuter Bike',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 07 HD',
  },
  {
    brand: 'Hero MotoCorp',
    model: 'Xpulse 200 4V',
    years: [2021, 2022, 2023, 2024],
    segment: 'Sports & Tourer',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 HX',
  },
  {
    brand: 'Suzuki Two-Wheelers',
    model: 'Access 125',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Scooter / Moped',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 SA',
  },
  {
    brand: 'Suzuki Two-Wheelers',
    model: 'Gixxer 150 / 250',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Sports & Tourer',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 SG',
  },
  {
    brand: 'Ather',
    model: '450X Gen 3',
    years: [2022, 2023, 2024],
    segment: 'Scooter / Moped',
    vehicleType: '2-Wheeler',
    defaultRegPrefix: 'TS 09 EA',
  },
];

export const CATALOG_PARTS: CatalogPart[] = [
  // 4-Wheeler Core Parts
  {
    id: 'part-oil-full-synth',
    name: 'OEM Full Synthetic Engine Oil (4L–6L)',
    category: 'Fluids & Lubricants',
    partNumberPattern: 'LUB-SYN-SPEC',
    description: 'Vehicle-specific API SP / ACEA C3 / OEM approved synthetic grade with copper drain seal.',
    vehicleType: '4-Wheeler',
    pricesBySegment: {
      'Compact Standard': 2450,
      'Midsize Premium': 3600,
      'Rugged SUV': 4400,
      'Luxury European': 7200,
      'Commuter Bike': 750,
      'Scooter / Moped': 650,
      'Sports & Tourer': 1250,
      'Premium Cruiser': 1650,
    },
  },
  {
    id: 'part-oil-filter',
    name: 'OEM Oil Filter Cartridge & O-Ring Seal',
    category: 'Filters',
    partNumberPattern: 'FLT-ENG-OIL',
    description: 'Micro-pleated cellulose oil filter element rated for 15,000 km intervals.',
    vehicleType: '4-Wheeler',
    pricesBySegment: {
      'Compact Standard': 380,
      'Midsize Premium': 480,
      'Rugged SUV': 680,
      'Luxury European': 1450,
      'Commuter Bike': 120,
      'Scooter / Moped': 110,
      'Sports & Tourer': 180,
      'Premium Cruiser': 220,
    },
  },
  {
    id: 'part-air-filter',
    name: 'Engine Air Intake Filter Element',
    category: 'Filters',
    partNumberPattern: 'FLT-INT-AIR',
    description: 'High-flow pleated air filter preventing particulate ingestion into turbo / throttle body.',
    vehicleType: '4-Wheeler',
    pricesBySegment: {
      'Compact Standard': 450,
      'Midsize Premium': 720,
      'Rugged SUV': 980,
      'Luxury European': 1850,
      'Commuter Bike': 220,
      'Scooter / Moped': 240,
      'Sports & Tourer': 380,
      'Premium Cruiser': 450,
    },
  },
  {
    id: 'part-cabin-filter',
    name: 'Activated Carbon PM2.5 Cabin Air Filter',
    category: 'Filters',
    partNumberPattern: 'FLT-AC-CAB',
    description: 'Electrostatic activated charcoal layer capturing smog, pollen, and allergens.',
    vehicleType: '4-Wheeler',
    pricesBySegment: {
      'Compact Standard': 650,
      'Midsize Premium': 950,
      'Rugged SUV': 1200,
      'Luxury European': 2400,
      'Commuter Bike': 0,
      'Scooter / Moped': 0,
      'Sports & Tourer': 0,
      'Premium Cruiser': 0,
    },
  },
  {
    id: 'part-brake-pads-front',
    name: 'OEM Ceramic Front Brake Pad Set',
    category: 'Braking',
    partNumberPattern: 'BRK-PAD-FRT',
    description: 'Low-dust copper-free ceramic friction compound with anti-squeal shims and wear sensor.',
    vehicleType: '4-Wheeler',
    pricesBySegment: {
      'Compact Standard': 2800,
      'Midsize Premium': 6800,
      'Rugged SUV': 7400,
      'Luxury European': 11800,
      'Commuter Bike': 380,
      'Scooter / Moped': 320,
      'Sports & Tourer': 950,
      'Premium Cruiser': 1200,
    },
  },
  {
    id: 'part-brake-pads-rear',
    name: 'OEM Ceramic Rear Brake Pad / Shoe Set',
    category: 'Braking',
    partNumberPattern: 'BRK-PAD-RR',
    description: 'Calibrated rear axle friction set compatible with electronic parking brake servos.',
    vehicleType: '4-Wheeler',
    pricesBySegment: {
      'Compact Standard': 2200,
      'Midsize Premium': 4200,
      'Rugged SUV': 5600,
      'Luxury European': 9400,
      'Commuter Bike': 280,
      'Scooter / Moped': 280,
      'Sports & Tourer': 750,
      'Premium Cruiser': 950,
    },
  },
  {
    id: 'part-brake-fluid',
    name: 'DOT 4 High-Boiling Hydraulic Brake Fluid',
    category: 'Fluids & Lubricants',
    partNumberPattern: 'FLUID-DOT4-HT',
    description: 'Dry boiling point >265°C low-viscosity fluid for ABS modulation.',
    vehicleType: 'All',
    pricesBySegment: {
      'Compact Standard': 1200,
      'Midsize Premium': 1600,
      'Rugged SUV': 1900,
      'Luxury European': 2800,
      'Commuter Bike': 350,
      'Scooter / Moped': 350,
      'Sports & Tourer': 450,
      'Premium Cruiser': 550,
    },
  },
  {
    id: 'part-coolant-flush',
    name: 'OAT Long-Life Coolant Fluid (Premix)',
    category: 'Engine & Cooling',
    partNumberPattern: 'COOL-OAT-SPEC',
    description: 'Silicate-free organic acid technology coolant preventing radiator scale.',
    vehicleType: 'All',
    pricesBySegment: {
      'Compact Standard': 1400,
      'Midsize Premium': 2600,
      'Rugged SUV': 3100,
      'Luxury European': 4600,
      'Commuter Bike': 450,
      'Scooter / Moped': 450,
      'Sports & Tourer': 650,
      'Premium Cruiser': 750,
    },
  },
  {
    id: 'part-spark-plugs',
    name: 'Laser Iridium Spark Plug Set',
    category: 'Engine & Cooling',
    partNumberPattern: 'IGN-PLUG-IRID',
    description: 'Fine-wire laser-welded iridium electrode providing optimal flame kernel.',
    vehicleType: 'All',
    pricesBySegment: {
      'Compact Standard': 1800,
      'Midsize Premium': 3200,
      'Rugged SUV': 3800,
      'Luxury European': 6400,
      'Commuter Bike': 250,
      'Scooter / Moped': 250,
      'Sports & Tourer': 450,
      'Premium Cruiser': 550,
    },
  },
  {
    id: 'part-wiper-set',
    name: 'Bosch ClearAdvantage Aerodynamic Wiper Blades (Set)',
    category: 'Wipers & Exterior',
    partNumberPattern: 'WIP-AERO-SET',
    description: 'Graphite-coated rubber beam blades for streak-free wiping in heavy rain.',
    vehicleType: '4-Wheeler',
    pricesBySegment: {
      'Compact Standard': 1100,
      'Midsize Premium': 1450,
      'Rugged SUV': 1650,
      'Luxury European': 2600,
      'Commuter Bike': 0,
      'Scooter / Moped': 0,
      'Sports & Tourer': 0,
      'Premium Cruiser': 0,
    },
  },

  // ================= 2-WHEELER SPECIFIC PARTS =================
  {
    id: 'part-bike-oil-full-synth',
    name: 'Motul / Castrol 4T 100% Synthetic Bike Engine Oil (1L–2.5L)',
    category: 'Fluids & Lubricants',
    partNumberPattern: 'BIKE-4T-SYN',
    description: 'JASO MA2 / API SN ester-grade high-temperature shear-stable motorcycle lubricant.',
    vehicleType: '2-Wheeler',
    pricesBySegment: {
      'Commuter Bike': 680,
      'Scooter / Moped': 620,
      'Sports & Tourer': 1250,
      'Premium Cruiser': 1550,
      'Compact Standard': 1800,
      'Midsize Premium': 2200,
      'Rugged SUV': 2600,
      'Luxury European': 3200,
    },
  },
  {
    id: 'part-bike-chain-sprocket',
    name: 'Rolon Heavy-Duty Brass O-Ring Drive Chain & Sprocket Kit',
    category: 'Drivetrain & Chain',
    partNumberPattern: 'CHN-BRS-ORNG',
    description: 'Pre-stretched Japanese alloy O-ring sealed chain with precision induction-hardened sprockets.',
    vehicleType: '2-Wheeler',
    pricesBySegment: {
      'Commuter Bike': 1150,
      'Scooter / Moped': 0,
      'Sports & Tourer': 2600,
      'Premium Cruiser': 3200,
      'Compact Standard': 0,
      'Midsize Premium': 0,
      'Rugged SUV': 0,
      'Luxury European': 0,
    },
  },
  {
    id: 'part-bike-brake-pads',
    name: 'Brembo / Bybre Front Disc Ceramic Brake Pad Set',
    category: 'Braking',
    partNumberPattern: 'BIKE-PAD-FRT',
    description: 'Anti-fade copper-infused ceramic motorcycle brake pads with rotor-friendly friction profile.',
    vehicleType: '2-Wheeler',
    pricesBySegment: {
      'Commuter Bike': 380,
      'Scooter / Moped': 320,
      'Sports & Tourer': 850,
      'Premium Cruiser': 1100,
      'Compact Standard': 2200,
      'Midsize Premium': 3400,
      'Rugged SUV': 4200,
      'Luxury European': 6800,
    },
  },
  {
    id: 'part-bike-drum-shoes',
    name: 'Asbestos-Free Rear Drum Brake Shoe Set',
    category: 'Braking',
    partNumberPattern: 'BIKE-SHOE-RR',
    description: 'High-friction bonded lining with heat dissipation groves for drums and commuter wheels.',
    vehicleType: '2-Wheeler',
    pricesBySegment: {
      'Commuter Bike': 280,
      'Scooter / Moped': 280,
      'Sports & Tourer': 420,
      'Premium Cruiser': 490,
      'Compact Standard': 1200,
      'Midsize Premium': 1500,
      'Rugged SUV': 1800,
      'Luxury European': 2400,
    },
  },
  {
    id: 'part-scooter-drive-belt',
    name: 'Bando / Gates Reinforced CVT Drive Belt & Roller Weights',
    category: 'Drivetrain & Chain',
    partNumberPattern: 'CVT-BELT-SPEC',
    description: 'High-tensile aramid cord variator drive belt preventing slippage and shudder in scooters.',
    vehicleType: '2-Wheeler',
    pricesBySegment: {
      'Commuter Bike': 0,
      'Scooter / Moped': 880,
      'Sports & Tourer': 0,
      'Premium Cruiser': 0,
      'Compact Standard': 0,
      'Midsize Premium': 0,
      'Rugged SUV': 0,
      'Luxury European': 0,
    },
  },
  {
    id: 'part-bike-battery-agm',
    name: 'Amaron / Exide Pro Bike 12V VRLA-AGM Sealed Battery',
    category: 'Electrical',
    partNumberPattern: 'BAT-AGM-BIKE',
    description: 'Spill-proof absorbed glass mat battery with high cranking amps for instant push-button start.',
    vehicleType: '2-Wheeler',
    pricesBySegment: {
      'Commuter Bike': 1150,
      'Scooter / Moped': 1100,
      'Sports & Tourer': 1650,
      'Premium Cruiser': 2200,
      'Compact Standard': 3800,
      'Midsize Premium': 5800,
      'Rugged SUV': 6800,
      'Luxury European': 14500,
    },
  },
];

export const CATALOG_SERVICES: CatalogService[] = [
  // 4-Wheeler Services
  {
    id: 'serv-periodic-doorstep',
    name: 'Periodic Service & Filter Installation',
    category: 'Scheduled Maintenance',
    laborHours: 1.5,
    description: 'Complete oil sump draining, filter replacement, torque audit, and fluid level inspection.',
    vehicleType: '4-Wheeler',
    pricesBySegment: {
      'Compact Standard': 2200,
      'Midsize Premium': 3800,
      'Rugged SUV': 4400,
      'Luxury European': 5800,
      'Commuter Bike': 799,
      'Scooter / Moped': 799,
      'Sports & Tourer': 999,
      'Premium Cruiser': 1299,
    },
  },
  {
    id: 'serv-brake-installation',
    name: 'Front & Rear Brake Caliper Service & Pad Installation',
    category: 'Braking & Suspension',
    laborHours: 1.2,
    description: 'Caliper slide pin lubrication, rotor runout micrometer measurement, and piston reset.',
    vehicleType: '4-Wheeler',
    pricesBySegment: {
      'Compact Standard': 1600,
      'Midsize Premium': 2800,
      'Rugged SUV': 3200,
      'Luxury European': 4600,
      'Commuter Bike': 350,
      'Scooter / Moped': 350,
      'Sports & Tourer': 650,
      'Premium Cruiser': 850,
    },
  },
  {
    id: 'serv-obd-telemetry',
    name: '50-Point OBD-II ECU Telemetry & Safety Audit',
    category: 'Diagnostic & Inspection',
    laborHours: 0.8,
    description: 'Full dealer-grade scan across engine, transmission, ABS, airbag, and battery modules.',
    vehicleType: 'All',
    pricesBySegment: {
      'Compact Standard': 999,
      'Midsize Premium': 1499,
      'Rugged SUV': 1699,
      'Luxury European': 2499,
      'Commuter Bike': 499,
      'Scooter / Moped': 499,
      'Sports & Tourer': 699,
      'Premium Cruiser': 799,
    },
  },
  {
    id: 'serv-pressurized-brake-flush',
    name: 'Pressurized Brake Hydraulic Power Bleeding',
    category: 'Braking & Suspension',
    laborHours: 1.0,
    description: 'Pneumatic power flush expelling moisture and micro-air bubbles through all calipers.',
    vehicleType: 'All',
    pricesBySegment: {
      'Compact Standard': 1400,
      'Midsize Premium': 2200,
      'Rugged SUV': 2600,
      'Luxury European': 3400,
      'Commuter Bike': 399,
      'Scooter / Moped': 399,
      'Sports & Tourer': 550,
      'Premium Cruiser': 650,
    },
  },
  {
    id: 'serv-foam-wash-ceramic',
    name: 'Dual-Stage Foam Wash & Ceramic Sealant',
    category: 'Detailing & Wash',
    laborHours: 1.0,
    description: 'pH-neutral snow foam wash, underbody jet rinse, wheel de-ironing, and ceramic spray coat.',
    vehicleType: 'All',
    pricesBySegment: {
      'Compact Standard': 1299,
      'Midsize Premium': 1499,
      'Rugged SUV': 1799,
      'Luxury European': 2299,
      'Commuter Bike': 499,
      'Scooter / Moped': 499,
      'Sports & Tourer': 649,
      'Premium Cruiser': 799,
    },
  },

  // ================= 2-WHEELER SPECIFIC SERVICES =================
  {
    id: 'serv-bike-periodic-doorstep',
    name: 'Periodic Motorcycle Service & 4T Lube',
    category: 'Scheduled Maintenance',
    laborHours: 1.0,
    description: 'Engine oil drain & fresh 4T synthetic refill, spark plug gap check, carburettor/injector clean, clutch & throttle free-play adjustment.',
    vehicleType: '2-Wheeler',
    pricesBySegment: {
      'Commuter Bike': 799,
      'Scooter / Moped': 799,
      'Sports & Tourer': 999,
      'Premium Cruiser': 1299,
      'Compact Standard': 2200,
      'Midsize Premium': 3200,
      'Rugged SUV': 3800,
      'Luxury European': 4800,
    },
  },
  {
    id: 'serv-scooter-overhaul-doorstep',
    name: 'Scooter CVT Overhaul & Variator Clean',
    category: 'Scheduled Maintenance',
    laborHours: 1.2,
    description: 'CVT housing de-dusting, variator rollers & clutch shoe degreasing, gear oil replacement, and 30-point mobile health check.',
    vehicleType: '2-Wheeler',
    pricesBySegment: {
      'Commuter Bike': 699,
      'Scooter / Moped': 899,
      'Sports & Tourer': 999,
      'Premium Cruiser': 1199,
      'Compact Standard': 2000,
      'Midsize Premium': 2800,
      'Rugged SUV': 3400,
      'Luxury European': 4200,
    },
  },
  {
    id: 'serv-bike-chain-service',
    name: 'Drive Chain Ultrasonic Clean, Degrease & Wax Lubrication',
    category: 'Chain & Drivetrain',
    laborHours: 0.6,
    description: 'Deep solvent wash removing road grit, brass brush link inspection, slack tension adjustment to 25mm spec, and high-tack synthetic wax coat.',
    vehicleType: '2-Wheeler',
    pricesBySegment: {
      'Commuter Bike': 299,
      'Scooter / Moped': 0,
      'Sports & Tourer': 450,
      'Premium Cruiser': 499,
      'Compact Standard': 0,
      'Midsize Premium': 0,
      'Rugged SUV': 0,
      'Luxury European': 0,
    },
  },
  {
    id: 'serv-bike-brake-service',
    name: 'Front Disc & Rear Drum Brake Caliper Overhaul',
    category: 'Braking & Suspension',
    laborHours: 0.8,
    description: 'Brake pad deglazing, caliper slide pin greasing, hydraulic fluid top-up, and rear drum cam lubrication.',
    vehicleType: '2-Wheeler',
    pricesBySegment: {
      'Commuter Bike': 399,
      'Scooter / Moped': 399,
      'Sports & Tourer': 599,
      'Premium Cruiser': 699,
      'Compact Standard': 1400,
      'Midsize Premium': 1900,
      'Rugged SUV': 2200,
      'Luxury European': 2800,
    },
  },
];

export const PRELOADED_PACKAGES: PreloadedPackage[] = [
  // 4-Wheeler Packages
  {
    id: 'pkg-annual-service',
    name: 'Car Annual Periodic Maintenance',
    description: 'Synthetic engine oil, OEM oil filter, air filter, cabin charcoal filter & 50-point diagnostic check.',
    serviceType: 'Major service',
    vehicleType: '4-Wheeler',
    partIds: ['part-oil-full-synth', 'part-oil-filter', 'part-air-filter', 'part-cabin-filter'],
    serviceIds: ['serv-periodic-doorstep', 'serv-obd-telemetry'],
  },
  {
    id: 'pkg-brake-overhaul',
    name: 'Car Front Brake Renewal & Fluid Flush',
    description: 'OEM ceramic front brake pads, micrometer verification, caliper servicing & pressurized DOT 4 fluid flush.',
    serviceType: 'Repair & service',
    vehicleType: '4-Wheeler',
    partIds: ['part-brake-pads-front', 'part-brake-fluid'],
    serviceIds: ['serv-brake-installation', 'serv-pressurized-brake-flush'],
  },
  {
    id: 'pkg-monsoon-care',
    name: 'Car Monsoon Hydrophobic Wash & Wiper Protection',
    description: 'Dual-stage foam wash, paint ceramic coating, streak-free aerodynamic wiper blade installation & fluid top-up.',
    serviceType: 'Wash & wipe',
    vehicleType: '4-Wheeler',
    partIds: ['part-wiper-set'],
    serviceIds: ['serv-foam-wash-ceramic'],
  },
  {
    id: 'pkg-inspection-diagnostic',
    name: '50-Point Pre-Purchase & Roadworthiness Audit',
    description: 'Full dealer-grade OBD ECU telemetry scan, brake micrometer check, battery CCA health test & test report.',
    serviceType: 'Inspection only',
    vehicleType: 'All',
    partIds: [],
    serviceIds: ['serv-obd-telemetry'],
  },

  // 2-Wheeler Packages
  {
    id: 'pkg-bike-annual',
    name: 'Bike Annual Service & Chain Lube',
    description: '100% synthetic 4T engine oil, OEM oil filter, spark plug check, ultrasonic chain clean & tension calibration.',
    serviceType: 'Regular service',
    vehicleType: '2-Wheeler',
    partIds: ['part-bike-oil-full-synth', 'part-oil-filter'],
    serviceIds: ['serv-bike-periodic-doorstep', 'serv-bike-chain-service'],
  },
  {
    id: 'pkg-scooter-overhaul',
    name: 'Scooter Comprehensive Overhaul Package',
    description: 'Fresh 4T engine oil & gear oil, CVT transmission variator & clutch clean, air filter replacement & brake tuning.',
    serviceType: 'Regular service',
    vehicleType: '2-Wheeler',
    partIds: ['part-bike-oil-full-synth', 'part-air-filter'],
    serviceIds: ['serv-scooter-overhaul-doorstep', 'serv-bike-brake-service'],
  },
  {
    id: 'pkg-bike-chain-brakes',
    name: 'Motorcycle Brake Overhaul & Drive Chain Renewal',
    description: 'Front ceramic disc brake pads, rear drum adjustment, DOT 4 hydraulic bleed, and drive chain ultrasonic deep lube.',
    serviceType: 'Repair & service',
    vehicleType: '2-Wheeler',
    partIds: ['part-bike-brake-pads', 'part-brake-fluid'],
    serviceIds: ['serv-bike-brake-service', 'serv-bike-chain-service'],
  },
  {
    id: 'pkg-bike-wash-polish',
    name: 'Bike Snow Foam Wash & Teflon Polish',
    description: 'pH-neutral snow foam wash, engine block degrease, chain ultrasonic lube, and high-gloss Teflon protective coat.',
    serviceType: 'Wash & wipe',
    vehicleType: '2-Wheeler',
    partIds: [],
    serviceIds: ['serv-foam-wash-ceramic', 'serv-bike-chain-service'],
  },
];

// Helper to determine if a string or model is a 2-wheeler
export function isTwoWheeler(vehicleStrOrModel: string): boolean {
  const s = (vehicleStrOrModel || '').toLowerCase();
  const bikeKeywords = [
    'bullet',
    'classic 350',
    'hunter',
    'meteor',
    'himalayan',
    'royal enfield',
    'activa',
    'jupiter',
    'ntorq',
    'shine',
    'splendor',
    'pulsar',
    'dominar',
    'duke',
    'rc 200',
    'rc 390',
    'mt-15',
    'r15',
    'fz',
    'aerox',
    'access',
    'gixxer',
    'burgman',
    'chetak',
    'ather',
    'xpulse',
    'bike',
    'scooter',
    'motorcycle',
    '2-wheeler',
  ];
  return bikeKeywords.some((kw) => s.includes(kw));
}

// Helper to find a vehicle model object or default to Midsize Premium
export function findVehicleModel(brandOrSearch: string, modelStr?: string): VehicleModel {
  const brandNorm = (brandOrSearch || '').toLowerCase();
  const modelNorm = (modelStr || '').toLowerCase();

  const found = VEHICLE_MODELS.find((vm) => {
    const brandMatch = brandNorm.includes(vm.brand.toLowerCase());
    const modelMatch = modelNorm ? modelNorm.includes(vm.model.toLowerCase()) : brandNorm.includes(vm.model.toLowerCase());
    return brandMatch && (modelMatch || !modelStr);
  });

  if (found) return found;

  if (isTwoWheeler(brandOrSearch + ' ' + (modelStr || ''))) {
    return {
      brand: 'Royal Enfield',
      model: 'Classic 350',
      years: [2021, 2022, 2023, 2024],
      segment: 'Premium Cruiser',
      vehicleType: '2-Wheeler',
      defaultRegPrefix: 'TS 09 RE',
    };
  }

  return {
    brand: 'Hyundai',
    model: 'Creta',
    years: [2020, 2021, 2022, 2023, 2024],
    segment: 'Midsize Premium',
    vehicleType: '4-Wheeler',
    defaultRegPrefix: 'TS 09 MJ',
  };
}

// Parse vehicle string like "2021 Hyundai Creta · TS 09 MJ 2846" or "2022 Royal Enfield Classic 350 · TS 09 RE 3500"
export function parseVehicleInfo(vehicleStr: string): {
  year: number;
  brand: string;
  model: string;
  segment: VehicleModel['segment'];
  vehicleType: VehicleType;
  registration: string;
} {
  const cleaned = vehicleStr || '';
  const parts = cleaned.split('·').map((s) => s.trim());
  const makeModelPart = parts[0] || '';
  const regPart = parts[1] || 'TS 09 AB 1234';

  const yearMatch = makeModelPart.match(/\b(201\d|202\d)\b/);
  const year = yearMatch ? parseInt(yearMatch[1], 10) : 2022;

  const twoWheelerCheck = isTwoWheeler(makeModelPart);

  let matchedBrand = twoWheelerCheck ? 'Royal Enfield' : 'Hyundai';
  let matchedModel = twoWheelerCheck ? 'Classic 350' : 'Creta';
  let matchedSegment: VehicleModel['segment'] = twoWheelerCheck ? 'Premium Cruiser' : 'Midsize Premium';
  let matchedType: VehicleType = twoWheelerCheck ? '2-Wheeler' : '4-Wheeler';

  for (const vm of VEHICLE_MODELS) {
    if (makeModelPart.toLowerCase().includes(vm.brand.toLowerCase())) {
      matchedBrand = vm.brand;
      matchedType = vm.vehicleType;
      if (makeModelPart.toLowerCase().includes(vm.model.toLowerCase())) {
        matchedModel = vm.model;
        matchedSegment = vm.segment;
        break;
      }
      matchedModel = vm.model;
      matchedSegment = vm.segment;
    }
  }

  return {
    year,
    brand: matchedBrand,
    model: matchedModel,
    segment: matchedSegment,
    vehicleType: matchedType,
    registration: regPart,
  };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

// Get price for a specific part given the vehicle segment
export function getPartPriceForVehicle(partId: string, segment: VehicleModel['segment']): number {
  const part = CATALOG_PARTS.find((p) => p.id === partId);
  if (!part) return 1500;
  return part.pricesBySegment[segment] ?? 1500;
}

// Get price for a specific service given the vehicle segment
export function getServicePriceForVehicle(serviceId: string, segment: VehicleModel['segment']): number {
  const serv = CATALOG_SERVICES.find((s) => s.id === serviceId);
  if (!serv) return 2000;
  return serv.pricesBySegment[segment] ?? 2000;
}

// Build preloaded cost items for a selected package given the vehicle segment
export function buildPackageCostItems(
  packageId: string,
  segment: VehicleModel['segment'],
  vehicleLabel?: string
): { id: string; label: string; amount: number; kind: 'Service' | 'Parts' }[] {
  const pkg = PRELOADED_PACKAGES.find((p) => p.id === packageId);
  if (!pkg) return [];

  const items: { id: string; label: string; amount: number; kind: 'Service' | 'Parts' }[] = [];

  for (const servId of pkg.serviceIds) {
    const serv = CATALOG_SERVICES.find((s) => s.id === servId);
    if (serv) {
      const price = serv.pricesBySegment[segment] ?? 1500;
      if (price > 0) {
        items.push({
          id: `c-srv-${serv.id}-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
          label: `${serv.name}${vehicleLabel ? ` (${vehicleLabel})` : ''}`,
          amount: price,
          kind: 'Service',
        });
      }
    }
  }

  for (const partId of pkg.partIds) {
    const part = CATALOG_PARTS.find((p) => p.id === partId);
    if (part) {
      const price = part.pricesBySegment[segment] ?? 1200;
      if (price > 0) {
        items.push({
          id: `c-prt-${part.id}-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
          label: `${part.name}${vehicleLabel ? ` [${part.partNumberPattern}]` : ''}`,
          amount: price,
          kind: 'Parts',
        });
      }
    }
  }

  return items;
}

// DYNAMIC CATALOG STORE (SYNCED WITH FIRESTORE; IN-MEMORY CACHE + LOCAL FALLBACK)
const STORAGE_KEYS = {
  MODELS: 'mechamo_vehicle_models_catalog',
  PARTS: 'mechamo_parts_catalog',
  SERVICES: 'mechamo_services_catalog',
};

let runtimeModels: VehicleModel[] | null = null;
let runtimeParts: CatalogPart[] | null = null;
let runtimeServices: CatalogService[] | null = null;
const catalogListeners = new Set<() => void>();

export function notifyCatalogUpdated() {
  catalogListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  });
}

export function subscribeCatalogUpdates(listener: () => void): () => void {
  catalogListeners.add(listener);
  return () => {
    catalogListeners.delete(listener);
  };
}

export function applyRemoteCatalogSnapshot(snapshot: {
  models?: VehicleModel[];
  parts?: CatalogPart[];
  services?: CatalogService[];
}) {
  let changed = false;
  if (snapshot.models && snapshot.models.length > 0) {
    runtimeModels = snapshot.models;
    changed = true;
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.MODELS, JSON.stringify(snapshot.models));
    }
  }
  if (snapshot.parts && snapshot.parts.length > 0) {
    runtimeParts = snapshot.parts;
    changed = true;
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.PARTS, JSON.stringify(snapshot.parts));
    }
  }
  if (snapshot.services && snapshot.services.length > 0) {
    runtimeServices = snapshot.services;
    changed = true;
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(snapshot.services));
    }
  }
  if (changed) notifyCatalogUpdated();
}

export function getStoredVehicleModels(): VehicleModel[] {
  if (runtimeModels && runtimeModels.length > 0) return runtimeModels;
  if (typeof window === 'undefined') return VEHICLE_MODELS;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MODELS);
    if (!raw) return VEHICLE_MODELS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      runtimeModels = parsed;
      return parsed;
    }
  } catch {
    // fallback to initial catalog
  }
  return VEHICLE_MODELS;
}

export function saveStoredVehicleModels(models: VehicleModel[]) {
  runtimeModels = models;
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEYS.MODELS, JSON.stringify(models));
  }
  notifyCatalogUpdated();
}

export function getStoredCatalogParts(): CatalogPart[] {
  if (runtimeParts && runtimeParts.length > 0) return runtimeParts;
  if (typeof window === 'undefined') return CATALOG_PARTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PARTS);
    if (!raw) return CATALOG_PARTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      runtimeParts = parsed;
      return parsed;
    }
  } catch {
    // fallback
  }
  return CATALOG_PARTS;
}

export function saveStoredCatalogParts(parts: CatalogPart[]) {
  runtimeParts = parts;
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEYS.PARTS, JSON.stringify(parts));
  }
  notifyCatalogUpdated();
}

export function getStoredCatalogServices(): CatalogService[] {
  if (runtimeServices && runtimeServices.length > 0) return runtimeServices;
  if (typeof window === 'undefined') return CATALOG_SERVICES;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SERVICES);
    if (!raw) return CATALOG_SERVICES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      runtimeServices = parsed;
      return parsed;
    }
  } catch {
    // fallback
  }
  return CATALOG_SERVICES;
}

export function saveStoredCatalogServices(services: CatalogService[]) {
  runtimeServices = services;
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(services));
  }
  notifyCatalogUpdated();
}

export function resetCatalogToDefault() {
  runtimeModels = null;
  runtimeParts = null;
  runtimeServices = null;
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEYS.MODELS);
    localStorage.removeItem(STORAGE_KEYS.PARTS);
    localStorage.removeItem(STORAGE_KEYS.SERVICES);
  }
  notifyCatalogUpdated();
}

/**
 * Resolves the precise Model Number of a Part for a specific vehicle path:
 * [2-Wheeler | 4-Wheeler] -> [Brand] -> [Model] -> [Year] -> [Segment] -> [Part] -> [Model Num]
 */
export function generatePartModelNumber(
  part: CatalogPart,
  context?: {
    vehicleType?: VehicleType;
    brand?: string;
    model?: string;
    year?: number;
    segment?: VehicleSegment;
  }
): string {
  if (part.partNumberPattern && !part.partNumberPattern.includes('SPEC')) {
    if (!context?.brand || !context?.model) return part.partNumberPattern;
    const bCode = context.brand.replace(/[^a-zA-Z0-9]/g, '').substring(0, 3).toUpperCase();
    const mCode = context.model.replace(/[^a-zA-Z0-9]/g, '').substring(0, 3).toUpperCase();
    const yCode = context.year ? String(context.year).slice(-2) : '24';
    return `${part.partNumberPattern}-${bCode}${mCode}${yCode}`;
  }
  const catCode = (part.category || 'PRT').substring(0, 3).toUpperCase();
  const bCode = (context?.brand || 'OEM').replace(/[^a-zA-Z0-9]/g, '').substring(0, 3).toUpperCase();
  const mCode = (context?.model || 'GEN').replace(/[^a-zA-Z0-9]/g, '').substring(0, 4).toUpperCase();
  const yCode = context?.year ? String(context.year).slice(-2) : '24';
  return `OEM-${catCode}-${bCode}-${mCode}-${yCode}`;
}

/**
 * Resolves the exact price of a spare part for a vehicle segment or custom path override
 */
export function getPartPriceForPath(part: CatalogPart, segment: VehicleSegment): number {
  if (typeof part.customPrice === 'number' && part.customPrice > 0) {
    return part.customPrice;
  }
  return part.pricesBySegment[segment] ?? 1200;
}

/**
 * Resolves the exact price of a service for a vehicle segment or custom path override
 */
export function getServicePriceForPath(service: CatalogService, segment: VehicleSegment): number {
  if (typeof service.customPrice === 'number' && service.customPrice > 0) {
    return service.customPrice;
  }
  return service.pricesBySegment[segment] ?? 1500;
}
