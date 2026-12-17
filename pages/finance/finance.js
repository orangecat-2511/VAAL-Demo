import {
  DEMO_PROPERTIES,
  DEMO_TENANTS,
  DEMO_LANDLORDS,
  DEMO_UNITS,
  formatMoney,
  dateISO
} from '../../js/demo-data.js';

// All stored financial amounts are KES.

const tabs = [
  'Overview',
  'Revenue',
  'Collections',
  'Expenses',
  'Remittances',
  'Service Charges',
  'Accounting',
  'Budgets',
  'Reports'
];

const properties = DEMO_PROPERTIES.map(p => p.name);

const streams = [
  'Property management fees',
  'Facility management fees',
  'Letting commissions',
  'Rental management income',
  'Airbnb and short-stay management fees',
  'Hospitality management fees',
  'Technical and maintenance service income',
  'Housekeeping and laundry services',
  'Service charge management fees',
  'Other ancillary services',
  'Third-party property management',
  'Consultancy and property-related services'
];

const costs = [
  'Property operating expenses',
  'Maintenance',
  'Housekeeping',
  'Utilities',
  'Payroll and staff costs',
  'Contractor payments',
  'Supplier invoices',
  'Marketing',
  'Administrative overheads',
  'Shared company expenses',
  'Hospitality operating expenses'
];

const types = [
  'Monthly rent',
  'Service charges',
  'Utility charges',
  'Booking payments',
  'Security deposits',
  'Maintenance charges',
  'Commercial rental payments',
  'Other receivables',
  'Sinking fund contribution'
];

const rentalTypes = [
  'Monthly rent',
  'Booking payments',
  'Commercial rental payments'
];

const methods = [
  'M-Pesa',
  'Bank transfer',
  'Card',
  'Payment gateway',
  'Cash'
];

const key = 'vaal.finance.demo.v2';

const esc = x => String(x ?? '').replace(
  /[&<>"']/g,
  c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c])
);

const today = () => dateISO();

const day = n => dateISO(n);

const sum = (a, f) =>
  a.reduce((s, r) => s + Number(f(r) || 0), 0);

const round = n =>
  Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const id = p =>
  p + '-' + (
    globalThis.crypto?.randomUUID?.() ||
    Date.now().toString(36) +
    Math.random().toString(36).slice(2)
  ).slice(0, 8).toUpperCase();

function seed() {
  return {
    revenue: streams.map((category, i) => ({
      id: 'REV-' + (101 + i),
      date: day(-i),
      property: properties[i % properties.length],
      category,
      amount: 45000 + i * 7500,
      reference: 'DEMO-' + i,
      description: 'Sample earned VAAL fee'
    })),

    invoices: DEMO_TENANTS.map((tenant, i) => {
      const property = DEMO_PROPERTIES.find(
        p => p.id === tenant.propertyId
      );

      return {
        id: `INV-${101 + i}`,
        date: day(-35),
        due: day(12 - i * 3),
        property: property?.name || 'Unassigned property',
        party: tenant.name,
        unit: tenant.unit,
        category: 'Monthly rent',
        amount: tenant.rent + tenant.balance,

        payments: [{
          id: `PAY-${101 + i}`,
          date: day(-5),
          amount: tenant.rent,
          method: 'M-Pesa',
          reference: `DEMO-RENT-${tenant.id}`
        }],

        notes: `Tenant reference: ${tenant.id}`
      };
    }),

    expenses: costs.map((category, i) => ({
      id: 'EXP-' + (101 + i),
      date: day(-i),
      property: properties[i % properties.length],
      category,
      party: 'Demo supplier ' + (i + 1),
      amount: 12000 + i * 3500,

      status: i % 3 === 0
        ? 'Paid'
        : i % 3 === 1
          ? 'Pending approval'
          : 'Approved',

      department: 'Operations',
      centre: 'Property operations',
      unit: 'Common area',
      business: 'Property management',
      project: 'Operations',
      stream: streams[i % streams.length],
      fund: 'VAAL operating',
      notes: ''
    })),

    remittances: [],

    budgets: costs.slice(0, 6).map((category, i) => ({
      id: 'BUD-' + (101 + i),
      property: properties[i % properties.length],
      category,
      amount: 80000 + i * 20000,
      period: today().slice(0, 7),
      fund: 'VAAL operating'
    })),

    journals: [],
    audit: [],
    closed: []
  };
}

// Shared with the role portals so tenants and landlords read the same seed.
export { seed as seedFinance };

export function init(container, ctx) {

  let db;

  try {
    db = JSON.parse(localStorage.getItem(key)) || seed();
  } catch {
    db = seed();
  }

  const collectionsKeys = [
    'revenue',
    'invoices',
    'expenses',
    'remittances',
    'budgets',
    'journals',
    'audit',
    'closed'
  ];

  for (const name of collectionsKeys) {
    if (!Array.isArray(db[name])) {
      db[name] = [];
    }
  }

  db.invoices.forEach(r => {
    if (!Array.isArray(r.payments)) {
      r.payments = [];
    }
  });

  try {
    localStorage.setItem(key, JSON.stringify(db));
  } catch {}

  let currency = 'KES';
  let tab = 'Overview';
  let query = '';
  let property = '';
  let statusFilter = '';
  let report = 'Profit & Loss';
  let timer;
  let submitHandler = null;

  const root = container.querySelector('.fin-workspace');
  const content = root.querySelector('.fin-content');
  const dialog = root.querySelector('.fin-dialog');
  const form = root.querySelector('.fin-form');
  const nav = root.querySelector('.fin-tabs');

  const money = n =>
    formatMoney(Number(n || 0), currency);

  const paid = r =>
    sum(r.payments || [], p => p.amount);

  const balance = r =>
    Math.max(0, round(Number(r.amount) - paid(r)));

  const isPaid = r =>
    ['Paid', 'Reconciled'].includes(r.status);

  const status = r =>
    Array.isArray(r.payments)
      ? balance(r) === 0
        ? 'Paid'
        : r.due < today()
          ? 'Overdue'
          : paid(r) > 0
            ? 'Partial'
            : 'Pending'
      : r.status || 'Recorded';

  const isService = r =>
    [
      'Service charges',
      'Sinking fund contribution'
    ].includes(r.category);

  const feeAmount = r =>
    Number(
      r.feeAmount ??
      Number(r.gross || 0) * Number(r.fee || 0) / 100
    );

  const net = r =>
    round(
      Number(r.gross || 0) -
      feeAmount(r) -
      Number(r.maintenance || 0) -
      Number(r.deductions || 0) -
      Number(r.tax || 0)
    );

  const actual = b =>
    sum(
      db.expenses.filter(e =>
        e.property === b.property &&
        e.category === b.category &&
        e.fund === b.fund &&
        isPaid(e) &&
        (e.paymentDate || e.date).startsWith(b.period)
      ),
      e => e.amount
    );

  const visible = a =>
    a.filter(r =>
      (!property || r.property === property) &&
      (!statusFilter || status(r) === statusFilter) &&
      (
        !query ||
        JSON.stringify(r)
          .toLowerCase()
          .includes(query.toLowerCase())
      )
    );

  function toast(s) {
    const target = root.querySelector('.fin-toast');

    if (!target) return;

    target.textContent = s;

    clearTimeout(timer);

    timer = setTimeout(() => {
      target.textContent = '';
    }, 3500);
  }

  function save(action) {
    db.audit.unshift({
      id: id('AUD'),
      date: new Date().toISOString(),
      action,
      actor: 'Administrator (demo)'
    });

    try {
      localStorage.setItem(key, JSON.stringify(db));
    } catch {
      toast(
        'Storage unavailable; changes last only for this session.'
      );

      render();
      return;
    }

    render();
    toast(action);
  }

  const button = (
    label,
    action,
    extra = '',
    primary = false
  ) =>
    `<button type="button"
      ${primary ? 'class="fin-primary"' : ''}
      data-action="${action}"
      ${extra}>
      ${esc(label)}
    </button>`;

  const pill = s =>
    `<span class="fin-pill ${
      ['Paid', 'Approved', 'Reconciled', 'Recorded'].includes(s)
        ? 'good'
        : ['Overdue', 'Rejected'].includes(s)
          ? 'bad'
          : 'wait'
    }">${esc(s)}</span>`;

  const panel = (title, body) =>
    `<section class="fin-panel">
      <h2>${esc(title)}</h2>
      ${body}
    </section>`;

  const table = (headers, rows) =>
    `<div class="fin-table-wrap">
      <table class="fin-table">
        <thead>
          <tr>
            ${headers.map(h =>
              `<th>${esc(h)}</th>`
            ).join('')}
          </tr>
        </thead>

        <tbody>
          ${
            rows.length
              ? rows.map(r =>
                  `<tr>
                    ${r.map(c =>
                      `<td>${c}</td>`
                    ).join('')}
                  </tr>`
                ).join('')
              : `<tr>
                  <td colspan="${headers.length}"
                      class="fin-empty">
                    No matching records
                  </td>
                </tr>`
          }
        </tbody>
      </table>
    </div>`;

  const view = (kind, r) =>
    button(
      'View',
      'view',
      `data-kind="${kind}" data-id="${esc(r.id)}"`
    );

  const bar = (
    label,
    value,
    max,
    target,
    filter = ''
  ) =>
    `<button class="fin-bar"
      data-action="jump"
      data-tab="${target}"
      data-query="${esc(filter)}">

      <span>${esc(label)}</span>

      <span class="fin-track">
        <span class="fin-fill"
          style="width:${
            Math.max(
              0,
              Math.min(100, value / (max || 1) * 100)
            )
          }%">
        </span>
      </span>

      <strong>${money(value)}</strong>
    </button>`;

  const card = (
    label,
    value,
    target,
    filter = ''
  ) =>
    `<button class="fin-kpi"
      data-action="jump"
      data-tab="${target}"
      data-query="${esc(filter)}">

      <span>${esc(label)}</span>
      <strong>${esc(value)}</strong>
      <span>View details →</span>
    </button>`;

  const options = (a, v) =>
    a.map(x =>
      `<option
        ${x === v ? 'selected' : ''}
        value="${esc(x)}">
        ${esc(x)}
      </option>`
    ).join('');

  function toolbar(add, action) {
    return `
      <div class="fin-toolbar">

        <input
          data-search
          placeholder="Search records…"
          value="${esc(query)}"
          aria-label="Search records">

        <select data-property aria-label="Property filter">
          <option value="">All properties</option>
          ${options(properties, property)}
        </select>

        <select data-status aria-label="Status filter">
          <option value="">All statuses</option>

          ${options([
            'Paid',
            'Partial',
            'Pending',
            'Overdue',
            'Recorded',
            'Pending approval',
            'Approved',
            'Rejected',
            'Reconciled',
            'Draft',
            'Scheduled'
          ], statusFilter)}
        </select>

        ${button('Clear filters', 'clear')}

        ${add ? button(add, action, '', true) : ''}

      </div>`;
  }

  function invoiceTable(a) {
    return table(
      [
        'Invoice',
        'Customer',
        'Property',
        'Type',
        'Due',
        'Billed',
        'Received',
        'Balance',
        'Status',
        'Actions'
      ],

      a.map(r => [
        esc(r.id),
        esc(r.party),
        esc(r.property),
        esc(r.category),
        esc(r.due),
        money(r.amount),
        money(paid(r)),
        money(balance(r)),
        pill(status(r)),

        view('invoices', r) +
        (
          balance(r) > 0
            ? button(
                'Record payment',
                'pay',
                `data-id="${esc(r.id)}"`
              )
            : ''
        )
      ])
    );
  }

  // =========================================
  // OVERVIEW
  // =========================================

  function overview() {
    const inv = visible(db.invoices);
    const rev = visible(db.revenue);
    const ex = visible(db.expenses);

    const col = sum(inv, paid);
    const billed = sum(inv, r => r.amount);
    const earned = sum(rev, r => r.amount);

    const operating = sum(
      ex.filter(r =>
        isPaid(r) &&
        r.fund === 'VAAL operating'
      ),
      r => r.amount
    );

    const out = sum(inv, balance);

    const payout = sum(
      visible(db.remittances).filter(r =>
        !['Paid', 'Reconciled', 'Rejected'].includes(r.status)
      ),
      net
    );

    const available = sum(
      payoutCandidates().filter(c =>
        (!property || c.prop.name === property) &&
        c.net > 0
      ),
      c => c.net
    );

    return toolbar('Create invoice', 'new-invoice') +

      `<div class="fin-grid">

        ${card('Funds collected', money(col), 'Collections')}

        ${card('VAAL earned revenue', money(earned), 'Revenue')}

        ${card(
          'Paid operating expenses',
          money(operating),
          'Expenses'
        )}

        ${card(
          'Demo operating surplus',
          money(earned - operating),
          'Reports'
        )}

        ${card(
          'Outstanding collections',
          money(out),
          'Collections'
        )}

        ${card(
          'Pending landlord payouts',
          money(payout + available),
          'Remittances'
        )}

        ${card(
          'Collection rate',
          `${billed ? (col / billed * 100).toFixed(1) : 0}%`,
          'Collections'
        )}

        ${card(
          'Service charge arrears',
          money(sum(inv.filter(isService), balance)),
          'Service Charges'
        )}

      </div>

      <div class="fin-two">

        ${panel(
          'Revenue by business stream',

          streams.map(s =>
            bar(
              s,

              sum(
                rev.filter(r => r.category === s),
                r => r.amount
              ),

              Math.max(
                ...streams.map(t =>
                  sum(
                    rev.filter(r => r.category === t),
                    r => r.amount
                  )
                ),
                1
              ),

              'Revenue',
              s
            )
          ).join('')
        )}

        ${panel(
          'Funds separation',

          bar(
            'Rental / booking receipts',
            sum(
              inv.filter(r =>
                rentalTypes.includes(r.category)
              ),
              paid
            ),
            col,
            'Collections'
          ) +

          bar(
            'Security deposits',
            sum(
              inv.filter(r =>
                r.category === 'Security deposits'
              ),
              paid
            ),
            col,
            'Collections',
            'Security deposits'
          ) +

          bar(
            'Service charge receipts',
            sum(inv.filter(isService), paid),
            col,
            'Service Charges'
          ) +

          bar(
            'VAAL earned fees (separate)',
            earned,
            Math.max(col, earned),
            'Revenue'
          ) +

          '<p class="fin-muted">Gross collections are not VAAL operating revenue.</p>'
        )}

      </div>` +

      panel(
        'Recent invoices',
        invoiceTable(inv.slice(0, 5))
      );
  }

  // =========================================
  // REVENUE
  // =========================================
    function recordManagementFee(remittance) {

    const amount = round(feeAmount(remittance));

    if (!Number.isFinite(amount) || amount <= 0) {
      return false;
    }

    const reference = remittance.id;

    const exists = db.revenue.some(r =>
      r.remittanceId === remittance.id ||
      String(r.reference || '').trim().toLowerCase() ===
        String(reference).trim().toLowerCase()
    );

    if (exists) {
      return false;
    }

    const recognitionDate =
      remittance.approvedDate || today();

    validatePeriod(recognitionDate);

    db.revenue.unshift({

      id: id('REV'),

      date: recognitionDate,

      property: remittance.property,

      propertyId: remittance.propertyId,

      party: remittance.party,

      category: 'Property management fees',

      amount: amount,

      origin: 'Automatic',

      source: 'Landlord remittance',

      reference: reference,

      remittanceId: remittance.id,

      description:
        'Management fee earned from approved landlord remittance for ' +
        remittance.property +
        ' — ' +
        remittance.period

    });

    return true;
  }

    function revenue() {

    return toolbar(
      'Record revenue',
      'new-revenue'
    ) +

      panel(
        'Revenue records',

        table(
          [
            'Reference',
            'Date',
            'Property',
            'Customer / client',
            'Revenue stream',
            'Source',
            'Earned revenue',
            'Actions'
          ],

          visible(db.revenue).map(r => [

            esc(r.id),

            esc(r.date),

            esc(r.property),

            esc(r.party || 'Not recorded'),

            esc(r.category),

            esc(
              r.origin === 'Automatic'
                ? 'Automatic'
                : r.source || 'Existing record'
            ),

            money(r.amount),

            view('revenue', r)

          ])
        )
      );
  }

  // =========================================
  // COLLECTIONS AND SERVICE CHARGES
  // =========================================

  function age(r) {
    return Math.floor(
      (
        Date.parse(today()) -
        Date.parse(r.due)
      ) / 86400000
    );
  }

  function collections(service = false) {
    const a = visible(
      db.invoices.filter(r =>
        !service || isService(r)
      )
    );

    const groups = [
      ['Not due', r => r.due >= today()],
      ['1–30 days', r => age(r) > 0 && age(r) <= 30],
      ['31–60 days', r => age(r) > 30 && age(r) <= 60],
      ['61–90 days', r => age(r) > 60 && age(r) <= 90],
      ['Over 90 days', r => age(r) > 90]
    ];

    const target = service
      ? 'Service Charges'
      : 'Collections';

    return toolbar(
      service ? 'Create service charge' : 'Create invoice',
      service ? 'new-service' : 'new-invoice'
    ) +

      `<div class="fin-grid">

        ${card(
          'Billed',
          money(sum(a, r => r.amount)),
          target
        )}

        ${card(
          'Received',
          money(sum(a, paid)),
          target
        )}

        ${card(
          'Outstanding',
          money(sum(a, balance)),
          target
        )}

      </div>` +

      panel(
        'Receivables ageing',

        groups.map(([n, f]) => {
          const rows = a.filter(f);

          return `
            <button class="fin-bar"
              data-action="age"
              data-age="${esc(n)}">

              <span>${esc(n)}</span>

              <span class="fin-track">
                <span class="fin-fill"
                  style="width:${
                    sum(rows, balance) /
                    (sum(a, balance) || 1) * 100
                  }%">
                </span>
              </span>

              <strong>
                ${money(sum(rows, balance))}
              </strong>

            </button>`;
        }).join('')
      ) +

      panel(
        service
          ? 'Service charge & sinking fund invoices'
          : 'Invoices and payments',

        invoiceTable(a)
      ) +

      (
        service

          ? panel(
              'Service fund expenditure',

              expenseTable(
                visible(
                  db.expenses.filter(r =>
                    [
                      'Service charge',
                      'Sinking fund'
                    ].includes(r.fund)
                  )
                )
              )
            ) +

            panel(
              'Service charge budgets',

              budgetTable(
                visible(
                  db.budgets.filter(r =>
                    [
                      'Service charge',
                      'Sinking fund'
                    ].includes(r.fund)
                  )
                )
              )
            )

          : ''
      );
  }

  // =========================================
  // EXPENSES
  // =========================================

  function expenseTable(a) {
    return table(
      [
        'Expense',
        'Property',
        'Category',
        'Fund',
        'Supplier',
        'Amount',
        'Status',
        'Actions'
      ],

      a.map(r => [
        esc(r.id),
        esc(r.property),
        esc(r.category),
        esc(r.fund),
        esc(r.party),
        money(r.amount),
        pill(r.status),
        view('expenses', r)
      ])
    );
  }

  // =========================================
  // AUTOMATIC LANDLORD REMITTANCES
  // =========================================

  function payoutCandidates() {
    const rows = [];

    for (const prop of DEMO_PROPERTIES) {

      if (prop.status !== 'Active') continue;

      const owner = DEMO_LANDLORDS.find(l =>
        l.id === prop.landlordId &&
        l.status === 'Active' &&
        l.propertyIds.includes(prop.id)
      );

      if (!owner) continue;

      const fee = Number(owner.feeValue);

      if (
        !Number.isFinite(fee) ||
        fee < 0 ||
        !['fixed', 'percentage'].includes(owner.feeType) ||
        (
          owner.feeType === 'percentage' &&
          fee > 100
        )
      ) {
        continue;
      }

      const groups = new Map();

      for (const invoice of db.invoices) {

        if (
          !rentalTypes.includes(invoice.category) ||
          invoice.property !== prop.name
        ) {
          continue;
        }

        const unit = DEMO_UNITS.find(u =>
          u.propertyId === prop.id &&
          u.number === invoice.unit
        );

        if (!unit) continue;

        for (const payment of invoice.payments || []) {

          const amount = Number(payment.amount);

          if (
            !payment.id ||
            !payment.date ||
            payment.date > today() ||
            !Number.isFinite(amount) ||
            amount <= 0
          ) {
            continue;
          }

          const allocated = db.remittances.some(r =>
            r.status !== 'Rejected' &&
            (
              r.paymentIds?.includes(payment.id) ||
              r.invoice === invoice.id
            )
          );

          if (allocated) continue;

          const period = payment.date.slice(0, 7);

          if (!groups.has(period)) {
            groups.set(period, []);
          }

          groups.get(period).push({
            invoice: invoice.id,
            payment: payment.id,
            party: invoice.party,
            unit: invoice.unit,
            date: payment.date,
            amount
          });
        }
      }

      for (const [period, receipts] of groups) {

        const gross = round(
          sum(receipts, r => r.amount)
        );

        const previousFixedFee = db.remittances.some(r =>
          r.status !== 'Rejected' &&
          r.landlord === owner.id &&
          r.property === prop.name &&
          (r.period || r.date?.slice(0, 7)) === period
        );

        const charge = owner.feeType === 'fixed'

          ? previousFixedFee
            ? 0
            : fee

          : round(gross * fee / 100);

        rows.push({
          owner,
          prop,
          period,
          receipts,
          gross,
          charge,
          net: round(gross - charge)
        });
      }
    }

    return rows.sort((a, b) =>
      b.period.localeCompare(a.period) ||
      a.owner.name.localeCompare(b.owner.name)
    );
  }

  function remittances() {

    const available = payoutCandidates().filter(c =>
      (!property || c.prop.name === property) &&
      (
        !query ||
        JSON.stringify(c)
          .toLowerCase()
          .includes(query.toLowerCase())
      )
    );

    const pending = visible(db.remittances).filter(r =>
      !['Paid', 'Reconciled', 'Rejected'].includes(r.status)
    );

    const completed = visible(db.remittances).filter(isPaid);

    return toolbar() +

      `<div class="fin-grid">

        ${card(
          'Available payouts',
          money(
            sum(
              available.filter(c => c.net > 0),
              c => c.net
            )
          ),
          'Remittances'
        )}

        ${card(
          'Pending payouts',
          money(sum(pending, net)),
          'Remittances'
        )}

        ${card(
          'Paid remittances',
          money(sum(completed, net)),
          'Remittances'
        )}

      </div>` +

      panel(
        'Available landlord payouts',

        `<p class="fin-muted">
          Calculated automatically from recorded rental
          and booking receipts. Previously allocated
          payments are excluded.
        </p>` +

        table(
          [
            'Landlord',
            'Property',
            'Period',
            'Confirmed receipts',
            'Management fee',
            'Net payable',
            'Actions'
          ],

          available.map(c => [
            esc(c.owner.name),
            esc(c.prop.name),
            esc(c.period),
            money(c.gross),
            money(c.charge),
            money(c.net),

            c.net > 0

              ? button(
                  'Prepare payout',
                  'new-remittance',

                  `data-owner="${esc(c.owner.id)}"
                   data-property-id="${esc(c.prop.id)}"
                   data-period="${esc(c.period)}"`,

                  true
                )

              : pill('Review required')
          ])
        )
      ) +

      panel(
        'Landlord remittances',

        table(
          [
            'Reference',
            'Landlord',
            'Property',
            'Period',
            'Confirmed receipts',
            'Fee',
            'Net payable',
            'Status',
            'Actions'
          ],

          visible(db.remittances).map(r => [
            esc(r.id),
            esc(r.party),
            esc(r.property),
            esc(r.period || r.date?.slice(0, 7)),
            money(r.gross),
            money(feeAmount(r)),
            money(net(r)),
            pill(r.status),
            view('remittances', r)
          ])
        )
      ) +

      panel(
        'Payout workflow',

        `<p class="fin-muted">
          Confirmed receipts → automatic calculation →
          payout review → approval → scheduled payment →
          payment reference → reconciliation.
        </p>`
      );
  }

  function payout(ownerId, propertyId, period) {

    const find = () =>
      payoutCandidates().find(c =>
        c.owner.id === ownerId &&
        c.prop.id === propertyId &&
        c.period === period
      );

    const c = find();

    if (!c) {
      toast('No eligible unallocated receipts');
      return;
    }

    const snapshot = JSON.stringify(c);

    const feeLabel = c.owner.feeType === 'fixed'

      ? `${money(c.owner.feeValue)} fixed`

      : `${c.owner.feeValue}%`;

    open(
      'Review landlord payout',

      `<div class="fin-detail">

        <div>
          <span class="fin-muted">Landlord</span><br>
          <strong>${esc(c.owner.name)}</strong>
        </div>

        <div>
          <span class="fin-muted">Property</span><br>
          <strong>${esc(c.prop.name)}</strong>
        </div>

        <div>
          <span class="fin-muted">Collection period</span><br>
          <strong>${esc(c.period)}</strong>
        </div>

        <div>
          <span class="fin-muted">Confirmed receipts</span><br>
          <strong>${money(c.gross)}</strong>
        </div>

        <div>
          <span class="fin-muted">Management agreement</span><br>
          <strong>${esc(feeLabel)}</strong>
        </div>

        <div>
          <span class="fin-muted">Management fee</span><br>
          <strong>${money(c.charge)}</strong>
        </div>

        <div>
          <span class="fin-muted">Approved maintenance</span><br>
          <strong>${money(0)}</strong>
        </div>

        <div>
          <span class="fin-muted">Contractual deductions</span><br>
          <strong>${money(0)}</strong>
        </div>

        <div>
          <span class="fin-muted">Tax deductions</span><br>
          <strong>${money(0)}</strong>
        </div>

        <div>
          <span class="fin-muted">Net payable</span><br>
          <strong>${money(c.net)}</strong>
        </div>

      </div>

      <p class="fin-muted">
        Supporting transactions
      </p>` +

      table(
        [
          'Invoice',
          'Receipt',
          'Customer',
          'Unit',
          'Date',
          'Amount'
        ],

        c.receipts.map(r => [
          esc(r.invoice),
          esc(r.payment),
          esc(r.party),
          esc(r.unit),
          esc(r.date),
          money(r.amount)
        ])
      ) +

      `<p class="fin-muted">
        This action submits a calculated payout for
        approval. It does not transfer money.
        Maintenance, tax and contractual deductions
        are not automatically linked in this demo.
      </p>`,

      () => {

        const latest = find();

        if (
          !latest ||
          JSON.stringify(latest) !== snapshot
        ) {
          throw Error(
            'Collections changed. Close and review again.'
          );
        }

        if (c.net <= 0) {
          throw Error('No positive payout available');
        }

        if (
          db.closed.includes(today().slice(0, 7))
        ) {
          throw Error(
            'Current accounting period is closed'
          );
        }

        const record = {
          id: id('REM'),

          landlord: c.owner.id,

          party: c.owner.name,

          property: c.prop.name,

          propertyId: c.prop.id,

          period: c.period,

          date: today(),

          gross: c.gross,

          fee: c.charge / c.gross * 100,

          feeType: c.owner.feeType,

          feeValue: c.owner.feeValue,

          feeAmount: c.charge,

          maintenance: 0,

          deductions: 0,

          tax: 0,

          paymentIds: c.receipts.map(
            r => r.payment
          ),

          invoiceIds: [
            ...new Set(
              c.receipts.map(r => r.invoice)
            )
          ],

          receipts: c.receipts,

          status: 'Pending approval'
        };

        db.remittances.unshift(record);

        save('Payout submitted for approval');
      }
    );

    const submitButton = form.querySelector(
      '[type="submit"]'
    );

    if (submitButton) {
      submitButton.textContent = 'Submit for approval';
    }
  }

  // =========================================
  // BUDGETS
  // =========================================

  function budgetTable(a) {
    return table(
      [
        'Property',
        'Period',
        'Category',
        'Fund',
        'Budget',
        'Paid actual',
        'Variance',
        'Actions'
      ],

      a.map(r => [
        esc(r.property),
        esc(r.period),
        esc(r.category),
        esc(r.fund),
        money(r.amount),
        money(actual(r)),
        money(r.amount - actual(r)),
        view('budgets', r)
      ])
    );
  }

  // =========================================
  // ACCOUNTING
  // =========================================

  const accounts = [
    '1000 Bank',
    '1100 Cash',
    '1200 Accounts receivable',
    '2000 Accounts payable',
    '2100 Landlord funds payable',
    '2200 Security deposits',
    '2300 Service charge funds',
    '3000 Equity',
    '4000 VAAL fee revenue',
    '5000 Operating expenses',
    '2400 Other third-party funds'
  ];

  function ledger() {

    const rows = [];

    const add = (
      date,
      ref,
      debit,
      credit,
      amount
    ) => {

      amount = round(amount);

      if (
        !Number.isFinite(amount) ||
        amount <= 0
      ) {
        return;
      }

      rows.push(
        {
          date,
          ref,
          account: debit,
          debit: amount,
          credit: 0
        },

        {
          date,
          ref,
          account: credit,
          debit: 0,
          credit: amount
        }
      );
    };

    db.invoices.forEach(r => {

      r.payments.forEach(p => {

        const destination =
          r.category === 'Security deposits'

            ? accounts[5]

            : isService(r)

              ? accounts[6]

              : rentalTypes.includes(r.category)

                ? accounts[4]

                : accounts[10];

        add(
          p.date,
          p.id,
          p.method === 'Cash'
            ? accounts[1]
            : accounts[0],
          destination,
          p.amount
        );
      });
    });

        db.revenue.forEach(r =>
      add(
        r.date,

        r.id,

        r.remittanceId
          ? accounts[4]
          : accounts[2],

        accounts[8],

        r.amount
      )
    );

    db.expenses.filter(isPaid).forEach(r => {

      const debit =
        r.fund === 'VAAL operating'

          ? accounts[9]

          : r.fund === 'Landlord funds'

            ? accounts[4]

            : accounts[6];

      add(
        r.paymentDate || r.date,
        r.id,
        debit,
        r.method === 'Cash'
          ? accounts[1]
          : accounts[0],
        r.amount
      );
    });

    db.remittances
      .filter(isPaid)
      .forEach(r =>
        add(
          r.paymentDate || r.date,
          r.id,
          accounts[4],
          r.method === 'Cash'
            ? accounts[1]
            : accounts[0],
          net(r)
        )
      );

    db.journals.forEach(r =>
      add(
        r.date,
        r.id,
        r.debit,
        r.credit,
        r.amount
      )
    );

    return rows;
  }

  function trialBalance() {

    const l = ledger();

    return accounts.map(account => {

      const value = round(
        sum(
          l.filter(r => r.account === account),
          r => r.debit - r.credit
        )
      );

      return {
        account,
        debit: Math.max(0, value),
        credit: Math.max(0, -value)
      };
    });
  }

  function accounting() {

    const l = ledger();
    const tb = trialBalance();

    return `
      <div class="fin-toolbar">

        ${button(
          'New journal',
          'new-journal',
          '',
          true
        )}

        ${button(
          'Chart of accounts',
          'accounts'
        )}

        ${button(
          'Close period (demo)',
          'close-period'
        )}

        ${button(
          'Reopen period (demo)',
          'reopen-period'
        )}

      </div>` +

      panel(
        'General ledger — simplified demonstration',

        table(
          [
            'Date',
            'Reference',
            'Account',
            'Debit',
            'Credit'
          ],

          l.map(r => [
            esc(r.date),
            esc(r.ref),
            esc(r.account),
            money(r.debit),
            money(r.credit)
          ])
        )
      ) +

      panel(
        'Trial balance',

        table(
          ['Account', 'Debit', 'Credit'],

          tb.map(r => [
            esc(r.account),
            money(r.debit),
            money(r.credit)
          ]).concat([[
            'Total',
            money(sum(tb, r => r.debit)),
            money(sum(tb, r => r.credit))
          ]])
        )
      ) +

      panel(
        'Closed periods',
        esc(db.closed.join(', ') || 'None')
      );
  }

  // =========================================
  // REPORTS
  // =========================================

  const reports = [
    'Profit & Loss',
    'Balance Sheet (demo ledger)',
    'Cash Flow',
    'Trial Balance',
    'Revenue by stream',
    'Property P&L',
    'Debtors ageing',
    'Landlord payouts',
    'Service charge report',
    'Budget vs actual',
    'Security deposits',
    'Audit history'
  ];

  function reportData() {

    const r = visible(db.revenue);

    const e = visible(db.expenses).filter(x =>
      isPaid(x) &&
      x.fund === 'VAAL operating'
    );

    const i = visible(db.invoices);

    const l = ledger();

    switch (report) {

      case 'Profit & Loss':

        return [
          [
            'Earned revenue',
            sum(r, x => x.amount)
          ],

          [
            'Paid operating expenses',
            sum(e, x => x.amount)
          ],

          [
            'Demo surplus',
            sum(r, x => x.amount) -
            sum(e, x => x.amount)
          ]
        ];

      case 'Revenue by stream':

        return streams.map(s => [
          s,

          sum(
            r.filter(x => x.category === s),
            x => x.amount
          )
        ]);

      case 'Property P&L':

        return properties
          .filter(p => !property || p === property)
          .map(p => [
            p,

            sum(
              r.filter(x => x.property === p),
              x => x.amount
            ) -

            sum(
              e.filter(x => x.property === p),
              x => x.amount
            )
          ]);

      case 'Debtors ageing':

        return i
          .filter(x => balance(x) > 0)
          .map(x => [
            `${x.id} ${x.party} — ${
              Math.max(0, age(x))
            } days overdue`,

            balance(x)
          ]);

      case 'Landlord payouts':

        return visible(db.remittances).map(x => [
          `${x.party} — ${x.status}`,
          net(x)
        ]);

      case 'Service charge report':

        return i.filter(isService).map(x => [
          x.id + ' ' + x.property,
          balance(x)
        ]);

      case 'Budget vs actual':

        return visible(db.budgets).map(x => [
          x.property + ' ' + x.category,
          x.amount - actual(x)
        ]);

      case 'Security deposits':

        return i
          .filter(x =>
            x.category === 'Security deposits'
          )
          .map(x => [
            x.party,
            paid(x)
          ]);

      case 'Cash Flow':

        return [
          [
            'Recorded collections',
            sum(i, paid)
          ],

          [
            'Paid expenses',
            -sum(
              visible(db.expenses).filter(isPaid),
              x => x.amount
            )
          ],

          [
            'Paid remittances',
            -sum(
              visible(db.remittances).filter(isPaid),
              net
            )
          ]
        ];

      case 'Audit history':

        return db.audit.map(x => [
          x.date,
          x.action
        ]);

      case 'Trial Balance':

        return trialBalance().flatMap(x => [
          [x.account + ' — Debit', x.debit],
          [x.account + ' — Credit', x.credit]
        ]);

      default:

        return accounts.map(a => [
          a,

          sum(
            l.filter(x => x.account === a),
            x => x.debit - x.credit
          )
        ]);
    }
  }

  function reportView() {

    return `
      <div class="fin-toolbar">

        <select data-report>
          ${options(reports, report)}
        </select>

        <select data-property>
          <option value="">All properties</option>
          ${options(properties, property)}
        </select>

        ${button('Export report', 'export')}

        ${button('Print', 'print')}

      </div>` +

      panel(
        report,

        table(
          ['Item', 'Value'],

          reportData().map(([a, b]) => [
            esc(a),

            typeof b === 'number'
              ? money(b)
              : esc(b)
          ])
        )
      ) +

      `<p class="fin-muted">
        Illustrative reports from demo records,
        not statutory financial statements.
        Ledger reports are portfolio-wide.
      </p>`;
  }

  // =========================================
  // RENDERING
  // =========================================

  function render() {

    nav.innerHTML = tabs.map(t =>
      `<button
        data-action="tab"
        data-tab="${t}"
        aria-selected="${t === tab}">
        ${t}
      </button>`
    ).join('');

    const views = {
      Overview: overview,

      Revenue: revenue,

      Collections: () => collections(),

      Expenses: () =>
        toolbar('Add expense', 'new-expense') +

        panel(
          'Expenses',
          expenseTable(visible(db.expenses))
        ),

      Remittances: remittances,

      'Service Charges': () => collections(true),

      Accounting: accounting,

      Budgets: () =>
        toolbar('Create budget', 'new-budget') +

        panel(
          'Budgets and actual costs',
          budgetTable(visible(db.budgets))
        ),

      Reports: reportView
    };

    content.innerHTML = views[tab]();
  }

  // =========================================
  // FORM HELPERS
  // =========================================

  function field(
    name,
    label,
    type = 'text',
    value = '',
    opts = []
  ) {

    return `<label>

      ${esc(label)}

      ${
        type === 'select'

          ? `<select name="${name}" required>
              ${options(opts, value)}
            </select>`

          : `<input
              name="${name}"
              type="${type}"
              value="${esc(value)}"
              ${
                type === 'number'
                  ? 'min="0" step="0.01"'
                  : ''
              }
              required>`
      }

    </label>`;
  }

  function open(title, body, handler = null) {

    submitHandler = handler;

    form.innerHTML = `

      <div class="fin-toolbar">

        <h2>${esc(title)}</h2>

        ${button('Close', 'close')}

      </div>

      ${body}

      ${
        handler

          ? `<button
              class="fin-primary"
              type="submit">
              Save
            </button>`

          : ''
      }`;

    if (!dialog.open) {
      dialog.showModal();
    }
  }

  const fields = a =>
    `<div class="fin-fields">
      ${a.join('')}
    </div>`;

  const prop = () =>
    field(
      'property',
      'Property',
      'select',
      properties[0],
      properties
    );

  const amount = () =>
    field(
      'amount',
      'Amount (KES)',
      'number',
      0
    );

  const date = () =>
    field(
      'date',
      'Date',
      'date',
      today()
    );

  const fund = () =>
    field(
      'fund',
      'Fund',
      'select',
      'VAAL operating',
      [
        'VAAL operating',
        'Landlord funds',
        'Service charge',
        'Sinking fund'
      ]
    );

  function validatePeriod(value) {

    if (!value) {
      throw Error('A valid date or period is required');
    }

    if (
      db.closed.includes(value.slice(0, 7))
    ) {
      throw Error('Period is closed');
    }
  }

  function createServiceCharge() {

  let portfolio = null;

  try {

    portfolio = JSON.parse(
      localStorage.getItem('vaal.properties.v2')
    );

  } catch {

    portfolio = null;

  }

  const propertyRecords =
    Array.isArray(portfolio?.properties)
      ? portfolio.properties
      : DEMO_PROPERTIES;

  const unitRecords =
    Array.isArray(portfolio?.units)
      ? portfolio.units
      : DEMO_UNITS;

  let tenantRecords = DEMO_TENANTS;

  let landlordRecords = DEMO_LANDLORDS;

  try {

    const saved = JSON.parse(
      localStorage.getItem('vaal.tenants.v2')
    );

    if (Array.isArray(saved)) {
      tenantRecords = saved;
    }

  } catch {}

  try {

    const saved = JSON.parse(
      localStorage.getItem('vaal.demo.landlords.v2')
    );

    if (Array.isArray(saved?.landlords)) {
      landlordRecords = saved.landlords;
    }

  } catch {}

  const chargeTypes = [
    'Service charges',
    'Sinking fund contribution'
  ];

  const propertyOptions = propertyRecords.map(p => `
    <option value="${esc(p.id)}">
      ${esc(p.name)}
    </option>
  `).join('');

  open(

    'Create service charge',

    fields([

      `<label>
        Property
        <select name="propertyId" required>
          ${propertyOptions}
        </select>
      </label>`,

      `<label>
        Unit
        <select name="unit" required></select>
      </label>`,

      `<label>
        Responsible payer
        <select name="party" required>
          <option value="">
            Select responsible payer
          </option>
        </select>
      </label>`,

      field(
        'category',
        'Charge type',
        'select',
        'Service charges',
        chargeTypes
      ),

      field(
        'frequency',
        'Billing type',
        'select',
        'Monthly',
        ['Monthly', 'One-time']
      ),

      field(
        'period',
        'Billing period',
        'month',
        today().slice(0, 7)
      ),

      field(
        'date',
        'Invoice date',
        'date',
        today()
      ),

      field(
        'due',
        'Due date',
        'date',
        day(30)
      ),

      field(
        'amount',
        'Amount (KES)',
        'number',
        0
      )

    ]) +

    `<div class="fin-muted"
          data-service-information>
    </div>`,

    v => {

      const property = propertyRecords.find(
        p => p.id === v.propertyId
      );

      if (!property) {
        throw Error('Select a valid property');
      }

      const unit = unitRecords.find(
        u =>
          u.propertyId === property.id &&
          u.number === v.unit
      );

      if (!unit) {
        throw Error('Select a valid unit');
      }

      if (!v.period) {
        throw Error('Select a billing period');
      }

      const payer = payerOptions(
        property,
        unit,
        v.period
      ).find(p => p.key === v.party);

      if (!payer) {
        throw Error('Select the responsible payer');
      }

      if (!chargeTypes.includes(v.category)) {
        throw Error('Invalid charge type');
      }

      const chargeAmount = Number(v.amount);

      if (
        !Number.isFinite(chargeAmount) ||
        chargeAmount <= 0
      ) {
        throw Error('Enter a valid positive amount');
      }

      if (v.due < v.date) {

        throw Error(
          'Due date cannot precede invoice date'
        );

      }

      validatePeriod(v.date);

      if (v.frequency === 'Monthly') {

        const duplicate = db.invoices.some(r =>

          (
            r.propertyId
              ? r.propertyId === property.id
              : r.property === property.name
          ) &&

          r.unit === unit.number &&

          r.category === v.category &&

          (
            r.period ||
            r.date?.slice(0, 7)
          ) === v.period &&

          r.frequency !== 'One-time' &&

          !['Cancelled', 'Void'].includes(r.status)

        );

        if (duplicate) {

          throw Error(
            'A monthly charge already exists ' +
            'for this unit and billing period'
          );

        }

      }

      db.invoices.unshift({

        id: id('INV'),

        property: property.name,

        propertyId: property.id,

        unit: unit.number,

        party: payer.name,

        category: v.category,

        frequency: v.frequency,

        period: v.period,

        date: v.date,

        due: v.due,

        amount: chargeAmount,

        payments: []

      });

      save('Service charge invoice generated');

    }

  );

  const propertySelect = form.elements.propertyId;

  const unitSelect = form.elements.unit;

  const partyInput = form.elements.party;

  const categorySelect = form.elements.category;

  const frequencySelect = form.elements.frequency;

  const periodInput = form.elements.period;

  const amountInput = form.elements.amount;

  const information = form.querySelector(
    '[data-service-information]'
  );

  function selectedProperty() {

    return propertyRecords.find(
      p => p.id === propertySelect.value
    );

  }

  function selectedUnit() {

    return unitRecords.find(
      u =>
        u.propertyId === propertySelect.value &&
        u.number === unitSelect.value
    );

  }

  function payerOptions(property, unit, period) {

    if (!property || !unit || !period) {
      return [];
    }

    const firstDay = period + '-01';

    const [year, month] = period
      .split('-')
      .map(Number);

    const lastDay = period + '-' +
      String(
        new Date(year, month, 0).getDate()
      ).padStart(2, '0');

    const matchingTenants = tenantRecords.filter(t => {

      const sameProperty =
        t.propertyId
          ? t.propertyId === property.id
          : t.property === property.name;

      const sameUnit =
        String(t.unit).trim().toUpperCase() ===
        String(unit.number).trim().toUpperCase();

      const activeTenancy =
        ['Active', 'Expiring'].includes(t.status);

      const validPeriod =
        (!t.start || t.start <= lastDay) &&
        (!t.end || t.end >= firstDay);

      return (
        sameProperty &&
        sameUnit &&
        activeTenancy &&
        validPeriod
      );

    });

    const assignedLandlords = landlordRecords.filter(l =>

      l.status === 'Active' &&

      (l.properties || l.propertyIds || [])
        .includes(property.id)

    );

    const ownerName =
      unit.landlord ||
      property.landlord ||
      '';

    const matchingLandlords = ownerName

      ? assignedLandlords.filter(
          l => l.name === ownerName
        )

      : assignedLandlords;

    return [

      ...matchingTenants.map(t => ({

        key: `tenant:${t.id}`,

        name: t.name,

        role: 'Tenant'

      })),

      ...matchingLandlords.map(l => ({

        key: `landlord:${l.id}`,

        name: l.name,

        role: 'Landlord'

      }))

    ];

  }

  function updatePayer() {

    const property = selectedProperty();

    const unit = selectedUnit();

    const candidates = payerOptions(
      property,
      unit,
      periodInput.value
    );

    partyInput.innerHTML =

      `<option value="">
        Select responsible payer
      </option>` +

      candidates.map(p => `

        <option value="${esc(p.key)}">

          ${esc(p.name)} (${esc(p.role)})

        </option>

      `).join('');

    const terms = String(

      unit?.serviceTerms ||

      property?.serviceTerms ||

      ''

    ).trim();

    const tenantResponsible =

      /^(tenant pays|tenant responsible|tenant payable|payable by tenant)$/i

        .test(terms);

    const landlordResponsible =

      /^(landlord pays|landlord responsible|owner pays|payable by landlord|payable by owner)$/i

        .test(terms);

    let responsibleRole = '';

    if (tenantResponsible) {

      responsibleRole = 'Tenant';

    } else if (landlordResponsible) {

      responsibleRole = 'Landlord';

    }

    const matchingPayers = candidates.filter(

      p => p.role === responsibleRole

    );

    if (matchingPayers.length === 1) {

      partyInput.value = matchingPayers[0].key;

    }

    if (!candidates.length) {

      partyInput.innerHTML = `

        <option value="">

          No eligible payer found

        </option>

      `;

    }

  }

  function updateAmount() {

    const property = selectedProperty();

    const unit = selectedUnit();

    if (

      categorySelect.value ===
        'Sinking fund contribution' ||

      frequencySelect.value === 'One-time'

    ) {

      amountInput.value = '';

      information.textContent =

        'Enter the approved contribution or ' +

        'one-time charge amount.';

      return;

    }

    const unitCharge = unit?.service;

    const propertyCharge = property?.service;

    const configuredCharge =

      unitCharge !== undefined &&

      unitCharge !== null &&

      unitCharge !== ''

        ? unitCharge

        : propertyCharge;

    const charge = Number(configuredCharge);

    if (

      Number.isFinite(charge) &&

      charge > 0

    ) {

      amountInput.value = charge;

      information.textContent =

        'Amount retrieved from the registered ' +

        'service charge configuration.';

    } else {

      amountInput.value = '';

      information.textContent =

        'No positive service charge is configured. ' +

        'Confirm the applicable amount before billing.';

    }

  }

  function updateUnits() {

    const availableUnits = unitRecords.filter(

      u => u.propertyId === propertySelect.value

    );

    unitSelect.innerHTML = availableUnits.map(u => `

      <option value="${esc(u.number)}">

        ${esc(u.number)}

      </option>

    `).join('');

    if (!availableUnits.length) {

      unitSelect.innerHTML = `

        <option value="">

          No registered units

        </option>

      `;

    }

    updatePayer();

    updateAmount();

  }

  propertySelect.addEventListener(

    'change',

    updateUnits

  );

  unitSelect.addEventListener('change', () => {

    updatePayer();

    updateAmount();

  });

  categorySelect.addEventListener(

    'change',

    updateAmount

  );

  frequencySelect.addEventListener(

    'change',

    updateAmount

  );

  periodInput.addEventListener(

    'change',

    updatePayer

  );

  const submitButton = form.querySelector(

    'button[type="submit"]'

  );

  if (submitButton) {

    submitButton.textContent =

      'Generate service charge invoice';

  }

  updateUnits();

}
function createCollectionInvoice() {

  function readStorage(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) || fallback;
    } catch {
      return fallback;
    }
  }

  const portfolio = readStorage('vaal.properties.v2', {});

  const propertyRecords = Array.isArray(portfolio.properties)
    ? portfolio.properties
    : DEMO_PROPERTIES;

  const unitRecords = Array.isArray(portfolio.units)
    ? portfolio.units
    : DEMO_UNITS;

  const savedTenants = readStorage(
    'vaal.tenants.v2',
    DEMO_TENANTS
  );

  const tenantRecords = Array.isArray(savedTenants)
    ? savedTenants
    : DEMO_TENANTS;

  const chargeTypes = types.filter(t =>
    !['Service charges', 'Sinking fund contribution'].includes(t)
  );

  const isRent = category =>
    ['Monthly rent', 'Commercial rental payments'].includes(category);

  function eligibleTenants(property, unit, period) {

    if (!property || !unit || !period) return [];

    const [year, month] = period.split('-').map(Number);

    const firstDay = period + '-01';

    const lastDay = period + '-' +
      String(new Date(year, month, 0).getDate()).padStart(2, '0');

    return tenantRecords.filter(t => {

      const sameProperty = t.propertyId
        ? t.propertyId === property.id
        : t.property === property.name;

      const sameUnit =
        String(t.unit).trim().toUpperCase() ===
        String(unit.number).trim().toUpperCase();

      return sameProperty &&
        sameUnit &&
        ['Active', 'Expiring'].includes(t.status) &&
        (!t.start || t.start <= lastDay) &&
        (!t.end || t.end >= firstDay);
    });
  }

  open(
    'Create invoice',

    fields([

      `<label>
        Property
        <select name="propertyId" required>
          ${propertyRecords.map(p => `
            <option value="${esc(p.id)}">
              ${esc(p.name)}
            </option>
          `).join('')}
        </select>
      </label>`,

      `<label>
        Unit
        <select name="unit" required></select>
      </label>`,

      field(
        'category',
        'Charge type',
        'select',
        'Monthly rent',
        chargeTypes
      ),

      `<label>
        Customer
        <select name="tenantId"></select>
      </label>`,

      field(
        'period',
        'Billing period',
        'month',
        today().slice(0, 7)
      ),

      field(
        'date',
        'Invoice date',
        'date',
        today()
      ),

      field(
        'due',
        'Due date',
        'date',
        day(30)
      ),

      amount(),

      `<label data-external-customer hidden>
        Customer / guest name
        <input name="externalCustomer" disabled>
      </label>`

    ]) +

    `<p class="fin-muted" data-invoice-information></p>` +

    `<p class="fin-muted">
      For service charges and sinking fund contributions,
      use the Service Charges section.
    </p>`,

    v => {

      const property = propertyRecords.find(
        p => p.id === v.propertyId
      );

      if (!property) {
        throw Error('Select a valid property');
      }

      const unit = unitRecords.find(u =>
        u.propertyId === property.id &&
        u.number === v.unit
      );

      if (!unit) {
        throw Error('Select a valid unit');
      }

      if (!chargeTypes.includes(v.category)) {
        throw Error('Select a valid charge type');
      }

      const tenant = eligibleTenants(
        property,
        unit,
        v.period
      ).find(t => String(t.id) === v.tenantId);

      const rental = isRent(v.category);

      if (rental && !tenant) {
        throw Error(
          'Select an eligible tenant for this billing period'
        );
      }

      const customer = tenant?.name ||
        String(v.externalCustomer || '').trim();

      if (!customer) {
        throw Error('Select or enter a customer');
      }

      const invoiceAmount = rental
        ? round(Number(tenant.rent))
        : round(Number(v.amount));

      if (
        !Number.isFinite(invoiceAmount) ||
        invoiceAmount <= 0
      ) {
        throw Error('Enter a valid positive amount');
      }

      if (!v.period) {
        throw Error('Select a billing period');
      }

      if (v.due < v.date) {
        throw Error(
          'Due date cannot precede invoice date'
        );
      }

      validatePeriod(v.date);

      if (rental) {

        const duplicate = db.invoices.some(r =>

          (
            r.propertyId
              ? r.propertyId === property.id
              : r.property === property.name
          ) &&

          r.unit === unit.number &&

          (
            r.tenantId
              ? String(r.tenantId) === String(tenant.id)
              : r.party === tenant.name
          ) &&

          r.category === v.category &&

          (r.period || r.date?.slice(0, 7)) === v.period &&

          !['Cancelled', 'Void'].includes(r.status)
        );

        if (duplicate) {
          throw Error(
            'A rental invoice already exists for this ' +
            'tenant and billing period'
          );
        }
      }

      db.invoices.unshift({

        id: id('INV'),

        property: property.name,

        propertyId: property.id,

        unit: unit.number,

        tenantId: tenant?.id || '',

        party: customer,

        category: v.category,

        period: v.period,

        date: v.date,

        due: v.due,

        amount: invoiceAmount,

        payments: []

      });

      save('Invoice generated successfully');
    }
  );

  const propertySelect = form.elements.propertyId;
  const unitSelect = form.elements.unit;
  const categorySelect = form.elements.category;
  const tenantSelect = form.elements.tenantId;
  const periodInput = form.elements.period;
  const amountInput = form.elements.amount;

  const externalInput = form.elements.externalCustomer;

  const externalLabel = form.querySelector(
    '[data-external-customer]'
  );

  const information = form.querySelector(
    '[data-invoice-information]'
  );

  function selectedProperty() {
    return propertyRecords.find(
      p => p.id === propertySelect.value
    );
  }

  function selectedUnit() {
    return unitRecords.find(u =>
      u.propertyId === propertySelect.value &&
      u.number === unitSelect.value
    );
  }

  function matchingTenants() {
    return eligibleTenants(
      selectedProperty(),
      selectedUnit(),
      periodInput.value
    );
  }

  function updateAmount() {

    const rental = isRent(categorySelect.value);

    const tenant = matchingTenants().find(
      t => String(t.id) === tenantSelect.value
    );

    const external =
      !rental && tenantSelect.value === 'external';

    externalLabel.hidden = !external;
    externalLabel.style.display = external ? '' : 'none';

    externalInput.disabled = !external;
    externalInput.required = external;

    amountInput.readOnly = rental;

    if (rental) {

      const rent = Number(tenant?.rent);

      amountInput.value =
        Number.isFinite(rent) && rent > 0
          ? rent
          : '';

      information.textContent = tenant
        ? 'Rental amount retrieved from the tenancy agreement.'
        : 'No eligible tenant found for this billing period.';

    } else {

      amountInput.value = '';

      information.textContent =
        'Enter the approved amount for this charge.';
    }
  }

  function updateCustomers() {

    const rental = isRent(categorySelect.value);

    const tenants = matchingTenants();

    tenantSelect.innerHTML = `
      <option value="">Select customer</option>

      ${tenants.map(t => `
        <option value="${esc(t.id)}">
          ${esc(t.name)}
        </option>
      `).join('')}

      ${!rental
        ? '<option value="external">Other customer / guest</option>'
        : ''}
    `;

    tenantSelect.required = true;

    if (tenants.length === 1) {
      tenantSelect.value = String(tenants[0].id);
    }

    updateAmount();
  }

  function updateUnits() {

    const units = unitRecords.filter(
      u => u.propertyId === propertySelect.value
    );

    unitSelect.innerHTML = units.length
      ? units.map(u => `
          <option value="${esc(u.number)}">
            ${esc(u.number)}
          </option>
        `).join('')
      : '<option value="">No registered units</option>';

    updateCustomers();
  }

  propertySelect.addEventListener(
    'change',
    updateUnits
  );

  unitSelect.addEventListener(
    'change',
    updateCustomers
  );

  categorySelect.addEventListener(
    'change',
    updateCustomers
  );

  periodInput.addEventListener(
    'change',
    updateCustomers
  );

  tenantSelect.addEventListener(
    'change',
    updateAmount
  );

  const submitButton = form.querySelector(
    'button[type="submit"]'
  );

  if (submitButton) {
    submitButton.textContent = 'Generate invoice';
  }

  updateUnits();
}

function restrictedFundBalance(
  propertyName,
  fundName,
  asOf = today()
) {

  const categories = {
    'Service charge': 'Service charges',
    'Sinking fund': 'Sinking fund contribution'
  };

  const category = categories[fundName];

  if (!category) {
    return null;
  }

  const collected = db.invoices
    .filter(i =>
      i.property === propertyName &&
      i.category === category &&
      !['Cancelled', 'Void', 'Rejected'].includes(i.status)
    )
    .reduce((total, invoice) => {

      const receipts = (invoice.payments || [])
        .filter(p => p.date && p.date <= asOf)
        .reduce(
          (sum, p) => sum + Number(p.amount || 0),
          0
        );

      return total + receipts;

    }, 0);

  const spent = db.expenses
    .filter(e =>
      e.property === propertyName &&
      e.fund === fundName &&
      isPaid(e) &&
      (e.paymentDate || e.paidDate || e.date) <= asOf
    )
    .reduce(
      (total, e) => total + Number(e.amount || 0),
      0
    );

  return {

    collected: round(collected),

    spent: round(spent),

    available: round(collected - spent)

  };

}

function validateExpenseFunding(expense, paymentDate) {

  if (expense.fund === 'VAAL operating') {
    return;
  }

  if (
    expense.fund === 'Service charge' ||
    expense.fund === 'Sinking fund'
  ) {

    const funds = restrictedFundBalance(
      expense.property,
      expense.fund,
      paymentDate
    );

    if (Number(expense.amount) > funds.available) {

      throw Error(
        'Insufficient ' +
        expense.fund +
        ' funds. Available balance: ' +
        money(funds.available)
      );

    }

    return;
  }

  if (expense.fund === 'Landlord funds') {

    throw Error(
      'Landlord expense payment requires a verified landlord allocation.'
    );

  }

  throw Error('Invalid funding source');

}

function createExpense() {

  let portfolio = null;

  try {
    portfolio = JSON.parse(
      localStorage.getItem('vaal.properties.v2')
    );
  } catch {}

  const propertyRecords =
    Array.isArray(portfolio?.properties)
      ? portfolio.properties
      : DEMO_PROPERTIES;

  const unitRecords =
    Array.isArray(portfolio?.units)
      ? portfolio.units
      : DEMO_UNITS;

  // Demonstration department options.
  const departments = [
    'Property Management',
    'Facility Management',
    'Letting and Tenancy',
    'Hospitality',
    'Technical and Maintenance',
    'Finance and Accounting',
    'Administration',
    'Marketing',
    'Procurement',
    'Other'
  ];

  const businessLines = [
    'Property Management',
    'Facility Management',
    'Letting',
    'Rental Management',
    'Short-stay Management',
    'Hospitality',
    'Technical and Maintenance',
    'Housekeeping and Laundry',
    'Consultancy',
    'Corporate Operations',
    'Other'
  ];

  const optionalField = (name, label) => `
    <label>
      ${esc(label)}
      <input name="${esc(name)}" type="text">
    </label>
  `;

  open(
    'Create expense',

    fields([

      `<label>
        Property
        <select name="propertyId" required>
          ${propertyRecords.map(p => `
            <option value="${esc(p.id)}">
              ${esc(p.name)}
            </option>
          `).join('')}
        </select>
      </label>`,

      date(),

      field(
        'category',
        'Expense category',
        'select',
        costs[0],
        costs
      ),

      field('party', 'Supplier'),

      amount(),

      fund(),

      `<label>
        Unit / common area
        <select name="unit" required></select>
      </label>`,

      field(
        'department',
        'Department',
        'select',
        departments[0],
        departments
      ),

      optionalField(
        'centre',
        'Cost centre (optional)'
      ),

      field(
        'business',
        'Business line',
        'select',
        businessLines[0],
        businessLines
      ),

      optionalField(
        'project',
        'Project (optional)'
      ),

      field(
        'stream',
        'Revenue stream',
        'select',
        'Not applicable',
        ['Not applicable', ...streams]
      ),

      field(
        'invoiceReference',
        'Supplier invoice reference'
      ),

      field(
        'due',
        'Payment due date',
        'date',
        day(30)
      ),

      optionalField(
        'notes',
        'Notes (optional)'
      )

    ]) +

    `<p class="fin-muted" data-expense-information></p>`,

    v => {

      const property = propertyRecords.find(
        p => p.id === v.propertyId
      );

      if (!property) {
        throw Error('Select a valid property');
      }

      const expenseAmount = round(Number(v.amount));

      if (
        !Number.isFinite(expenseAmount) ||
        expenseAmount <= 0
      ) {
        throw Error('Amount must be positive');
      }

      if (!String(v.party || '').trim()) {
        throw Error('Supplier name is required');
      }

      if (!String(v.invoiceReference || '').trim()) {
        throw Error('Supplier invoice reference is required');
      }

      if (v.due < v.date) {
        throw Error(
          'Payment due date cannot precede expense date'
        );
      }

      if (v.date > today()) {
        throw Error('Expense date cannot be in the future');
      }

      validatePeriod(v.date);

      const allowedFunds = [
        'VAAL operating',
        'Landlord funds',
        'Service charge',
        'Sinking fund'
      ];

      if (!allowedFunds.includes(v.fund)) {
        throw Error('Select a valid funding source');
      }

      if (!costs.includes(v.category)) {
        throw Error('Select a valid expense category');
      }

      const validUnit =
        v.unit === 'Common area' ||
        v.unit === 'Property-wide' ||
        unitRecords.some(u =>
          u.propertyId === property.id &&
          u.number === v.unit
        );

      if (!validUnit) {
        throw Error('Select a valid unit or common area');
      }

      if (
        v.fund === 'Landlord funds' &&
        ['Common area', 'Property-wide'].includes(v.unit)
      ) {
        throw Error(
          'Select the landlord-owned unit for this expense'
        );
      }

      const normalize = value =>
        String(value || '').trim().toLowerCase();

      const duplicate = db.expenses.some(e =>

        normalize(e.party) === normalize(v.party) &&

        normalize(e.invoiceReference) ===
          normalize(v.invoiceReference) &&

        !['Rejected', 'Cancelled', 'Void'].includes(e.status)

      );

      if (duplicate) {
        throw Error(
          'This supplier invoice has already been recorded'
        );
      }

      db.expenses.unshift({

        ...v,

        id: id('EXP'),

        property: property.name,

        propertyId: property.id,

        party: v.party.trim(),

        invoiceReference: v.invoiceReference.trim(),

        amount: expenseAmount,

        stream: v.fund === 'VAAL operating'
          ? v.stream
          : 'Not applicable',

        status: 'Pending approval'

      });

      save('Expense submitted for approval');

    }
  );

  const propertySelect = form.elements.propertyId;
  const unitSelect = form.elements.unit;
  const fundSelect = form.elements.fund;
  const streamSelect = form.elements.stream;

  const information = form.querySelector(
    '[data-expense-information]'
  );

  function updateUnits() {

    const units = unitRecords.filter(
      u => u.propertyId === propertySelect.value
    );

    unitSelect.innerHTML = `

      ${fundSelect.value !== 'Landlord funds'
        ? `
          <option value="Common area">
            Common area
          </option>

          <option value="Property-wide">
            Property-wide
          </option>
        `
        : ''}

      ${units.map(u => `
        <option value="${esc(u.number)}">
          ${esc(u.number)}
        </option>
      `).join('')}

    `;

    if (!unitSelect.options.length) {
      unitSelect.innerHTML = `
        <option value="">
          No eligible registered units
        </option>
      `;
    }
  }

  function updateFund() {

    const selectedFund = fundSelect.value;

    streamSelect.disabled =
      selectedFund !== 'VAAL operating';

    if (selectedFund !== 'VAAL operating') {
      streamSelect.value = 'Not applicable';
    }

    const messages = {

      'VAAL operating':
        'This expense is charged to VAAL operating funds.',

      'Service charge':
        'This expense is charged to the selected property service charge fund.',

      'Sinking fund':
        'This expense is charged to the selected property reserve fund.',

      'Landlord funds':
        'This expense must be allocated to the responsible landlord before payment.'

    };

    const property = propertyRecords.find(
  p => p.id === propertySelect.value
);

const funds = property
  ? restrictedFundBalance(
      property.name,
      selectedFund
    )
  : null;

information.textContent =
  (messages[selectedFund] || '') +

  (funds
    ? ' Available fund balance: ' +
      money(funds.available)
    : '');


    updateUnits();
  }

  propertySelect.addEventListener(
  'change',
  updateFund
);

  fundSelect.addEventListener(
    'change',
    updateFund
  );

  const submitButton = form.querySelector(
    'button[type="submit"]'
  );

  if (submitButton) {
    submitButton.textContent = 'Submit for approval';
  }

  updateFund();

}

  function create(kind, service = false) {

  if (kind === 'expenses') {
    return createExpense();
  }

  if (kind === 'invoices') {
    return service
      ? createServiceCharge()
      : createCollectionInvoice();
  }

    let f = [];
    let prefix = '';
    let extra = {};

    switch (kind) {

      case 'invoices':

        prefix = 'INV';

        f = [
          prop(),

          field('party', 'Customer'),

          `<label>
            Unit
            <select name="unit" required></select>
          </label>`,

          field(
            'category',
            'Charge type',
            'select',
            service ? 'Service charges' : types[0],
            service
              ? [
                  'Service charges',
                  'Sinking fund contribution'
                ]
              : types
          ),

          date(),

          field(
            'due',
            'Due date',
            'date',
            day(30)
          ),

          amount()
        ];

        extra = { payments: [] };

        break;

            case 'revenue':

        prefix = 'REV';

        f = [
          prop(),

          field(
            'date',
            'Revenue recognition date',
            'date',
            today()
          ),

          field(
            'category',
            'Revenue stream',
            'select',
            streams[0],
            streams
          ),

          field('party', 'Customer / client'),

          amount(),

          field(
            'source',
            'Revenue source',
            'select',
            'Service invoice',
            [
              'Service invoice',
              'Management agreement',
              'External transaction',
              'Authorised adjustment'
            ]
          ),

          field(
            'reference',
            'Supporting document reference'
          ),

          field(
            'description',
            'Service description'
          )
        ];

        extra = {
          origin: 'Manual'
        };

        break;

      case 'expenses':

        prefix = 'EXP';

        f = [
          prop(),
          date(),

          field(
            'category',
            'Expense category',
            'select',
            costs[0],
            costs
          ),

          field('party', 'Supplier'),

          amount(),

          fund(),

          field('unit', 'Unit / common area'),

          field('department', 'Department'),

          field('centre', 'Cost centre'),

          field('business', 'Business line'),

          field('project', 'Project'),

          field(
            'stream',
            'Revenue stream',
            'select',
            streams[0],
            streams
          ),

          field(
            'notes',
            'Invoice reference / notes'
          )
        ];

        extra = {
          status: 'Pending approval'
        };

        break;

      case 'budgets':

        prefix = 'BUD';

        f = [
          prop(),

          field(
            'period',
            'Budget month',
            'month',
            today().slice(0, 7)
          ),

          field(
            'category',
            'Category',
            'select',
            costs[0],
            costs
          ),

          fund(),

          amount()
        ];

        break;

      case 'journals':

        prefix = 'JRN';

        f = [
          date(),

          field(
            'debit',
            'Debit account',
            'select',
            accounts[0],
            accounts
          ),

          field(
            'credit',
            'Credit account',
            'select',
            accounts[8],
            accounts
          ),

          amount(),

          field('notes', 'Narration')
        ];

        break;
    }

    open(
      kind === 'revenue'
  ? 'Record revenue'
  : 'Create ' + kind.slice(0, -1),

      fields(f),

      v => {

        const n = Number(v.amount);

        if (
          !Number.isFinite(n) ||
          n <= 0
        ) {
          throw Error(
            'Amount must be a positive number'
          );
        }

        if (v.due && v.due < v.date) {
          throw Error(
            'Due date must follow invoice date'
          );
        }

        if (
          v.debit &&
          v.debit === v.credit
        ) {
          throw Error('Choose different accounts');
        }

        validatePeriod(v.date || v.period);

        if (
          v.property &&
          !properties.includes(v.property)
        ) {
          throw Error('Invalid property');
        }

        if (kind === 'invoices') {

          const selectedProperty =
            DEMO_PROPERTIES.find(p =>
              p.name === v.property
            );

          const selectedUnit =
            DEMO_UNITS.find(u =>
              u.propertyId === selectedProperty?.id &&
              u.number === v.unit
            );

          if (!selectedUnit) {
            throw Error(
              'Select a registered unit belonging to this property'
            );
          }

          if (!v.party.trim()) {
            throw Error('Customer name is required');
          }
        }

        if (kind === 'budgets') {

          const duplicate = db.budgets.some(b =>
            b.property === v.property &&
            b.period === v.period &&
            b.category === v.category &&
            b.fund === v.fund
          );

          if (duplicate) {
            throw Error(
              'A budget already exists for this allocation'
            );
          }
        }

                if (kind === 'revenue') {

          v.party = String(v.party || '').trim();

          v.reference = String(
            v.reference || ''
          ).trim();

          v.description = String(
            v.description || ''
          ).trim();

          if (!v.party) {
            throw Error(
              'Customer / client is required'
            );
          }

          if (!v.reference) {
            throw Error(
              'Supporting document reference is required'
            );
          }

          if (!v.description) {
            throw Error(
              'Service description is required'
            );
          }

          if (v.date > today()) {
            throw Error(
              'Revenue recognition date cannot be in the future'
            );
          }

          if (!streams.includes(v.category)) {
            throw Error(
              'Select a valid revenue stream'
            );
          }

          const normalize = value =>
            String(value || '')
              .trim()
              .toLowerCase();

          const duplicate = db.revenue.some(r =>
            normalize(r.reference) ===
              normalize(v.reference) &&
            r.property === v.property &&
            r.category === v.category
          );

          if (duplicate) {
            throw Error(
              'Revenue already recorded against this reference'
            );
          }

          const collectionReference =
            db.invoices.some(invoice =>

              normalize(invoice.id) ===
                normalize(v.reference) ||

              (invoice.payments || []).some(payment =>
                normalize(payment.id) ===
                  normalize(v.reference) ||

                normalize(payment.reference) ===
                  normalize(v.reference)
              )
            );

          if (collectionReference) {
            throw Error(
              'Collection transactions cannot be recorded directly as VAAL revenue'
            );
          }

          const remittanceReference =
            db.remittances.some(r =>
              normalize(r.id) ===
                normalize(v.reference)
            );

          if (remittanceReference) {
            throw Error(
              'Management fees from remittances must be recorded through the linked remittance workflow'
            );
          }
        }

        db[kind].unshift({
          ...v,
          ...extra,
          amount: round(n),
          id: id(prefix)
        });

        save('Record created');
      }
    );

    if (kind === 'invoices') {

      const propertyInput = form.querySelector(
        '[name="property"]'
      );

      const unitInput = form.querySelector(
        '[name="unit"]'
      );

      function updateUnits() {

        const selected = DEMO_PROPERTIES.find(p =>
          p.name === propertyInput.value
        );

        const units = DEMO_UNITS.filter(u =>
          u.propertyId === selected?.id
        );

        unitInput.innerHTML = options(
          units.map(u => u.number),
          units[0]?.number
        );
      }

      propertyInput.addEventListener(
        'change',
        updateUnits
      );

      updateUnits();
    }
  }

  // =========================================
  // RECORD DETAILS
  // =========================================

  function details(kind, r) {

  const excluded = [
    'payments',
    'receipts',
    'paymentIds',
    'invoiceIds'
  ];

  const monetary = [
    'amount',
    'gross',
    'feeAmount',
    'maintenance',
    'deductions',
    'tax'
  ];

  const detailItem = (label, value) => `
    <div>
      <span class="fin-muted">${esc(label)}</span>
      <br>
      <strong>${esc(value)}</strong>
    </div>
  `;

  const formatDate = value => {
    if (!value) return '—';

    const d = new Date(value);

    if (Number.isNaN(d.getTime())) {
      return value;
    }

    return d.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC'
    });
  };

  const formatPeriod = value => {
    if (!value) return '—';

    const d = new Date(`${value}-01T00:00:00Z`);

    if (Number.isNaN(d.getTime())) {
      return value;
    }

    return d.toLocaleDateString('en-GB', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC'
    });
  };

  let entries = '';
  let actions = '';

  // Professional remittance details
  if (kind === 'remittances') {

    const owner = DEMO_LANDLORDS.find(
      l => l.id === r.landlord
    );

    const selectedProperty = DEMO_PROPERTIES.find(
      p => p.id === r.propertyId
    );

    const feeType =
      r.feeType || owner?.feeType || 'percentage';

    const feeValue =
      r.feeValue ?? owner?.feeValue ?? r.fee ?? 0;

    const feeLabel =
      feeType === 'fixed'
        ? `${money(feeValue)} / month`
        : `${feeValue}%`;

    entries = [

      detailItem(
        'Landlord',
        r.party || owner?.name || '—'
      ),

      detailItem(
        'Property',
        r.property || selectedProperty?.name || '—'
      ),

      detailItem(
        'Remittance period',
        formatPeriod(
          r.period || r.date?.slice(0, 7)
        )
      ),

      detailItem(
        'Prepared date',
        formatDate(r.date)
      ),

      detailItem(
        'Confirmed rental / booking receipts',
        money(r.gross)
      ),

      detailItem(
        'Management agreement',
        feeLabel
      ),

      detailItem(
        'Management fee amount',
        money(feeAmount(r))
      ),

      detailItem(
        'Approved maintenance',
        money(r.maintenance)
      ),

      detailItem(
        'Contractual deductions',
        money(r.deductions)
      ),

      detailItem(
        'Tax deductions',
        money(r.tax)
      ),

      detailItem(
        'Remittance status',
        r.status
      )

    ].join('');

    if (r.approvedBy) {
      entries += detailItem(
        'Approved by',
        r.approvedBy
      );
    }

    if (r.approvedDate) {
      entries += detailItem(
        'Approval date',
        formatDate(r.approvedDate)
      );
    }

    if (r.scheduledDate) {
      entries += detailItem(
        'Scheduled payment date',
        formatDate(r.scheduledDate)
      );
    }

    if (r.paymentDate) {
      entries += detailItem(
        'Actual payment date',
        formatDate(r.paymentDate)
      );
    }

    if (r.method) {
      entries += detailItem(
        'Payment method',
        r.method
      );
    }

    if (r.reference || r.transactionRef) {
      entries += detailItem(
        'Transaction reference',
        r.reference || r.transactionRef
      );
    }

    if (r.reconciledDate) {
      entries += detailItem(
        'Reconciliation date',
        formatDate(r.reconciledDate)
      );
    }

    if (r.reconciledBy) {
      entries += detailItem(
        'Reconciled by',
        r.reconciledBy
      );
    }

    entries += detailItem(
  'Net remittance amount',
  money(net(r))
);

entries += detailItem(
  'Amount paid to landlord',
  money(isPaid(r) ? net(r) : 0)
);

entries += detailItem(
  'Outstanding payable',
  money(isPaid(r) ? 0 : net(r))
);

  } else {

    // Preserve existing details for all other records
    entries = Object.entries(r)

      .filter(([k]) =>
        !excluded.includes(k)
      )

      .map(([k, v]) => `
        <div>

          <span class="fin-muted">
            ${esc(k)}
          </span>

          <br>

          <strong>
            ${
              monetary.includes(k)
                ? money(v)
                : esc(v)
            }
          </strong>

        </div>
      `).join('');
  }

  // Existing invoice details and actions
  if (kind === 'invoices') {

    entries += `
      <div>
        Balance<br>
        <strong>${money(balance(r))}</strong>
      </div>`;

    actions = table(
      [
        'Receipt',
        'Date',
        'Amount',
        'Method',
        'Reference'
      ],

      r.payments.map(p => [
        esc(p.id),
        esc(p.date),
        money(p.amount),
        esc(p.method),
        esc(p.reference)
      ])
    ) +

    button(
      'Print invoice / receipts',
      'print'
    ) +

    (
      balance(r) > 0

        ? button(
            'Record payment',
            'pay',
            `data-id="${esc(r.id)}"`
          ) +

          button(
            'Log reminder',
            'remind',
            `data-id="${esc(r.id)}"`
          ) +

          button(
            'Escalate debt',
            'escalate',
            `data-id="${esc(r.id)}"`
          )

        : ''
    );
  }

  // Existing expense and remittance workflow
  if (
    kind === 'expenses' ||
    kind === 'remittances'
  ) {

    const next = {
      'Draft': 'Pending approval',

      'Pending approval': 'Approved',

      'Approved':
        kind === 'remittances'
          ? 'Scheduled'
          : 'Paid',

      'Scheduled': 'Paid',

      'Paid': 'Reconciled'

    }[r.status];

    if (next) {

      actions += button(
        next === 'Paid'

          ? 'Record simulated payment'

          : next === 'Approved'

            ? 'Approve'

            : next === 'Scheduled'

              ? 'Schedule payout'

              : next === 'Reconciled'

                ? 'Reconcile'

                : 'Submit for approval',

        'transition',

        `data-kind="${kind}"
         data-id="${esc(r.id)}"
         data-next="${next}"`,

        true
      );
    }

    if (r.status === 'Pending approval') {

      actions += button(
        'Reject',
        'transition',

        `data-kind="${kind}"
         data-id="${esc(r.id)}"
         data-next="Rejected"`
      );
    }
  }

  // Supporting remittance transactions
  if (kind === 'remittances') {

    if (Array.isArray(r.receipts)) {

      actions = `
        <h3>Supporting rental / booking payments</h3>
      ` +

      table(
        [
          'Invoice',
          'Receipt',
          'Customer',
          'Unit',
          'Amount'
        ],

        r.receipts.map(p => [
          esc(p.invoice),
          esc(p.payment),
          esc(p.party),
          esc(p.unit),
          money(p.amount)
        ])
      ) + actions;
    }

    actions += button(
      'Print statement / advice',
      'print'
    );
  }

  // Existing budget details
  if (kind === 'budgets') {

    actions += `
      <p>
        Paid actual: ${money(actual(r))}
        · Remaining: ${money(r.amount - actual(r))}
      </p>`;
  }

  open(
    kind === 'remittances'
      ? `Remittance details · ${r.id}`
      : r.id,

    `<div class="fin-detail">
      ${entries}
    </div>

    ${actions}`
  );
}

  // =========================================
  // RECORD COLLECTION PAYMENT
  // =========================================

  function referenceExists(reference) {

    const ref = reference.trim().toLowerCase();

    return db.invoices.some(i =>
      i.payments.some(p =>
        String(p.reference || '')
          .trim()
          .toLowerCase() === ref
      )
    ) ||

    [...db.expenses, ...db.remittances].some(r =>
      isPaid(r) &&
      String(r.reference || '')
        .trim()
        .toLowerCase() === ref
    );
  }

  function pay(r) {

    open(
      'Record simulated payment',

      `<p>
        Outstanding: ${money(balance(r))}
      </p>` +

      fields([
        amount(),

        date(),

        field(
          'method',
          'Payment channel',
          'select',
          methods[0],
          methods
        ),

        field(
          'reference',
          'Transaction reference'
        )
      ]),

      v => {

        const n = Number(v.amount);

        if (
          !Number.isFinite(n) ||
          n <= 0 ||
          n > balance(r)
        ) {
          throw Error(
            'Payment must be positive and not exceed balance'
          );
        }

        if (
          v.date > today() ||
          v.date < r.date
        ) {
          throw Error(
            'Payment date must be between invoice date and today'
          );
        }

        validatePeriod(v.date);

        const reference = v.reference.trim();

        if (!reference) {
          throw Error(
            'Transaction reference is required'
          );
        }

        if (referenceExists(reference)) {
          throw Error(
            'Duplicate transaction reference'
          );
        }

        r.payments.push({
          ...v,
          reference,
          amount: round(n),
          id: id('PAY')
        });

        save(
          'Payment recorded; receipt available'
        );
      }
    );
  }

  // =========================================
  // PAYMENT AND APPROVAL WORKFLOW
  // =========================================

  function transition(kind, r, next) {

    const expected = {
      'Draft': 'Pending approval',

      'Pending approval': 'Approved',

      'Approved':
        kind === 'remittances'
          ? 'Scheduled'
          : 'Paid',

      'Scheduled': 'Paid',

      'Paid': 'Reconciled'

    }[r.status];

    const canReject =
      r.status === 'Pending approval' &&
      next === 'Rejected';

    if (
      next !== expected &&
      !canReject
    ) {
      toast('Invalid status transition');
      return;
    }

    if (next === 'Rejected') {

      open(
        'Reject record',

        fields([
          field(
            'reason',
            'Reason for rejection'
          )
        ]),

        v => {

          if (!v.reason.trim()) {
            throw Error(
              'Rejection reason is required'
            );
          }

          r.status = 'Rejected';

          r.rejectionReason = v.reason.trim();

          save('Record rejected');
        }
      );

      return;
    }

    if (next === 'Scheduled') {

      open(
        'Schedule landlord payout',

        fields([
          field(
            'scheduledDate',
            'Scheduled payment date',
            'date',
            today()
          )
        ]),

        v => {

          if (v.scheduledDate < today()) {
            throw Error(
              'Scheduled date cannot be in the past'
            );
          }

          validatePeriod(v.scheduledDate);

          r.scheduledDate = v.scheduledDate;

          r.status = 'Scheduled';

          save('Payout scheduled');
        }
      );

      return;
    }

    if (next === 'Paid') {

  open(
    'Record simulated payout',

    `<p>
      Amount:
      <strong>
        ${
          kind === 'remittances'
            ? money(net(r))
            : money(r.amount)
        }
      </strong>
    </p>` +

    fields([
      date(),

      field(
        'reference',
        'Payment reference'
      ),

      field(
        'method',
        'Payment channel',
        'select',
        methods[1],
        methods
      )
    ]),

    v => {

      validatePeriod(v.date);

      if (
        v.date > today() ||
        v.date < r.date
      ) {
        throw Error(
          'Invalid payment date'
        );
      }

      if (
        r.scheduledDate &&
        v.date < r.scheduledDate
      ) {
        throw Error(
          'Payment date precedes scheduled payout date'
        );
      }

      const reference = v.reference.trim();

      if (!reference) {
        throw Error(
          'Payment reference is required'
        );
      }

      if (referenceExists(reference)) {
        throw Error(
          'Duplicate transaction reference'
        );
      }

      if (
        kind === 'remittances' &&
        net(r) <= 0
      ) {
        throw Error(
          'Invalid net payable amount'
        );
      }

      // Validate expense funding before recording payment.
      if (kind === 'expenses') {
        validateExpenseFunding(r, v.date);
      }

      Object.assign(r, {
        paymentDate: v.date,
        reference,
        method: v.method,
        status: 'Paid'
      });

      save('Simulated payment recorded');
    }
  );

  return;
}

    if (next === 'Reconciled') {

      open(
        'Confirm reconciliation',

        `<p>
          Verify the recorded payment against
          the corresponding bank or payment
          provider transaction.
        </p>

        <p class="fin-muted">
          Reconciliation is simulated in this demo.
        </p>` +

        fields([
          field(
            'reconciliationReference',
            'Reconciliation reference',
            'text',
            r.reference || ''
          )
        ]),

        v => {

          if (
            !v.reconciliationReference.trim()
          ) {
            throw Error(
              'Reconciliation reference is required'
            );
          }

          r.reconciliationReference =
            v.reconciliationReference.trim();

          r.reconciledDate = today();

          r.status = 'Reconciled';

          save('Simulated reconciliation completed');
        }
      );

      return;
    }

        let revenueCreated = false;

    if (next === 'Approved') {

      validatePeriod(today());

      r.approvedDate = today();

      r.approvedBy = 'Administrator (demo)';

      if (kind === 'remittances') {

        revenueCreated = recordManagementFee(r);

      }
    }

    r.status = next;

    save(
      revenueCreated
        ? 'Remittance approved and management fee recorded as revenue'
        : 'Status updated: ' + next
    );

    details(kind, r);
  }

  // =========================================
  // EXPORT
  // =========================================

  function exportCSV() {

    let rows;

    if (tab === 'Reports') {

      rows = reportData();

    } else if (tab === 'Accounting') {

      rows = ledger().map(r => [
        r.date,
        r.ref,
        r.account,
        r.debit,
        r.credit
      ]);

    } else {

      const records = [
        'Overview',
        'Collections',
        'Service Charges'
      ].includes(tab)

        ? visible(
            db.invoices.filter(r =>
              tab !== 'Service Charges' ||
              isService(r)
            )
          )

        : visible(
            db[{
              Revenue: 'revenue',
              Expenses: 'expenses',
              Remittances: 'remittances',
              Budgets: 'budgets'
            }[tab]] || []
          );

      rows = records.map(r => [
        r.id,
        r.property,
        r.category || r.party || '',
        r.date || r.period || '',
        r.amount ?? net(r),
        status(r)
      ]);
    }

    const headers =
      tab === 'Reports'

        ? [
            'Item',
            'Value (KES if monetary)'
          ]

        : tab === 'Accounting'

          ? [
              'Date',
              'Reference',
              'Account',
              'Debit KES',
              'Credit KES'
            ]

          : [
              'ID',
              'Property',
              'Category / party',
              'Date',
              'Amount KES',
              'Status'
            ];

    const csv = [
      headers,
      ...rows
    ].map(r =>

      r.map(v =>

        '"' +

        String(v ?? '')
          .replace(/^[=+@-](?=\D)/, "'$&")
          .replaceAll('"', '""') +

        '"'

      ).join(',')

    ).join('\r\n');

    const url = URL.createObjectURL(
      new Blob(
        [csv],
        { type: 'text/csv' }
      )
    );

    const a = document.createElement('a');

    a.href = url;

    a.download =
      'vaal-' +
      tab.toLowerCase().replaceAll(' ', '-') +
      '.csv';

    a.click();

    setTimeout(
      () => URL.revokeObjectURL(url),
      1000
    );
  }

  // =========================================
  // EVENT HANDLERS
  // =========================================

  function click(e) {

    const b = e.target.closest('[data-action]');

    if (
      !b ||
      !root.contains(b)
    ) {
      return;
    }

    const {
      action,
      kind,
      id: rid,
      next
    } = b.dataset;

    const r = kind

      ? db[kind]?.find(x => x.id === rid)

      : db.invoices.find(x => x.id === rid);

    switch (action) {

      case 'tab':

      case 'jump':

        tab = b.dataset.tab;

        query = b.dataset.query || '';

        statusFilter = '';

        render();

        break;

      case 'clear':

        query = '';
        property = '';
        statusFilter = '';

        render();

        break;

      case 'close':

        dialog.close();

        break;

      case 'new-invoice':

        create('invoices');

        break;

      case 'new-service':

        create('invoices', true);

        break;

      case 'new-revenue':

        create('revenue');

        break;

      case 'new-expense':

        create('expenses');

        break;

      case 'new-budget':

        create('budgets');

        break;

      case 'new-journal':

        create('journals');

        break;

      case 'new-remittance':

        payout(
          b.dataset.owner,
          b.dataset.propertyId,
          b.dataset.period
        );

        break;

      case 'view':

        if (r) {
          details(kind, r);
        }

        break;

      case 'pay':

        if (r) {
          pay(r);
        }

        break;

      case 'remind':

      case 'escalate':

        save(
          (
            action === 'remind'

              ? 'Simulated reminder logged: '

              : 'Debt escalation logged: '
          ) + rid
        );

        dialog.close();

        break;

      case 'transition':

        if (r) {
          transition(kind, r, next);
        }

        break;

      case 'age': {

        const n = b.dataset.age;

        const a = visible(
          db.invoices.filter(r =>
            tab !== 'Service Charges' ||
            isService(r)
          )
        ).filter(r =>

          balance(r) > 0 &&

          (
            n === 'Not due'

              ? age(r) <= 0

              : n === '1–30 days'

                ? age(r) > 0 &&
                  age(r) <= 30

                : n === '31–60 days'

                  ? age(r) > 30 &&
                    age(r) <= 60

                  : n === '61–90 days'

                    ? age(r) > 60 &&
                      age(r) <= 90

                    : age(r) > 90
          )
        );

        open(n, invoiceTable(a));

        break;
      }

      case 'accounts':

        open(
          'Chart of accounts',

          table(
            ['Account'],

            accounts.map(a => [
              esc(a)
            ])
          )
        );

        break;

      case 'close-period':

        open(
          'Close accounting period (demo)',

          fields([
            field(
              'period',
              'Month',
              'month',
              today().slice(0, 7)
            )
          ]),

          v => {

            if (!db.closed.includes(v.period)) {

              db.closed.push(v.period);
            }

            save('Period marked closed');
          }
        );

        break;

      case 'reopen-period':

        if (!db.closed.length) {

          toast('No closed accounting periods');

          break;
        }

        open(
          'Reopen accounting period (demo)',

          fields([
            field(
              'period',
              'Closed period',
              'select',
              db.closed[0],
              db.closed
            ),

            field(
              'reason',
              'Reason for reopening'
            )
          ]),

          v => {

            if (!v.reason.trim()) {

              throw Error(
                'Reason for reopening is required'
              );
            }

            db.closed = db.closed.filter(
              p => p !== v.period
            );

            save(
              'Period reopened: ' +
              v.period +
              ' — ' +
              v.reason.trim()
            );
          }
        );

        break;

      case 'export':

        exportCSV();

        break;

      case 'print':

        window.print();

        break;
    }
  }

  function change(e) {

    const t = e.target;

    if (t.matches('[data-currency]')) {

      currency = t.value;

    } else if (t.matches('[data-property]')) {

      property = t.value;

    } else if (t.matches('[data-status]')) {

      statusFilter = t.value;

    } else if (t.matches('[data-report]')) {

      report = t.value;

    } else if (t.matches('[data-search]')) {

      query = t.value;

    } else {

      return;
    }

    render();
  }

  function input(e) {

    if (!e.target.matches('[data-search]')) {

      return;
    }

    const pos = e.target.selectionStart;

    query = e.target.value;

    render();

    const t = root.querySelector('[data-search]');

    t?.focus();

    t?.setSelectionRange(pos, pos);
  }

  function submit(e) {

    e.preventDefault();

    if (!submitHandler) return;

    try {

      submitHandler(
        Object.fromEntries(
          new FormData(form)
        )
      );

      dialog.close();

    } catch (err) {

      let p = form.querySelector('.fin-error');

      if (!p) {

        p = document.createElement('p');

        p.className = 'fin-error';

        p.setAttribute('role', 'alert');

        form.append(p);
      }

      p.textContent = err.message;
    }
  }

  root.addEventListener('click', click);

  root.addEventListener('change', change);

  root.addEventListener('input', input);

  form.addEventListener('submit', submit);

  render();

  return () => {

    clearTimeout(timer);

    if (dialog.open) {
      dialog.close();
    }

    root.removeEventListener('click', click);

    root.removeEventListener('change', change);

    root.removeEventListener('input', input);

    form.removeEventListener('submit', submit);
  };
}