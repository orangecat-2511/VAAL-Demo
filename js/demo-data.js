
/*
 * VAAL PML — SHARED DEMO DATA
 * Single source of truth for all prototype modules.
 *
 * Base currency: KES
 * Dates: local browser date, YYYY-MM-DD
 * Storage: browser localStorage (demo only)
 */

// -----------------------------------------
// 1. DATE HELPERS
// -----------------------------------------

export const DEMO_TODAY = new Date();

export function dateISO(offsetDays = 0) {
  const date = new Date(DEMO_TODAY);
  date.setDate(date.getDate() + offsetDays);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function monthISO(offsetMonths = 0) {
  const date = new Date(
    DEMO_TODAY.getFullYear(),
    DEMO_TODAY.getMonth() + offsetMonths,
    1
  );

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');

  return `${year}-${month}`;
}

export function addDays(value, days) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function formatDate(value, locale = 'en-KE') {
  if (!value) return '—';

  return new Date(`${value}T12:00:00`).toLocaleDateString(
    locale,
    {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }
  );
}

// -----------------------------------------
// 2. CURRENCY SETTINGS
// All stored demo amounts are KES.
// Rates are illustrative, not live FX rates.
// -----------------------------------------

export const BASE_CURRENCY = 'KES';

export const CURRENCY_RATES = {
  KES: 1,
  INR: 0.7058,
  USD: 0.007669,
  EUR: 0.007139,
  GBP: 0.005983,
  AED: 0.02817
};

export const CURRENCY_LOCALES = {
  KES: 'en-KE',
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
  AED: 'en-AE'
};

export function convertFromKES(amount, currency = BASE_CURRENCY) {
  const rate = CURRENCY_RATES[currency] ?? 1;
  return Number(amount || 0) * rate;
}

export function formatMoney(amount, currency = BASE_CURRENCY) {
  const locale = CURRENCY_LOCALES[currency] || 'en-KE';

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0
  }).format(convertFromKES(amount, currency));
}

// -----------------------------------------
// 3. PROPERTY REGISTER
// These names and IDs must be used everywhere.
// -----------------------------------------

export const DEMO_PROPERTIES = [
  {
    id: 'P001',
    name: 'Green Valley Residences',
    location: 'Westlands, Nairobi',
    address: 'Westlands Road, Nairobi, Kenya',
    category: 'Apartment complex',
    classification: 'Residential',
    floors: 8,
    capacity: 12,
    manager: 'James Kamau',
    landlordId: 'LL-1001',
    status: 'Active'
  },
  {
    id: 'P002',
    name: 'Seaside Apartments',
    location: 'Nyali, Mombasa',
    address: 'Links Road, Nyali, Mombasa, Kenya',
    category: 'Apartment complex',
    classification: 'Residential',
    floors: 6,
    capacity: 8,
    manager: 'Sarah Wanjiku',
    landlordId: 'LL-1002',
    status: 'Active'
  },
  {
    id: 'P003',
    name: 'Urban Nest Suites',
    location: 'Kilimani, Nairobi',
    address: 'Kindaruma Road, Kilimani, Nairobi, Kenya',
    category: 'Serviced apartments',
    classification: 'Hospitality',
    floors: 10,
    capacity: 15,
    manager: 'David Otieno',
    landlordId: 'LL-1003',
    status: 'Active'
  },
  {
    id: 'P004',
    name: 'Palm Grove Villas',
    location: 'Karen, Nairobi',
    address: 'Karen Road, Nairobi, Kenya',
    category: 'Villa development',
    classification: 'Residential',
    floors: 2,
    capacity: 6,
    manager: 'Grace Njeri',
    landlordId: 'LL-1004',
    status: 'Active'
  }
];

// -----------------------------------------
// 4. UNIT REGISTER
// Every unit belongs to one property ID.
// -----------------------------------------

export const DEMO_UNITS = [
  // P001 — Green Valley Residences
  { id: 'U001', propertyId: 'P001', number: 'A-101', type: 'Studio', rent: 45000 },
  { id: 'U002', propertyId: 'P001', number: 'A-106', type: '2 Bedroom', rent: 78000 },
  { id: 'U003', propertyId: 'P001', number: 'A-204', type: '2 Bedroom', rent: 85000 },
  { id: 'U004', propertyId: 'P001', number: 'A-011', type: 'Studio', rent: 65000 },

  // P002 — Seaside Apartments
  { id: 'U005', propertyId: 'P002', number: 'B-102', type: 'Studio', rent: 52000 },
  { id: 'U006', propertyId: 'P002', number: 'B-108', type: '2 Bedroom', rent: 112000 },
  { id: 'U007', propertyId: 'P002', number: 'B-203', type: '2 Bedroom', rent: 92000 },
  { id: 'U008', propertyId: 'P002', number: 'B-212', type: '2 Bedroom', rent: 92000 },

  // P003 — Urban Nest Suites
  { id: 'U009', propertyId: 'P003', number: 'C-101', type: 'Studio', rent: 58000 },
  { id: 'U010', propertyId: 'P003', number: 'C-115', type: '1 Bedroom', rent: 68000 },
  { id: 'U011', propertyId: 'P003', number: 'C-202', type: '2 Bedroom', rent: 95000 },
  { id: 'U012', propertyId: 'P003', number: 'C-301', type: '2 Bedroom', rent: 74000 },

  // P004 — Palm Grove Villas
  { id: 'U013', propertyId: 'P004', number: 'D-101', type: 'Villa', rent: 125000 },
  { id: 'U014', propertyId: 'P004', number: 'D-202', type: 'Villa', rent: 135000 },
  { id: 'U015', propertyId: 'P004', number: 'D-301', type: 'Villa', rent: 145000 },
  { id: 'U016', propertyId: 'P004', number: 'D-502', type: 'Villa', rent: 150000 }
];

// -----------------------------------------
// 5. LANDLORD REGISTER
// Landlords are separate from tenants and guests.
// -----------------------------------------

export const DEMO_LANDLORDS = [
  {
    id: 'LL-1001',
    name: 'Nomsa Khumalo',
    email: 'nomsa.khumalo@example.com',
    phone: '+254 711 220 101',
    propertyIds: ['P001'],
    feeType: 'percentage',
    feeValue: 10,
    status: 'Active'
  },
  {
    id: 'LL-1002',
    name: 'Kofi Mensah',
    email: 'kofi.mensah@example.com',
    phone: '+254 722 330 202',
    propertyIds: ['P002'],
    feeType: 'percentage',
    feeValue: 12,
    status: 'Active'
  },
  {
    id: 'LL-1003',
    name: 'Lerato Mbeki',
    email: 'lerato.mbeki@example.com',
    phone: '+254 733 440 303',
    propertyIds: ['P003'],
    feeType: 'percentage',
    feeValue: 10,
    status: 'Active'
  },
  {
    id: 'LL-1004',
    name: 'Sade Okafor',
    email: 'sade.okafor@example.com',
    phone: '+254 744 550 404',
    propertyIds: ['P004'],
    feeType: 'fixed',
    feeValue: 5000,
    status: 'Active'
  }
];

// -----------------------------------------
// 6. TENANT REGISTER
// Names and contact details are reused by
// the tenant and finance modules.
// -----------------------------------------

export const DEMO_TENANTS = [
  {
    id: 'TNT-0241',
    name: 'Amara Njeri',
    email: 'amara.njeri@example.com',
    phone: '+254 712 345 810',
    propertyId: 'P001',
    unit: 'A-204',
    landlordId: 'LL-1001',
    start: dateISO(-318),
    end: dateISO(47),
    rent: 85000,
    deposit: 85000,
    balance: 0,
    status: 'Active',
    kyc: 'Verified'
  },
  {
    id: 'TNT-0240',
    name: 'Daniel Mwangi',
    email: 'daniel.mwangi@example.com',
    phone: '+254 722 410 993',
    propertyId: 'P002',
    unit: 'B-108',
    landlordId: 'LL-1002',
    start: dateISO(-533),
    end: dateISO(15),
    rent: 112000,
    deposit: 112000,
    balance: 56000,
    status: 'Expiring',
    kyc: 'Verified'
  },
  {
    id: 'TNT-0239',
    name: 'Faith Wanjiku',
    email: 'faith.wanjiku@example.com',
    phone: '+254 701 662 140',
    propertyId: 'P003',
    unit: 'C-301',
    landlordId: 'LL-1003',
    start: dateISO(-245),
    end: dateISO(120),
    rent: 74000,
    deposit: 74000,
    balance: 148000,
    status: 'Active',
    kyc: 'Pending review'
  },
  {
    id: 'TNT-0238',
    name: 'Peter Otieno',
    email: 'peter.otieno@example.com',
    phone: '+254 713 220 404',
    propertyId: 'P004',
    unit: 'D-502',
    landlordId: 'LL-1004',
    start: dateISO(-349),
    end: dateISO(16),
    rent: 96000,
    deposit: 96000,
    balance: 0,
    status: 'Expiring',
    kyc: 'Verified'
  },
  {
    id: 'TNT-0237',
    name: 'Grace Kamau',
    email: 'grace.kamau@example.com',
    phone: '+254 734 567 890',
    propertyId: 'P001',
    unit: 'A-106',
    landlordId: 'LL-1001',
    start: dateISO(-198),
    end: dateISO(166),
    rent: 78000,
    deposit: 78000,
    balance: 0,
    status: 'Active',
    kyc: 'Verified'
  },
  {
    id: 'TNT-0236',
    name: 'Brian Kiptoo',
    email: 'brian.kiptoo@example.com',
    phone: '+254 723 456 789',
    propertyId: 'P002',
    unit: 'B-212',
    landlordId: 'LL-1002',
    start: dateISO(-45),
    end: dateISO(319),
    rent: 92000,
    deposit: 92000,
    balance: 0,
    status: 'Active',
    kyc: 'Verified'
  },
  {
    id: 'TNT-0235',
    name: 'Lydia Achieng',
    email: 'lydia.achieng@example.com',
    phone: '+254 701 330 505',
    propertyId: 'P003',
    unit: 'C-115',
    landlordId: 'LL-1003',
    start: dateISO(-76),
    end: dateISO(289),
    rent: 68000,
    deposit: 68000,
    balance: 34000,
    status: 'Active',
    kyc: 'Pending review'
  },
  {
    id: 'TNT-0234',
    name: 'Samuel Maina',
    email: 'samuel.maina@example.com',
    phone: '+254 722 880 606',
    propertyId: 'P001',
    unit: 'A-011',
    landlordId: 'LL-1001',
    start: dateISO(-714),
    end: dateISO(-46),
    rent: 65000,
    deposit: 65000,
    balance: 0,
    status: 'Expired',
    kyc: 'Verified'
  }
];

// -----------------------------------------
// 7. SHORT-STAY BOOKING GUESTS
// These are separate from long-term tenants.
// -----------------------------------------

export const DEMO_BOOKING_GUESTS = [
  {
    id: 'VA-1001',
    name: 'Zanele Dlamini',
    email: 'zanele.dlamini@example.com',
    phone: '+254 710 100 101'
  },
  {
    id: 'VA-1002',
    name: 'Thabo Mokoena',
    email: 'thabo.mokoena@example.com',
    phone: '+254 710 100 102'
  },
  {
    id: 'VA-1003',
    name: 'Nia Okafor',
    email: 'nia.okafor@example.com',
    phone: '+254 710 100 103'
  },
  {
    id: 'VA-1004',
    name: 'Kwame Mensah',
    email: 'kwame.mensah@example.com',
    phone: '+254 710 100 104'
  },
  {
    id: 'VA-1005',
    name: 'Amina Diallo',
    email: 'amina.diallo@example.com',
    phone: '+254 710 100 105'
  },
  {
    id: 'VA-1006',
    name: 'Tunde Adeyemi',
    email: 'tunde.adeyemi@example.com',
    phone: '+254 710 100 106'
  }
];

// -----------------------------------------
// 8. LOOKUP HELPERS
// -----------------------------------------

export const getProperty = id =>
  DEMO_PROPERTIES.find(property => property.id === id);

export const getUnit = (propertyId, unitNumber) =>
  DEMO_UNITS.find(
    unit =>
      unit.propertyId === propertyId &&
      unit.number === unitNumber
  );

export const getLandlord = id =>
  DEMO_LANDLORDS.find(landlord => landlord.id === id);

export const getTenant = id =>
  DEMO_TENANTS.find(tenant => tenant.id === id);

export const getPropertyUnits = propertyId =>
  DEMO_UNITS.filter(unit => unit.propertyId === propertyId);

export const getPropertyName = id =>
  getProperty(id)?.name || 'Unknown property';
