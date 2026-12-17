// DEMO-ONLY authentication. No real credentials, SMS or server are involved.
// The "session" is a flag in sessionStorage so each demo run starts at the login screen.
import { DEMO_LANDLORDS, DEMO_TENANTS } from './demo-data.js';

export const DEMO_OTP = '123456';

// Which modules (ids from NAV in config.js) each role can open, and where
// "Enter workspace" takes them. Add or remove ids here to change access.
const ALL = ['home', 'dashboard', 'properties', 'bookings', 'tenants', 'landlords', 'finance'];
const KEY = 'vaal.session';

const landlord = DEMO_LANDLORDS[0];
const tenant = DEMO_TENANTS[0];

export const ROLES = [
  {
    id: 'administrator',
    label: 'Administrator',
    blurb: 'Full platform control',
    title: 'Super Admin',
    name: 'VAAL Administrator',
    identifier: 'admin@vaal.demo',
    icon: 'shield',
    modules: ALL,
    landing: 'dashboard'
  },
  {
    id: 'landlord',
    label: 'Landlord',
    blurb: 'Your properties and income',
    title: 'Landlord',
    name: landlord.name,
    identifier: landlord.email,
    icon: 'land',
    modules: ['home', 'properties', 'bookings', 'finance'],
    landing: 'finance'
  },
  {
    id: 'manager',
    label: 'Property Manager',
    blurb: 'Units, bookings, upkeep',
    title: 'Property Manager',
    name: 'James Kamau',
    identifier: 'james.kamau@vaal.demo',
    icon: 'prop',
    modules: ['home', 'properties', 'bookings', 'tenants'],
    landing: 'properties'
  },
  {
    id: 'tenant',
    label: 'Tenant',
    blurb: 'Your lease and bookings',
    title: 'Tenant',
    name: tenant.name,
    identifier: tenant.phone,
    icon: 'ten',
    modules: ['home', 'properties', 'bookings'],
    landing: 'bookings'
  }
];

export const getRole = id => ROLES.find(r => r.id === id);

export const canAccess = (roleId, moduleId) =>
  !!getRole(roleId)?.modules.includes(moduleId);

export const landingFor = roleId => getRole(roleId)?.landing || 'home';

const initials = name =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');

export function getSession() {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    return s && getRole(s.role) ? s : null;
  } catch {
    return null;
  }
}

export function startSession(roleId, identifier) {
  const role = getRole(roleId);
  const session = {
    role: role.id,
    name: role.name,
    title: role.title,
    initials: initials(role.name),
    identifier,
    at: Date.now()
  };
  try { sessionStorage.setItem(KEY, JSON.stringify(session)); } catch {}
  return session;
}

export function endSession() {
  try { sessionStorage.removeItem(KEY); } catch {}
}

export const SESSION_KEY = KEY;
