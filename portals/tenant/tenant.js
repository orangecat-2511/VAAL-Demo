// Tenant portal: Dashboard, My Tenancy, My Payments, My Requests, My Documents, My Profile.
// The tenant is identified by session.userId (a TNT-xxxx record). Payments are read
// from the Finance module's invoice records, so anything the Administrator records
// there appears here. No landlord banking, remittances or other tenants are exposed.
import {
  ROLE,
  KEYS,
  REQUEST_PRIORITIES,
  AccessError,
  can,
  currentUser,
  tenantLandlord,
  tenantInvoices,
  tenantOutstanding,
  invoicePaid,
  invoiceBalance,
  invoiceStatus,
  propertyName,
  getManagers,
  assignedPropertyIds,
  scopedRequests,
  createRequest
} from '../../js/access.js';
import { getSession } from '../../js/auth.js';
import { esc, money, fmtDate, pill, daysUntil } from '../../js/ui-utils.js';

const TITLES = {
  dashboard: ['MY HOME', 'Tenant Dashboard', 'Your tenancy, balance and recent activity.'],
  tenancy: ['MY HOME', 'My Tenancy', 'The property, unit and terms of your tenancy.'],
  payments: ['PAYMENTS', 'My Payments', 'Your invoices, payments and outstanding balance.'],
  requests: ['SUPPORT', 'My Requests', 'Report a maintenance issue and follow its progress.'],
  documents: ['RECORDS', 'My Documents', 'Documents registered against your tenancy.'],
  profile: ['ACCOUNT', 'My Profile', 'Your registered tenant information.']
};

const stat = (label, value, note = '') =>
  `<div class="tp-stat"><small>${esc(label)}</small><strong>${esc(value)}</strong>${note ? `<span>${esc(note)}</span>` : ''}</div>`;

const table = (head, rows, empty) => rows.length
  ? `<div class="tp-scroll"><table><thead><tr>${head.map(h => `<th${h.endsWith('#') ? ' class="num"' : ''}>${esc(h.replace('#', ''))}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
  : `<p class="tp-empty">${esc(empty)}</p>`;

export function init(container, ctx) {
  const session = getSession();
  const body = container.querySelector('[data-body]');
  const notice = container.querySelector('[data-notice]');
  const view = ctx.item?.id || 'dashboard';

  if (!session || session.role !== ROLE.TENANT || !can(session, 'tenancy.view.own')) {
    body.innerHTML = '<p class="tp-empty" role="alert">Access denied. This workspace is for tenants.</p>';
    return;
  }

  const me = currentUser(session);

  if (!me) {
    body.innerHTML = '<p class="tp-empty" role="alert">Your tenant record could not be found.</p>';
    return;
  }

  const [eyebrow, title, sub] = TITLES[view] || TITLES.dashboard;
  container.querySelector('[data-eyebrow]').textContent = eyebrow;
  container.querySelector('[data-title]').textContent = title;
  container.querySelector('[data-sub]').textContent = sub;

  const landlord = tenantLandlord(me);
  const propName = propertyName(me.propertyId);
  const invoices = tenantInvoices(me);
  const outstanding = tenantOutstanding(me);
  const requests = scopedRequests(session);

  const payments = invoices
    .flatMap(i => (i.payments || []).map(p => ({ ...p, invoice: i.id, category: i.category })))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const nextDue = invoices
    .filter(i => invoiceBalance(i) > 0)
    .sort((a, b) => String(a.due).localeCompare(String(b.due)))[0];

  /* ---------------- Dashboard ---------------- */
  function dashboard() {
    const left = daysUntil(me.end);
    const open = requests.filter(r => !['Resolved', 'Closed'].includes(r.status));

    body.innerHTML = `
      <div class="tp-grid">
        ${stat('Property', propName)}
        ${stat('Unit', me.unit)}
        ${stat('Landlord', landlord?.name || 'Not yet allocated')}
        ${stat('Monthly rent', money(me.rent))}
      </div>
      <div class="tp-grid">
        ${stat('Outstanding balance', money(outstanding))}
        ${stat('Next payment due', nextDue ? fmtDate(nextDue.due) : 'Nothing due', nextDue ? `${money(invoiceBalance(nextDue))} · ${nextDue.category}` : '')}
        ${stat('Lease expiry', fmtDate(me.end), left === null ? '' : left >= 0 ? `${left} day(s) remaining` : 'Lease period has ended')}
        ${stat('Tenancy status', me.status)}
      </div>
      <div class="tp-two">
        <section class="tp-card">
          <h2>Recent payments</h2>
          ${table(['Date', 'For', 'Amount#', 'Reference'],
            payments.slice(0, 5).map(p => `<tr><td>${esc(fmtDate(p.date))}</td><td>${esc(p.category)}</td><td class="num">${money(p.amount)}</td><td>${esc(p.reference || p.id || '—')}</td></tr>`),
            'No payments recorded yet.')}
        </section>
        <section class="tp-card">
          <h2>Maintenance requests</h2>
          ${requests.length
            ? `<ul class="tp-feed">${requests.slice(0, 4).map(r => `<li><div>${esc(r.title)}<small>${esc(fmtDate(r.createdAt))}</small></div>${pill(r.status)}</li>`).join('')}</ul>
               <p class="tp-sub">${open.length} open request(s).</p>`
            : '<p class="tp-empty">You have not submitted any requests.</p>'}
        </section>
      </div>`;
  }

  /* ---------------- My Tenancy ---------------- */
  function tenancy() {
    const manager = getManagers().find(m => assignedPropertyIds(m).includes(me.propertyId));

    body.innerHTML = `
      <section class="tp-card">
        <h2>Tenancy details</h2>
        <dl class="tp-dl">
          <dt>Property</dt><dd>${esc(propName)}</dd>
          <dt>Unit</dt><dd>${esc(me.unit)}</dd>
          <dt>Landlord</dt><dd>${esc(landlord?.name || 'Not yet allocated')}</dd>
          <dt>Property management contact</dt><dd>${manager ? `${esc(manager.name)} · ${esc(manager.email)} · ${esc(manager.phone)}` : 'Not yet assigned'}</dd>
          <dt>Lease start</dt><dd>${esc(fmtDate(me.start))}</dd>
          <dt>Lease end</dt><dd>${esc(fmtDate(me.end))}</dd>
          <dt>Monthly rent</dt><dd>${money(me.rent)}</dd>
          <dt>Security deposit</dt><dd>${money(me.deposit)}</dd>
          <dt>Tenancy status</dt><dd>${pill(me.status)}</dd>
        </dl>
      </section>`;
  }

  /* ---------------- My Payments ---------------- */
  function paymentsView() {
    const overdue = invoices.filter(i => invoiceStatus(i) === 'Overdue');
    const paidTotal = invoices.reduce((s, i) => s + invoicePaid(i), 0);

    body.innerHTML = `
      <div class="tp-grid">
        ${stat('Outstanding balance', money(outstanding))}
        ${stat('Total paid', money(paidTotal))}
        ${stat('Overdue invoices', overdue.length)}
        ${stat('Next due', nextDue ? fmtDate(nextDue.due) : 'Nothing due')}
      </div>
      <section class="tp-card">
        <h2>Invoices</h2>
        ${table(['Invoice', 'Charge', 'Issued', 'Due', 'Payable#', 'Paid#', 'Balance#', 'Status'],
          invoices.map(i => `<tr><td>${esc(i.id)}</td><td>${esc(i.category)}</td><td>${esc(fmtDate(i.date))}</td><td>${esc(fmtDate(i.due))}</td>
            <td class="num">${money(i.amount)}</td><td class="num">${money(invoicePaid(i))}</td><td class="num">${money(invoiceBalance(i))}</td><td>${pill(invoiceStatus(i))}</td></tr>`),
          'No invoices have been issued for your tenancy yet.')}
      </section>
      <section class="tp-card">
        <h2>Payment history</h2>
        ${table(['Date', 'Invoice', 'Charge', 'Amount#', 'Method', 'Reference'],
          payments.map(p => `<tr><td>${esc(fmtDate(p.date))}</td><td>${esc(p.invoice)}</td><td>${esc(p.category)}</td><td class="num">${money(p.amount)}</td><td>${esc(p.method || '—')}</td><td>${esc(p.reference || p.id || '—')}</td></tr>`),
          'No payments have been recorded yet.')}
      </section>`;

    notice.textContent = 'Payments appear here once VAAL Finance records them against your invoice. Downloadable receipts are not available in this demonstration.';
    notice.hidden = false;
  }

  /* ---------------- My Requests ---------------- */
  function requestsView() {
    const draw = () => {
      const list = scopedRequests(session);

      body.innerHTML = `
        <div class="tp-two">
          <section class="tp-card">
            <h2>New maintenance request</h2>
            <form class="tp-form" novalidate data-form>
              <label>Title<input name="title" maxlength="80" required></label>
              <label>Priority<select name="priority">${REQUEST_PRIORITIES.map(p => `<option${p === 'Medium' ? ' selected' : ''}>${p}</option>`).join('')}</select></label>
              <label>Describe the issue<textarea name="description" maxlength="600" required></textarea></label>
              <p class="tp-error" role="alert" data-error hidden></p>
              <p class="tp-sub">For ${esc(propName)}, unit ${esc(me.unit)}.</p>
              <button class="tp-btn" type="submit">Submit request</button>
            </form>
          </section>
          <section class="tp-card">
            <h2>My requests</h2>
            ${list.length ? list.map(r => `
              <article class="tp-req">
                <header><b>${esc(r.title)}</b>${pill(r.status)}</header>
                <p>${esc(r.description)}</p>
                <small class="tp-sub">${esc(r.id)} · ${esc(r.priority)} priority · ${esc(fmtDate(r.createdAt))}</small>
                <ul class="tp-log">${r.updates.map(u => `<li>${esc(fmtDate(u.at))} · ${esc(u.by)}: ${esc(u.note)}</li>`).join('')}</ul>
              </article>`).join('') : '<p class="tp-empty">You have not submitted any requests.</p>'}
          </section>
        </div>`;

      const form = body.querySelector('[data-form]');
      const err = body.querySelector('[data-error]');

      form.addEventListener('submit', e => {
        e.preventDefault();

        try {
          const f = new FormData(form);
          createRequest(session, {
            title: f.get('title'),
            priority: f.get('priority'),
            description: f.get('description')
          });
          draw();
        } catch (ex) {
          err.textContent = ex instanceof AccessError ? ex.message : 'Could not submit the request.';
          err.hidden = false;
        }
      });
    };

    draw();
  }

  /* ---------------- My Documents ---------------- */
  function documents() {
    const docs = Array.isArray(me.docs) ? me.docs : [];

    body.innerHTML = `
      <section class="tp-card">
        <h2>Registered documents</h2>
        ${table(['Document', 'Status'],
          docs.map(([name, status]) => `<tr><td>${esc(name)}</td><td>${pill(status)}</td></tr>`),
          'No documents are registered against your tenancy yet.')}
      </section>`;

    notice.textContent = 'This list shows the documents VAAL has on record for you. File downloads are not part of this demonstration.';
    notice.hidden = false;
  }

  /* ---------------- My Profile ---------------- */
  function profile() {
    body.innerHTML = `
      <section class="tp-card">
        <h2>${esc(me.name)}</h2>
        <dl class="tp-dl">
          <dt>Tenant ID</dt><dd>${esc(me.id)}</dd>
          <dt>Email</dt><dd>${esc(me.email)}</dd>
          <dt>Phone</dt><dd>${esc(me.phone)}</dd>
          <dt>Property</dt><dd>${esc(propName)}</dd>
          <dt>Unit</dt><dd>${esc(me.unit)}</dd>
          <dt>Identity verification</dt><dd>${pill(me.kyc || 'Pending review')}</dd>
          <dt>Tenancy status</dt><dd>${pill(me.status)}</dd>
        </dl>
      </section>`;
  }

  ({ dashboard, tenancy, payments: paymentsView, requests: requestsView, documents, profile }[view] || dashboard)();

  const onStorage = e => {
    if (Object.values(KEYS).includes(e.key)) dispatchEvent(new HashChangeEvent('hashchange'));
  };
  addEventListener('storage', onStorage);
  return () => removeEventListener('storage', onStorage);
}
