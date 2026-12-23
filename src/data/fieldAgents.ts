import { Booking, PartDeliveryOrder } from './seedData';
import { isTwoWheeler } from './vehicleCatalog';

export type FieldAgentType = 'mechanic' | 'delivery';
export type VehicleSpecialty = '2-Wheeler' | '4-Wheeler' | 'Both';
export type AgentDutyStatus = 'On Duty' | 'En Route' | 'On Break' | 'Off Duty';
export type AttendanceStatus = 'Present' | 'Half Day' | 'Absent' | 'On Leave';

export const CITY_ZONES: string[] = [
  'Banjara Hills & Jubilee Hills',
  'Secunderabad & Begumpet',
  'Gachibowli & HITEC City',
  'Madhapur & Kondapur',
  'Kukatpally & Miyapur',
  'LB Nagar & Dilsukhnagar',
  'Attapur & Mehdipatnam',
];

export const MECHANIC_SPECIALIZATIONS: string[] = [
  'Periodic & Major Service',
  'Engine & Powertrain',
  'Brakes & Suspension',
  'AC & Electrical',
  'EV & High-Voltage Battery',
  '2-Wheeler Engine & Gearbox',
  'Chain, Clutch & Scooters',
  'OBD-II & ECU Diagnostics',
];

export interface FieldAgentRecord {
  id: string;
  staffId: string;
  loginId: string;
  name: string;
  agentType: FieldAgentType;
  vehicleSpecialty?: VehicleSpecialty;
  specializations: string[];
  cityZone: string;
  bayUnit: string;
  phone: string;
  email: string;
  payoutRate: number;
  active: boolean;
  isLoggedIn: boolean;
  dutyStatus: AgentDutyStatus;
  hasPassword: boolean;
  lastLoginAt?: string;
  lastLogoutAt?: string;
  createdAt: string;
}

export interface AgentAttendanceRecord {
  id: string;
  agentId: string;
  agentName: string;
  agentType: FieldAgentType;
  cityZone: string;
  date: string;
  checkInTime: string;
  checkOutTime?: string;
  status: AttendanceStatus;
  notes?: string;
}

export interface AgentPayoutRecord {
  id: string;
  agentId: string;
  agentName: string;
  agentType: FieldAgentType;
  amount: number;
  jobsCount: number;
  periodLabel: string;
  paymentMethod: 'UPI' | 'Bank Transfer' | 'Cash';
  referenceId: string;
  paidAt: string;
  status: 'Paid' | 'Pending';
  notes?: string;
}

const ZONE_KEYWORDS: { zone: string; keywords: string[] }[] = [
  { zone: 'Banjara Hills & Jubilee Hills', keywords: ['banjara', 'jubilee', 'panjagutta', 'somajiguda', 'filmnagar', 'road no', 'sr nagar', 'ameerpet', 'khairatabad'] },
  { zone: 'Secunderabad & Begumpet', keywords: ['secunderabad', 'begumpet', 'marredpally', 'tarnaka', 'paradise', 'himayatnagar', 'abids', 'koti', 'bowenpally', 'trimulgherry'] },
  { zone: 'Gachibowli & HITEC City', keywords: ['gachibowli', 'hitec', 'hi-tech', 'raidurg', 'financial district', 'nanakramguda', 'kokapet', 'manikonda', 'tellapur', 'cyber towers'] },
  { zone: 'Madhapur & Kondapur', keywords: ['madhapur', 'kondapur', 'kothaguda', 'hafeezpet', 'chanda nagar', 'botanical', 'shilparamam', 'ayyappa'] },
  { zone: 'Kukatpally & Miyapur', keywords: ['kukatpally', 'kphb', 'miyapur', 'moosapet', 'balanagar', 'bachupally', 'nizampet', 'pragathi nagar'] },
  { zone: 'LB Nagar & Dilsukhnagar', keywords: ['lb nagar', 'dilsukhnagar', 'uppal', 'kothapet', 'nagole', 'vanasthalipuram', 'malakpet', 'chaitanyapuri', 'habsiguda'] },
  { zone: 'Attapur & Mehdipatnam', keywords: ['attapur', 'mehdipatnam', 'tolichowki', 'rajendranagar', 'shamshabad', 'langar houz', 'masab tank', 'narsingi'] },
];

export function detectZoneFromAddress(address: string): string {
  const lower = (address || '').toLowerCase();
  for (const entry of ZONE_KEYWORDS) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      return entry.zone;
    }
  }
  return 'Banjara Hills & Jubilee Hills';
}

export interface MechanicAllocationMatch {
  agent: FieldAgentRecord;
  eligible: boolean;
  score: number;
  vehicleMatch: boolean;
  zoneMatch: boolean;
  specialistMatch: boolean;
  matchedSpecialty?: string;
  blockReason?: string;
}

/**
 * Evaluates a Type 1 Mechanic against a vehicle service booking based on:
 * 1) Must be logged in (hard requirement) and active
 * 2) 2-Wheeler vs 4-Wheeler vehicle class match
 * 3) Specialist skill match against service scope & symptoms
 * 4) Allocated big-city location zone match
 */
export function evaluateMechanicMatch(
  agent: FieldAgentRecord,
  booking: Booking
): MechanicAllocationMatch {
  const is2W = booking.vehicle_type
    ? booking.vehicle_type === '2-Wheeler'
    : isTwoWheeler(booking.vehicle);
  const targetVehicleType: '2-Wheeler' | '4-Wheeler' = is2W ? '2-Wheeler' : '4-Wheeler';
  const bookingZone = booking.allocated_zone || detectZoneFromAddress(booking.address);

  const vehicleMatch =
    agent.vehicleSpecialty === 'Both' || agent.vehicleSpecialty === targetVehicleType;

  const zoneMatch = agent.cityZone.toLowerCase() === bookingZone.toLowerCase();

  const textBlob = `${booking.service_type} ${booking.problem_description} ${booking.fuel_type || ''} ${booking.vehicle}`.toLowerCase();
  let matchedSpecialty: string | undefined;

  for (const spec of agent.specializations) {
    const s = spec.toLowerCase();
    if (
      (s.includes('brake') && (textBlob.includes('brake') || textBlob.includes('rotor') || textBlob.includes('squeal') || textBlob.includes('suspension'))) ||
      (s.includes('ev') && (textBlob.includes('ev') || textBlob.includes('electric') || textBlob.includes('hybrid') || textBlob.includes('battery'))) ||
      (s.includes('ac') && (textBlob.includes('ac') || textBlob.includes('cooling') || textBlob.includes('electrical') || textBlob.includes('starter'))) ||
      (s.includes('engine') && (textBlob.includes('engine') || textBlob.includes('oil') || textBlob.includes('knock') || textBlob.includes('gearbox'))) ||
      (s.includes('chain') && (textBlob.includes('chain') || textBlob.includes('clutch') || textBlob.includes('scooter') || textBlob.includes('bike'))) ||
      (s.includes('obd') && (textBlob.includes('obd') || textBlob.includes('ecu') || textBlob.includes('diagnostic') || textBlob.includes('inspection'))) ||
      (s.includes('periodic') && (textBlob.includes('service') || textBlob.includes('regular') || textBlob.includes('major') || textBlob.includes('filter')))
    ) {
      matchedSpecialty = spec;
      break;
    }
  }

  const specialistMatch = Boolean(matchedSpecialty);

  let blockReason: string | undefined;
  if (!agent.active) {
    blockReason = 'Agent account deactivated';
  } else if (!agent.isLoggedIn) {
    blockReason = 'Offline — Mechanic must be logged in to receive jobs';
  } else if (!vehicleMatch) {
    blockReason = `Classified for ${agent.vehicleSpecialty || '4-Wheeler'} only`;
  }

  const eligible = agent.active && agent.isLoggedIn && vehicleMatch;
  const score =
    (eligible ? 100 : 0) +
    (vehicleMatch ? 40 : 0) +
    (zoneMatch ? 35 : 0) +
    (specialistMatch ? 25 : 0);

  return {
    agent,
    eligible,
    score,
    vehicleMatch,
    zoneMatch,
    specialistMatch,
    matchedSpecialty,
    blockReason,
  };
}

export interface DeliveryAllocationMatch {
  agent: FieldAgentRecord;
  eligible: boolean;
  score: number;
  zoneMatch: boolean;
  blockReason?: string;
}

/**
 * Evaluates a Type 2 Delivery Agent against a spare parts order based on:
 * 1) Must be logged in and active
 * 2) Delivery location zone match in the city
 */
export function evaluateDeliveryAgentMatch(
  agent: FieldAgentRecord,
  order: PartDeliveryOrder
): DeliveryAllocationMatch {
  const orderZone = order.delivery_zone || detectZoneFromAddress(order.delivery_address);
  const zoneMatch = agent.cityZone.toLowerCase() === orderZone.toLowerCase();

  let blockReason: string | undefined;
  if (!agent.active) {
    blockReason = 'Agent account deactivated';
  } else if (!agent.isLoggedIn) {
    blockReason = 'Offline — Delivery agent must be logged in';
  }

  const eligible = agent.active && agent.isLoggedIn;
  const score = (eligible ? 100 : 0) + (zoneMatch ? 50 : 0);

  return {
    agent,
    eligible,
    score,
    zoneMatch,
    blockReason,
  };
}
