
import {
  DEMO_PROPERTIES,
  DEMO_TENANTS,
  formatMoney,
  dateISO
} from '../../js/demo-data.js';

// Finance prototype. All stored amounts are KES.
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

const properties = DEMO_PROPERTIES.map(property => property.name);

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

const methods = [
  'M-Pesa',
  'Bank transfer',
  'Card',
  'Payment gateway',
  'Cash'
];

const key = 'vaal.finance.demo.v2';

const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

const today = () => dateISO();

const day = n => dateISO(n);

const sum = (a, f) =>
  a.reduce((s, r) => s + Number(f(r) || 0), 0);

const id = p =>
  p + '-' + (
    globalThis.crypto?.randomUUID?.() ||
    Date.now().toString(36) + Math.random().toString(36).slice(2)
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

export function init(container, ctx) {
  let db;

  try {
    db = JSON.parse(localStorage.getItem(key)) || seed();
  } catch {
    db = seed();
  }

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

  const money = n => formatMoney(Number(n || 0), currency);

  const paid = r => sum(r.payments || [], p => p.amount);

  const balance = r => Math.max(0, r.amount - paid(r));

  const status = r =>
    r.payments
      ? balance(r) === 0
        ? 'Paid'
        : r.due < today()
          ? 'Overdue'
          : paid(r) > 0
            ? 'Partial'
            : 'Pending'
      : r.status || 'Recorded';

  const isService = r =>
    ['Service charges', 'Sinking fund contribution'].includes(r.category);

  const net = r =>
    r.gross -
    r.gross * r.fee / 100 -
    r.maintenance -
    r.deductions -
    r.tax;

  const actual = b =>
    sum(
      db.expenses.filter(e =>
        e.property === b.property &&
        e.category === b.category &&
        e.fund === b.fund &&
        e.status === 'Paid' &&
        e.date.startsWith(b.period)
      ),
      e => e.amount
    );

  const visible = a =>
    a.filter(r =>
      (!property || r.property === property) &&
      (!statusFilter || status(r) === statusFilter) &&
      (!query || JSON.stringify(r).toLowerCase().includes(query.toLowerCase()))
    );

  function toast(s) {
    root.querySelector('.fin-toast').textContent = s;
    clearTimeout(timer);
    timer = setTimeout(
      () => root.querySelector('.fin-toast').textContent = '',
      3500
    );
  }

  function save(action) {
    db.audit.unshift({
      id: id('AUD'),
      date: new Date().toISOString(),
      action,
      actor: 'Super Admin (demo)'
    });

    try {
      localStorage.setItem(key, JSON.stringify(db));
    } catch {
      toast('Storage unavailable; changes last only for this session.');
      render();
      return;
    }

    render();
    toast(action);
  }

  const button = (label, action, extra = '', primary = false) =>
    `<button type="button" ${primary ? 'class="fin-primary"' : ''}
      data-action="${action}" ${extra}>${esc(label)}</button>`;

  const pill = s =>
    `<span class="fin-pill ${
      ['Paid', 'Approved', 'Reconciled', 'Recorded'].includes(s)
        ? 'good'
        : s === 'Overdue' || s === 'Rejected'
          ? 'bad'
          : 'wait'
    }">${esc(s)}</span>`;

  const panel = (title, body) =>
    `<section class="fin-panel"><h2>${esc(title)}</h2>${body}</section>`;

  const table = (headers, rows) =>
    `<div class="fin-table-wrap">
      <table class="fin-table">
        <thead>
          <tr>${headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr>
        </thead>
        <tbody>
          ${rows.length
            ? rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')
            : `<tr><td colspan="${headers.length}" class="fin-empty">No matching records</td></tr>`
          }
        </tbody>
      </table>
    </div>`;

  const view = (kind, r) =>
    button('View', 'view', `data-kind="${kind}" data-id="${esc(r.id)}"`);

  const bar = (label, value, max, target, filter = '') =>
    `<button class="fin-bar" data-action="jump" data-tab="${target}" data-query="${esc(filter)}">
      <span>${esc(label)}</span>
      <span class="fin-track">
        <span class="fin-fill" style="width:${Math.max(0, Math.min(100, value / (max || 1) * 100))}%"></span>
      </span>
      <strong>${money(value)}</strong>
    </button>`;

  const card = (label, value, target, filter = '') =>
    `<button class="fin-kpi" data-action="jump" data-tab="${target}" data-query="${esc(filter)}">
      <span>${esc(label)}</span>
      <strong>${esc(value)}</strong>
      <span>View details →</span>
    </button>`;

  const options = (a, v) =>
    a.map(x =>
      `<option ${x === v ? 'selected' : ''} value="${esc(x)}">${esc(x)}</option>`
    ).join('');

  function toolbar(add, action) {
    return `<div class="fin-toolbar">
      <input data-search placeholder="Search records…" value="${esc(query)}" aria-label="Search records">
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
          (balance(r) > 0
            ? button('Record payment', 'pay', `data-id="${r.id}"`)
            : '')
      ])
    );
  }

  function overview() {
    let inv = visible(db.invoices);
    let rev = visible(db.revenue);
    let ex = visible(db.expenses);

    let col = sum(inv, paid);
    let billed = sum(inv, r => r.amount);
    let earned = sum(rev, r => r.amount);

    let operating = sum(
      ex.filter(r => r.status === 'Paid' && r.fund === 'VAAL operating'),
      r => r.amount
    );

    let out = sum(inv, balance);

    let payout = sum(
      visible(db.remittances).filter(r =>
        !['Paid', 'Reconciled', 'Rejected'].includes(r.status)
      ),
      net
    );

    return toolbar('Create invoice', 'new-invoice') +
      `<div class="fin-grid">
        ${card('Funds collected', money(col), 'Collections')}
        ${card('VAAL earned revenue', money(earned), 'Revenue')}
        ${card('Paid operating expenses', money(operating), 'Expenses')}
        ${card('Demo operating surplus', money(earned - operating), 'Reports')}
        ${card('Outstanding collections', money(out), 'Collections')}
        ${card('Pending landlord payouts', money(payout), 'Remittances')}
        ${card('Collection rate', `${billed ? (col / billed * 100).toFixed(1) : 0}%`, 'Collections')}
        ${card('Service charge arrears', money(sum(inv.filter(isService), balance)), 'Service Charges')}
      </div>
      <div class="fin-two">
        ${panel(
          'Revenue by business stream',
          streams.map(s =>
            bar(
              s,
              sum(rev.filter(r => r.category === s), r => r.amount),
              Math.max(...streams.map(t =>
                sum(rev.filter(r => r.category === t), r => r.amount)
              ), 1),
              'Revenue',
              s
            )
          ).join('')
        )}
        ${panel(
          'Funds separation',
          bar(
            'Rental / booking receipts',
            sum(inv.filter(r =>
              ['Monthly rent', 'Booking payments', 'Commercial rental payments'].includes(r.category)
            ), paid),
            col,
            'Collections'
          ) +
          bar(
            'Security deposits',
            sum(inv.filter(r => r.category === 'Security deposits'), paid),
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
          bar('VAAL earned fees (separate)', earned, Math.max(col, earned), 'Revenue') +
          '<p class="fin-muted">Gross collections are not VAAL operating revenue.</p>'
        )}
      </div>` +
      panel('Recent invoices', invoiceTable(inv.slice(0, 5)));
  }

  function revenue() {
    return toolbar('Record revenue', 'new-revenue') +
      panel(
        'Revenue records',
        table(
          ['Reference', 'Date', 'Property', 'Revenue stream', 'Earned revenue', 'Actions'],
          visible(db.revenue).map(r => [
            esc(r.id),
            esc(r.date),
            esc(r.property),
            esc(r.category),
            money(r.amount),
            view('revenue', r)
          ])
        )
      );
  }

  function collections(service = false) {
    let a = visible(db.invoices.filter(r => !service || isService(r)));

    let groups = [
      ['Not due', r => r.due >= today()],
      ['1–30 days', r => age(r) > 0 && age(r) <= 30],
      ['31–60 days', r => age(r) > 30 && age(r) <= 60],
      ['61–90 days', r => age(r) > 60 && age(r) <= 90],
      ['Over 90 days', r => age(r) > 90]
    ];

    return toolbar(
      service ? 'Create service charge' : 'Create invoice',
      service ? 'new-service' : 'new-invoice'
    ) +
      `<div class="fin-grid">
        ${card('Billed', money(sum(a, r => r.amount)), service ? 'Service Charges' : 'Collections')}
        ${card('Received', money(sum(a, paid)), service ? 'Service Charges' : 'Collections')}
        ${card('Outstanding', money(sum(a, balance)), service ? 'Service Charges' : 'Collections')}
      </div>` +
      panel(
        'Receivables ageing',
        groups.map(([n, f]) => {
          let rows = a.filter(f);

          return `<button class="fin-bar" data-action="age" data-age="${esc(n)}">
            <span>${n}</span>
            <span class="fin-track">
              <span class="fin-fill" style="width:${sum(rows, balance) / (sum(a, balance) || 1) * 100}%"></span>
            </span>
            <strong>${money(sum(rows, balance))}</strong>
          </button>`;
        }).join('')
      ) +
      panel(
        service ? 'Service charge & sinking fund invoices' : 'Invoices and payments',
        invoiceTable(a)
      ) +
      (service
        ? panel('Service fund expenditure', expenseTable(
            visible(db.expenses.filter(r =>
              r.fund === 'Service charge' || r.fund === 'Sinking fund'
            ))
          )) +
          panel('Service charge budgets', budgetTable(
            visible(db.budgets.filter(r => r.fund !== 'VAAL operating'))
          ))
        : '');
  }

  function age(r) {
    return Math.floor((Date.parse(today()) - Date.parse(r.due)) / 86400000);
  }

  function expenseTable(a) {
    return table(
      ['Expense', 'Property', 'Category', 'Fund', 'Supplier', 'Amount', 'Status', 'Actions'],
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

  function remittances() {
    return toolbar('Prepare payout', 'new-remittance') +
      panel(
        'Landlord remittances',
        table(
          [
            'Reference',
            'Landlord',
            'Property',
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
            money(r.gross),
            money(r.gross * r.fee / 100),
            money(net(r)),
            pill(r.status),
            view('remittances', r)
          ])
        )
      ) +
      panel(
        'Payout workflow',
        '<p class="fin-muted">Confirmed rental receipts → contractual deductions → statement → approval → scheduled payment → transaction reference → reconciliation → remittance advice.</p>'
      );
  }

  function budgetTable(a) {
    return table(
      ['Property', 'Period', 'Category', 'Fund', 'Budget', 'Paid actual', 'Variance', 'Actions'],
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
    '5000 Operating expenses'
  ];

  function ledger() {
    let rows = [];

    const add = (date, ref, debit, credit, amount) => {
      rows.push(
        { date, ref, account: debit, debit: amount, credit: 0 },
        { date, ref, account: credit, debit: 0, credit: amount }
      );
    };

    db.invoices.forEach(r =>
      r.payments.forEach(p =>
        add(
          p.date,
          p.id,
          p.method === 'Cash' ? accounts[1] : accounts[0],
          r.category === 'Security deposits'
            ? accounts[5]
            : isService(r)
              ? accounts[6]
              : accounts[4],
          p.amount
        )
      )
    );

    db.revenue.forEach(r =>
      add(r.date, r.id, accounts[2], accounts[8], r.amount)
    );

    db.expenses
      .filter(r => r.status === 'Paid' && r.fund === 'VAAL operating')
      .forEach(r =>
        add(r.date, r.id, accounts[9], accounts[0], r.amount)
      );

    db.remittances
      .filter(r => ['Paid', 'Reconciled'].includes(r.status))
      .forEach(r =>
        add(r.date, r.id, accounts[4], accounts[0], net(r))
      );

    db.journals.forEach(r =>
      add(r.date, r.id, r.debit, r.credit, r.amount)
    );

    return rows;
  }

  function accounting() {
    let l = ledger();

    return `<div class="fin-toolbar">
      ${button('New journal', 'new-journal', '', true)}
      ${button('Chart of accounts', 'accounts')}
      ${button('Close period (demo)', 'close-period')}
    </div>` +
      panel(
        'General ledger — simplified demonstration',
        table(
          ['Date', 'Reference', 'Account', 'Debit', 'Credit'],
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
          accounts.map(a => [
            esc(a),
            money(sum(l.filter(r => r.account === a), r => r.debit)),
            money(sum(l.filter(r => r.account === a), r => r.credit))
          ]).concat([[
            'Total',
            money(sum(l, r => r.debit)),
            money(sum(l, r => r.credit))
          ]])
        )
      ) +
      panel('Closed periods', esc(db.closed.join(', ') || 'None'));
  }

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
    let r = visible(db.revenue);

    let e = visible(db.expenses).filter(
      x => x.status === 'Paid' && x.fund === 'VAAL operating'
    );

    let i = visible(db.invoices);
    let l = ledger();

    switch (report) {
      case 'Profit & Loss':
        return [
          ['Earned revenue', sum(r, x => x.amount)],
          ['Paid operating expenses', sum(e, x => x.amount)],
          ['Demo surplus', sum(r, x => x.amount) - sum(e, x => x.amount)]
        ];

      case 'Revenue by stream':
        return streams.map(s => [
          s,
          sum(r.filter(x => x.category === s), x => x.amount)
        ]);

      case 'Property P&L':
        return properties
          .filter(p => !property || p === property)
          .map(p => [
            p,
            sum(r.filter(x => x.property === p), x => x.amount) -
            sum(e.filter(x => x.property === p), x => x.amount)
          ]);

      case 'Debtors ageing':
        return i.map(x => [x.id + ' ' + x.party, balance(x)]);

      case 'Landlord payouts':
        return visible(db.remittances).map(x => [
          x.party + ' ' + x.status,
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
          .filter(x => x.category === 'Security deposits')
          .map(x => [x.party, paid(x)]);

      case 'Cash Flow':
        return [
          ['Recorded collections', sum(i, paid)],
          ['Paid operating costs', -sum(e, x => x.amount)],
          [
            'Paid remittances',
            -sum(
              visible(db.remittances).filter(x =>
                ['Paid', 'Reconciled'].includes(x.status)
              ),
              net
            )
          ]
        ];

      case 'Audit history':
        return db.audit.map(x => [x.date, x.action]);

      default:
        return accounts.map(a => [
          a,
          sum(l.filter(x => x.account === a), x => x.debit - x.credit)
        ]);
    }
  }

  function reportView() {
    return `<div class="fin-toolbar">
      <select data-report>${options(reports, report)}</select>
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
            typeof b === 'number' ? money(b) : esc(b)
          ])
        )
      ) +
      '<p class="fin-muted">Illustrative reports from demo records, not statutory financial statements. Ledger reports are portfolio-wide.</p>';
  }

  function render() {
    nav.innerHTML = tabs.map(t =>
      `<button data-action="tab" data-tab="${t}" aria-selected="${t === tab}">${t}</button>`
    ).join('');

    content.innerHTML = ({
      Overview: overview,
      Revenue: revenue,
      Collections: () => collections(),
      Expenses: () =>
        toolbar('Add expense', 'new-expense') +
        panel('Expenses', expenseTable(visible(db.expenses))),
      Remittances: remittances,
      'Service Charges': () => collections(true),
      Accounting: accounting,
      Budgets: () =>
        toolbar('Create budget', 'new-budget') +
        panel('Budgets and actual costs', budgetTable(visible(db.budgets))),
      Reports: reportView
    }[tab])();
  }

  function field(name, label, type = 'text', value = '', opts = []) {
    return `<label>${esc(label)}${
      type === 'select'
        ? `<select name="${name}" required>${options(opts, value)}</select>`
        : `<input name="${name}" type="${type}" value="${esc(value)}"
            ${type === 'number' ? 'min="0" step="0.01"' : ''} required>`
    }</label>`;
  }

  function open(title, body, handler = null) {
    submitHandler = handler;

    form.innerHTML =
      `<div class="fin-toolbar">
        <h2>${esc(title)}</h2>
        ${button('Close', 'close')}
      </div>
      ${body}
      ${handler ? '<button class="fin-primary" type="submit">Save</button>' : ''}`;

    if (!dialog.open) dialog.showModal();
  }

  const fields = a => `<div class="fin-fields">${a.join('')}</div>`;

  const prop = () =>
    field('property', 'Property', 'select', properties[0], properties);

  const amount = () =>
    field('amount', 'Amount (KES)', 'number', 0);

  const date = () =>
    field('date', 'Date', 'date', today());

  const fund = () =>
    field(
      'fund',
      'Fund',
      'select',
      'VAAL operating',
      ['VAAL operating', 'Landlord funds', 'Service charge', 'Sinking fund']
    );

  function create(kind, service = false) {
    let f = [];
    let prefix = '';
    let extra = {};

    switch (kind) {
      case 'invoices':
        prefix = 'INV';
        f = [
          prop(),
          field('party', 'Customer'),
          field('unit', 'Unit'),
          field(
            'category',
            'Charge type',
            'select',
            service ? 'Service charges' : types[0],
            service ? ['Service charges', 'Sinking fund contribution'] : types
          ),
          date(),
          field('due', 'Due date', 'date', day(30)),
          amount()
        ];
        extra = { payments: [] };
        break;

      case 'revenue':
        prefix = 'REV';
        f = [
          prop(),
          date(),
          field('category', 'Revenue stream', 'select', streams[0], streams),
          amount(),
          field('reference', 'Reference'),
          field('description', 'Description')
        ];
        break;

      case 'expenses':
        prefix = 'EXP';
        f = [
          prop(),
          date(),
          field('category', 'Expense category', 'select', costs[0], costs),
          field('party', 'Supplier'),
          amount(),
          fund(),
          field('unit', 'Unit / common area'),
          field('department', 'Department'),
          field('centre', 'Cost centre'),
          field('business', 'Business line'),
          field('project', 'Project'),
          field('stream', 'Revenue stream', 'select', streams[0], streams),
          field('notes', 'Invoice reference / notes')
        ];
        extra = { status: 'Pending approval' };
        break;

      case 'budgets':
        prefix = 'BUD';
        f = [
          prop(),
          field('period', 'Budget month', 'month', today().slice(0, 7)),
          field('category', 'Category', 'select', costs[0], costs),
          fund(),
          amount()
        ];
        break;

      case 'journals':
        prefix = 'JRN';
        f = [
          date(),
          field('debit', 'Debit account', 'select', accounts[0], accounts),
          field('credit', 'Credit account', 'select', accounts[8], accounts),
          amount(),
          field('notes', 'Narration')
        ];
        break;
    }

    open(
      'Create ' + kind.slice(0, -1),
      fields(f),
      v => {
        if (!(Number(v.amount) > 0)) {
          throw Error('Amount must be positive');
        }

        if (v.due && v.due < v.date) {
          throw Error('Due date must follow invoice date');
        }

        if (v.debit && v.debit === v.credit) {
          throw Error('Choose different accounts');
        }

        if (db.closed.includes((v.date || v.period || '').slice(0, 7))) {
          throw Error('Period is closed');
        }

        db[kind].unshift({
          ...v,
          ...extra,
          amount: Number(v.amount),
          id: id(prefix)
        });

        save('Record created');
      }
    );
  }

  function details(kind, r) {
    let entries = Object.entries(r)
      .filter(([k]) => k !== 'payments')
      .map(([k, v]) =>
        `<div>
          <span class="fin-muted">${esc(k)}</span><br>
          <strong>${
            ['amount', 'gross', 'maintenance', 'deductions', 'tax'].includes(k)
              ? money(v)
              : esc(v)
          }</strong>
        </div>`
      ).join('');

    let actions = '';

    if (kind === 'invoices') {
      entries += `<div>Balance<br><strong>${money(balance(r))}</strong></div>`;

      actions =
        table(
          ['Receipt', 'Date', 'Amount', 'Method', 'Reference'],
          r.payments.map(p => [
            esc(p.id),
            esc(p.date),
            money(p.amount),
            esc(p.method),
            esc(p.reference)
          ])
        ) +
        button('Print invoice / receipts', 'print') +
        (balance(r) > 0
          ? button('Record payment', 'pay', `data-id="${r.id}"`) +
            button('Log reminder', 'remind', `data-id="${r.id}"`) +
            button('Escalate debt', 'escalate', `data-id="${r.id}"`)
          : '');
    }

    if (kind === 'expenses' || kind === 'remittances') {
      let next = {
        'Draft': 'Pending approval',
        'Pending approval': 'Approved',
        'Approved': kind === 'remittances' ? 'Scheduled' : 'Paid',
        'Scheduled': 'Paid',
        'Paid': 'Reconciled'
      }[r.status];

      if (next) {
        actions += button(
          next === 'Paid' ? 'Record simulated payment' : next,
          'transition',
          `data-kind="${kind}" data-id="${r.id}" data-next="${next}"`,
          true
        );
      }

      if (r.status === 'Pending approval') {
        actions += button(
          'Reject',
          'transition',
          `data-kind="${kind}" data-id="${r.id}" data-next="Rejected"`
        );
      }
    }

    if (kind === 'remittances') {
      actions +=
        `<p>Net payable: <strong>${money(net(r))}</strong></p>` +
        button('Print statement / advice', 'print');
    }

    if (kind === 'budgets') {
      actions +=
        `<p>Paid actual: ${money(actual(r))} · Remaining: ${money(r.amount - actual(r))}</p>`;
    }

    open(r.id, `<div class="fin-detail">${entries}</div>${actions}`);
  }

  function payout() {
    let eligible = db.invoices.filter(r =>
      ['Monthly rent', 'Booking payments', 'Commercial rental payments'].includes(r.category) &&
      paid(r) > 0 &&
      !db.remittances.some(p => p.invoice === r.id && p.status !== 'Rejected')
    );

    if (!eligible.length) {
      toast('No unallocated confirmed rental receipts');
      return;
    }

    open(
      'Prepare landlord payout',
      fields([
        field(
          'invoice',
          'Confirmed receipt invoice',
          'select',
          eligible[0].id,
          eligible.map(r => r.id)
        ),
        field('party', 'Landlord name'),
        field('fee', 'Management fee (%)', 'number', 10),
        field('maintenance', 'Approved maintenance (KES)', 'number', 0),
        field('deductions', 'Contractual deductions (KES)', 'number', 0),
        field('tax', 'Tax deductions (KES)', 'number', 0),
        date()
      ]) +
      `<p class="fin-muted">
        Available confirmed receipts:
        ${eligible.map(r => esc(r.id) + ' ' + money(paid(r))).join(' · ')}
      </p>`,
      v => {
        let r = eligible.find(x => x.id === v.invoice);

        let p = {
          ...v,
          id: id('REM'),
          property: r.property,
          gross: paid(r),
          status: 'Draft'
        };

        ['fee', 'maintenance', 'deductions', 'tax'].forEach(
          k => p[k] = Number(p[k])
        );

        if (p.fee > 100 || net(p) < 0) {
          throw Error('Deductions exceed available funds');
        }

        if (db.closed.includes(p.date.slice(0, 7))) {
          throw Error('Period is closed');
        }

        db.remittances.unshift(p);
        save('Payout draft created');
      }
    );
  }

  function pay(r) {
    open(
      'Record simulated payment',
      `<p>Outstanding: ${money(balance(r))}</p>` +
      fields([
        amount(),
        date(),
        field('method', 'Payment channel', 'select', methods[0], methods),
        field('reference', 'Transaction reference')
      ]),
      v => {
        let n = Number(v.amount);

        if (n <= 0 || n > balance(r)) {
          throw Error('Payment must be positive and not exceed balance');
        }

        if (db.closed.includes(v.date.slice(0, 7))) {
          throw Error('Period is closed');
        }

        if (db.invoices.some(i =>
          i.payments.some(p => p.reference === v.reference)
        )) {
          throw Error('Duplicate transaction reference');
        }

        r.payments.push({
          ...v,
          amount: n,
          id: id('PAY')
        });

        save('Payment recorded; receipt available');
      }
    );
  }

  function exportCSV() {
    let rows =
      tab === 'Reports'
        ? reportData()
        : tab === 'Accounting'
          ? ledger().map(r => [r.date, r.ref, r.account, r.debit, r.credit])
          : (
              tab === 'Overview' ||
              tab === 'Collections' ||
              tab === 'Service Charges'
            )
              ? visible(db.invoices.filter(r =>
                  tab !== 'Service Charges' || isService(r)
                ))
              : visible(
                  db[{
                    Revenue: 'revenue',
                    Expenses: 'expenses',
                    Remittances: 'remittances',
                    Budgets: 'budgets'
                  }[tab]] || []
                )
      .map(r => [
        r.id,
        r.property,
        r.category || r.party || '',
        r.date || r.period || '',
        r.amount ?? net(r),
        status(r)
      ]);

    let csv = [
      tab === 'Reports'
        ? ['Item', 'Value (KES if monetary)']
        : tab === 'Accounting'
          ? ['Date', 'Reference', 'Account', 'Debit KES', 'Credit KES']
          : ['ID', 'Property', 'Category / party', 'Date', 'Amount KES', 'Status'],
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

    let url = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv' })
    );

    let a = document.createElement('a');
    a.href = url;
    a.download = 'vaal-' + tab.toLowerCase().replaceAll(' ', '-') + '.csv';
    a.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function click(e) {
    let b = e.target.closest('[data-action]');

    if (!b || !root.contains(b)) return;

    let {
      action,
      kind,
      id: rid,
      next
    } = b.dataset;

    let r = kind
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
        query = property = statusFilter = '';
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
        payout();
        break;

      case 'view':
        if (r) details(kind, r);
        break;

      case 'pay':
        if (r) pay(r);
        break;

      case 'remind':
      case 'escalate':
        save(
          (action === 'remind'
            ? 'Simulated reminder logged: '
            : 'Debt escalation logged: ') + rid
        );
        dialog.close();
        break;

      case 'transition':
        if (!r) break;

        if (next === 'Paid') {
          open(
            'Record simulated payout',
            fields([
              date(),
              field('reference', 'Payment reference'),
              field('method', 'Payment channel', 'select', methods[1], methods)
            ]),
            v => {
              if (db.closed.includes(v.date.slice(0, 7))) {
                throw Error('Period is closed');
              }

              Object.assign(r, {
                paymentDate: v.date,
                reference: v.reference,
                method: v.method,
                status: next
              });

              save('Simulated payment recorded');
            }
          );
        } else {
          r.status = next;
          save('Status updated: ' + next);
          details(kind, r);
        }
        break;

      case 'age': {
        let n = b.dataset.age;

        let a = visible(
          db.invoices.filter(r =>
            tab !== 'Service Charges' || isService(r)
          )
        ).filter(r =>
          balance(r) > 0 &&
          (
            n === 'Not due'
              ? age(r) <= 0
              : n === '1–30 days'
                ? age(r) > 0 && age(r) <= 30
                : n === '31–60 days'
                  ? age(r) > 30 && age(r) <= 60
                  : n === '61–90 days'
                    ? age(r) > 60 && age(r) <= 90
                    : age(r) > 90
          )
        );

        open(n, invoiceTable(a));
        break;
      }

      case 'accounts':
        open(
          'Chart of accounts',
          table(['Account'], accounts.map(a => [esc(a)]))
        );
        break;

      case 'close-period':
        open(
          'Close accounting period (demo)',
          fields([
            field('period', 'Month', 'month', today().slice(0, 7))
          ]),
          v => {
            if (!db.closed.includes(v.period)) {
              db.closed.push(v.period);
            }

            save('Period marked closed');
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
    let t = e.target;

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
    if (!e.target.matches('[data-search]')) return;

    let pos = e.target.selectionStart;
    query = e.target.value;

    render();

    let t = root.querySelector('[data-search]');
    t?.focus();
    t?.setSelectionRange(pos, pos);
  }

  function submit(e) {
    e.preventDefault();

    if (!submitHandler) return;

    try {
      submitHandler(Object.fromEntries(new FormData(form)));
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

    if (dialog.open) dialog.close();

    root.removeEventListener('click', click);
    root.removeEventListener('change', change);
    root.removeEventListener('input', input);
    form.removeEventListener('submit', submit);
  };
}
