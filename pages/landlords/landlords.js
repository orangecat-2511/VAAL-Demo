
// VAAL Landlords & Remittance Management
// Demo module: localStorage only. No live bank/payment integration.

export function init(container, ctx) {
  const $ = selector => container.querySelector(selector);
  const today = new Date();
  const monthNow = today.toISOString().slice(0, 7);
  const dateNow = today.toISOString().slice(0, 10);

  const STORAGE_KEY = 'vaal.demo.landlords.v1';
  const moneyCodes = {
    INR: 'INR', USD: 'USD', EUR: 'EUR',
    GBP: 'GBP', AED: 'AED', KES: 'KES'
  };

  const properties = [
    { id: 'P001', name: 'Green Valley Residences', units: 12 },
    { id: 'P002', name: 'Seaside Apartments', units: 8 },
    { id: 'P003', name: 'Urban Nest Suites', units: 15 },
    { id: 'P004', name: 'Palm Grove Villas', units: 6 }
  ];

  const seed = {
    landlords: [
      {
        id: 'LL-1001',
        name: 'Amara Njeri',
        email: 'amara@example.com',
        phone: '+254 712 345 678',
        bankName: 'Amara Njeri',
        bankAccount: 'XXXXXX1234',
        feeType: 'percentage',
        feeValue: 10,
        properties: ['P001', 'P002'],
        status: 'Active'
      },
      {
        id: 'LL-1002',
        name: 'Daniel Mwangi',
        email: 'daniel@example.com',
        phone: '+254 723 456 789',
        bankName: 'Daniel Mwangi',
        bankAccount: 'XXXXXX5678',
        feeType: 'percentage',
        feeValue: 12,
        properties: ['P003'],
        status: 'Active'
      },
      {
        id: 'LL-1003',
        name: 'Grace Kamau',
        email: 'grace@example.com',
        phone: '+254 734 567 890',
        bankName: 'Grace Kamau',
        bankAccount: 'XXXXXX9012',
        feeType: 'fixed',
        feeValue: 5000,
        properties: ['P004'],
        status: 'Active'
      }
    ],
    remittances: [
      {
        id: 'REM-1001',
        landlord: 'LL-1001',
        period: monthNow,
        revenue: 185000,
        received: 185000,
        fee: 18500,
        maintenance: 5000,
        deductions: 2000,
        tax: 0,
        opening: 0,
        net: 159500,
        closing: 159500,
        paymentDate: dateNow,
        status: 'Pending approval',
        maker: 'Finance Maker',
        checker: '',
        transactionRef: '',
        reconciled: false,
        steps: {
          revenue: true, received: true, fee: true,
          maintenance: true, deductions: true,
          payable: true, statement: true
        }
      }
    ],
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
    if (!db || !Array.isArray(db.landlords) ||
        !Array.isArray(db.remittances)) db = seed;
    db.statements ||= [];
    db.audit ||= [];
  } catch {
    db = seed;
  }

  const save = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      toast('Could not save demo data in this browser.');
    }
  };

  const escapeHTML = value => String(value ?? '').replace(
    /[&<>"']/g,
    c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;',
      '"': '&quot;', "'": '&#39;'
    })[c]
  );

  let currency = 'INR';
  let toastTimer;
  let selectedRemittance = null;

  const money = value => {
    try {
      return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency,
        maximumFractionDigits: 0
      }).format(Number(value || 0));
    } catch {
      return `${currency} ${Number(value || 0).toLocaleString()}`;
    }
  };

  const landlord = id =>
    db.landlords.find(item => item.id === id);

  const propertyName = id =>
    properties.find(item => item.id === id)?.name || id;

  const log = (action, user = 'Finance Maker') => {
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
    toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
  }

  const statusClass = status => {
    if (['Paid', 'Approved', 'Reconciled', 'Active'].includes(status)) {
      return 'active';
    }
    if (['Rejected', 'Inactive'].includes(status)) return 'rejected';
    if (['Pending approval', 'Scheduled', 'Draft'].includes(status)) {
      return 'pending';
    }
    return '';
  };

  const statusBadge = status =>
    `<span class="lm-status ${statusClass(status)}">${escapeHTML(status)}</span>`;

  function fillLandlordSelect(select, includeAll = false) {
    select.innerHTML = includeAll
      ? '<option value="">All landlords</option>'
      : '<option value="">Select landlord</option>';

    db.landlords.forEach(item => {
      const option = document.createElement('option');
      option.value = item.id;
      option.textContent = item.name;
      select.append(option);
    });
  }

  function renderStats() {
    const active = db.landlords.filter(x => x.status === 'Active');
    const propertyIds = new Set(active.flatMap(x => x.properties));

    $('#lmTotalLandlords').textContent = active.length;
    $('#lmProperties').textContent = propertyIds.size;

    $('#lmPendingApprovals').textContent =
      db.remittances.filter(x => x.status === 'Pending approval').length;

    const unpaid = db.remittances
      .filter(x => !['Paid', 'Reconciled', 'Rejected'].includes(x.status))
      .reduce((sum, x) => sum + x.net, 0);

    $('#lmUnpaid').textContent = money(unpaid);

    const total = db.remittances.reduce((s, x) => s + x.received, 0);
    const fees = db.remittances.reduce((s, x) => s + x.fee, 0);
    const maintenance = db.remittances.reduce((s, x) => s + x.maintenance, 0);
    const net = db.remittances.reduce((s, x) => s + x.net, 0);

    $('#lmCollections').textContent = money(total);
    $('#lmFees').textContent = money(fees);
    $('#lmMaintenance').textContent = money(maintenance);
    $('#lmNetPayable').textContent = money(net);
  }

  function renderDirectory() {
    const query = $('#lmSearch').value.toLowerCase();
    const status = $('#lmStatusFilter').value;

    const rows = db.landlords.filter(item => {
      const haystack = [
        item.name, item.email, item.phone,
        ...item.properties.map(propertyName)
      ].join(' ').toLowerCase();

      return haystack.includes(query) &&
        (status === 'all' || item.status === status);
    });

    $('#lmLandlordEmpty').hidden = rows.length > 0;

    $('#lmLandlordTable').innerHTML = rows.map(item => {
      const assigned = item.properties.map(id =>
        propertyName(id)
      ).join(', ') || 'Not allocated';

      const fee = item.feeType === 'percentage'
        ? `${item.feeValue}%`
        : money(item.feeValue) + ' / month';

      return `
        <tr>
          <td><strong>${escapeHTML(item.name)}</strong><small>${escapeHTML(item.id)}</small></td>
          <td>${escapeHTML(item.email)}<small>${escapeHTML(item.phone)}</small></td>
          <td>${escapeHTML(assigned)}</td>
          <td>${escapeHTML(fee)}</td>
          <td>${statusBadge(item.status)}</td>
          <td>
            <button class="lm-action-btn" data-edit-landlord="${escapeHTML(item.id)}">Edit</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderRecent() {
    const rows = [...db.remittances]
      .sort((a, b) => b.id.localeCompare(a.id))
      .slice(0, 5);

    $('#lmRecentRemittances').innerHTML = rows.map(item => `
      <tr>
        <td>${escapeHTML(landlord(item.landlord)?.name || 'Unknown')}</td>
        <td>${escapeHTML(item.period)}</td>
        <td>${money(item.net)}</td>
        <td>${statusBadge(item.status)}</td>
      </tr>
    `).join('');
  }

  function renderStatements() {
    $('#lmStatementTable').innerHTML = db.statements.map(item => `
      <tr>
        <td>${escapeHTML(item.id)}</td>
        <td>${escapeHTML(landlord(item.landlord)?.name || 'Unknown')}</td>
        <td>${escapeHTML(item.period)}</td>
        <td>${money(item.revenue)}</td>
        <td>${money(item.net)}</td>
        <td><button class="lm-action-btn" data-view-statement="${escapeHTML(item.id)}">View</button></td>
      </tr>
    `).join('');
  }

  function renderRemittances() {
    const filter = $('#lmRemittanceFilter').value;

    const rows = db.remittances.filter(item =>
      filter === 'all' || item.status === filter
    );

    $('#lmRemittanceTable').innerHTML = rows.map(item => `
      <tr>
        <td><strong>${escapeHTML(item.id)}</strong></td>
        <td>${escapeHTML(landlord(item.landlord)?.name || 'Unknown')}</td>
        <td>${escapeHTML(item.period)}</td>
        <td>${money(item.net)}</td>
        <td>${escapeHTML(item.paymentDate || '—')}</td>
        <td>${statusBadge(item.status)}</td>
        <td><button class="lm-action-btn" data-view-remittance="${escapeHTML(item.id)}">Manage</button></td>
      </tr>
    `).join('');

    renderWorkflow();
  }

  function renderWorkflow() {
    const item = db.remittances.find(x => x.id === selectedRemittance);
    const target = $('#lmWorkflowDetail');

    if (!item) {
      target.textContent = 'Select a remittance to view its workflow.';
      return;
    }

    const stages = [
      ['Revenue recorded', item.steps.revenue],
      ['Actual funds received confirmed', item.steps.received],
      ['Management fees calculated', item.steps.fee],
      ['Approved maintenance deducted', item.steps.maintenance],
      ['Contractual deductions applied', item.steps.deductions],
      ['Net payable calculated', item.steps.payable],
      ['Statement generated', item.steps.statement],
      ['Submitted for approval', !!item.maker],
      ['Payment processed', ['Paid', 'Reconciled'].includes(item.status)],
      ['Transaction reference recorded', !!item.transactionRef],
      ['Bank transaction reconciled', item.reconciled],
      ['Remittance advice issued', item.adviceIssued === true]
    ];

    target.innerHTML = `
      <strong>${escapeHTML(item.id)} · ${escapeHTML(landlord(item.landlord)?.name || '')}</strong>
      <ol>${stages.map(([label, done]) =>
        `<li>${done ? '✓' : '○'} ${label}</li>`
      ).join('')}</ol>
      <p>Transaction reference: ${escapeHTML(item.transactionRef || 'Not recorded')}</p>
    `;
  }

  function renderApprovals() {
    const rows = db.remittances.filter(x =>
      ['Pending approval', 'Approved', 'Rejected'].includes(x.status)
    );

    $('#lmApprovalTable').innerHTML = rows.map(item => `
      <tr>
        <td>${escapeHTML(item.id)}</td>
        <td>${escapeHTML(landlord(item.landlord)?.name || '')}</td>
        <td>${money(item.net)}</td>
        <td>${escapeHTML(item.maker || '—')}</td>
        <td>${statusBadge(item.status)}</td>
        <td>
          ${item.status === 'Pending approval'
            ? `<button class="lm-action-btn" data-approve="${escapeHTML(item.id)}">Review</button>`
            : escapeHTML(item.checker || '—')}
        </td>
      </tr>
    `).join('');

    $('#lmAuditLog').innerHTML = db.audit.map(item => `
      <div class="lm-audit-item">
        <strong>${escapeHTML(item.action)}</strong>
        <small>${escapeHTML(item.user)} · ${new Date(item.time).toLocaleString()}</small>
      </div>
    `).join('');
  }

  function render() {
    renderStats();
    renderDirectory();
    renderRecent();
    renderStatements();
    renderRemittances();
    renderApprovals();
  }

  function openTab(name) {
    container.querySelectorAll('.lm-tabs button').forEach(button => {
      button.classList.toggle('active', button.dataset.tab === name);
    });

    container.querySelectorAll('.lm-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === `lmPanel${name[0].toUpperCase()}${name.slice(1)}`);
    });
  }

  function openLandlordModal(item = null) {
    const form = $('#lmLandlordForm');
    form.reset();

    $('#lmLandlordModalTitle').textContent =
      item ? 'Edit landlord' : 'Add landlord';

    form.elements.id.value = item?.id || '';
    form.elements.name.value = item?.name || '';
    form.elements.email.value = item?.email || '';
    form.elements.phone.value = item?.phone || '';
    form.elements.bankName.value = item?.bankName || '';
    form.elements.bankAccount.value = item?.bankAccount || '';
    form.elements.feeType.value = item?.feeType || 'percentage';
    form.elements.feeValue.value = item?.feeValue ?? 10;
    form.elements.status.value = item?.status || 'Active';

    const select = $('#lmLandlordProperties');
    select.innerHTML = properties.map(property => `
      <option value="${property.id}">${escapeHTML(property.name)} · ${property.units} units</option>
    `).join('');

    [...select.options].forEach(option => {
      option.selected = item?.properties?.includes(option.value) || false;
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
      properties: [...$('#lmLandlordProperties').selectedOptions].map(x => x.value),
      status: data.get('status')
    };

    if (record.feeValue < 0) {
      toast('Fee value cannot be negative.');
      return;
    }

    if (old) {
      db.landlords = db.landlords.map(x => x.id === id ? record : x);
    } else {
      db.landlords.push(record);
    }

    log(`${old ? 'Updated' : 'Created'} landlord ${record.name}`);
    $('#lmLandlordModal').hidden = true;
    fillLandlordSelect($('#lmStatementLandlord'));
    fillLandlordSelect($('#lmRemitLandlord'));
    render();
    toast('Landlord saved.');
  }

  function feeFor(item, revenue) {
    const person = landlord(item.landlord);
    if (!person) return 0;

    return person.feeType === 'percentage'
      ? revenue * person.feeValue / 100
      : person.feeValue;
  }

  function calculateRemittance(data) {
    const revenue = Number(data.revenue || 0);
    const received = Number(data.received || 0);
    const maintenance = Number(data.maintenance || 0);
    const deductions = Number(data.deductions || 0);
    const tax = Number(data.tax || 0);
    const opening = Number(data.opening || 0);
    const fee = feeFor({ landlord: data.landlord }, revenue);

    const net = received - fee - maintenance - deductions - tax;
    const closing = opening + net;

    return { revenue, received, fee, maintenance, deductions, tax, opening, net, closing };
  }

  function updateCalculation() {
    const form = $('#lmRemittanceForm');
    const data = Object.fromEntries(new FormData(form));
    const totals = calculateRemittance(data);

    $('#lmCalculation').innerHTML = `
      Revenue: ${money(totals.revenue)}<br>
      Actual funds received: ${money(totals.received)}<br>
      Management fee: −${money(totals.fee)}<br>
      Approved maintenance: −${money(totals.maintenance)}<br>
      Contractual deductions: −${money(totals.deductions)}<br>
      Taxes: −${money(totals.tax)}<br>
      <strong>Landlord net payable: ${money(totals.net)}</strong><br>
      Closing balance: ${money(totals.closing)}
    `;
  }

  function openRemittanceModal() {
    const form = $('#lmRemittanceForm');
    form.reset();

    fillLandlordSelect($('#lmRemitLandlord'));
    form.elements.period.value = monthNow;
    form.elements.paymentDate.value = dateNow;

    updateCalculation();
    $('#lmRemittanceModal').hidden = false;
  }

  function saveRemittance(event) {
    event.preventDefault();

    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    const data = Object.fromEntries(new FormData(form));
    const totals = calculateRemittance(data);

    if (!landlord(data.landlord)) {
      toast('Select a valid landlord.');
      return;
    }

    if (totals.received > totals.revenue) {
      toast('Actual funds received cannot exceed recorded revenue.');
      return;
    }

    if (totals.received < 0 || totals.net < 0) {
      toast('Check received funds and deductions. Net payable cannot be negative.');
      return;
    }

    const item = {
      id: `REM-${Date.now().toString().slice(-7)}`,
      landlord: data.landlord,
      period: data.period,
      ...totals,
      paymentDate: data.paymentDate,
      status: 'Pending approval',
      maker: 'Finance Maker',
      checker: '',
      transactionRef: '',
      reconciled: false,
      adviceIssued: false,
      steps: {
        revenue: true, received: true, fee: true,
        maintenance: true, deductions: true,
        payable: true, statement: true
      }
    };

    db.remittances.unshift(item);

    log(`Submitted remittance ${item.id} for approval`);
    $('#lmRemittanceModal').hidden = true;
    selectedRemittance = item.id;
    render();
    openTab('remittances');
    toast('Remittance submitted for checker approval.');
  }

  function generateStatement() {
    const landlordId = $('#lmStatementLandlord').value;
    const period = $('#lmStatementMonth').value;

    if (!landlordId || !period) {
      toast('Select a landlord and statement month.');
      return;
    }

    const existing = db.statements.find(x =>
      x.landlord === landlordId && x.period === period
    );

    if (existing) {
      showStatement(existing.id);
      toast('Statement already exists. Showing saved statement.');
      return;
    }

    const related = db.remittances.filter(x =>
      x.landlord === landlordId && x.period === period
    );

    if (!related.length) {
      toast('No remittance records found for this landlord and month.');
      return;
    }

    const totals = related.reduce((sum, x) => {
      for (const key of [
        'revenue', 'received', 'fee', 'maintenance',
        'deductions', 'tax', 'net'
      ]) sum[key] += Number(x[key] || 0);
      return sum;
    }, {
      revenue: 0, received: 0, fee: 0,
      maintenance: 0, deductions: 0, tax: 0, net: 0
    });

    const opening = related[0].opening;
    const statement = {
      id: `ST-${Date.now().toString().slice(-7)}`,
      landlord: landlordId,
      period,
      opening,
      ...totals,
      closing: opening + totals.net,
      remittances: related.map(x => x.id),
      created: new Date().toISOString()
    };

    db.statements.unshift(statement);
    log(`Generated statement ${statement.id}`);
    render();
    showStatement(statement.id);
    toast('Monthly statement generated.');
  }

  function showStatement(id) {
    const item = db.statements.find(x => x.id === id);
    if (!item) return;

    const person = landlord(item.landlord);
    const preview = $('#lmStatementPreview');

    preview.hidden = false;
    preview.innerHTML = `
      <div class="lm-card-heading">
        <div>
          <h3>VAAL PML · Landlord statement</h3>
          <p>${escapeHTML(item.id)} · ${escapeHTML(item.period)}</p>
        </div>
        <button class="lm-btn lm-btn-secondary" id="lmPrintStatement">Print statement</button>
      </div>
      <strong>${escapeHTML(person?.name || 'Landlord')}</strong>
      <p>${escapeHTML(person?.email || '')}</p>
      <hr>
      <p>Opening balance: <strong>${money(item.opening)}</strong></p>
      <p>Rental / booking revenue: <strong>${money(item.revenue)}</strong></p>
      <p>Actual funds received: <strong>${money(item.received)}</strong></p>
      <p>Management fees: <strong>−${money(item.fee)}</strong></p>
      <p>Approved maintenance: <strong>−${money(item.maintenance)}</strong></p>
      <p>Contractual deductions: <strong>−${money(item.deductions)}</strong></p>
      <p>Applicable taxes: <strong>−${money(item.tax)}</strong></p>
      <hr>
      <p>Net payable: <strong>${money(item.net)}</strong></p>
      <h3>Closing balance: ${money(item.closing)}</h3>
      <small>Demo statement. Subject to financial review and reconciliation.</small>
    `;

    $('#lmPrintStatement').addEventListener('click', () => {
      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        toast('Allow pop-ups to print this statement.');
        return;
      }
      printWindow.document.write(`
        <html><head><title>Landlord statement</title>
        <style>body{font-family:Arial;padding:35px;line-height:1.8}
        hr{border:0;border-top:1px solid #ddd}</style></head>
        <body>${preview.innerHTML}</body></html>
      `);
      printWindow.document.close();
      printWindow.print();
    });

    preview.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function openRemittanceAction(id) {
    const item = db.remittances.find(x => x.id === id);
    if (!item) return;

    selectedRemittance = id;
    const person = landlord(item.landlord);
    const content = $('#lmActionContent');

    const button = (action, label) =>
      `<button class="lm-btn lm-btn-secondary" data-remit-action="${action}">${label}</button>`;

    let actions = '';

    if (item.status === 'Pending approval') {
      actions += button('approve', 'Approve');
      actions += button('reject', 'Reject');
    }

    if (item.status === 'Approved') {
      actions += button('schedule', 'Confirm scheduled payment');
    }

    if (item.status === 'Scheduled') {
      actions += button('pay', 'Record payment');
    }

    if (item.status === 'Paid') {
      actions += button('reconcile', 'Reconcile bank transaction');
    }

    if (item.status === 'Reconciled') {
      actions += button('advice', 'Issue remittance advice');
    }

    content.innerHTML = `
      <p><strong>${escapeHTML(person?.name || '')}</strong> · ${escapeHTML(item.id)}</p>
      <p>Period: ${escapeHTML(item.period)}</p>
      <p>Net payable: <strong>${money(item.net)}</strong></p>
      <p>Management fee: ${money(item.fee)}</p>
      <p>Maintenance: ${money(item.maintenance)}</p>
      <p>Status: ${statusBadge(item.status)}</p>
      <p>Submitted by: ${escapeHTML(item.maker || '—')}</p>
      <p>Approved by: ${escapeHTML(item.checker || '—')}</p>
      <p>Transaction reference: ${escapeHTML(item.transactionRef || '—')}</p>
      <div class="lm-modal-actions">${actions}</div>
    `;

    $('#lmActionTitle').textContent = 'Remittance details';
    $('#lmActionModal').hidden = false;
    renderWorkflow();
  }

  function performRemittanceAction(action) {
    const item = db.remittances.find(x => x.id === selectedRemittance);
    if (!item) return;

    if (action === 'approve' || action === 'reject') {
      if (item.maker === 'Finance Checker') {
        toast('Maker-checker violation. Another authorised checker is required.');
        return;
      }

      const confirmAction = window.confirm(
        action === 'approve'
          ? 'Approve this remittance as Finance Checker?'
          : 'Reject this remittance?'
      );
      if (!confirmAction) return;

      item.checker = 'Finance Checker';
      item.status = action === 'approve' ? 'Approved' : 'Rejected';
      log(`${action === 'approve' ? 'Approved' : 'Rejected'} ${item.id}`, 'Finance Checker');
    }

    if (action === 'schedule') {
      item.status = 'Scheduled';
      log(`Scheduled payment for ${item.id}`);
    }

    if (action === 'pay') {
      const ref = window.prompt('Enter payment transaction reference:');
      if (!ref || !ref.trim()) {
        toast('A transaction reference is required.');
        return;
      }

      item.transactionRef = ref.trim();
      item.status = 'Paid';
      item.paidAt = new Date().toISOString();
      log(`Payment recorded for ${item.id}`);
    }

    if (action === 'reconcile') {
      const ref = window.prompt('Confirm the bank transaction reference:');
      if (!ref || ref.trim() !== item.transactionRef) {
        toast('Reference does not match. Reconciliation not completed.');
        return;
      }

      item.reconciled = true;
      item.status = 'Reconciled';
      log(`Bank transaction reconciled for ${item.id}`, 'Finance Checker');
    }

    if (action === 'advice') {
      item.adviceIssued = true;
      log(`Remittance advice issued for ${item.id}`);
      toast('Remittance advice recorded.');
    }

    save();
    $('#lmActionModal').hidden = true;
    render();
    toast('Remittance updated.');
  }

  function exportData() {
    const payload = {
      landlords: db.landlords,
      statements: db.statements,
      remittances: db.remittances,
      audit: db.audit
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

  // Tabs
  container.querySelectorAll('.lm-tabs button').forEach(button => {
    button.addEventListener('click', () => openTab(button.dataset.tab));
  });

  container.querySelectorAll('[data-go-tab]').forEach(button => {
    button.addEventListener('click', () => openTab(button.dataset.goTab));
  });

  // Landlord directory
  $('#lmAddLandlord').addEventListener('click', () => openLandlordModal());
  $('#lmAddLandlord2').addEventListener('click', () => openLandlordModal());
  $('#lmLandlordForm').addEventListener('submit', saveLandlord);

  $('#lmLandlordTable').addEventListener('click', event => {
    const button = event.target.closest('[data-edit-landlord]');
    if (button) openLandlordModal(landlord(button.dataset.editLandlord));
  });

  $('#lmSearch').addEventListener('input', renderDirectory);
  $('#lmStatusFilter').addEventListener('change', renderDirectory);

  // Statements
  fillLandlordSelect($('#lmStatementLandlord'));
  $('#lmStatementMonth').value = monthNow;
  $('#lmGenerateStatement').addEventListener('click', generateStatement);

  $('#lmStatementTable').addEventListener('click', event => {
    const button = event.target.closest('[data-view-statement]');
    if (button) showStatement(button.dataset.viewStatement);
  });

  // Remittances
  $('#lmNewRemittance').addEventListener('click', openRemittanceModal);
  $('#lmRemittanceForm').addEventListener('submit', saveRemittance);
  $('#lmRemittanceFilter').addEventListener('change', renderRemittances);

  $('#lmRemittanceForm').addEventListener('input', updateCalculation);
  $('#lmRemitLandlord').addEventListener('change', updateCalculation);

  $('#lmRemittanceTable').addEventListener('click', event => {
    const button = event.target.closest('[data-view-remittance]');
    if (button) openRemittanceAction(button.dataset.viewRemittance);
  });

  $('#lmApprovalTable').addEventListener('click', event => {
    const button = event.target.closest('[data-approve]');
    if (button) openRemittanceAction(button.dataset.approve);
  });

  $('#lmActionContent').addEventListener('click', event => {
    const button = event.target.closest('[data-remit-action]');
    if (button) performRemittanceAction(button.dataset.remitAction);
  });

  // Currency
  $('#lmCurrency').addEventListener('change', event => {
    currency = moneyCodes[event.target.value] || 'INR';
    render();
  });

  // Export
  $('#lmExport').addEventListener('click', exportData);

  // Modal close
  container.querySelectorAll('[data-close]').forEach(button => {
    button.addEventListener('click', () => {
      $(`#${button.dataset.close}`).hidden = true;
    });
  });

  container.querySelectorAll('.lm-modal').forEach(modal => {
    modal.addEventListener('click', event => {
      if (event.target === modal) modal.hidden = true;
    });
  });

  const onKeydown = event => {
    if (event.key === 'Escape') {
      container.querySelectorAll('.lm-modal').forEach(modal => {
        modal.hidden = true;
      });
    }
  };

  document.addEventListener('keydown', onKeydown);

  // Initial setup
  fillLandlordSelect($('#lmStatementLandlord'));
  fillLandlordSelect($('#lmRemitLandlord'));
  render();

  return () => {
    document.removeEventListener('keydown', onKeydown);
    clearTimeout(toastTimer);
  };
}
