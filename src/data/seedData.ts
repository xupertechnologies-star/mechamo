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
  payment_method?: 'CashOnDelivery';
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

export const DEMO_CUSTOMERS: CustomerProfile[] = [];

export const DEMO_AGENTS: AgentProfile[] = [];

export function getStoredAgents(): AgentProfile[] {
  return [];
}

export function saveStoredAgents(_agents: AgentProfile[]): void {
  // Staff records are stored in Firestore.
}

export const LOGGED_IN_CUSTOMER: CustomerProfile | undefined = undefined;
export const DEFAULT_AGENT: AgentProfile | undefined = undefined;

export const INITIAL_BOOKINGS: Booking[] = [];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [];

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
  paymentMethod: 'Cash on Delivery';
  paymentStatus: 'Pending' | 'Paid';
  status: PartDeliveryStatus;
  orderDate: string;
  estimatedDelivery: string;
  assigned_agent: string;
  assigned_agent_id?: string;
  bay_unit: string;
  trackingNumber: string;
  currentStepIndex: number;
  deliveryNotes?: string;
  delivery_zone?: string;
}

export const INITIAL_PART_ORDERS: PartDeliveryOrder[] = [];

export function getStoredPartOrders(): PartDeliveryOrder[] {
  return [];
}

export function saveStoredPartOrders(_orders: PartDeliveryOrder[]): void {
  // Part orders are persisted in Firestore.
}
