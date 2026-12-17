// Landlord portal: Dashboard, My Properties, My Tenants, My Finances, My Profile.
// Read-only. Everything is derived from the authenticated landlord's own record
// (session.userId) and the shared storage records the Administrator modules use.
// Central Booking and financial controls are intentionally absent.
import {
  ROLE,
  KEYS,
  can,
  currentUser,
  landlordFinance,
  portfolioMetrics,
  scopedProperties,
  scopedUnits,
  scopedTenants,
  tenantPaymentState,
  invoicePaid,
  invoiceBalance,
  invoiceStatus
} from '../../js/access.js';
import { getSession } from '../../js/auth.js';
import { esc, money, fmtDate, pill } from '../../js/ui-utils.js';

const TITLES = {
  dashboard: ['PORTFOLIO OVERVIEW', 'Landlord Dashboard', 'A summary of your own properties, tenants and income.'],
  properties: ['PORTFOLIO', 'My Properties', 'Properties you own and the units inside them.'],
  tenants: ['PORTFOLIO', 'My Tenants', 'Tenants living in your properties.'],
  finances: ['FINANCE', 'My Finances', 'Income, deductions and remittances for your portfolio only.'],
  profile: ['ACCOUNT', 'My Profile', 'Your registered landlord information.']
};

const stat = (label, value, note = '') =>
  `<div class="lp-stat"><small>${esc(label)}</small><strong>${esc(value)}</strong>${note ? `<span>${esc(note)}</span>` : ''}</div>`;

const table = (head, rows, empty) => rows.length
  ? `<div class="lp-scroll"><table><thead><tr>${head.map(h => `<th${h.endsWith('#') ? ' class="num"' : ''}>${esc(h.replace('#', ''))}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
  : `<p class="lp-empty">${esc(empty)}</p>`;

export function init(container, ctx) {
  const session = getSession();
  const body = container.querySelector('[data-body]');
  const notice = container.querySelector('[data-notice]');
  const view = ctx.item?.id || 'dashboard';

  // Module initialisation guard: role + capability + live record.
  if (!session || session.role !== ROLE.LANDLORD || !can(session, 'portfolio.view.own')) {
    body.innerHTML = '<p class="lp-empty" role="alert">Access denied. This workspace is for landlords.</p>';
    return;
  }

  const me = currentUser(session);

  if (!me) {
    body.innerHTML = '<p class="lp-empty" role="alert">Your landlord record could not be found.</p>';
    return;
  }

  const [eyebrow, title, sub] = TITLES[view] || TITLES.dashboard;
  container.querySelector('[data-eyebrow]').textContent = eyebrow;
  container.querySelector('[data-title]').textContent = title;
  container.querySelector('[data-sub]').textContent = sub;

  // Everything below is already filtered to this landlord by access.js.
  const props = scopedProperties(session);
  const units = scopedUnits(session);
  const tenants = scopedTenants(session);
  const fin = landlordFinance(me);

  const tenantFor = u =>
    tenants.find(t => t.propertyId === u.propertyId && t.unit === u.number && !['Ended', 'Expired'].includes(t.status));

  /* ---------------- Dashboard ---------------- */
  function dashboard() {
    const m = portfolioMetrics(session);

    const activity = [
      ...fin.invoices.flatMap(i => (i.payments || []).map(p => ({
        date: p.date,
        text: `Rent payment ${money(p.amount)} · ${i.unit}`,
        sub: `${i.property} · ${i.party}`
      }))),
      ...fin.remittances.map(r => ({
        date: r.date,
        text: `Remittance ${money(r.netAmount)} · ${r.status}`,
        sub: `${r.property} · ${r.period || ''}`
      }))
    ].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6);

    body.innerHTML = `
      <div class="lp-grid">
        ${stat('Owned properties', props.length)}
        ${stat('Total units', m.totalUnits)}
        ${stat('Occupied / vacant', `${m.occupied} / ${m.vacant}`)}
        ${stat('Occupancy rate', `${m.occupancyRate}%`)}
        ${stat('Active tenants', m.activeTenants.length)}
      </div>
      <div class="lp-grid">
        ${stat('Rental income collected', money(fin.collected), 'Your properties only')}
        ${stat('Outstanding rent', money(fin.outstanding))}
        ${stat('Management fees', money(fin.feeEstimate), me.feeType === 'fixed' ? 'Fixed fee per property' : `${me.feeValue}% of rent collected (estimate)`)}
        ${stat('Maintenance & other deductions', money(fin.deductions), 'From processed remittances')}
        ${stat('Pending remittances', money(fin.pendingTotal))}
        ${stat('Received remittances', money(fin.completedTotal))}
      </div>
      <section class="lp-card">
        <h2>Recent portfolio activity</h2>
        ${activity.length
          ? `<ul class="lp-feed">${activity.map(a => `<li><div>${esc(a.text)}<small>${esc(a.sub)}</small></div><small>${esc(fmtDate(a.date))}</small></li>`).join('')}</ul>`
          : '<p class="lp-empty">No recent activity recorded yet.</p>'}
      </section>`;
  }

  /* ---------------- My Properties ---------------- */
  function properties() {
    body.innerHTML = props.length
      ? `<div class="lp-props">${props.map(p => {
          const us = units.filter(u => u.propertyId === p.id);
          const occ = us.filter(u => ['Occupied', 'Owner Occupied'].includes(u.status)).length;
          const rate = us.length ? Math.round(occ / us.length * 100) : 0;
          const rents = us.map(u => Number(u.rent || 0)).filter(Boolean);

          return `<section class="lp-card">
            <div class="lp-prop-head">
              <div><h2 style="margin-bottom:4px">${esc(p.name)}</h2><span class="lp-sub">${esc(p.location)} · ${esc(p.category)}</span></div>
              ${pill(p.status || 'Active')}
            </div>
            <div class="lp-meta">
              <div><small>Units</small><b>${us.length}</b></div>
              <div><small>Occupied</small><b>${occ}</b></div>
              <div><small>Vacant</small><b>${us.length - occ}</b></div>
              <div><small>Occupancy</small><b>${rate}%</b></div>
              <div><small>Monthly rent range</small><b>${rents.length ? `${money(Math.min(...rents))} – ${money(Math.max(...rents))}` : '—'}</b></div>
            </div>
            <div class="lp-bar" aria-hidden="true"><i style="width:${rate}%"></i></div>
            <details style="margin-top:12px">
              <summary>Units (${us.length})</summary>
              ${table(['Unit', 'Type', 'Status', 'Available from', 'Tenant', 'Rent#'], us.map(u => {
                const t = tenantFor(u);
                return `<tr><td>${esc(u.number)}</td><td>${esc(u.type)}</td><td>${pill(u.status)}</td><td>${esc(u.available ? fmtDate(u.available) : '—')}</td><td>${esc(t?.name || '—')}</td><td class="num">${money(u.rent)}</td></tr>`;
              }), 'No units recorded for this property.')}
            </details>
          </section>`;
        }).join('')}</div>`
      : '<p class="lp-empty">No properties are registered against your landlord account.</p>';
  }

  /* ---------------- My Tenants ---------------- */
  function tenantsView() {
    body.innerHTML = `
      <section class="lp-card">
        <input class="lp-input" type="search" placeholder="Search tenants" aria-label="Search tenants" data-q>
        <div data-list></div>
      </section>`;

    const list = body.querySelector('[data-list]');
    const draw = q => {
      const rows = tenants
        .filter(t => !q || `${t.name} ${t.unit} ${t.property}`.toLowerCase().includes(q))
        .map(t => `<tr>
          <td>${esc(t.name)}</td>
          <td>${esc(t.property || '')}</td>
          <td>${esc(t.unit)}</td>
          <td>${esc(fmtDate(t.start))} – ${esc(fmtDate(t.end))}</td>
          <td class="num">${money(t.rent)}</td>
          <td>${pill(t.status)}</td>
          <td>${pill(tenantPaymentState(t))}</td>
        </tr>`);

      list.innerHTML = table(
        ['Tenant', 'Property', 'Unit', 'Lease period', 'Rent#', 'Tenancy', 'Payment'],
        rows,
        'No tenants are linked to your properties.'
      );
    };

    draw('');
    body.querySelector('[data-q]').addEventListener('input', e => draw(e.target.value.trim().toLowerCase()));
  }

  /* ---------------- My Finances ---------------- */
  function finances() {
    const payments = fin.invoices
      .flatMap(i => (i.payments || []).map(p => ({ ...p, unit: i.unit, party: i.party, property: i.property })))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));

    body.innerHTML = `
      <div class="lp-grid">
        ${stat('Gross rental income', money(fin.collected), 'Rent collected')}
        ${stat('Outstanding rent', money(fin.outstanding), `Billed ${money(fin.billed)}`)}
        ${stat('Management fees', money(fin.feeEstimate), 'Estimate from your fee terms')}
        ${stat('Maintenance & approved deductions', money(fin.deductions))}
        ${stat('Estimated net income', money(fin.estimatedNet))}
        ${stat('Pending payouts', money(fin.pendingTotal))}
        ${stat('Completed payouts', money(fin.completedTotal))}
      </div>

      <section class="lp-card">
        <h2>Rent collection status</h2>
        ${table(['Invoice', 'Property', 'Unit', 'Tenant', 'Due', 'Amount#', 'Paid#', 'Balance#', 'Status'],
          fin.rentInvoices.map(i => `<tr>
            <td>${esc(i.id)}</td><td>${esc(i.property)}</td><td>${esc(i.unit)}</td><td>${esc(i.party)}</td>
            <td>${esc(fmtDate(i.due))}</td><td class="num">${money(i.amount)}</td><td class="num">${money(invoicePaid(i))}</td>
            <td class="num">${money(invoiceBalance(i))}</td><td>${pill(invoiceStatus(i))}</td></tr>`),
          'No rent invoices for your properties yet.')}
      </section>

      <section class="lp-card">
        <h2>Remittances</h2>
        ${table(['Reference', 'Property', 'Period', 'Gross#', 'Fee#', 'Deductions#', 'Net#', 'Status'],
          fin.remittances.map(r => `<tr>
            <td>${esc(r.id)}</td><td>${esc(r.property)}</td><td>${esc(r.period || '—')}</td>
            <td class="num">${money(r.gross)}</td><td class="num">${money(r.feeAmount ?? (r.gross * r.fee / 100))}</td>
            <td class="num">${money(Number(r.maintenance || 0) + Number(r.deductions || 0) + Number(r.tax || 0))}</td>
            <td class="num">${money(r.netAmount)}</td><td>${pill(r.status)}</td></tr>`),
          'No remittances have been prepared for your properties yet.')}
      </section>

      <div class="lp-two">
        <section class="lp-card">
          <h2>Statements</h2>
          ${table(['Statement', 'Period', 'Revenue#', 'Net#'],
            fin.statements.filter(s => s.hasRecords !== false).map(s => `<tr><td>${esc(s.id)}</td><td>${esc(s.period)}</td><td class="num">${money(s.revenue)}</td><td class="num">${money(s.net)}</td></tr>`),
            'No statements have been issued to you yet.')}
        </section>
        <section class="lp-card">
          <h2>Rent payment history</h2>
          ${table(['Date', 'Unit', 'Tenant', 'Amount#', 'Reference'],
            payments.slice(0, 12).map(p => `<tr><td>${esc(fmtDate(p.date))}</td><td>${esc(p.unit)}</td><td>${esc(p.party)}</td><td class="num">${money(p.amount)}</td><td>${esc(p.reference || p.id || '—')}</td></tr>`),
            'No payments recorded yet.')}
        </section>
      </div>`;

    notice.textContent = 'Figures marked as estimates use your fee terms; remittance amounts are those approved and paid by VAAL Finance. This view has no approval or payment controls.';
    notice.hidden = false;
  }

  /* ---------------- My Profile ---------------- */
  function profile() {
    const masked = me.bankAccount ? String(me.bankAccount).replace(/.(?=.{4})/g, '•') : '—';

    body.innerHTML = `
      <section class="lp-card">
        <h2>${esc(me.name)}</h2>
        <dl class="lp-dl">
          <dt>Landlord ID</dt><dd>${esc(me.id)}</dd>
          <dt>Email</dt><dd>${esc(me.email)}</dd>
          <dt>Phone</dt><dd>${esc(me.phone)}</dd>
          <dt>Status</dt><dd>${pill(me.status || 'Active')}</dd>
          <dt>Registered properties</dt><dd>${esc(props.map(p => p.name).join(', ') || '—')}</dd>
          <dt>Management fee</dt><dd>${me.feeType === 'fixed' ? `${money(me.feeValue)} fixed` : `${esc(me.feeValue)}% of rent collected`}</dd>
          <dt>Payout account</dt><dd>${esc(me.bankName || '—')} · ${esc(masked)}</dd>
        </dl>
      </section>`;
  }

  ({ dashboard, properties, tenants: tenantsView, finances, profile }[view] || dashboard)();

  // Another tab (e.g. the Administrator) changed shared records: re-render this view.
  const onStorage = e => {
    if (Object.values(KEYS).includes(e.key)) {
      dispatchEvent(new HashChangeEvent('hashchange'));
    }
  };
  addEventListener('storage', onStorage);
  return () => removeEventListener('storage', onStorage);
}
