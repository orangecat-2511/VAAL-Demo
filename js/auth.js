// DEMO-ONLY authentication. No real credentials, SMS or server are involved.
// Sessions identify existing business records.
// Role determines permissions; user ID determines record access.

import { DEMO_LANDLORDS, DEMO_TENANTS } from './demo-data.js';
import {
    ROLE,
    ADMIN_ACCOUNT,
    findIdentity,
    currentUser
} from './access.js';

import {
    navFor,
    DEFAULT_ROUTE
} from './config.js';

export const DEMO_OTP = '123456';

const KEY = 'vaal.session';

const landlord = DEMO_LANDLORDS[0];
const tenant = DEMO_TENANTS[0];

export const ROLES = [
    {
        id: ROLE.ADMIN,
        label: 'Administrator',
        blurb: 'Full platform control',
        title: 'Administrator',
        identifier: ADMIN_ACCOUNT.email,
        icon: 'shield'
    },
    {
        id: ROLE.LANDLORD,
        label: 'Landlord',
        blurb: 'Your properties and income',
        title: 'Landlord',
        identifier: landlord.email,
        icon: 'land'
    },
    {
        id: ROLE.MANAGER,
        label: 'Property Manager',
        blurb: 'Units, bookings, upkeep',
        title: 'Property Manager',
        identifier: 'james.kamau@vaal.demo',
        icon: 'prop'
    },
    {
        id: ROLE.TENANT,
        label: 'Tenant',
        blurb: 'Your lease and payments',
        title: 'Tenant',
        identifier: tenant.phone,
        icon: 'ten'
    }
];

export const getRole = id =>
    ROLES.find(r => r.id === id);

// Access is determined by the role-specific navigation configuration.

export const canAccess = (roleId, moduleId) =>
    navFor(roleId).some(n => n.id === moduleId);

export const landingFor = roleId =>
    (DEFAULT_ROUTE[roleId] || '#/home').replace(/^#\//, '');

// Role identifiers used by earlier demo builds.

const LEGACY_ROLES = {
    super_admin: ROLE.ADMIN,
    admin: ROLE.MANAGER
};

const initials = name =>
    name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(w => w[0].toUpperCase())
        .join('');

function build(roleId, record, identifier) {
    const role = getRole(roleId);

    return {
        role: role.id,
        userId: record.id,
        name: record.name,
        title: role.title,
        initials: initials(record.name),
        identifier,
        at: Date.now()
    };
}

export function getSession() {
    try {
        const s = JSON.parse(
            sessionStorage.getItem(KEY) || 'null'
        );

        if (!s) return null;

        const roleId = LEGACY_ROLES[s.role] || s.role;

        if (!getRole(roleId)) return null;

        // Upgrade sessions from earlier demo builds.

        if (!s.userId || roleId !== s.role) {
            const record = findIdentity(
                roleId,
                s.identifier
            );

            if (!record) return null;

            const upgraded = build(
                roleId,
                record,
                s.identifier
            );

            try {
                sessionStorage.setItem(
                    KEY,
                    JSON.stringify(upgraded)
                );
            } catch {}

            return upgraded;
        }

        // The associated business record must still exist.

        const record = currentUser(s);

        if (!record) return null;

        return {
            ...s,
            name: record.name,
            title: getRole(roleId).title,
            initials: initials(record.name)
        };

    } catch {
        return null;
    }
}

// Returns a session only for an existing identity.

export function startSession(roleId, identifier) {
    if (!getRole(roleId)) return null;

    const record = findIdentity(roleId, identifier);

    if (!record) return null;

    const session = build(
        roleId,
        record,
        identifier
    );

    try {
        sessionStorage.setItem(
            KEY,
            JSON.stringify(session)
        );
    } catch {}

    return session;
}

// Clears authentication only.
// Business data in localStorage remains untouched.

export function endSession() {
    try {
        sessionStorage.removeItem(KEY);
    } catch {}
}

export const SESSION_KEY = KEY;