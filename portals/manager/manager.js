// Property Manager portal: Dashboard, Properties & Units, Central Booking, Tenants, My Profile.
// Scope = properties whose "manager" field names this manager (assignedPropertyIds).
// Every write goes through js/access.js, which re-checks identity, role, property
// assignment and the administrator-defined permission flags before saving.
// No Finance module, accounting, remittance, landlord banking or fee controls exist here.
import {
  ROLE,
  KEYS,
  MANAGER_FLAGS,
  REQUEST_STATUSES,
  AccessError,
  can,
  managerCan,
  currentUser,
  scopedProperties,
  scopedUnits,
  scopedTenants,
  scopedBookings,
  scopedRequests,
  portfolioMetrics,
  tenantOutstanding,
  tenantPaymentState,
  checkAvailability,
  getBookings,
  saveBooking,
  cancelBooking,
  updatePropertyDetails,
  updateUnitAvailability,
  updateTenantRecord,
  createTenantRecord,
  updateRequest
} from '../../js/access.js';
import { getSession } from '../../js/auth.js';
import { esc, money, fmtDate, pill, daysUntil } from '../../js/ui-utils.js';

const TITLES = {
  dashboard: ['ASSIGNED PORTFOLIO', 'Manager Dashboard', 'Operations across the properties assigned to you.'],
  properties: ['OPERATIONS', 'Properties & Units', 'Assigned properties and unit availability.'],
  bookings: ['OPERATIONS', 'Central Booking System', 'Bookings for your assigned properties.'],
  tenants: ['TENANCIES', 'Tenants', 'Tenants and lease status in your assigned properties.'],
  profile: ['ACCOUNT', 'My Profile', 'Your account, assignments and permissions.']
};

const UNIT_STATUSES = [
  'Available', 'Occupied', 'Reserved', 'Under Maintenance', 'Under Letting',
  'Short-Stay/Airbnb', 'Owner Occupied', 'Temporarily Unavailable'
];
const SOURCES = ['Direct', 'Airbnb', 'Booking.com'];

const stat = (label, value, note = '') =>
  `<div class="mp-stat"><small>${esc(label)}</small><strong>${esc(value)}</strong>${note ? `<span>${esc(note)}</span>` : ''}</div>`;

const table = (head, rows, empty) => rows.length
  ? `<div class="mp-scroll"><table><thead><tr>${head.map(h => `<th${h.endsWith('#') ? ' class="num"' : ''}>${esc(h.replace('#', ''))}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
  : `<p class="mp-empty">${esc(empty)}</p>`;

export function init(container, ctx) {
  const session = getSession();
  const body = container.querySelector('[data-body]');
  const notice = container.querySelector('[data-notice]');
  const modal = container.querySelector('[data-modal]');
  const dialog = container.querySelector('[data-dialog]');
  const view = ctx.item?.id || 'dashboard';

  if (!session || session.role !== ROLE.MANAGER || !can(session, 'portfolio.view.assigned')) {
    body.innerHTML = '<p class="mp-empty" role="alert">Access denied. This workspace is for property managers.</p>';
    return;
  }

  if (!currentUser(session)) {
    body.innerHTML = '<p class="mp-empty" role="alert">Your manager record could not be found.</p>';
    return;
  }

  const [eyebrow, title, sub] = TITLES[view] || TITLES.dashboard;
  container.querySelector('[data-eyebrow]').textContent = eyebrow;
  container.querySelector('[data-title]').textContent = title;
  container.querySelector('[data-sub]').textContent = sub;

  const flag = f => managerCan(session, f);

  /* ---------------- Modal helper ---------------- */
  let lastFocus = null;

  function openDialog(heading, formHTML, onSubmit, submitLabel = 'Save') {
    lastFocus = document.activeElement;
    dialog.innerHTML = `
      <h2 id="mp-dialog-title">${esc(heading)}</h2>
      <form class="mp-form" novalidate data-dform>
        ${formHTML}
        <p class="mp-error" role="alert" data-derr hidden></p>
        <div class="mp-actions">
          <button type="button" class="mp-btn ghost" data-dcancel>Cancel</button>
          <button type="submit" class="mp-btn">${esc(submitLabel)}</button>
        </div>
      </form>`;
    modal.hidden = false;

    const form = dialog.querySelector('[data-dform]');
    const err = dialog.querySelector('[data-derr]');
    form.querySelector('input,select,textarea')?.focus();

    dialog.querySelector('[data-dcancel]').addEventListener('click', closeDialog);

    form.addEventListener('submit', e => {
      e.preventDefault();

      try {
        onSubmit(Object.fromEntries(new FormData(form).entries()));
        closeDialog();
        render();
      } catch (ex) {
        err.textContent = ex instanceof AccessError ? ex.message : 'Could not save your changes.';
        err.hidden = false;
      }
    });

    return form;
  }

  function closeDialog() {
    modal.hidden = true;
    dialog.innerHTML = '';
    lastFocus?.focus?.();
  }

  const onKey = e => { if (e.key === 'Escape' && !modal.hidden) closeDialog(); };
  const onBackdrop = e => { if (e.target === modal) closeDialog(); };
  document.addEventListener('keydown', onKey);
  modal.addEventListener('click', onBackdrop);

  /* ---------------- Dashboard ---------------- */
  function dashboard() {
    const m = portfolioMetrics(session);
    const names = Object.fromEntries(m.properties.map(p => [p.id, p.name]));

    body.innerHTML = `
      <div class="mp-grid">
        ${stat('Assigned properties', m.properties.length)}
        ${stat('Total units', m.totalUnits)}
        ${stat('Occupied / vacant', `${m.occupied} / ${m.vacant}`, `${m.occupancyRate}% occupancy`)}
        ${stat('Units marked available', m.available)}
        ${stat('Active tenants', m.activeTenants.length)}
      </div>
      <div class="mp-grid">
        ${stat('Upcoming bookings', m.upcomingBookings.length)}
        ${stat('Booking conflicts', m.conflicts.length)}
        ${stat('Leases ending in 60 days', m.expiring.length)}
        ${stat('Tenant payment issues', m.paymentIssues.length)}
        ${stat('Pending maintenance', m.pendingRequests.length)}
      </div>

      <div class="mp-two">
        <section class="mp-card">
          <h2>Booking conflicts</h2>
          ${m.conflicts.length
            ? `<ul class="mp-feed">${m.conflicts.map(c => `<li><div>${esc(c.kind)}<small>${esc(c.detail)}</small></div><span class="pill warn">Review</span></li>`).join('')}</ul>`
            : '<p class="mp-empty">No overlaps or availability conflicts found.</p>'}
        </section>
        <section class="mp-card">
          <h2>Arrivals &amp; departures (14 days)</h2>
          ${m.arrivals.length || m.departures.length
            ? `<ul class="mp-feed">
                ${m.arrivals.map(b => `<li><div>Arrival · ${esc(b.guest)}<small>${esc(names[b.property] || b.property)} · ${esc(b.unit)}</small></div><small>${esc(fmtDate(b.checkin))}</small></li>`).join('')}
                ${m.departures.map(b => `<li><div>Departure · ${esc(b.guest)}<small>${esc(names[b.property] || b.property)} · ${esc(b.unit)}</small></div><small>${esc(fmtDate(b.checkout))}</small></li>`).join('')}
              </ul>`
            : '<p class="mp-empty">No arrivals or departures in the next 14 days.</p>'}
        </section>
        <section class="mp-card">
          <h2>Upcoming lease expirations</h2>
          ${table(['Tenant', 'Unit', 'Lease end', 'Days left#'],
            m.expiring.map(t => `<tr><td>${esc(t.name)}</td><td>${esc(t.unit)}</td><td>${esc(fmtDate(t.end))}</td><td class="num">${daysUntil(t.end)}</td></tr>`),
            'No leases end within the next 60 days.')}
        </section>
        <section class="mp-card">
          <h2>Tenant payment issues</h2>
          ${table(['Tenant', 'Unit', 'Outstanding#', 'Status'],
            m.paymentIssues.map(t => `<tr><td>${esc(t.name)}</td><td>${esc(t.unit)}</td><td class="num">${money(tenantOutstanding(t))}</td><td>${pill(tenantPaymentState(t))}</td></tr>`),
            'No payment issues among your tenants.')}
        </section>
      </div>

      <section class="mp-card">
        <h2>Maintenance requests</h2>
        ${maintenanceHTML()}
      </section>`;

    bindMaintenance();
  }

  function maintenanceHTML() {
    const reqs = scopedRequests(session);
    const props = Object.fromEntries(scopedProperties(session).map(p => [p.id, p.name]));

    if (!reqs.length) return '<p class="mp-empty">No maintenance requests for your properties.</p>';

    return reqs.map(r => `
      <article class="mp-req" data-req="${esc(r.id)}">
        <header><b>${esc(r.title)}</b><span>${pill(r.status)} ${r.escalated ? '<span class="pill info">Escalated</span>' : ''}</span></header>
        <p>${esc(r.description)}</p>
        <small class="mp-sub">${esc(r.id)} · ${esc(props[r.propertyId] || r.propertyId)} · ${esc(r.unit)} · ${esc(r.tenantName)} · ${esc(r.priority)} priority · ${esc(fmtDate(r.createdAt))}</small>
        ${flag('manageMaintenance') ? `
        <form class="mp-form" novalidate data-update>
          <label>Status<select name="status">${REQUEST_STATUSES.map(s => `<option${s === r.status ? ' selected' : ''}>${s}</option>`).join('')}</select></label>
          <label>Note<input name="note" maxlength="140" placeholder="Operational note"></label>
          <button class="mp-btn small" type="submit">Update</button>
          <button class="mp-btn small ghost" type="button" data-escalate ${r.escalated ? 'disabled' : ''}>${r.escalated ? 'Escalated' : 'Escalate to Administrator'}</button>
        </form>
        <p class="mp-error" role="alert" data-rerr hidden></p>` : ''}
      </article>`).join('');
  }

  function bindMaintenance() {
    body.querySelectorAll('[data-req]').forEach(card => {
      const id = card.dataset.req;
      const err = card.querySelector('[data-rerr]');
      const run = fn => {
        try { fn(); render(); }
        catch (ex) { if (err) { err.textContent = ex instanceof AccessError ? ex.message : 'Could not update the request.'; err.hidden = false; } }
      };

      card.querySelector('[data-update]')?.addEventListener('submit', e => {
        e.preventDefault();
        const f = new FormData(e.target);
        run(() => updateRequest(session, id, { status: f.get('status'), note: f.get('note') }));
      });

      card.querySelector('[data-escalate]')?.addEventListener('click', () =>
        run(() => updateRequest(session, id, { escalate: true, note: 'Requires Administrator approval' })));
    });
  }

  /* ---------------- Properties & Units ---------------- */
  function properties() {
    const props = scopedProperties(session);
    const units = scopedUnits(session);
    const tenants = scopedTenants(session);

    body.innerHTML = props.length ? props.map(p => {
      const us = units.filter(u => u.propertyId === p.id);
      const occ = us.filter(u => ['Occupied', 'Owner Occupied'].includes(u.status)).length;

      return `<section class="mp-card">
        <div class="mp-prop-head">
          <div><h2 style="margin-bottom:4px">${esc(p.name)}</h2><span class="mp-sub">${esc(p.location)} · ${esc(p.category)}</span></div>
          <div class="mp-toolbar" style="margin:0">${pill(p.status || 'Active')}
            ${flag('updateProperty') ? `<button class="mp-btn small ghost" data-edit-prop="${esc(p.id)}">Edit operational details</button>` : ''}</div>
        </div>
        <div class="mp-meta">
          <div><small>Units</small><b>${us.length}</b></div>
          <div><small>Occupied</small><b>${occ}</b></div>
          <div><small>Vacant</small><b>${us.length - occ}</b></div>
          <div><small>Occupancy</small><b>${us.length ? Math.round(occ / us.length * 100) : 0}%</b></div>
        </div>
        <p class="mp-sub">${esc(p.description || '')}</p>
        ${table(['Unit', 'Type', 'Status', 'Available from', 'Tenant', 'Rent#', ''],
          us.map(u => {
            const t = tenants.find(x => x.propertyId === u.propertyId && x.unit === u.number && !['Ended', 'Expired'].includes(x.status));
            return `<tr><td>${esc(u.number)}</td><td>${esc(u.type)}</td><td>${pill(u.status)}</td><td>${esc(u.available ? fmtDate(u.available) : '—')}</td><td>${esc(t?.name || '—')}</td><td class="num">${money(u.rent)}</td>
              <td>${flag('updateUnitAvailability') ? `<button class="mp-btn small ghost" data-edit-unit="${esc(u.id)}">Update availability</button>` : ''}</td></tr>`;
          }), 'No units recorded.')}
      </section>`;
    }).join('') : '<p class="mp-empty">No properties are assigned to you. Ask the Administrator to assign a portfolio.</p>';

    notice.textContent = 'Ownership, management fees, budgets and agreements are managed by the Administrator and are not editable here.';
    notice.hidden = false;

    body.querySelectorAll('[data-edit-prop]').forEach(btn => btn.addEventListener('click', () => {
      const p = props.find(x => x.id === btn.dataset.editProp);
      openDialog(`Edit ${p.name}`, `
        <label>Description<textarea name="description">${esc(p.description || '')}</textarea></label>
        <label>Building / tower<input name="building" value="${esc(p.building || '')}"></label>
        <label>Building information<textarea name="buildingInfo">${esc(p.buildingInfo || '')}</textarea></label>
        <label>Operations team<input name="team" value="${esc(p.team || '')}"></label>`,
      data => updatePropertyDetails(session, p.id, data));
    }));

    body.querySelectorAll('[data-edit-unit]').forEach(btn => btn.addEventListener('click', () => {
      const u = units.find(x => x.id === btn.dataset.editUnit);
      openDialog(`Unit ${u.number} availability`, `
        <label>Status<select name="status">${UNIT_STATUSES.map(s => `<option${s === u.status ? ' selected' : ''}>${s}</option>`).join('')}</select></label>
        <label>Available from<input type="date" name="available" value="${esc(u.available || '')}"></label>`,
      data => updateUnitAvailability(session, u.id, data.status, data.available));
    }));
  }

  /* ---------------- Central Booking ---------------- */
  function bookings() {
    const props = scopedProperties(session);
    const list = scopedBookings(session).sort((a, b) => a.checkin.localeCompare(b.checkin));
    const m = portfolioMetrics(session);
    const pname = id => props.find(p => p.id === id)?.name || id;

    body.innerHTML = `
      <div class="mp-grid">
        ${stat('Bookings', list.length)}
        ${stat('Arrivals (14 days)', m.arrivals.length)}
        ${stat('Departures (14 days)', m.departures.length)}
        ${stat('Conflicts', m.conflicts.length)}
      </div>
      ${m.conflicts.length ? `<section class="mp-card"><h2>Conflicts to review</h2><ul class="mp-feed">${m.conflicts.map(c => `<li><div>${esc(c.kind)}<small>${esc(c.detail)}</small></div></li>`).join('')}</ul></section>` : ''}
      <section class="mp-card">
        <div class="mp-toolbar">
          <h2 style="margin:0;flex:1">Bookings</h2>
          ${flag('createBooking') ? '<button class="mp-btn" data-new>New booking</button>' : ''}
        </div>
        ${table(['Booking', 'Guest', 'Property', 'Unit', 'Check-in', 'Check-out', 'Source', 'Status', 'Payment', ''],
          list.map(b => `<tr><td>${esc(b.id)}</td><td>${esc(b.guest)}</td><td>${esc(pname(b.property))}</td><td>${esc(b.unit)}</td>
            <td>${esc(fmtDate(b.checkin))}</td><td>${esc(fmtDate(b.checkout))}</td><td>${esc(b.source)}</td><td>${pill(b.status)}</td><td>${esc(b.payment || '—')}</td>
            <td><div class="mp-cell-actions">
              ${flag('modifyBooking') && b.status !== 'Cancelled' ? `<button class="mp-btn small ghost" data-edit="${esc(b.id)}">Edit</button>` : ''}
              ${flag('cancelBooking') && b.status !== 'Cancelled' ? `<button class="mp-btn small ghost" data-cancel="${esc(b.id)}">Cancel</button>` : ''}
            </div></td></tr>`),
          'No bookings for your assigned properties.')}
      </section>`;

    const bookingForm = (existing) => {
      const units = scopedUnits(session);
      const startProp = existing?.property || props[0]?.id;

      const form = openDialog(existing ? `Modify ${existing.id}` : 'New booking', `
        <div class="mp-row2">
          <label>Property<select name="property">${props.map(p => `<option value="${esc(p.id)}"${p.id === startProp ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
          <label>Unit<select name="unit"></select></label>
        </div>
        <label>Guest name<input name="guest" value="${esc(existing?.guest || '')}" required></label>
        <div class="mp-row2">
          <label>Email<input type="email" name="email" value="${esc(existing?.email || '')}"></label>
          <label>Phone<input name="phone" value="${esc(existing?.phone || '')}"></label>
        </div>
        <div class="mp-row2">
          <label>Check-in<input type="date" name="checkin" value="${esc(existing?.checkin || '')}" required></label>
          <label>Check-out<input type="date" name="checkout" value="${esc(existing?.checkout || '')}" required></label>
        </div>
        <div class="mp-row2">
          <label>Source<select name="source">${SOURCES.map(s => `<option${s === (existing?.source || 'Direct') ? ' selected' : ''}>${s}</option>`).join('')}</select></label>
          <label>Guests<input type="number" min="1" name="guests" value="${esc(existing?.guests || 1)}"></label>
        </div>
        <p class="mp-avail" data-avail aria-live="polite"></p>`,
      data => saveBooking(session, data, existing?.id || null),
      existing ? 'Save changes' : 'Create booking');

      const el = n => form.elements[n];
      const fillUnits = () => {
        const opts = units.filter(u => u.propertyId === el('property').value);
        el('unit').innerHTML = opts.map(u => `<option${u.number === existing?.unit ? ' selected' : ''}>${esc(u.number)}</option>`).join('');
      };
      const check = () => {
        const r = checkAvailability(getBookings(), el('property').value, el('unit').value, el('checkin').value, el('checkout').value, existing?.id || null);
        const msg = form.querySelector('[data-avail]');
        msg.textContent = r.message;
        msg.classList.toggle('good', r.available);
        msg.classList.toggle('bad', !r.available);
      };

      fillUnits();
      check();
      el('property').addEventListener('change', () => { fillUnits(); check(); });
      ['unit', 'checkin', 'checkout'].forEach(n => el(n).addEventListener('input', check));
    };

    body.querySelector('[data-new]')?.addEventListener('click', () => bookingForm(null));
    body.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () =>
      bookingForm(list.find(x => x.id === b.dataset.edit))));

    body.querySelectorAll('[data-cancel]').forEach(b => b.addEventListener('click', () => {
      const bk = list.find(x => x.id === b.dataset.cancel);
      openDialog(`Cancel ${bk.id}?`, `<p>Cancel the booking for ${esc(bk.guest)} (${esc(bk.unit)}, ${esc(fmtDate(bk.checkin))} – ${esc(fmtDate(bk.checkout))})? The unit becomes available for those dates.</p>`,
        () => cancelBooking(session, bk.id), 'Cancel booking');
    }));
  }

  /* ---------------- Tenants ---------------- */
  function tenantsView() {
    const props = scopedProperties(session);
    const all = scopedTenants(session);
    const state = { filter: 'all', q: '' };

    body.innerHTML = `
      <section class="mp-card">
        <div class="mp-toolbar">
          <input class="mp-input" type="search" placeholder="Search tenants" aria-label="Search tenants" data-q>
          <select class="mp-input" aria-label="Filter tenants" data-filter>
            <option value="all">All tenants</option>
            <option value="expiring">Leases ending in 60 days</option>
            <option value="payment">Payment issues</option>
          </select>
          ${flag('createTenant') ? '<button class="mp-btn" data-new>Add tenant</button>' : ''}
        </div>
        <div data-list></div>
      </section>`;

    const draw = () => {
      const rows = all
        .filter(t => !state.q || `${t.name} ${t.unit} ${t.property}`.toLowerCase().includes(state.q))
        .filter(t => state.filter === 'all'
          || (state.filter === 'expiring' && !['Ended', 'Expired'].includes(t.status) && daysUntil(t.end) !== null && daysUntil(t.end) >= 0 && daysUntil(t.end) <= 60)
          || (state.filter === 'payment' && !['Ended', 'Expired'].includes(t.status) && tenantPaymentState(t) !== 'Up to date'))
        .map(t => `<tr><td>${esc(t.name)}<br><small class="mp-sub">${esc(t.id)}</small></td><td>${esc(t.property)}</td><td>${esc(t.unit)}</td>
          <td>${esc(fmtDate(t.start))} – ${esc(fmtDate(t.end))}</td><td class="num">${money(t.rent)}</td><td>${pill(t.status)}</td>
          <td>${pill(tenantPaymentState(t))}<br><small class="mp-sub">${money(tenantOutstanding(t))} outstanding</small></td>
          <td>${esc(t.phone)}<br><small class="mp-sub">${esc(t.email)}</small></td>
          <td>${flag('updateTenant') ? `<button class="mp-btn small ghost" data-edit="${esc(t.id)}">Edit contact</button>` : ''}</td></tr>`);

      body.querySelector('[data-list]').innerHTML = table(
        ['Tenant', 'Property', 'Unit', 'Lease', 'Rent#', 'Tenancy', 'Payment status', 'Contact', ''],
        rows, 'No tenants match.');

      body.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
        const t = all.find(x => x.id === b.dataset.edit);
        openDialog(`Edit contact · ${t.name}`, `
          <label>Phone<input name="phone" value="${esc(t.phone)}"></label>
          <label>Email<input type="email" name="email" value="${esc(t.email)}"></label>`,
        data => updateTenantRecord(session, t.id, data));
      }));
    };

    draw();
    body.querySelector('[data-q]').addEventListener('input', e => { state.q = e.target.value.trim().toLowerCase(); draw(); });
    body.querySelector('[data-filter]').addEventListener('change', e => { state.filter = e.target.value; draw(); });

    body.querySelector('[data-new]')?.addEventListener('click', () => {
      const units = scopedUnits(session);
      const form = openDialog('Add tenant', `
        <label>Full name<input name="name" required></label>
        <div class="mp-row2">
          <label>Email<input type="email" name="email"></label>
          <label>Phone<input name="phone"></label>
        </div>
        <div class="mp-row2">
          <label>Property<select name="propertyId">${props.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label>
          <label>Unit<select name="unit"></select></label>
        </div>
        <div class="mp-row2">
          <label>Lease start<input type="date" name="start" required></label>
          <label>Lease end<input type="date" name="end" required></label>
        </div>
        <div class="mp-row2">
          <label>Monthly rent (KES)<input type="number" min="0" name="rent"></label>
          <label>Security deposit (KES)<input type="number" min="0" name="deposit"></label>
        </div>`,
      data => createTenantRecord(session, data), 'Create tenant');

      const fill = () => {
        form.elements.unit.innerHTML = units
          .filter(u => u.propertyId === form.elements.propertyId.value)
          .map(u => `<option>${esc(u.number)}</option>`).join('');
      };
      fill();
      form.elements.propertyId.addEventListener('change', fill);
    });
  }

  /* ---------------- My Profile ---------------- */
  function profile() {
    const me = currentUser(session);
    const props = scopedProperties(session);

    body.innerHTML = `
      <section class="mp-card">
        <h2>${esc(me.name)}</h2>
        <dl class="mp-dl">
          <dt>Manager ID</dt><dd>${esc(me.id)}</dd>
          <dt>Email</dt><dd>${esc(me.email)}</dd>
          <dt>Phone</dt><dd>${esc(me.phone || '—')}</dd>
          <dt>Assigned properties</dt><dd>${esc(props.map(p => p.name).join(', ') || 'None assigned')}</dd>
        </dl>
      </section>
      <section class="mp-card">
        <h2>My permissions</h2>
        ${table(['Permission', 'Status'], MANAGER_FLAGS.map(([key, label]) =>
          `<tr><td>${esc(label)}</td><td>${flag(key) ? '<span class="pill ok">Granted</span>' : '<span class="pill mute">Not granted</span>'}</td></tr>`), '')}
        <p class="mp-sub">Permissions and property assignments are set by the Administrator and cannot be changed from this account.</p>
      </section>`;
  }

  function render() {
    notice.hidden = true;
    ({ dashboard, properties, bookings, tenants: tenantsView, profile }[view] || dashboard)();
  }

  render();

  const onStorage = e => {
    if (Object.values(KEYS).includes(e.key)) dispatchEvent(new HashChangeEvent('hashchange'));
  };
  addEventListener('storage', onStorage);

  return () => {
    removeEventListener('storage', onStorage);
    document.removeEventListener('keydown', onKey);
  };
}
