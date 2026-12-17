
 // VAAL Landlords & Remittance Management
// Finance is the authoritative source for remittance records.
// Demo module: localStorage only.

import {
  DEMO_PROPERTIES,
  DEMO_UNITS,
  DEMO_LANDLORDS,
  formatMoney
} from '../../js/demo-data.js';

export function init(container, ctx) {
  const $ = selector => container.querySelector(selector);

  const today = new Date();

  const monthNow = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0')
  ].join('-');

  const STORAGE_KEY = 'vaal.demo.landlords.v2';
  const FINANCE_KEY = 'vaal.finance.demo.v2';

  const moneyCodes = {
    INR: 'INR',
    USD: 'USD',
    EUR: 'EUR',
    GBP: 'GBP',
    AED: 'AED',
    KES: 'KES'
  };

  const properties = DEMO_PROPERTIES.map(property => ({
    id: property.id,
    name: property.name,
    units: DEMO_UNITS.filter(
      unit => unit.propertyId === property.id
    ).length
  }));

  const seed = {
    landlords: DEMO_LANDLORDS.map(item => ({
      id: item.id,
      name: item.name,
      email: item.email,
      phone: item.phone,
      bankName: item.name,
      bankAccount: 'XXXXXX' + item.id.slice(-4),
      feeType: item.feeType,
      feeValue: item.feeValue,
      properties: [...item.propertyIds],
      status: item.status
    })),

    remittances: [],

    statements: [],

    audit: [
      {
        action: 'Demo landlord records initialized',
        user: 'System',
        time: new Date().toISOString()
      }
    ]
  };

  let db;

  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    db = saved ? JSON.parse(saved) : seed;

    if (!db || !Array.isArray(db.landlords)) {
      db = seed;
    }

    db.remittances ||= [];
    db.statements ||= [];
    db.audit ||= [];

  } catch {
    db = seed;
  }

  let currency = 'KES';
  let toastTimer;
  let selectedRemittance = null;
  let selectedStatement = null;

  const money = value => formatMoney(
    Number(value || 0),
    currency
  );

  const round = value =>
    Math.round(Number(value || 0) * 100) / 100;

  const escapeHTML = value => String(value ?? '').replace(
    /[&<>"']/g,
    c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[c]
  );

  const landlord = id =>
    db.landlords.find(item => item.id === id);

  const propertyName = id =>
    properties.find(item => item.id === id)?.name || id;

  const landlordName = item =>
    landlord(item.landlord)?.name ||
    item.party ||
    'Unknown';

  const isPaid = item =>
    ['Paid', 'Reconciled'].includes(item.status);

  const isRejected = item =>
    item.status === 'Rejected';

  const save = () => {
    try {
      // Only landlord-owned information is saved here.
      // Finance transactions are never written by this module.

      const payload = {
        ...db,
        remittances: []
      };

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(payload)
      );

    } catch {
      toast('Could not save demo data in this browser.');
    }
  };

  function readFinance() {
    try {
      return JSON.parse(
        localStorage.getItem(FINANCE_KEY) || '{}'
      ) || {};

    } catch {
      return {};
    }
  }

  function syncFinanceRemittances() {
    const finance = readFinance();

    const records = Array.isArray(finance.remittances)
      ? finance.remittances
      : [];

    db.remittances = records.map(item => {
      const gross = Number(
        item.gross ?? item.received ?? 0
      );

      const fee = Number(
        item.feeAmount ??
        (gross * Number(item.fee || 0) / 100)
      );

      const maintenance = Number(
        item.maintenance || 0
      );

      const deductions = Number(
        item.deductions || 0
      );

      const tax = Number(
        item.tax || 0
      );

      const net = round(
        gross -
        fee -
        maintenance -
        deductions -
        tax
      );

      const paid = isPaid(item);

      return {
        ...item,

        landlord: item.landlord,

        period:
          item.period ||
          item.date?.slice(0, 7) ||
          monthNow,

        revenue: gross,
        received: gross,

        fee,
        maintenance,
        deductions,
        tax,

        opening: 0,
        net,

        closing: paid ? 0 : net,

        paymentDate:
          item.paymentDate ||
          item.paidAt?.slice(0, 10) ||
          '',

        transactionRef:
          item.transactionRef ||
          item.reference ||
          item.ref ||
          '',

        maker:
          item.maker ||
          item.submittedBy ||
          '',

        checker:
          item.checker ||
          item.approvedBy ||
          '',

        reconciled:
          item.status === 'Reconciled',

        adviceIssued:
          item.adviceIssued === true,

        steps: {
          revenue: true,
          received: true,
          fee: true,
          maintenance: true,
          deductions: true,
          payable: true,

          statement: db.statements.some(statement =>
            statement.remittances?.includes(item.id)
          )
        }
      };
    });
  }

  function goToFinance() {
    window.location.hash = '#/finance';
  }

  const log = (action, user = 'Administrator') => {
    db.audit.unshift({
      action,
      user,
      time: new Date().toISOString()
    });

    db.audit = db.audit.slice(0, 100);

    save();
  };

  function toast(message) {
    const el = $('#lmToast');

    el.textContent = message;
    el.classList.add('show');

    clearTimeout(toastTimer);

    toastTimer = setTimeout(
      () => el.classList.remove('show'),
      3000
    );
  }

  const statusClass = status => {
    if (
      ['Paid', 'Approved', 'Reconciled', 'Active']
        .includes(status)
    ) {
      return 'active';
    }

    if (
      ['Rejected', 'Inactive'].includes(status)
    ) {
      return 'rejected';
    }

    if (
      ['Pending approval', 'Scheduled', 'Draft']
        .includes(status)
    ) {
      return 'pending';
    }

    return '';
  };

  const statusBadge = status => `
    <span class="lm-status ${statusClass(status)}">
      ${escapeHTML(status)}
    </span>
  `;

  function fillLandlordSelect(select, includeAll = false) {
    const previousValue = select.value;

    select.innerHTML = includeAll
      ? '<option value="">All landlords</option>'
      : '<option value="">Select landlord</option>';

    db.landlords.forEach(item => {
      const option = document.createElement('option');

      option.value = item.id;
      option.textContent = item.name;

      select.append(option);
    });

    if (
      [...select.options].some(
        option => option.value === previousValue
      )
    ) {
      select.value = previousValue;
    }
  }

  // ------------------------------------------
  // FINANCIAL OVERVIEW
  // ------------------------------------------

  function renderStats() {
    const active = db.landlords.filter(
      item => item.status === 'Active'
    );

    const propertyIds = new Set(
      active.flatMap(item => item.properties)
    );

    const records = db.remittances.filter(
      item => !isRejected(item)
    );

    const unpaid = records.filter(
      item => !isPaid(item)
    );

    const finance = readFinance();

    const rentalCategories = [
      'Monthly rent',
      'Booking payments',
      'Commercial rental payments'
    ];

    const invoices = Array.isArray(finance.invoices)
      ? finance.invoices
      : [];

    const todayISO = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0')
    ].join('-');

    const collections = invoices
      .filter(invoice =>
        rentalCategories.includes(invoice.category)
      )
      .reduce((total, invoice) => {
        return total + (invoice.payments || [])
          .filter(payment =>
            Number(payment.amount) > 0 &&
            payment.date &&
            payment.date <= todayISO
          )
          .reduce(
            (sum, payment) =>
              sum + Number(payment.amount || 0),
            0
          );
      }, 0);

    const fees = records.reduce(
      (sum, item) => sum + item.fee,
      0
    );

    const maintenance = records.reduce(
      (sum, item) => sum + item.maintenance,
      0
    );

    const net = unpaid.reduce(
      (sum, item) => sum + item.net,
      0
    );

    $('#lmTotalLandlords').textContent =
      db.landlords.length;

    $('#lmProperties').textContent =
      propertyIds.size;

    $('#lmPendingApprovals').textContent =
      records.filter(
        item => item.status === 'Pending approval'
      ).length;

    $('#lmUnpaid').textContent = money(net);

    $('#lmCollections').textContent =
      money(collections);

    $('#lmFees').textContent =
      money(fees);

    $('#lmMaintenance').textContent =
      money(maintenance);

    $('#lmNetPayable').textContent =
      money(net);
  }

  // ------------------------------------------
  // LANDLORD DIRECTORY
  // ------------------------------------------

  function renderDirectory() {
    const query = $('#lmSearch').value.toLowerCase();
    const status = $('#lmStatusFilter').value;

    const rows = db.landlords.filter(item => {
      const haystack = [
        item.name,
        item.email,
        item.phone,
        ...item.properties.map(propertyName)
      ].join(' ').toLowerCase();

      return haystack.includes(query) &&
        (status === 'all' || item.status === status);
    });

    $('#lmLandlordEmpty').hidden =
      rows.length > 0;

    $('#lmLandlordTable').innerHTML =
      rows.map(item => {
        const assigned = item.properties
          .map(propertyName)
          .join(', ') || 'Not allocated';

        const fee = item.feeType === 'percentage'
          ? `${item.feeValue}%`
          : money(item.feeValue) + ' / month';

        return `
          <tr>
            <td>
              <strong>${escapeHTML(item.name)}</strong>
              <small>${escapeHTML(item.id)}</small>
            </td>

            <td>
              ${escapeHTML(item.email)}
              <small>${escapeHTML(item.phone)}</small>
            </td>

            <td>${escapeHTML(assigned)}</td>

            <td>${escapeHTML(fee)}</td>

            <td>${statusBadge(item.status)}</td>

            <td>
              <button
                class="lm-action-btn"
                data-edit-landlord="${escapeHTML(item.id)}"
              >
                Edit
              </button>
            </td>
          </tr>
        `;
      }).join('');
  }

  function openLandlordModal(item = null) {
    const form = $('#lmLandlordForm');

    form.reset();

    $('#lmLandlordModalTitle').textContent =
      item ? 'Edit landlord' : 'Add landlord';

    form.elements.id.value =
      item?.id || '';

    form.elements.name.value =
      item?.name || '';

    form.elements.email.value =
      item?.email || '';

    form.elements.phone.value =
      item?.phone || '';

    form.elements.bankName.value =
      item?.bankName || '';

    form.elements.bankAccount.value =
      item?.bankAccount || '';

    form.elements.feeType.value =
      item?.feeType || 'percentage';

    form.elements.feeValue.value =
      item?.feeValue ?? 10;

    form.elements.status.value =
      item?.status || 'Active';

    const select = $('#lmLandlordProperties');

    select.innerHTML = properties.map(property => `
      <option value="${escapeHTML(property.id)}">
        ${escapeHTML(property.name)} · ${property.units} units
      </option>
    `).join('');

    [...select.options].forEach(option => {
      option.selected =
        item?.properties?.includes(option.value) ||
        false;
    });

    $('#lmLandlordModal').hidden = false;
  }

  function saveLandlord(event) {
    event.preventDefault();

    const form = event.currentTarget;

    if (!form.reportValidity()) return;

    const data = new FormData(form);

    const id = data.get('id');
    const old = landlord(id);

    const record = {
      id: id || `LL-${Date.now().toString().slice(-6)}`,

      name: data.get('name').trim(),
      email: data.get('email').trim(),
      phone: data.get('phone').trim(),

      bankName: data.get('bankName').trim(),
      bankAccount: data.get('bankAccount').trim(),

      feeType: data.get('feeType'),
      feeValue: Number(data.get('feeValue')),

      properties: [
        ...$('#lmLandlordProperties').selectedOptions
      ].map(option => option.value),

      status: data.get('status')
    };

    if (
      !Number.isFinite(record.feeValue) ||
      record.feeValue < 0
    ) {
      toast('Fee value cannot be negative.');
      return;
    }

    if (
      record.feeType === 'percentage' &&
      record.feeValue > 100
    ) {
      toast('Percentage fee cannot exceed 100%.');
      return;
    }

    if (old) {
      db.landlords = db.landlords.map(item =>
        item.id === id ? record : item
      );

    } else {
      db.landlords.push(record);
    }

    log(
      `${old ? 'Updated' : 'Created'} landlord ${record.name}`
    );

    $('#lmLandlordModal').hidden = true;

    fillLandlordSelect($('#lmStatementLandlord'));

    render();

    toast('Landlord saved.');
  }

  // ------------------------------------------
  // RECENT REMITTANCES
  // ------------------------------------------

  function renderRecent() {
    const rows = [...db.remittances]
      .sort((a, b) =>
        String(b.date || b.period).localeCompare(
          String(a.date || a.period)
        )
      )
      .slice(0, 5);

    $('#lmRecentRemittances').innerHTML =
      rows.length
        ? rows.map(item => `
          <tr>
            <td>${escapeHTML(landlordName(item))}</td>
            <td>${escapeHTML(item.period)}</td>
            <td>${money(item.net)}</td>
            <td>${statusBadge(item.status)}</td>
          </tr>
        `).join('')
        : `
          <tr>
            <td colspan="4">
              No Finance remittances recorded.
            </td>
          </tr>
        `;
  }

  // ------------------------------------------
  // MONTHLY STATEMENTS
  // ------------------------------------------

  function calculateStatement(landlordId, period) {
    const records = db.remittances.filter(item =>
      item.landlord === landlordId &&
      !isRejected(item)
    );

    const related = records.filter(
      item => item.period === period
    );

    const earlier = records.filter(
      item => item.period < period
    );

    const opening = earlier.reduce((sum, item) => {
      const paidBeforePeriod =
        isPaid(item) &&
        item.paymentDate &&
        item.paymentDate.slice(0, 7) < period;

      return sum + (
        paidBeforePeriod ? 0 : item.net
      );
    }, 0);

    const totals = related.reduce((sum, item) => {
      for (const key of [
        'revenue',
        'received',
        'fee',
        'maintenance',
        'deductions',
        'tax',
        'net'
      ]) {
        sum[key] += Number(item[key] || 0);
      }

      return sum;

    }, {
      revenue: 0,
      received: 0,
      fee: 0,
      maintenance: 0,
      deductions: 0,
      tax: 0,
      net: 0
    });

    const payments = records
      .filter(item =>
        item.period <= period &&
        isPaid(item) &&
        item.paymentDate &&
        item.paymentDate.slice(0, 7) === period
      )
      .reduce(
        (sum, item) => sum + item.net,
        0
      );

    return {
      opening: round(opening),

      ...totals,

      payments: round(payments),

      closing: round(
        opening + totals.net - payments
      ),

      remittances: related.map(item => item.id),

      hasRecords:
        related.length > 0 ||
        opening !== 0 ||
        payments !== 0
    };
  }

  function refreshStatements() {
    db.statements = db.statements.map(item => {
      const totals = calculateStatement(
        item.landlord,
        item.period
      );

      return {
        ...item,
        ...totals
      };
    });
  }

  function renderStatements() {
    const rows = db.statements.filter(
      item => item.hasRecords
    );

    $('#lmStatementTable').innerHTML =
      rows.length
        ? rows.map(item => `
          <tr>
            <td>${escapeHTML(item.id)}</td>

            <td>
              ${escapeHTML(
                landlord(item.landlord)?.name || 'Unknown'
              )}
            </td>

            <td>${escapeHTML(item.period)}</td>

            <td>${money(item.revenue)}</td>

            <td>${money(item.net)}</td>

            <td>
              <button
                class="lm-action-btn"
                data-view-statement="${escapeHTML(item.id)}"
              >
                View
              </button>
            </td>
          </tr>
        `).join('')
        : `
          <tr>
            <td colspan="6">
              No monthly statements generated.
            </td>
          </tr>
        `;
  }

  function generateStatement() {
    syncFinanceRemittances();

    const landlordId =
      $('#lmStatementLandlord').value;

    const period =
      $('#lmStatementMonth').value;

    if (!landlordId || !period) {
      toast('Select a landlord and statement month.');
      return;
    }

    if (period > monthNow) {
      toast('Select a current or previous month.');
      return;
    }

    const totals = calculateStatement(
      landlordId,
      period
    );

    if (!totals.hasRecords) {
      toast(
        'No Finance remittance records found for this landlord and month.'
      );
      return;
    }

    const existing = db.statements.find(item =>
      item.landlord === landlordId &&
      item.period === period
    );

    const statement = {
      id: existing?.id ||
        `ST-${Date.now().toString().slice(-7)}`,

      landlord: landlordId,
      period,

      ...totals,

      created: existing?.created ||
        new Date().toISOString(),

      updated: new Date().toISOString()
    };

    if (existing) {
      db.statements = db.statements.map(item =>
        item.id === existing.id
          ? statement
          : item
      );

    } else {
      db.statements.unshift(statement);
    }

    log(
      `${existing ? 'Updated' : 'Generated'} statement ${statement.id}`
    );

    render();

    showStatement(statement.id);

    toast('Monthly statement generated from Finance records.');
  }

  function showStatement(id, scroll = true) {
    syncFinanceRemittances();
    refreshStatements();

    const item = db.statements.find(
      statement => statement.id === id
    );

    if (!item || !item.hasRecords) {
      $('#lmStatementPreview').hidden = true;
      return;
    }

    selectedStatement = id;

    const person = landlord(item.landlord);

    const preview = $('#lmStatementPreview');

    preview.hidden = false;

    preview.innerHTML = `
      <div class="lm-card-heading">
        <div>
          <h3>VAAL PML · Landlord statement</h3>

          <p>
            ${escapeHTML(item.id)}
            · ${escapeHTML(item.period)}
          </p>
        </div>

        <button
          class="lm-btn lm-btn-secondary"
          id="lmPrintStatement"
        >
          Print statement
        </button>
      </div>

      <strong>
        ${escapeHTML(person?.name || 'Landlord')}
      </strong>

      <p>${escapeHTML(person?.email || '')}</p>

      <hr>

      <p>
        Opening balance:
        <strong>${money(item.opening)}</strong>
      </p>

      <p>
        Rental / booking receipts allocated:
        <strong>${money(item.revenue)}</strong>
      </p>

      <p>
        Actual funds received:
        <strong>${money(item.received)}</strong>
      </p>

      <p>
        Management fees:
        <strong>−${money(item.fee)}</strong>
      </p>

      <p>
        Approved maintenance:
        <strong>−${money(item.maintenance)}</strong>
      </p>

      <p>
        Contractual deductions:
        <strong>−${money(item.deductions)}</strong>
      </p>

      <p>
        Applicable taxes:
        <strong>−${money(item.tax)}</strong>
      </p>

      <hr>

      <p>
        Net payable for period:
        <strong>${money(item.net)}</strong>
      </p>

      <p>
        Remittances paid during period:
        <strong>−${money(item.payments)}</strong>
      </p>

      <h3>
        Closing balance: ${money(item.closing)}
      </h3>

      <p>
        Remittance references:
        ${escapeHTML(
          item.remittances.join(', ') || 'None'
        )}
      </p>

      <small>
        Demo statement based on prepared Finance remittances.
        Unallocated receipts are not included.
        Subject to financial review and reconciliation.
      </small>
    `;

    $('#lmPrintStatement').addEventListener('click', () => {
      const printWindow = window.open('', '_blank');

      if (!printWindow) {
        toast('Allow pop-ups to print this statement.');
        return;
      }

      const printable = preview.cloneNode(true);

      printable.querySelector(
        '#lmPrintStatement'
      )?.remove();

      printWindow.document.write(`
        <html>
          <head>
            <title>Landlord statement</title>

            <style>
              body {
                font-family: Arial;
                padding: 35px;
                line-height: 1.8;
              }

              hr {
                border: 0;
                border-top: 1px solid #ddd;
              }
            </style>
          </head>

          <body>
            ${printable.innerHTML}
          </body>
        </html>
      `);

      printWindow.document.close();
      printWindow.print();
    });

    if (scroll) {
      preview.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }
  }

  // ------------------------------------------
  // SHARED FINANCE REMITTANCES
  // ------------------------------------------

  function renderRemittances() {
    const filter = $('#lmRemittanceFilter').value;

    const rows = db.remittances.filter(item =>
      filter === 'all' ||
      item.status === filter
    );

    $('#lmRemittanceTable').innerHTML =
      rows.length
        ? rows.map(item => `
          <tr>
            <td>
              <strong>${escapeHTML(item.id)}</strong>
            </td>

            <td>
              ${escapeHTML(landlordName(item))}
            </td>

            <td>${escapeHTML(item.period)}</td>

            <td>${money(item.net)}</td>

            <td>
              ${escapeHTML(item.paymentDate || '—')}
            </td>

            <td>${statusBadge(item.status)}</td>

            <td>
              <button
                class="lm-action-btn"
                data-view-remittance="${escapeHTML(item.id)}"
              >
                View
              </button>
            </td>
          </tr>
        `).join('')
        : `
          <tr>
            <td colspan="7">
              No remittances found.
            </td>
          </tr>
        `;

    renderWorkflow();
  }

  function renderWorkflow() {
    const item = db.remittances.find(
      record => record.id === selectedRemittance
    );

    const target = $('#lmWorkflowDetail');

    if (!item) {
      target.textContent =
        'Select a remittance to view its workflow.';

      return;
    }

    const submitted = [
      'Pending approval',
      'Approved',
      'Scheduled',
      'Paid',
      'Reconciled',
      'Rejected'
    ].includes(item.status);

    const approved = [
      'Approved',
      'Scheduled',
      'Paid',
      'Reconciled'
    ].includes(item.status);

    const scheduled = [
      'Scheduled',
      'Paid',
      'Reconciled'
    ].includes(item.status);

    const stages = [
      [
        'Revenue recorded',
        item.steps.revenue
      ],

      [
        'Recorded funds allocated',
        item.steps.received
      ],

      [
        'Management fees calculated',
        item.steps.fee
      ],

      [
        'Maintenance deductions calculated',
        item.steps.maintenance
      ],

      [
        'Contractual deductions applied',
        item.steps.deductions
      ],

      [
        'Net payable calculated',
        item.steps.payable
      ],

      [
        'Statement generated',
        item.steps.statement
      ],

      [
        'Submitted for approval',
        submitted
      ],

      [
        'Remittance approved',
        approved
      ],

      [
        'Payment scheduled',
        scheduled
      ],

      [
        'Payment recorded',
        isPaid(item)
      ],

      [
        'Transaction reference recorded',
        !!item.transactionRef
      ],

      [
        'Bank transaction reconciled',
        item.reconciled
      ],

      [
        'Remittance advice issued',
        item.adviceIssued
      ]
    ];

    target.innerHTML = `
      <strong>
        ${escapeHTML(item.id)}
        · ${escapeHTML(landlordName(item))}
      </strong>

      <p>
        Current status:
        ${statusBadge(item.status)}
      </p>

      <ol>
        ${stages.map(([label, done]) => `
          <li>
            ${done ? '✓' : '○'}
            ${escapeHTML(label)}
          </li>
        `).join('')}
      </ol>

      <p>
        Transaction reference:
        ${escapeHTML(
          item.transactionRef || 'Not recorded'
        )}
      </p>
    `;
  }

  function openRemittanceAction(id) {
    syncFinanceRemittances();

    const item = db.remittances.find(
      record => record.id === id
    );

    if (!item) {
      toast('Remittance record not found.');
      return;
    }

    selectedRemittance = id;

    const content = $('#lmActionContent');

    content.innerHTML = `
      <p>
        <strong>
          ${escapeHTML(landlordName(item))}
        </strong>
        · ${escapeHTML(item.id)}
      </p>

      <p>
        Property:
        ${escapeHTML(item.property || '—')}
      </p>

      <p>
        Period:
        ${escapeHTML(item.period)}
      </p>

      <p>
        Recorded receipts:
        <strong>${money(item.received)}</strong>
      </p>

      <p>
        Management fee:
        ${money(item.fee)}
      </p>

      <p>
        Maintenance deductions:
        ${money(item.maintenance)}
      </p>

      <p>
        Contractual deductions:
        ${money(item.deductions)}
      </p>

      <p>
        Applicable taxes:
        ${money(item.tax)}
      </p>

      <p>
        Net payable:
        <strong>${money(item.net)}</strong>
      </p>

      <p>
        Status:
        ${statusBadge(item.status)}
      </p>

      <p>
        Submitted by:
        ${escapeHTML(item.maker || '—')}
      </p>

      <p>
        Approved by:
        ${escapeHTML(item.checker || '—')}
      </p>

      <p>
        Payment date:
        ${escapeHTML(item.paymentDate || '—')}
      </p>

      <p>
        Transaction reference:
        ${escapeHTML(item.transactionRef || '—')}
      </p>

      <p>
        Supporting invoices:
        ${escapeHTML(
          item.invoiceIds?.join(', ') ||
          item.invoice ||
          '—'
        )}
      </p>

      <div class="lm-modal-actions">
        <button
          class="lm-btn lm-btn-primary"
          data-remit-action="finance"
        >
          Manage in Finance
        </button>
      </div>
    `;

    $('#lmActionTitle').textContent =
      'Remittance details';

    $('#lmActionModal').hidden = false;

    renderWorkflow();
  }

  // ------------------------------------------
  // APPROVALS AND AUDIT
  // ------------------------------------------

  function getAuditHistory() {
    const finance = readFinance();

    const financeAudit = (
      Array.isArray(finance.audit)
        ? finance.audit
        : []
    ).map(item => ({
      action:
        item.action ||
        item.message ||
        item.description ||
        'Finance activity',

      user:
        item.actor ||
        item.user ||
        'System',

      time:
        item.time ||
        item.timestamp ||
        item.date ||
        '',

      source: 'Finance'
    }));

    const landlordAudit = db.audit.map(item => ({
      ...item,
      source: 'Landlords'
    }));

    return [
      ...landlordAudit,
      ...financeAudit
    ].sort((a, b) => {
      const first =
        new Date(a.time).getTime() || 0;

      const second =
        new Date(b.time).getTime() || 0;

      return second - first;
    });
  }

  function renderApprovals() {
    const rows = db.remittances.filter(item =>
      [
        'Pending approval',
        'Approved',
        'Rejected',
        'Scheduled',
        'Paid',
        'Reconciled'
      ].includes(item.status)
    );

    $('#lmApprovalTable').innerHTML =
      rows.length
        ? rows.map(item => `
          <tr>
            <td>${escapeHTML(item.id)}</td>

            <td>
              ${escapeHTML(landlordName(item))}
            </td>

            <td>${money(item.net)}</td>

            <td>
              ${escapeHTML(item.maker || '—')}
            </td>

            <td>${statusBadge(item.status)}</td>

            <td>
              <button
                class="lm-action-btn"
                data-approve="${escapeHTML(item.id)}"
              >
                ${
                  item.status === 'Pending approval'
                    ? 'Review'
                    : 'View'
                }
              </button>
            </td>
          </tr>
        `).join('')
        : `
          <tr>
            <td colspan="6">
              No approval records found.
            </td>
          </tr>
        `;

    const history = getAuditHistory();

    $('#lmAuditLog').innerHTML = history.map(item => {
      const date = new Date(item.time);

      const displayDate = Number.isNaN(date.getTime())
        ? 'Date not recorded'
        : date.toLocaleString();

      return `
        <div class="lm-audit-item">
          <strong>
            ${escapeHTML(item.action)}
          </strong>

          <small>
            ${escapeHTML(item.user)}
            · ${escapeHTML(item.source)}
            · ${escapeHTML(displayDate)}
          </small>
        </div>
      `;
    }).join('');
  }

  // ------------------------------------------
  // EXPORT
  // ------------------------------------------

  function exportData() {
    syncFinanceRemittances();
    refreshStatements();

    const payload = {
      landlords: db.landlords,

      statements: db.statements.filter(
        item => item.hasRecords
      ),

      remittances: db.remittances,

      audit: getAuditHistory()
    };

    const blob = new Blob(
      [JSON.stringify(payload, null, 2)],
      { type: 'application/json' }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;
    link.download = 'vaal-landlord-demo-data.json';

    link.click();

    URL.revokeObjectURL(url);

    toast('Demo data exported.');
  }

  // ------------------------------------------
  // RENDERING AND TABS
  // ------------------------------------------

  function render() {
    syncFinanceRemittances();
    refreshStatements();

    renderStats();
    renderDirectory();
    renderRecent();
    renderStatements();
    renderRemittances();
    renderApprovals();
  }

  function openTab(name) {
    container.querySelectorAll('.lm-tabs button')
      .forEach(button => {
        button.classList.toggle(
          'active',
          button.dataset.tab === name
        );
      });

    container.querySelectorAll('.lm-panel')
      .forEach(panel => {
        panel.classList.toggle(
          'active',
          panel.id ===
            `lmPanel${name[0].toUpperCase()}${name.slice(1)}`
        );
      });

    render();

    if (name === 'statements' && selectedStatement) {
      showStatement(selectedStatement, false);
    }
  }

  // ------------------------------------------
  // EVENT LISTENERS
  // ------------------------------------------

  container.querySelectorAll('.lm-tabs button')
    .forEach(button => {
      button.addEventListener('click', () => {
        openTab(button.dataset.tab);
      });
    });

  container.querySelectorAll('[data-go-tab]')
    .forEach(button => {
      button.addEventListener('click', () => {
        openTab(button.dataset.goTab);
      });
    });

  // Landlord directory

  $('#lmAddLandlord').addEventListener(
    'click',
    () => openLandlordModal()
  );

  $('#lmAddLandlord2').addEventListener(
    'click',
    () => openLandlordModal()
  );

  $('#lmLandlordForm').addEventListener(
    'submit',
    saveLandlord
  );

  $('#lmLandlordTable').addEventListener(
    'click',
    event => {
      const button = event.target.closest(
        '[data-edit-landlord]'
      );

      if (button) {
        openLandlordModal(
          landlord(button.dataset.editLandlord)
        );
      }
    }
  );

  $('#lmSearch').addEventListener(
    'input',
    renderDirectory
  );

  $('#lmStatusFilter').addEventListener(
    'change',
    renderDirectory
  );

  // Statements

  $('#lmGenerateStatement').addEventListener(
    'click',
    generateStatement
  );

  $('#lmStatementTable').addEventListener(
    'click',
    event => {
      const button = event.target.closest(
        '[data-view-statement]'
      );

      if (button) {
        showStatement(
          button.dataset.viewStatement
        );
      }
    }
  );

  // Remittances

  $('#lmNewRemittance').addEventListener(
    'click',
    goToFinance
  );

  $('#lmRemittanceFilter').addEventListener(
    'change',
    () => {
      syncFinanceRemittances();
      renderRemittances();
    }
  );

  $('#lmRemittanceTable').addEventListener(
    'click',
    event => {
      const button = event.target.closest(
        '[data-view-remittance]'
      );

      if (button) {
        openRemittanceAction(
          button.dataset.viewRemittance
        );
      }
    }
  );

  $('#lmApprovalTable').addEventListener(
    'click',
    event => {
      const button = event.target.closest(
        '[data-approve]'
      );

      if (button) {
        openRemittanceAction(
          button.dataset.approve
        );
      }
    }
  );

  $('#lmActionContent').addEventListener(
    'click',
    event => {
      const button = event.target.closest(
        '[data-remit-action]'
      );

      if (
        button &&
        button.dataset.remitAction === 'finance'
      ) {
        $('#lmActionModal').hidden = true;
        goToFinance();
      }
    }
  );

  // Currency

  $('#lmCurrency').value = currency;

  $('#lmCurrency').addEventListener(
    'change',
    event => {
      currency =
        moneyCodes[event.target.value] || 'KES';

      $('#lmCurrency').value = currency;

      render();

      if (selectedStatement) {
        showStatement(selectedStatement, false);
      }
    }
  );

  // Export

  $('#lmExport').addEventListener(
    'click',
    exportData
  );

  // Modal close

  container.querySelectorAll('[data-close]')
    .forEach(button => {
      button.addEventListener('click', () => {
        const modal = $(
          `#${button.dataset.close}`
        );

        if (modal) {
          modal.hidden = true;
        }
      });
    });

  container.querySelectorAll('.lm-modal')
    .forEach(modal => {
      modal.addEventListener('click', event => {
        if (event.target === modal) {
          modal.hidden = true;
        }
      });
    });

  const onKeydown = event => {
    if (event.key === 'Escape') {
      container.querySelectorAll('.lm-modal')
        .forEach(modal => {
          modal.hidden = true;
        });
    }
  };

  document.addEventListener(
    'keydown',
    onKeydown
  );

  // Refresh Finance data if another browser tab
  // updates the shared Finance storage.

  const onFinanceStorage = event => {
    if (
      event.key === FINANCE_KEY ||
      event.key === null
    ) {
      render();

      if (selectedStatement) {
        showStatement(selectedStatement, false);
      }

      if (
        selectedRemittance &&
        !$('#lmActionModal').hidden
      ) {
        openRemittanceAction(selectedRemittance);
      }
    }
  };

  window.addEventListener(
    'storage',
    onFinanceStorage
  );

  // Initial setup

  fillLandlordSelect($('#lmStatementLandlord'));

  $('#lmStatementMonth').value = monthNow;

  $('#lmStatementMonth').max = monthNow;

  $('#lmCurrency').value = 'KES';

  render();

  return () => {
    document.removeEventListener(
      'keydown',
      onKeydown
    );

    window.removeEventListener(
      'storage',
      onFinanceStorage
    );

    clearTimeout(toastTimer);
  };
}
