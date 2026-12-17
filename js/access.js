// VAAL — central access control and scoped data layer.
//
// FRONTEND DEMONSTRATION ONLY. Every check in this file runs in the browser,
// so a determined user can bypass it with the developer tools. Production
// enforcement must be repeated on a server. The goal here is to apply one
// consistent set of rules at navigation, routing, data retrieval and every
// write, so the demo behaves like the real product would.
//
// All roles read and write the SAME browser-storage records the Administrator
// modules already use. When a module has not been opened yet (and so has not
// written its storage key), the module's own seed is used as the fallback.
import {
  DEMO_PROPERTIES,
  DEMO_UNITS,
  DEMO_LANDLORDS,
  dateISO
} from './demo-data.js';
import { seedPortfolio } from '../pages/properties/properties.js';
import { seedTenants } from '../pages/tenants/tenants.js';
import { seedFinance } from '../pages/finance/finance.js';
import { buildDemoBookings } from '../pages/bookings/bookings.js';

/* ------------------------------------------------------------------ */
/* 1. Roles, permission matrix, storage keys                            */
/* ------------------------------------------------------------------ */

export const ROLE = {
  ADMIN: 'administrator',
  MANAGER: 'manager',
  LANDLORD: 'landlord',
  TENANT: 'tenant'
};

export const KEYS = {
  properties: 'vaal.properties.v2',
  tenants: 'vaal.tenants.v2',
  landlords: 'vaal.demo.landlords.v2',
  bookings: 'vaal.demo.bookings.v2',
  finance: 'vaal.finance.demo.v2',
  access: 'vaal.access.v1',
  maintenance: 'vaal.maintenance.v1'
};

// Capability matrix. Administrator holds everything. Property Manager rights
// that depend on administrator configuration are the MANAGER_FLAGS below and
// are NOT granted here.
export const CAPABILITIES = {
  administrator: ['*'],
  manager: [
    'portfolio.view.assigned',
    'booking.view.assigned',
    'tenant.view.assigned',
    'maintenance.view.assigned',
    'payment.status.view.assigned',
    'ai.assigned'
  ],
  landlord: [
    'portfolio.view.own',
    'tenant.view.own',
    'finance.view.own',
    'profile.view.own',
    'ai.own'
  ],
  tenant: [
    'tenancy.view.own',
    'payment.view.own',
    'maintenance.create.own',
    'maintenance.view.own',
    'document.view.own',
    'profile.view.own',
    'ai.own'
  ]
};

// Per-manager permission flags. Stored in vaal.access.v1, none unrestricted.
export const MANAGER_FLAGS = [
  ['updateProperty', 'Update property operational details'],
  ['updateUnitAvailability', 'Update unit availability'],
  ['createBooking', 'Create bookings'],
  ['modifyBooking', 'Modify bookings'],
  ['cancelBooking', 'Cancel bookings'],
  ['createTenant', 'Create tenant records'],
  ['updateTenant', 'Update tenant records'],
  ['manageMaintenance', 'Manage maintenance requests']
];

const DEFAULT_MANAGER_FLAGS = {
  updateProperty: true,
  updateUnitAvailability: true,
  createBooking: true,
  modifyBooking: true,
  cancelBooking: false,
  createTenant: false,
  updateTenant: true,
  manageMaintenance: true
};

export class AccessError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AccessError';
  }
}

/* ------------------------------------------------------------------ */
/* 2. Storage helpers                                                   */
/* ------------------------------------------------------------------ */

const read = key => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    throw new AccessError('Unable to save: browser storage may be full.');
  }
};

const norm = v => String(v ?? '').trim().toLowerCase();
const digits = v => String(v ?? '').replace(/\D/g, '');
const uid = prefix =>
  `${prefix}-${(globalThis.crypto?.randomUUID?.() ||
    Date.now().toString(36) + Math.random().toString(36).slice(2))
    .slice(0, 8).toUpperCase()}`;
const round2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/* ------------------------------------------------------------------ */
/* 3. Shared business records (read)                                    */
/* ------------------------------------------------------------------ */

export function getPortfolio() {
  const db = read(KEYS.properties);
  return Array.isArray(db?.properties) && Array.isArray(db?.units)
    ? db
    : seedPortfolio();
}

export const getProperties = () => getPortfolio().properties;
export const getUnits = () => getPortfolio().units;

export function getTenants() {
  const saved = read(KEYS.tenants);
  return Array.isArray(saved) ? saved : seedTenants;
}

function landlordsDb() {
  const db = read(KEYS.landlords);
  return Array.isArray(db?.landlords) ? db : null;
}

// Normalised landlord list: { id, name, email, phone, propertyIds, ... }.
export function getLandlords() {
  const db = landlordsDb();
  const list = db
    ? db.landlords
    : DEMO_LANDLORDS.map(l => ({ ...l, properties: l.propertyIds }));

  return list.map(l => ({
    ...l,
    propertyIds: [...(l.properties || l.propertyIds || [])]
  }));
}

export const getStatements = () => landlordsDb()?.statements || [];

export function getBookings() {
  const saved = read(KEYS.bookings);
  return Array.isArray(saved) ? saved : buildDemoBookings();
}

export function getFinance() {
  const db = read(KEYS.finance);
  const base = db && Array.isArray(db.invoices) ? db : seedFinance();

  return {
    ...base,
    invoices: base.invoices || [],
    remittances: base.remittances || []
  };
}

export const getRequests = () => {
  const list = read(KEYS.maintenance);
  return Array.isArray(list) ? list : [];
};

/* ------------------------------------------------------------------ */
/* 4. Relationships: landlord <-> property <-> unit <-> tenant           */
/* ------------------------------------------------------------------ */

// Properties a landlord owns: the landlord register plus any property whose
// ownership fields name the landlord (properties created by the Administrator).
export function ownedPropertyIds(landlord) {
  if (!landlord) return [];

  const ids = new Set(landlord.propertyIds || []);

  getProperties().forEach(p => {
    if (
      (p.landlord && norm(p.landlord) === norm(landlord.name)) ||
      (p.landlordContact && norm(p.landlordContact) === norm(landlord.email))
    ) {
      ids.add(p.id);
    }
  });

  return [...ids].filter(id => getProperties().some(p => p.id === id));
}

export function landlordOfProperty(propertyId) {
  return getLandlords().find(l => ownedPropertyIds(l).includes(propertyId)) || null;
}

export const tenantLandlord = t => landlordOfProperty(t.propertyId);

const managerAccounts = () => {
  let access = read(KEYS.access);

  if (!Array.isArray(access?.managers)) {
    const names = [...new Set(DEMO_PROPERTIES.map(p => p.manager))];

    access = {
      managers: names.map((name, i) => ({
        id: `PM-${String(i + 1).padStart(3, '0')}`,
        name,
        email: `${name.toLowerCase().replace(/\s+/g, '.')}@vaal.demo`,
        phone: `+254 700 100 ${String(i + 1).padStart(3, '0')}`,
        permissions: { ...DEFAULT_MANAGER_FLAGS }
      }))
    };

    try { write(KEYS.access, access); } catch {}
  }

  return access.managers;
};

export const getManagers = () => managerAccounts();

// Assignment is read live from each property's existing "manager" field, so a
// change made by the Administrator in Properties & Units applies immediately.
export function assignedPropertyIds(manager) {
  if (!manager) return [];

  return getProperties()
    .filter(p => norm(p.manager) === norm(manager.name))
    .map(p => p.id);
}

/* ------------------------------------------------------------------ */
/* 5. Identity                                                          */
/* ------------------------------------------------------------------ */

export const ADMIN_ACCOUNT = {
  id: 'ADM-001',
  name: 'VAAL Administrator',
  email: 'admin@vaal.demo',
  phone: ''
};

// Returns the existing business record that this identifier belongs to,
// or null. Used by login (no arbitrary e-mail can reach a record).
export function findIdentity(role, identifier) {
  const v = norm(identifier);
  const d = digits(identifier);

  const hit = r =>
    (r.email && norm(r.email) === v) ||
    (d.length >= 8 && r.phone && digits(r.phone) === d);

  switch (role) {
    case ROLE.ADMIN:
      return hit(ADMIN_ACCOUNT) ? { ...ADMIN_ACCOUNT } : null;
    case ROLE.MANAGER:
      return getManagers().find(hit) || null;
    case ROLE.LANDLORD:
      return getLandlords().find(hit) || null;
    case ROLE.TENANT:
      return getTenants().find(hit) || null;
    default:
      return null;
  }
}

// Live record for a session (re-read each time so edits are reflected).
export function currentUser(session) {
  if (!session) return null;

  switch (session.role) {
    case ROLE.ADMIN:
      return { ...ADMIN_ACCOUNT };
    case ROLE.MANAGER:
      return getManagers().find(m => m.id === session.userId) || null;
    case ROLE.LANDLORD:
      return getLandlords().find(l => l.id === session.userId) || null;
    case ROLE.TENANT:
      return getTenants().find(t => t.id === session.userId) || null;
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* 6. Permission checks                                                 */
/* ------------------------------------------------------------------ */

const isAdmin = s => s?.role === ROLE.ADMIN;

export function can(session, capability) {
  const caps = CAPABILITIES[session?.role] || [];
  return caps.includes('*') || caps.includes(capability);
}

// Manager flag check (administrator-defined).
export function managerCan(session, flag) {
  if (isAdmin(session)) return true;
  if (session?.role !== ROLE.MANAGER) return false;

  const m = currentUser(session);
  return !!m?.permissions?.[flag];
}

// Property IDs the session may see. Administrator sees all.
export function scopedPropertyIds(session) {
  const user = currentUser(session);
  if (!user) return [];

  switch (session.role) {
    case ROLE.ADMIN:
      return getProperties().map(p => p.id);
    case ROLE.MANAGER:
      return assignedPropertyIds(user);
    case ROLE.LANDLORD:
      return ownedPropertyIds(user);
    case ROLE.TENANT:
      return user.propertyId ? [user.propertyId] : [];
    default:
      return [];
  }
}

export const canAccessProperty = (session, propertyId) =>
  scopedPropertyIds(session).includes(propertyId);

function requireProperty(session, propertyId) {
  if (!canAccessProperty(session, propertyId)) {
    throw new AccessError('You do not have access to this property.');
  }
}

function requireManagerFlag(session, flag, label) {
  if (!managerCan(session, flag)) {
    throw new AccessError(
      `Your account is not authorised to ${label}. Ask the Administrator to grant this permission.`
    );
  }
}

/* ------------------------------------------------------------------ */
/* 7. Scoped reads                                                      */
/* ------------------------------------------------------------------ */

export function scopedProperties(session) {
  const ids = scopedPropertyIds(session);
  return getProperties().filter(p => ids.includes(p.id));
}

export function scopedUnits(session) {
  const ids = scopedPropertyIds(session);
  return getUnits().filter(u => ids.includes(u.propertyId));
}

export function scopedTenants(session) {
  const ids = scopedPropertyIds(session);

  if (session.role === ROLE.TENANT) {
    // A tenant never sees another tenant record.
    return getTenants().filter(t => t.id === session.userId);
  }

  return getTenants().filter(t => ids.includes(t.propertyId));
}

export function scopedBookings(session) {
  const ids = scopedPropertyIds(session);

  if (session.role === ROLE.LANDLORD || session.role === ROLE.TENANT) return [];

  return getBookings().filter(b => ids.includes(b.property));
}

export function scopedRequests(session) {
  const all = getRequests();

  if (isAdmin(session)) return all;
  if (session.role === ROLE.TENANT) return all.filter(r => r.tenantId === session.userId);
  if (session.role === ROLE.MANAGER) {
    return all.filter(r => scopedPropertyIds(session).includes(r.propertyId));
  }
  if (session.role === ROLE.LANDLORD) {
    return all.filter(r => scopedPropertyIds(session).includes(r.propertyId));
  }

  return [];
}

/* ------------------------------------------------------------------ */
/* 8. Finance read models (reading Finance records only)                */
/* ------------------------------------------------------------------ */

const RENTAL_TYPES = ['Monthly rent', 'Booking payments', 'Commercial rental payments'];

export const invoicePaid = inv =>
  (inv.payments || []).reduce((s, p) => s + Number(p.amount || 0), 0);

export const invoiceBalance = inv =>
  Math.max(0, round2(Number(inv.amount || 0) - invoicePaid(inv)));

// Same rule Finance uses for the displayed status.
export function invoiceStatus(inv) {
  if (['Cancelled', 'Void', 'Rejected'].includes(inv.status)) return inv.status;

  return invoiceBalance(inv) === 0
    ? 'Paid'
    : inv.due < dateISO()
      ? 'Overdue'
      : invoicePaid(inv) > 0
        ? 'Partial'
        : 'Pending';
}

const liveInvoice = inv =>
  !['cancelled', 'void', 'rejected'].includes(norm(inv.status));

// Same matching rule the Tenants module uses.
export function tenantInvoices(tenant, finance = getFinance()) {
  return finance.invoices.filter(inv => {
    if (!liveInvoice(inv)) return false;

    if (inv.tenantId) return norm(inv.tenantId) === norm(tenant.id);

    const sameProperty = inv.propertyId
      ? inv.propertyId === tenant.propertyId
      : norm(inv.property) === norm(tenant.property || propertyName(tenant.propertyId));

    return sameProperty &&
      norm(inv.unit) === norm(tenant.unit) &&
      norm(inv.party) === norm(tenant.name);
  });
}

export function tenantOutstanding(tenant, finance = getFinance()) {
  const invs = tenantInvoices(tenant, finance);
  if (!invs.length) return Number(tenant.balance || 0);
  return round2(invs.reduce((s, i) => s + invoiceBalance(i), 0));
}

export function tenantPaymentState(tenant, finance = getFinance()) {
  const invs = tenantInvoices(tenant, finance);
  if (invs.some(i => invoiceStatus(i) === 'Overdue')) return 'Overdue';
  if (tenantOutstanding(tenant, finance) > 0) return 'Outstanding';
  return 'Up to date';
}

export function propertyName(id) {
  return getProperties().find(p => p.id === id)?.name || 'Unknown property';
}

const invoiceBelongsToProperty = (inv, property) =>
  inv.propertyId
    ? inv.propertyId === property.id
    : norm(inv.property) === norm(property.name);

const remittanceNet = r =>
  round2(
    Number(r.gross || 0) -
    Number(r.feeAmount ?? (Number(r.gross || 0) * Number(r.fee || 0) / 100)) -
    Number(r.maintenance || 0) -
    Number(r.deductions || 0) -
    Number(r.tax || 0)
  );

export function landlordFinance(landlord) {
  const finance = getFinance();
  const ids = ownedPropertyIds(landlord);
  const props = getProperties().filter(p => ids.includes(p.id));

  const invoices = finance.invoices.filter(
    inv => liveInvoice(inv) && props.some(p => invoiceBelongsToProperty(inv, p))
  );

  const rentInvoices = invoices.filter(i => RENTAL_TYPES.includes(i.category));
  const collected = rentInvoices.reduce((s, i) => s + invoicePaid(i), 0);
  const billed = rentInvoices.reduce((s, i) => s + Number(i.amount || 0), 0);
  const outstanding = rentInvoices.reduce((s, i) => s + invoiceBalance(i), 0);

  const remittances = finance.remittances
    .filter(r => r.landlord === landlord.id || ids.includes(r.propertyId))
    .map(r => ({ ...r, netAmount: remittanceNet(r) }));

  const live = remittances.filter(r => r.status !== 'Rejected');
  const pending = live.filter(r => !['Paid', 'Reconciled'].includes(r.status));
  const completed = live.filter(r => ['Paid', 'Reconciled'].includes(r.status));

  // Management fee as configured on the landlord record (Landlords module).
  const feeEstimate = landlord.feeType === 'fixed'
    ? Number(landlord.feeValue || 0) * props.length
    : collected * Number(landlord.feeValue || 0) / 100;

  const deductions = live.reduce(
    (s, r) => s + Number(r.maintenance || 0) + Number(r.deductions || 0), 0
  );

  return {
    properties: props,
    invoices,
    rentInvoices,
    billed: round2(billed),
    collected: round2(collected),
    outstanding: round2(outstanding),
    feeEstimate: round2(feeEstimate),
    deductions: round2(deductions),
    estimatedNet: round2(collected - feeEstimate - deductions),
    remittances,
    pending,
    completed,
    pendingTotal: round2(pending.reduce((s, r) => s + r.netAmount, 0)),
    completedTotal: round2(completed.reduce((s, r) => s + r.netAmount, 0)),
    statements: getStatements().filter(s => s.landlord === landlord.id)
  };
}

/* ------------------------------------------------------------------ */
/* 9. Portfolio metrics                                                 */
/* ------------------------------------------------------------------ */

const OCCUPIED = ['Occupied', 'Owner Occupied'];

export function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && aEnd > bStart;
}

export function portfolioMetrics(session) {
  const props = scopedProperties(session);
  const units = scopedUnits(session);
  const tenants = scopedTenants(session);
  const bookings = scopedBookings(session);
  const finance = getFinance();
  const today = dateISO();
  const in60 = dateISO(60);
  const in14 = dateISO(14);

  const occupied = units.filter(u => OCCUPIED.includes(u.status)).length;
  const active = tenants.filter(t => t.status !== 'Ended' && t.status !== 'Expired');
  const live = bookings.filter(b => b.status !== 'Cancelled');

  const conflicts = [];

  live.forEach((a, i) => {
    live.slice(i + 1).forEach(b => {
      if (
        a.property === b.property &&
        a.unit === b.unit &&
        overlaps(a.checkin, a.checkout, b.checkin, b.checkout)
      ) {
        conflicts.push({
          kind: 'Overlapping bookings',
          detail: `${a.unit}: ${a.id} and ${b.id} overlap`,
          propertyId: a.property
        });
      }
    });

    const lease = active.find(
      t => t.propertyId === a.property && t.unit === a.unit &&
        t.start <= a.checkout && (t.end || '9999') >= a.checkin
    );

    if (lease) {
      conflicts.push({
        kind: 'Booking on leased unit',
        detail: `${a.unit}: ${a.id} falls inside the tenancy of ${lease.name}`,
        propertyId: a.property
      });
    }
  });

  const upcoming = live
    .filter(b => b.checkout >= today)
    .sort((x, y) => x.checkin.localeCompare(y.checkin));

  return {
    properties: props,
    units,
    totalUnits: units.length,
    occupied,
    vacant: units.length - occupied,
    occupancyRate: units.length ? Math.round(occupied / units.length * 100) : 0,
    available: units.filter(u => u.status === 'Available').length,
    activeTenants: active,
    expiring: active.filter(t => t.end && t.end >= today && t.end <= in60),
    paymentIssues: active.filter(t => tenantPaymentState(t, finance) !== 'Up to date'),
    bookings,
    upcomingBookings: upcoming,
    arrivals: upcoming.filter(b => b.checkin >= today && b.checkin <= in14),
    departures: upcoming.filter(b => b.checkout >= today && b.checkout <= in14),
    conflicts,
    pendingRequests: scopedRequests(session).filter(r => !['Resolved', 'Closed'].includes(r.status))
  };
}

/* ------------------------------------------------------------------ */
/* 10. Guarded writes                                                   */
/* ------------------------------------------------------------------ */

const actorName = session => currentUser(session)?.name || 'Unknown';

const OPERATIONAL_PROPERTY_FIELDS = ['description', 'buildingInfo', 'team', 'building'];
const UNIT_STATUSES = [
  'Available', 'Occupied', 'Reserved', 'Under Maintenance', 'Under Letting',
  'Short-Stay/Airbnb', 'Owner Occupied', 'Temporarily Unavailable'
];

export function updatePropertyDetails(session, propertyId, patch) {
  requireProperty(session, propertyId);
  requireManagerFlag(session, 'updateProperty', 'update property details');

  const db = structuredClone(getPortfolio());
  const prop = db.properties.find(p => p.id === propertyId);
  if (!prop) throw new AccessError('Property not found.');

  // Ownership, fee, budget and agreement fields are never writable here.
  Object.keys(patch).forEach(k => {
    if (!OPERATIONAL_PROPERTY_FIELDS.includes(k)) {
      throw new AccessError(`The field "${k}" cannot be changed by a Property Manager.`);
    }
    prop[k] = String(patch[k]);
  });

  prop.history = prop.history || [];
  prop.history.unshift({
    id: uid('ACT'),
    date: new Date().toISOString(),
    type: 'Operational update',
    description: `Operational details updated: ${Object.keys(patch).join(', ')}`,
    by: actorName(session)
  });

  write(KEYS.properties, db);
  return prop;
}

export function updateUnitAvailability(session, unitId, status, availableFrom = '') {
  const db = structuredClone(getPortfolio());
  const unit = db.units.find(u => u.id === unitId);
  if (!unit) throw new AccessError('Unit not found.');

  requireProperty(session, unit.propertyId);
  requireManagerFlag(session, 'updateUnitAvailability', 'update unit availability');

  if (!UNIT_STATUSES.includes(status)) throw new AccessError('Unknown unit status.');

  const previous = unit.status;
  unit.status = status;
  unit.available = status === 'Available' ? (availableFrom || dateISO()) : '';
  unit.history = unit.history || [];
  unit.history.unshift({
    id: uid('ACT'),
    date: new Date().toISOString(),
    type: 'Status updated',
    description: `${previous} → ${status}`,
    by: actorName(session)
  });

  write(KEYS.properties, db);
  return unit;
}

/* Bookings — same availability rule as Central Booking (checkAvailability). */

export function checkAvailability(bookings, property, unit, checkin, checkout, excludeId = null) {
  if (!property || !unit || !checkin || !checkout) {
    return { available: false, message: 'Select a property, unit and both stay dates.' };
  }

  if (checkout <= checkin) {
    return { available: false, message: 'Check-out must be later than check-in.' };
  }

  const conflict = bookings.find(b =>
    b.id !== excludeId &&
    b.status !== 'Cancelled' &&
    b.property === property &&
    b.unit === unit &&
    overlaps(checkin, checkout, b.checkin, b.checkout)
  );

  return conflict
    ? {
        available: false,
        message: `Unavailable: ${conflict.unit} already has booking ${conflict.id} from ${conflict.checkin} to ${conflict.checkout}.`
      }
    : { available: true, message: 'Unit available for the selected dates.' };
}

function validateBookingTarget(property, unit) {
  const u = getUnits().find(x => x.propertyId === property && x.number === unit);
  if (!u) throw new AccessError('That unit does not belong to the selected property.');
}

export function saveBooking(session, input, editingId = null) {
  requireProperty(session, input.property);
  requireManagerFlag(
    session,
    editingId ? 'modifyBooking' : 'createBooking',
    editingId ? 'modify bookings' : 'create bookings'
  );
  validateBookingTarget(input.property, input.unit);

  const bookings = structuredClone(getBookings());
  const existing = editingId ? bookings.find(b => b.id === editingId) : null;

  if (editingId && !existing) throw new AccessError('Booking not found.');
  // Moving a booking out of the manager's portfolio is also blocked.
  if (existing) requireProperty(session, existing.property);

  const result = checkAvailability(
    bookings, input.property, input.unit, input.checkin, input.checkout, editingId
  );
  if (!result.available) throw new AccessError(result.message);

  if (!String(input.guest || '').trim()) throw new AccessError('Guest name is required.');

  if (existing) {
    Object.assign(existing, {
      guest: input.guest.trim(),
      email: input.email || '',
      phone: input.phone || '',
      property: input.property,
      unit: input.unit,
      checkin: input.checkin,
      checkout: input.checkout,
      source: input.source || existing.source,
      guests: Number(input.guests || existing.guests || 1)
    });
  } else {
    const next = bookings
      .map(b => Number(String(b.id).replace(/\D/g, '')))
      .filter(Number.isFinite)
      .reduce((m, n) => Math.max(m, n), 1000) + 1;

    bookings.unshift({
      id: `VA-${next}`,
      guest: input.guest.trim(),
      email: input.email || '',
      phone: input.phone || '',
      property: input.property,
      unit: input.unit,
      checkin: input.checkin,
      checkout: input.checkout,
      source: input.source || 'Direct',
      status: 'Confirmed',
      payment: 'Pending',
      housekeeping: 'Pending',
      guests: Number(input.guests || 1),
      revenue: 0,
      commission: 0
    });
  }

  write(KEYS.bookings, bookings);
  return existing || bookings[0];
}

export function cancelBooking(session, bookingId) {
  const bookings = structuredClone(getBookings());
  const b = bookings.find(x => x.id === bookingId);
  if (!b) throw new AccessError('Booking not found.');

  requireProperty(session, b.property);
  requireManagerFlag(session, 'cancelBooking', 'cancel bookings');

  b.status = 'Cancelled';
  write(KEYS.bookings, bookings);
  return b;
}

/* Tenants */

const TENANT_EDITABLE = ['phone', 'email'];

export function updateTenantRecord(session, tenantId, patch) {
  const tenants = structuredClone(getTenants());
  const t = tenants.find(x => x.id === tenantId);
  if (!t) throw new AccessError('Tenant not found.');

  requireProperty(session, t.propertyId);
  requireManagerFlag(session, 'updateTenant', 'update tenant records');

  Object.keys(patch).forEach(k => {
    if (!TENANT_EDITABLE.includes(k)) {
      throw new AccessError(`The field "${k}" cannot be changed by a Property Manager.`);
    }
    t[k] = String(patch[k]).trim();
  });

  t.activity = t.activity || [];
  t.activity.unshift([`Contact details updated by ${actorName(session)}`, 'Just now']);

  write(KEYS.tenants, tenants);
  return t;
}

export function createTenantRecord(session, data) {
  requireProperty(session, data.propertyId);
  requireManagerFlag(session, 'createTenant', 'create tenant records');

  const prop = getProperties().find(p => p.id === data.propertyId);
  const unit = getUnits().find(u => u.propertyId === data.propertyId && u.number === data.unit);

  if (!unit) throw new AccessError('Select a unit that belongs to the property.');
  if (!data.name?.trim()) throw new AccessError('Tenant name is required.');
  if (!(data.start && data.end && data.end > data.start)) {
    throw new AccessError('Lease end must be later than lease start.');
  }

  const tenants = structuredClone(getTenants());

  const taken = tenants.some(
    t => t.propertyId === data.propertyId && t.unit === data.unit &&
      !['Ended', 'Expired'].includes(t.status)
  );
  if (taken) throw new AccessError('That unit already has an active tenant.');

  const dup = tenants.some(
    t => norm(t.email) === norm(data.email) && data.email
  );
  if (dup) throw new AccessError('A tenant with that e-mail already exists.');

  const next = tenants
    .map(t => Number(String(t.id).replace(/\D/g, '')))
    .filter(Number.isFinite)
    .reduce((m, n) => Math.max(m, n), 0) + 1;

  const owner = landlordOfProperty(prop.id);

  const record = {
    id: `TNT-${String(next).padStart(4, '0')}`,
    propertyId: prop.id,
    name: data.name.trim(),
    email: (data.email || '').trim(),
    phone: (data.phone || '').trim(),
    property: prop.name,
    unit: data.unit,
    landlord: owner?.name || 'Landlord allocation pending',
    landlordId: owner?.id || '',
    start: data.start,
    end: data.end,
    rent: Number(data.rent || unit.rent || 0),
    deposit: Number(data.deposit || 0),
    balance: 0,
    status: 'Pending',
    kyc: 'Pending review',
    docs: [
      ['KYC documents', 'Awaiting upload'],
      ['Tenancy agreement', 'Preparation required']
    ],
    activity: [[`Tenant record created by ${actorName(session)}`, 'Just now']]
  };

  tenants.unshift(record);
  write(KEYS.tenants, tenants);
  return record;
}

/* Maintenance requests (new shared store, vaal.maintenance.v1) */

export const REQUEST_STATUSES = ['Submitted', 'In progress', 'Resolved', 'Closed'];
export const REQUEST_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

export function createRequest(session, data) {
  if (session.role !== ROLE.TENANT) {
    throw new AccessError('Only tenants submit maintenance requests.');
  }

  const tenant = currentUser(session);
  if (!tenant) throw new AccessError('Tenant record not found.');
  if (!String(data.title || '').trim()) throw new AccessError('A short title is required.');
  if (!String(data.description || '').trim()) throw new AccessError('Please describe the issue.');
  if (!REQUEST_PRIORITIES.includes(data.priority)) throw new AccessError('Choose a priority.');

  const list = getRequests();
  const now = new Date().toISOString();

  const record = {
    id: uid('MR'),
    tenantId: tenant.id,
    tenantName: tenant.name,
    propertyId: tenant.propertyId,
    unit: tenant.unit,
    title: data.title.trim(),
    description: data.description.trim(),
    priority: data.priority,
    status: 'Submitted',
    escalated: false,
    createdAt: now,
    updates: [{ at: now, by: tenant.name, note: 'Request submitted' }]
  };

  write(KEYS.maintenance, [record, ...list]);
  return record;
}

export function updateRequest(session, requestId, { status, note, escalate }) {
  const list = structuredClone(getRequests());
  const r = list.find(x => x.id === requestId);
  if (!r) throw new AccessError('Request not found.');

  requireProperty(session, r.propertyId);
  if (session.role !== ROLE.ADMIN && session.role !== ROLE.MANAGER) {
    throw new AccessError('You cannot update maintenance requests.');
  }
  requireManagerFlag(session, 'manageMaintenance', 'manage maintenance requests');

  if (status) {
    if (!REQUEST_STATUSES.includes(status)) throw new AccessError('Unknown status.');
    r.status = status;
  }

  if (escalate) r.escalated = true;

  r.updates.push({
    at: new Date().toISOString(),
    by: actorName(session),
    note: [
      status ? `Status: ${status}` : '',
      escalate ? 'Escalated to Administrator' : '',
      note?.trim() || ''
    ].filter(Boolean).join(' · ') || 'Updated'
  });

  write(KEYS.maintenance, list);
  return r;
}

/* ------------------------------------------------------------------ */
/* 11. Assistant: role-scoped answers                                   */
/* ------------------------------------------------------------------ */

const fmt = n => 'KES ' + Number(n || 0).toLocaleString('en-KE', { maximumFractionDigits: 0 });

// Returns a string for scoped roles, or null for the Administrator (the
// existing predefined replies still apply). Only data the session can already
// see is used; broader questions are declined.
export function scopedAssistantReply(session, question) {
  if (!session || isAdmin(session)) return null;

  const q = norm(question);
  const m = portfolioMetrics(session);
  const names = m.properties.map(p => p.name).join(', ') || 'none';

  const outOfScope =
    /\b(all|every|company|whole|other)\b.*\b(propert|tenant|landlord|booking|revenue|profit|expense|account)/.test(q) ||
    /\b(revenue|profit|ledger|accounting|bank|budget|remittance|salary|payroll)\b/.test(q) &&
      session.role !== ROLE.LANDLORD;

  if (outOfScope) {
    return session.role === ROLE.MANAGER
      ? 'I can only help with your assigned properties, units, bookings, tenants, lease expirations and maintenance requests. Company-wide and financial information is not available to Property Managers.'
      : session.role === ROLE.LANDLORD
        ? 'I can only share information about your own properties, tenants and remittances.'
        : 'I can only share information about your own tenancy, payments and requests.';
  }

  if (session.role === ROLE.MANAGER) {
    if (/occupan|vacan|availab/.test(q)) {
      return `Across your assigned properties (${names}): ${m.occupied} of ${m.totalUnits} units are occupied (${m.occupancyRate}%), ${m.vacant} are vacant and ${m.available} are marked Available.`;
    }
    if (/booking|arriv|depart|check/.test(q)) {
      return `You have ${m.upcomingBookings.length} upcoming or current bookings, ${m.arrivals.length} arrival(s) and ${m.departures.length} departure(s) in the next 14 days, and ${m.conflicts.length} conflict(s) to review.`;
    }
    if (/lease|expir/.test(q)) {
      return m.expiring.length
        ? 'Leases ending within 60 days: ' + m.expiring.map(t => `${t.name} (${t.unit}, ${t.end})`).join('; ') + '.'
        : 'No assigned leases end within the next 60 days.';
    }
    if (/maint|repair|request/.test(q)) {
      return `${m.pendingRequests.length} maintenance request(s) are pending across your assigned properties.`;
    }
    if (/tenant|rent|payment|arrears|overdue/.test(q)) {
      return `You have ${m.activeTenants.length} active tenant(s); ${m.paymentIssues.length} have a payment issue${m.paymentIssues.length ? ': ' + m.paymentIssues.map(t => `${t.name} (${fmt(tenantOutstanding(t))} outstanding)`).join('; ') : ''}.`;
    }
    return `I can summarise occupancy, bookings, tenants, lease expirations and maintenance for your assigned properties (${names}).`;
  }

  if (session.role === ROLE.LANDLORD) {
    const landlord = currentUser(session);
    const f = landlordFinance(landlord);

    if (/occupan|vacan|unit/.test(q)) {
      return `Your portfolio (${names}) has ${m.totalUnits} units: ${m.occupied} occupied and ${m.vacant} vacant (${m.occupancyRate}% occupancy).`;
    }
    if (/tenant/.test(q)) {
      return `You have ${m.activeTenants.length} active tenant(s) across your properties.`;
    }
    if (/remit|payout|paid|income|rent|statement|fee/.test(q)) {
      return `Rent collected so far: ${fmt(f.collected)}; outstanding rent: ${fmt(f.outstanding)}; pending remittances: ${fmt(f.pendingTotal)}; received remittances: ${fmt(f.completedTotal)}.`;
    }
    return `I can answer questions about your properties, tenants, rent collection and remittances (${names}).`;
  }

  // tenant
  const t = currentUser(session);
  const owner = tenantLandlord(t);

  if (/rent|balance|owe|due|payment|invoice/.test(q)) {
    return `Your monthly rent is ${fmt(t.rent)} and your outstanding balance is ${fmt(tenantOutstanding(t))}.`;
  }
  if (/lease|expir|end|tenancy/.test(q)) {
    return `Your lease runs from ${t.start} to ${t.end} for ${t.unit} at ${propertyName(t.propertyId)}.`;
  }
  if (/landlord|owner/.test(q)) {
    return `Your landlord is ${owner?.name || 'not yet allocated'}.`;
  }
  if (/maint|repair|request/.test(q)) {
    const mine = scopedRequests(session);
    return `You have ${mine.length} maintenance request(s), ${mine.filter(r => !['Resolved', 'Closed'].includes(r.status)).length} still open.`;
  }
  return 'I can answer questions about your rent, balance, lease dates, landlord and maintenance requests.';
}
