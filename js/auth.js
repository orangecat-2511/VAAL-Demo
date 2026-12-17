// DEMO-ONLY authentication. No real credentials, SMS or server are involved.
// The "session" is a flag in sessionStorage so each demo run starts at the login screen.
import { DEMO_LANDLORDS, DEMO_TENANTS } from './demo-data.js';

export const DEMO_OTP = '123456';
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
    icon: 'shield'
  },
  {
    id: 'landlord',
    label: 'Landlord',
    blurb: 'Your properties and income',
    title: 'Landlord',
    name: landlord.name,
    identifier: landlord.email,
    icon: 'land'
  },
  {
    id: 'manager',
    label: 'Property Manager',
    blurb: 'Units, bookings, upkeep',
    title: 'Property Manager',
    name: 'James Kamau',
    identifier: 'james.kamau@vaal.demo',
    icon: 'prop'
  },
  {
    id: 'tenant',
    label: 'Tenant',
    blurb: 'Your lease and payments',
    title: 'Tenant',
    name: tenant.name,
    identifier: tenant.phone,
    icon: 'ten'
  }
];

export const getRole = id => ROLES.find(r => r.id === id);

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
