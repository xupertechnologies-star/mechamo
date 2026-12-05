export type BookingStatus =
  | 'Requested'
  | 'Inspection booked'
  | 'Estimate shared'
  | 'In progress'
  | 'Ready for delivery'
  | 'Completed'
  | 'Cancelled';

export interface CostItem {
  id: string;
  label: string;
  amount: number;
  kind: 'Service' | 'Parts';
}

export interface EvidencePhoto {
  id: string;
  title: string;
  caption: string;
  timestamp: string;
  url: string;
  tag: 'Before' | 'Diagnostic' | 'Completed';
}

export interface InspectionTelemetry {
  brakePadFrontMm?: number;
  brakePadRearMm?: number;
  brakeRotorMm?: number;
  rotorMinSpecMm?: number;
  batteryHealthCca?: number;
  batteryRatedCca?: number;
  batteryVoltage?: number;
  tyreTreadMm?: number;
  obdCodes?: string[];
  fluidMoisturePct?: number;
  statusSummary?: string;
}

export interface WarrantyCertificate {
  certificateId: string;
  status: 'Active' | 'Pending Activation' | 'Expired';
  validity: string;
  coverageKm: string;
  activatedAt?: string;
  qrPayload?: string;
}

export interface Booking {
  id: string;
  customer_id?: string;
  assigned_agent_id?: string;
  createdAt?: string;
  updatedAt?: string;
  customer_name: string;
  phone: string;
  address: string;
  vehicle: string;
  vehicle_type?: '2-Wheeler' | '4-Wheeler';
  fuel_type?: 'Petrol' | 'Diesel' | 'CNG' | 'Hybrid' | 'Electric';
  service_type: 'Repair' | 'Regular service' | 'Inspection only' | 'Wash & wipe' | 'Repair & service' | 'Major service';
  preferred_date: string;
  preferred_time: string;
  problem_description: string;
  status: BookingStatus;
  inspection_date: string;
  inspection_time: string;
  estimated_completion: string;
  issue_note: string;
  assigned_agent: string;
  bay_unit: string;
  cost_items: CostItem[];
  customer_approved: boolean;
  payment_status: 'Pending' | 'Paid';
  delivery_confirmed: boolean;
  photos: EvidencePhoto[];
  telemetry?: InspectionTelemetry;
  warranty?: WarrantyCertificate;
  payment_method?: 'UPI' | 'Card' | 'NetBanking' | 'CashOnDelivery';
  signoff_signature?: string;
  mechanic_accepted?: boolean;
  cancelled_by?: string;
  cancellation_reason?: string;
  allocated_zone?: string;
}

export interface NotificationItem {
  id: string;
  bookingId: string;
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
}

export const STATUS_STEPS: BookingStatus[] = [
  'Requested',
  'Inspection booked',
  'Estimate shared',
  'In progress',
  'Ready for delivery',
  'Completed',
];

export const HERO_IMAGE_PATH = '/src/assets/images/hero_mobile_mechanic_bay_1791583826459.jpg';
export const BRAKE_IMAGE_PATH = '/src/assets/images/inspection_brake_caliper_1791583840141.jpg';
export const ENGINE_IMAGE_PATH = '/src/assets/images/inspection_engine_diagnostics_1791583852447.jpg';
export const AGENT_AVATAR_PATH = '/src/assets/images/avatar_field_agent_1791583865091.jpg';

export const formatINR = (amount: number): string =>
  `₹${Number(amount || 0).toLocaleString('en-IN')}`;

export interface CustomerVehicle {
  vehicle: string;
  vehicle_type?: '2-Wheeler' | '4-Wheeler';
  fuel_type: 'Petrol' | 'Diesel' | 'CNG' | 'Hybrid' | 'Electric';
  regPlate: string;
  odometerKm?: number;
}

export interface CustomerProfile {
  id: string;
  name: string;
  phone: string;
  email: string;
  default_address: string;
  default_vehicle: string;
  vehicle_type?: '2-Wheeler' | '4-Wheeler';
  fuel_type?: 'Petrol' | 'Diesel' | 'CNG' | 'Hybrid' | 'Electric';
  membership_tier: string;
  member_since: string;
  avatarUrl?: string;
  savedVehicles?: CustomerVehicle[];
}

export interface AgentProfile {
  id: string;
  staffId: string;
  securityPin: string;
  name: string;
  role: string;
  bay_unit: string;
  assigned_hub: string;
  phone: string;
  email: string;
  avatarUrl: string;
  certifications: string[];
  status: 'On Duty' | 'En Route' | 'On Break' | 'Off Duty';
}

export const DEMO_CUSTOMERS: CustomerProfile[] = [
  {
    id: 'cust-arjun-mehta',
    name: 'Arjun Mehta',
    phone: '+91 98765 43210',
    email: 'arjun.mehta@example.com',
    default_address: '24 Palm Grove, HSR Layout, Sector 2',
    default_vehicle: '2021 Hyundai Creta · KA 01 MJ 2846',
    vehicle_type: '4-Wheeler',
    fuel_type: 'Diesel',
    membership_tier: 'Mechapro Priority Fleet',
    member_since: 'April 2023',
    savedVehicles: [
      {
        vehicle: '2021 Hyundai Creta · KA 01 MJ 2846',
        vehicle_type: '4-Wheeler',
        fuel_type: 'Diesel',
        regPlate: 'KA 01 MJ 2846',
        odometerKm: 34200,
      },
      {
        vehicle: '2022 Royal Enfield Classic 350 · KA 05 RE 3500',
        vehicle_type: '2-Wheeler',
        fuel_type: 'Petrol',
        regPlate: 'KA 05 RE 3500',
        odometerKm: 14800,
      },
      {
        vehicle: '2023 Tata Nexon EV · KA 01 EA 4099',
        vehicle_type: '4-Wheeler',
        fuel_type: 'Electric',
        regPlate: 'KA 01 EA 4099',
        odometerKm: 12500,
      },
    ],
  },
  {
    id: 'cust-rhea-chakraborty',
    name: 'Rhea Chakraborty',
    phone: '+91 98201 77412',
    email: 'rhea.c@example.com',
    default_address: '802 Sobha Indraprastha, Rajajinagar',
    default_vehicle: '2022 BMW 330Li M Sport · KA 04 NB 9011',
    fuel_type: 'Petrol',
    membership_tier: 'Mechapro Executive Care',
    member_since: 'November 2023',
    savedVehicles: [
      {
        vehicle: '2022 BMW 330Li M Sport · KA 04 NB 9011',
        fuel_type: 'Petrol',
        regPlate: 'KA 04 NB 9011',
        odometerKm: 28400,
      },
    ],
  },
  {
    id: 'cust-priya-nair',
    name: 'Priya Nair',
    phone: '+91 98450 12345',
    email: 'priya.nair@example.com',
    default_address: '402 Palm Heights, Indiranagar 100ft Rd',
    default_vehicle: '2022 Honda City ZX · KA 03 NA 4421',
    fuel_type: 'Petrol',
    membership_tier: 'Mechapro Gold Member',
    member_since: 'January 2024',
    savedVehicles: [
      {
        vehicle: '2022 Honda City ZX · KA 03 NA 4421',
        fuel_type: 'Petrol',
        regPlate: 'KA 03 NA 4421',
        odometerKm: 19800,
      },
    ],
  },
];

export const DEMO_AGENTS: AgentProfile[] = [
  {
    id: 'agent-jack',
    staffId: 'MP-0914',
    securityPin: '1234',
    name: 'Jack',
    role: 'Field Diagnostics & Mechanical Specialist',
    bay_unit: 'Van Unit 05 · Mobile Bay',
    assigned_hub: 'Central Dispatch Hub',
    phone: '+91 98800 55123',
    email: 'jack@mechapro.internal',
    avatarUrl: AGENT_AVATAR_PATH,
    certifications: [
      'ASE Master Automobile Technician (A1–A8)',
      'OBD-II Diagnostic Telemetry & Fault Scan Specialist',
      'Bosch Brake & Rotor Calibrator',
    ],
    status: 'On Duty',
  },
  {
    id: 'agent-arjun-kapoor',
    staffId: 'MP-0842',
    securityPin: '4421',
    name: 'Arjun Kapoor',
    role: 'Field Lead & Diagnostics Specialist',
    bay_unit: 'Van Unit 04 · Mobile Bay',
    assigned_hub: 'HSR & Koramangala Hub',
    phone: '+91 98800 12340',
    email: 'arjun.kapoor@mechapro.internal',
    avatarUrl: AGENT_AVATAR_PATH,
    certifications: [
      'ASE Master Automobile Technician (A1–A8)',
      'Bosch Level 3 Common Rail & High-Pressure Injection',
      'Digital Micrometer & ISO Rotor Calibrator',
    ],
    status: 'On Duty',
  },
  {
    id: 'agent-vikram-rao',
    staffId: 'MP-1109',
    securityPin: '2024',
    name: 'Vikram Rao',
    role: 'Senior Powertrain & ECU Specialist',
    bay_unit: 'Van Unit 02 · Mobile Bay',
    assigned_hub: 'Indiranagar & CBD Hub',
    phone: '+91 98800 45671',
    email: 'vikram.rao@mechapro.internal',
    avatarUrl: AGENT_AVATAR_PATH,
    certifications: [
      'OEM Volkswagen-Audi Multi-ECU Diagnostics',
      'Dual Clutch DSG Fluid Dynamics & Adaptation',
    ],
    status: 'On Duty',
  },
  {
    id: 'agent-sneha-patil',
    staffId: 'MP-2415',
    securityPin: '8890',
    name: 'Sneha Patil',
    role: 'EV & High-Voltage Battery Specialist',
    bay_unit: 'Van Unit 07 · High-Voltage Bay',
    assigned_hub: 'Whitefield & Mahadevapura Hub',
    phone: '+91 98800 78912',
    email: 'sneha.patil@mechapro.internal',
    avatarUrl: AGENT_AVATAR_PATH,
    certifications: [
      'Certified High Voltage EV Safety Specialist (NFPA 70E)',
      'ARAI Hybrid & Electric Powertrain Diagnostics',
    ],
    status: 'On Duty',
  },
];

export function getStoredAgents(): AgentProfile[] {
  try {
    const raw = localStorage.getItem('mechapro_staff_agents');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Ensure Jack is present in the stored list
        const hasJack = parsed.some(
          (a: AgentProfile) =>
            a.staffId?.toUpperCase() === 'MP-0914' ||
            a.name?.toLowerCase() === 'jack' ||
            a.email?.toLowerCase().includes('jack')
        );
        if (!hasJack) {
          const jackAgent = DEMO_AGENTS.find((a) => a.staffId === 'MP-0914');
          if (jackAgent) {
            parsed.unshift(jackAgent);
            try {
              localStorage.setItem('mechapro_staff_agents', JSON.stringify(parsed));
            } catch (_) {}
          }
        }
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Failed to parse stored agents:', e);
  }
  return DEMO_AGENTS;
}

export function saveStoredAgents(agents: AgentProfile[]): void {
  try {
    localStorage.setItem('mechapro_staff_agents', JSON.stringify(agents));
  } catch (e) {
    console.warn('Failed to save stored agents:', e);
  }
}

export const LOGGED_IN_CUSTOMER: CustomerProfile = DEMO_CUSTOMERS[0];
export const DEFAULT_AGENT: AgentProfile = DEMO_AGENTS[0];

export const INITIAL_BOOKINGS: Booking[] = [
  {
    id: 'MC-240917-A7F2',
    customer_name: 'Arjun Mehta',
    phone: '+91 98765 43210',
    address: '24 Palm Grove, HSR Layout, Sector 2',
    vehicle: '2021 Hyundai Creta · KA 01 MJ 2846',
    vehicle_type: '4-Wheeler',
    fuel_type: 'Diesel',
    service_type: 'Major service',
    preferred_date: 'Today',
    preferred_time: '10:00 AM – 12:00 PM',
    problem_description:
      'Metallic brake squeal under low-speed braking and due for 40,000 km annual fluid + filter service. Please inspect front lower control arm bushings.',
    status: 'In progress',
    inspection_date: 'Today',
    inspection_time: '10:30 AM',
    estimated_completion: 'Today, 6:30 PM',
    issue_note:
      'Front brake pads measured at 18% remaining thickness (3.1mm). Cabin charcoal filter saturated. OBD-II scan clear with zero fault codes.',
    assigned_agent: 'Arjun Kapoor',
    bay_unit: 'Van Unit 04 · HSR South',
    cost_items: [
      { id: 'c-1', label: 'Annual synthetic oil & filter service', amount: 4200, kind: 'Service' },
      { id: 'c-2', label: 'OEM front ceramic brake pad set', amount: 6800, kind: 'Parts' },
      { id: 'c-3', label: 'Activated carbon cabin air filter', amount: 950, kind: 'Parts' },
    ],
    customer_approved: true,
    payment_status: 'Pending',
    delivery_confirmed: false,
    photos: [
      {
        id: 'p-1',
        title: 'Front Left Caliper & Rotor Micrometer Check',
        caption: 'Pad friction material at 3.1mm; rotor surface within 24.4mm spec.',
        timestamp: '11:15 AM',
        url: BRAKE_IMAGE_PATH,
        tag: 'Before',
      },
      {
        id: 'p-2',
        title: 'OBD-II Live Telemetry & Fuel Trim Scan',
        caption: 'All 14 ECU modules healthy; boost pressure 1.2 bar nominal.',
        timestamp: '11:42 AM',
        url: ENGINE_IMAGE_PATH,
        tag: 'Diagnostic',
      },
    ],
  },
  {
    id: 'MC-240705-K8E2',
    customer_name: 'Arjun Mehta',
    phone: '+91 98765 43210',
    address: '24 Palm Grove, HSR Layout, Sector 2',
    vehicle: '2022 Royal Enfield Classic 350 · KA 05 RE 3500',
    vehicle_type: '2-Wheeler',
    fuel_type: 'Petrol',
    service_type: 'Regular service',
    preferred_date: '05 Jul 2024',
    preferred_time: '09:00 AM – 11:00 AM',
    problem_description: '10,000 km periodic bike service. Engine oil change, chain slack adjustment & deep degrease, front disc pad check.',
    status: 'Completed',
    inspection_date: '05 Jul 2024',
    inspection_time: '09:15 AM',
    estimated_completion: 'Completed · 05 Jul 2024, 11:30 AM',
    issue_note: 'Motul 7100 15W-50 4T full synthetic engine oil filled (2.2L). Drive chain ultrasonically degreased and lubed with Motul chain paste. Front Bybre disc caliper cleaned and pads deglazed.',
    assigned_agent: 'Arjun Kapoor',
    bay_unit: 'Van Unit 04 · HSR South',
    cost_items: [
      { id: 'bk-1', label: '30-Point Periodic Motorcycle Service', amount: 1299, kind: 'Service' },
      { id: 'bk-2', label: 'Motul 7100 15W-50 4T Full Synthetic (2.2L)', amount: 1550, kind: 'Parts' },
      { id: 'bk-3', label: 'OEM Royal Enfield Oil Filter Element', amount: 180, kind: 'Parts' },
      { id: 'bk-4', label: 'Rolon Brass Drive Chain Ultrasonic Lube & Tension', amount: 450, kind: 'Service' },
    ],
    customer_approved: true,
    payment_status: 'Paid',
    delivery_confirmed: true,
    photos: [
      {
        id: 'pbk-1',
        title: 'Fresh 4T Motul Oil & Filter Drain Inspection',
        caption: 'Drain plug magnetic tip inspected clean; fresh O-ring installed.',
        timestamp: '09:45 AM',
        url: ENGINE_IMAGE_PATH,
        tag: 'Completed',
      },
      {
        id: 'pbk-2',
        title: 'Chain Tension & Bybre Front Caliper Inspection',
        caption: 'Chain slack calibrated to 25mm spec; front Bybre pad at 4.2mm healthy.',
        timestamp: '10:30 AM',
        url: BRAKE_IMAGE_PATH,
        tag: 'Diagnostic',
      },
    ],
  },
  {
    id: 'MC-240812-M2K8',
    customer_name: 'Arjun Mehta',
    phone: '+91 98765 43210',
    address: '24 Palm Grove, HSR Layout, Sector 2',
    vehicle: '2021 Hyundai Creta · KA 01 MJ 2846',
    service_type: 'Major service',
    preferred_date: '12 Aug 2024',
    preferred_time: '10:00 AM – 12:00 PM',
    problem_description: '30,000 km scheduled periodic maintenance with synthetic fluid replacement & diagnostic inspection.',
    status: 'Completed',
    inspection_date: '12 Aug 2024',
    inspection_time: '10:15 AM',
    estimated_completion: 'Completed · 12 Aug 2024, 02:45 PM',
    issue_note: '30,000 km periodic doorstep service completed. Full synthetic 5W-30 engine oil replaced, OEM Hyundai oil filter installed, intake air filter replaced. 50-point safety and battery health test logged 94% CCA nominal.',
    assigned_agent: 'Arjun Kapoor',
    bay_unit: 'Van Unit 04 · HSR South',
    cost_items: [
      { id: 'ch-1', label: '30,000 km scheduled periodic maintenance', amount: 3800, kind: 'Service' },
      { id: 'ch-2', label: 'Shell Helix Ultra 5W-30 Synthetic (4.0L)', amount: 3600, kind: 'Parts' },
      { id: 'ch-3', label: 'OEM Hyundai oil filter cartridge & gasket', amount: 480, kind: 'Parts' },
      { id: 'ch-4', label: 'Engine air intake pleated filter', amount: 720, kind: 'Parts' },
    ],
    customer_approved: true,
    payment_status: 'Paid',
    delivery_confirmed: true,
    photos: [
      {
        id: 'ph-1',
        title: 'Fresh Synthetic Oil & Filter Replacement',
        caption: 'Engine flushed and filled with 4.0L 5W-30; filter torqued to 18 Nm.',
        timestamp: '11:30 AM',
        url: ENGINE_IMAGE_PATH,
        tag: 'Completed',
      },
      {
        id: 'ph-2',
        title: 'Undercarriage & Bushing Integrity Check',
        caption: 'Control arm bushings intact; zero transmission seepages found.',
        timestamp: '12:15 PM',
        url: BRAKE_IMAGE_PATH,
        tag: 'Diagnostic',
      },
    ],
  },
  {
    id: 'MC-240520-B8R4',
    customer_name: 'Arjun Mehta',
    phone: '+91 98765 43210',
    address: '24 Palm Grove, HSR Layout, Sector 2',
    vehicle: '2021 Hyundai Creta · KA 01 MJ 2846',
    service_type: 'Wash & wipe',
    preferred_date: '20 May 2024',
    preferred_time: '04:00 PM – 06:00 PM',
    problem_description: 'Pre-monsoon exterior hydrophobic ceramic sealant wash and streak-free wiper blade renewal.',
    status: 'Completed',
    inspection_date: '20 May 2024',
    inspection_time: '04:00 PM',
    estimated_completion: 'Completed · 20 May 2024, 05:40 PM',
    issue_note: 'Dual-stage pH-neutral foam wash performed with microfiber decontamination. Ceramic spray sealant applied to all paint panels and glass. Bosch ClearAdvantage wiper set installed and fluid reservoir topped with anti-glare screenwash.',
    assigned_agent: 'Rajesh Verma',
    bay_unit: 'Van Unit 02 · South Mobile Bay',
    cost_items: [
      { id: 'ch-5', label: 'Premium foam wash & ceramic spray', amount: 1499, kind: 'Service' },
      { id: 'ch-6', label: 'Bosch ClearAdvantage 26" & 16" wiper set', amount: 1250, kind: 'Parts' },
    ],
    customer_approved: true,
    payment_status: 'Paid',
    delivery_confirmed: true,
    photos: [
      {
        id: 'ph-3',
        title: 'Post-Wash Ceramic Bead Inspection',
        caption: 'Hydrophobic protection active on hood and windshield surfaces.',
        timestamp: '05:30 PM',
        url: HERO_IMAGE_PATH,
        tag: 'Completed',
      },
    ],
  },
  {
    id: 'MC-240215-P4W9',
    customer_name: 'Arjun Mehta',
    phone: '+91 98765 43210',
    address: '24 Palm Grove, HSR Layout, Sector 2',
    vehicle: '2021 Hyundai Creta · KA 01 MJ 2846',
    service_type: 'Repair & service',
    preferred_date: '15 Feb 2024',
    preferred_time: '11:00 AM – 01:00 PM',
    problem_description: 'Annual brake fluid flush and front suspension link inspection before road trip to Coorg.',
    status: 'Completed',
    inspection_date: '15 Feb 2024',
    inspection_time: '11:15 AM',
    estimated_completion: 'Completed · 15 Feb 2024, 03:30 PM',
    issue_note: 'DOT 4 brake hydraulic system power bled with zero moisture bubbles. Front anti-roll bar end links torqued to factory 45 Nm. Tire tread depth measured at 6.2mm uniform across all four corners.',
    assigned_agent: 'Arjun Kapoor',
    bay_unit: 'Van Unit 04 · HSR South',
    cost_items: [
      { id: 'ch-7', label: 'Pressurized DOT 4 brake hydraulic system flush', amount: 2400, kind: 'Service' },
      { id: 'ch-8', label: 'Castrol React Performance DOT 4 fluid (1.5L)', amount: 1600, kind: 'Parts' },
      { id: 'ch-9', label: 'Suspension alignment & safety audit', amount: 1800, kind: 'Service' },
      { id: 'ch-10', label: 'Cabin charcoal purification filter', amount: 950, kind: 'Parts' },
    ],
    customer_approved: true,
    payment_status: 'Paid',
    delivery_confirmed: true,
    photos: [
      {
        id: 'ph-4',
        title: 'Brake Fluid Boiling Point & Moisture Telemetry',
        caption: 'Brake fluid test meter reading <1% moisture; boiling point >265°C.',
        timestamp: '01:45 PM',
        url: BRAKE_IMAGE_PATH,
        tag: 'Completed',
      },
    ],
  },
  {
    id: 'MC-240917-B3K9',
    customer_name: 'Rhea Chakraborty',
    phone: '+91 98201 77412',
    address: '802 Sobha Indraprastha, Rajajinagar',
    vehicle: '2022 BMW 330Li M Sport · KA 04 NB 9011',
    service_type: 'Inspection only',
    preferred_date: 'Today',
    preferred_time: '02:00 PM – 04:00 PM',
    problem_description:
      'Intermittent drivetrain temperature warning after highway runs and slight steering vibration at 90 km/h.',
    status: 'Estimate shared',
    inspection_date: 'Today',
    inspection_time: '02:15 PM',
    estimated_completion: 'Today, 7:45 PM',
    issue_note:
      'Auxiliary coolant pump connector showing high resistance; wheel hub runout verified at 0.02mm. Estimate shared for coolant circuit service.',
    assigned_agent: 'Arjun Kapoor',
    bay_unit: 'Van Unit 04 · Central',
    cost_items: [
      { id: 'c-4', label: '50-point OBD & pressure diagnostic', amount: 1850, kind: 'Service' },
      { id: 'c-5', label: 'Auxiliary water pump harness seal', amount: 3400, kind: 'Parts' },
      { id: 'c-6', label: 'HT-12 pressurized coolant flush', amount: 2600, kind: 'Parts' },
    ],
    customer_approved: false,
    payment_status: 'Pending',
    delivery_confirmed: false,
    photos: [
      {
        id: 'p-3',
        title: 'B48 Engine Telemetry & Coolant Thermal Profile',
        caption: 'Coolant temp stabilized at 91°C under load test.',
        timestamp: '02:40 PM',
        url: ENGINE_IMAGE_PATH,
        tag: 'Diagnostic',
      },
    ],
  },
  {
    id: 'MC-240917-C9M4',
    customer_name: 'Vikramaditya Nair',
    phone: '+91 99001 55280',
    address: '17 Defence Colony, Indiranagar 100ft Rd',
    vehicle: '2023 Volkswagen Virtus GT · KA 03 MP 4410',
    service_type: 'Repair & service',
    preferred_date: 'Tomorrow',
    preferred_time: '09:30 AM – 11:30 AM',
    problem_description:
      'DSG mechatronics preventative check, AC cooling efficiency drop in afternoon traffic, and 15,000 km periodic maintenance.',
    status: 'Requested',
    inspection_date: 'Tomorrow',
    inspection_time: '09:30 AM',
    estimated_completion: 'Tomorrow, 3:00 PM',
    issue_note:
      'Scheduled for mobile workshop inspection. Pre-loaded VW 508.00 spec oil and cabin condenser pressure gauge.',
    assigned_agent: 'Arjun Kapoor',
    bay_unit: 'Van Unit 02 · East',
    cost_items: [
      { id: 'c-7', label: '15,000 km periodic service', amount: 3900, kind: 'Service' },
      { id: 'c-8', label: 'VW OEM 0W-20 synthetic oil (4.5L)', amount: 4150, kind: 'Parts' },
    ],
    customer_approved: true,
    payment_status: 'Pending',
    delivery_confirmed: false,
    photos: [],
  },
  {
    id: 'MC-240916-D1P8',
    customer_name: 'Siddharth Malhotra',
    phone: '+91 97411 66029',
    address: 'Villa 14, Adarsh Palm Retreat, Bellandur',
    vehicle: '2020 Mercedes-Benz C220d · KA 51 MF 7700',
    service_type: 'Repair',
    preferred_date: '16 Sep 2024',
    preferred_time: '04:00 PM – 06:00 PM',
    problem_description:
      'AGM battery cold cranking drop and rear brake wear sensor alert on instrument cluster.',
    status: 'Ready for delivery',
    inspection_date: '16 Sep 2024',
    inspection_time: '04:15 PM',
    estimated_completion: 'Ready for handover',
    issue_note:
      'Replaced rear brake pad set + wear sensor cable. Alternator ripple tested at 14.3V nominal. Final road test completed.',
    assigned_agent: 'Arjun Kapoor',
    bay_unit: 'Van Unit 01 · SE Corridor',
    cost_items: [
      { id: 'c-9', label: 'Rear brake installation & caliper service', amount: 2800, kind: 'Service' },
      { id: 'c-10', label: 'Brembo OE rear brake pad kit + sensor', amount: 9400, kind: 'Parts' },
    ],
    customer_approved: true,
    payment_status: 'Paid',
    delivery_confirmed: false,
    photos: [
      {
        id: 'p-4',
        title: 'Rear Rotor & Caliper Micrometer Verification',
        caption: 'New pad bed-in verified; caliper piston dust boots intact.',
        timestamp: 'Yesterday, 5:50 PM',
        url: BRAKE_IMAGE_PATH,
        tag: 'Completed',
      },
    ],
  },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'n-1',
    bookingId: 'MC-240917-A7F2',
    title: 'Estimate approved · MC-240917-A7F2',
    body: 'Arjun Mehta approved ₹11,950 for 2021 Hyundai Creta front brake pads & service.',
    timestamp: '12 mins ago',
    read: false,
  },
  {
    id: 'n-2',
    bookingId: 'MC-240917-B3K9',
    title: 'Diagnostic photo uploaded · MC-240917-B3K9',
    body: 'B48 thermal profile added to 2022 BMW 330Li inspection record.',
    timestamp: '38 mins ago',
    read: false,
  },
  {
    id: 'n-3',
    bookingId: 'MC-240916-D1P8',
    title: 'Payment settled · MC-240916-D1P8',
    body: '₹12,200 received via UPI for Mercedes-Benz C220d rear brake kit.',
    timestamp: '2 hours ago',
    read: true,
  },
];

// =========================================================================
// SPARE PARTS STORE & DISPATCH DELIVERY TRACKING DATA MODELS
// =========================================================================

export type PartDeliveryStatus =
  | 'Order Placed'
  | 'QC & Packing'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export interface PartOrderItem {
  partId: string;
  name: string;
  category: string;
  partNumber: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  warrantyMonths: number;
}

export interface PartDeliveryOrder {
  id: string;
  customer_id?: string;
  customer_name: string;
  phone: string;
  delivery_address: string;
  vehicle_target?: string;
  items: PartOrderItem[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  paymentMethod: 'UPI / Online' | 'Cash on Delivery';
  paymentStatus: 'Paid' | 'Pending';
  status: PartDeliveryStatus;
  orderDate: string;
  estimatedDelivery: string;
  assigned_agent: string;
  assigned_agent_id?: string;
  bay_unit: string;
  trackingNumber: string;
  currentStepIndex: number;
  deliveryNotes?: string;
  otpCode?: string;
  delivery_zone?: string;
}

export const INITIAL_PART_ORDERS: PartDeliveryOrder[] = [
  {
    id: 'MP-PRT-2409-8812',
    customer_id: 'cust-arjun-mehta',
    customer_name: 'Arjun Mehta',
    phone: '+91 98765 43210',
    delivery_address: '24 Palm Grove, HSR Layout Sector 2, Bengaluru',
    vehicle_target: '2021 Hyundai Creta · KA 01 MJ 2846',
    items: [
      {
        partId: 'part-air-filter',
        name: 'Engine Air Intake Filter Element',
        category: 'Filters',
        partNumber: 'FLT-INT-AIR-720',
        quantity: 1,
        unitPrice: 720,
        totalPrice: 720,
        warrantyMonths: 12,
      },
      {
        partId: 'part-brake-pads-front',
        name: 'OEM Ceramic Front Brake Pad Set',
        category: 'Braking',
        partNumber: 'BRK-PAD-FRT-6800',
        quantity: 1,
        unitPrice: 6800,
        totalPrice: 6800,
        warrantyMonths: 12,
      },
    ],
    subtotal: 7520,
    deliveryFee: 0,
    totalAmount: 7520,
    paymentMethod: 'UPI / Online',
    paymentStatus: 'Paid',
    status: 'Out for Delivery',
    orderDate: 'Today, 09:15 AM',
    estimatedDelivery: 'Today within 45 mins (by 06:30 PM)',
    assigned_agent: 'Jack',
    assigned_agent_id: 'agent-jack',
    bay_unit: 'Van Unit 05 · Mobile Bay',
    trackingNumber: 'TRK-MP-8812-BLR',
    currentStepIndex: 2,
    deliveryNotes: 'Dispatched via Mobile Bay Unit 05. Tamper-evident holographic seal scanned.',
    otpCode: '4928',
  },
  {
    id: 'MP-PRT-2409-3190',
    customer_id: 'cust-priya-nair',
    customer_name: 'Priya Nair',
    phone: '+91 98450 12345',
    delivery_address: '402 Palm Heights, Indiranagar 100ft Rd, Bengaluru',
    vehicle_target: '2022 Honda City ZX · KA 03 NA 4421',
    items: [
      {
        partId: 'part-cabin-filter',
        name: 'Activated Carbon PM2.5 Cabin Air Filter',
        category: 'Filters',
        partNumber: 'FLT-AC-CAB-950',
        quantity: 1,
        unitPrice: 950,
        totalPrice: 950,
        warrantyMonths: 12,
      },
      {
        partId: 'part-brake-fluid',
        name: 'DOT 4 High-Boiling Hydraulic Brake Fluid',
        category: 'Fluids & Lubricants',
        partNumber: 'FLUID-DOT4-HT-1600',
        quantity: 1,
        unitPrice: 1600,
        totalPrice: 1600,
        warrantyMonths: 12,
      },
    ],
    subtotal: 2550,
    deliveryFee: 0,
    totalAmount: 2550,
    paymentMethod: 'UPI / Online',
    paymentStatus: 'Paid',
    status: 'QC & Packing',
    orderDate: 'Today, 11:30 AM',
    estimatedDelivery: 'Today by 07:30 PM',
    assigned_agent: 'Jack',
    assigned_agent_id: 'agent-jack',
    bay_unit: 'Van Unit 05 · Mobile Bay',
    trackingNumber: 'TRK-MP-3190-BLR',
    currentStepIndex: 1,
    deliveryNotes: 'Packaged in humidity-controlled container at Central Parts Hub.',
    otpCode: '7721',
  },
  {
    id: 'MP-PRT-2409-1402',
    customer_id: 'cust-rhea-chakraborty',
    customer_name: 'Rhea Chakraborty',
    phone: '+91 98201 77412',
    delivery_address: '802 Sobha Indraprastha, Rajajinagar, Bengaluru',
    vehicle_target: '2022 BMW 330Li M Sport · KA 04 NB 9011',
    items: [
      {
        partId: 'part-brake-pads-front',
        name: 'OEM Ceramic Front Brake Pad Set',
        category: 'Braking',
        partNumber: 'BRK-PAD-FRT-11800',
        quantity: 1,
        unitPrice: 11800,
        totalPrice: 11800,
        warrantyMonths: 24,
      },
    ],
    subtotal: 11800,
    deliveryFee: 0,
    totalAmount: 11800,
    paymentMethod: 'UPI / Online',
    paymentStatus: 'Paid',
    status: 'Delivered',
    orderDate: 'Yesterday, 02:40 PM',
    estimatedDelivery: 'Delivered on time',
    assigned_agent: 'Arjun Kapoor',
    assigned_agent_id: 'agent-arjun-kapoor',
    bay_unit: 'Van Unit 04 · Mobile Bay',
    trackingNumber: 'TRK-MP-1402-BLR',
    currentStepIndex: 3,
    deliveryNotes: 'Delivered to resident with e-signature and physical warranty card handover.',
    otpCode: '8830',
  },
];

export function getStoredPartOrders(): PartDeliveryOrder[] {
  if (typeof window === 'undefined') return INITIAL_PART_ORDERS;
  try {
    const raw = localStorage.getItem('mechapro_part_orders');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Failed to parse stored part orders:', e);
  }
  return INITIAL_PART_ORDERS;
}

export function saveStoredPartOrders(orders: PartDeliveryOrder[]): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('mechapro_part_orders', JSON.stringify(orders));
    } catch (e) {
      console.warn('Failed to save part orders:', e);
    }
  }
}
