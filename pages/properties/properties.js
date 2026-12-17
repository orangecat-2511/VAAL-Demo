
import {
  DEMO_PROPERTIES,
  DEMO_UNITS,
  DEMO_LANDLORDS,
  DEMO_TENANTS,
  getPropertyUnits,
  getLandlord,
  dateISO
} from '../../js/demo-data.js';

const KEY = 'vaal.properties.v2';

const statuses = [
  'Available',
  'Occupied',
  'Reserved',
  'Under Maintenance',
  'Under Letting',
  'Short-Stay/Airbnb',
  'Owner Occupied',
  'Temporarily Unavailable'
];

const classes = ['Residential', 'Commercial', 'Mixed-use', 'Hospitality'];

const f = (key, label, type = 'text', required = false, options = []) =>
  ({ key, label, type, required, options });

const sel = (key, label, options, required = true) =>
  f(key, label, 'select', required, options);

const propertySteps = [
  ['Basic information', [
    f('name', 'Property name', 'text', true),
    f('location', 'Location / neighbourhood', 'text', true),
    f('address', 'Street address'),
    f('category', 'Property category', 'text', true),
    sel('classification', 'Classification', classes),
    f('description', 'Description', 'textarea')
  ]],
  ['Building information', [
    f('building', 'Building / tower'),
    f('floors', 'Floors', 'number', true),
    f('capacity', 'Declared unit capacity', 'number', true),
    f('unitTypes', 'Unit classifications'),
    f('year', 'Completion year', 'number'),
    f('buildingInfo', 'Building information', 'textarea')
  ]],
  ['Ownership', [
    f('ownership', 'Ownership structure'),
    f('developer', 'Developer'),
    f('developerContact', 'Developer contact'),
    f('landlord', 'Landlord / ownership entity'),
    f('landlordContact', 'Landlord contact'),
    f('owners', 'Ownership shares (one owner and percentage per line)', 'textarea')
  ]],
  ['Management agreement', [
    f('agreement', 'Agreement reference'),
    f('agreementType', 'Agreement type'),
    f('start', 'Commencement date', 'date', true),
    f('expiry', 'Expiry date', 'date', true),
    sel('feeType', 'Management fee arrangement', ['Percentage', 'Fixed KES']),
    f('fee', 'Management fee', 'number'),
    f('manager', 'Property manager'),
    f('team', 'Assigned management team / contacts', 'textarea'),
    f('terms', 'Agreement terms', 'textarea')
  ]],
  ['Finance', [
    f('budget', 'Property budget (KES)', 'number'),
    f('budgetPeriod', 'Budget period'),
    f('service', 'Service charge amount (KES)', 'number'),
    f('serviceTerms', 'Service charge arrangements', 'textarea'),
    f('financeNotes', 'Financial records / notes', 'textarea')
  ]],
  ['Documents', [
    f('documents', 'Documents, drawings, permits and certificates', 'files'),
    f('photo', 'Property photograph', 'photo')
  ]]
];

const unitSteps = [
  ['Identification', [
    f('propertyId', 'Property', 'property', true),
    f('number', 'Unit number', 'text', true),
    f('building', 'Building / tower'),
    f('floor', 'Floor', 'number'),
    f('type', 'Unit type', 'text', true)
  ]],
  ['Configuration', [
    f('size', 'Size (m²)', 'number', true),
    f('configuration', 'Configuration'),
    f('bedrooms', 'Bedrooms', 'number'),
    f('bathrooms', 'Bathrooms', 'number'),
    sel('furnished', 'Furnishing', ['Furnished', 'Unfurnished']),
    f('description', 'Description', 'textarea')
  ]],
  ['Ownership', [
    f('landlord', 'Landlord', 'text', true),
    f('landlordContact', 'Landlord contact'),
    f('share', 'Ownership percentage', 'number', true),
    f('owners', 'Other ownership details', 'textarea')
  ]],
  ['Finance', [
    f('rent', 'Rental value (KES)', 'number', true),
    sel('frequency', 'Rental frequency', ['Monthly', 'Daily', 'Weekly', 'Annual']),
    f('service', 'Service charge (KES)', 'number'),
    f('serviceTerms', 'Service charge obligations', 'textarea')
  ]],
  ['Utilities', [
    f('electricity', 'Electricity / meter'),
    f('water', 'Water / meter'),
    f('provider', 'Utility providers'),
    f('utilityTerms', 'Payment responsibility / other utilities', 'textarea')
  ]],
  ['Inventory and photographs', [
    f('inventory', 'Furniture and equipment inventory (item, quantity, condition per line)', 'textarea'),
    f('photos', 'Unit photographs', 'photos')
  ]],
  ['Availability', [
    sel('status', 'Unit status', statuses),
    f('available', 'Availability date', 'date'),
    f('notes', 'Initial inspection / maintenance notes', 'textarea')
  ]]
];

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

const id = prefix =>
  prefix + '-' + (
    globalThis.crypto?.randomUUID?.() ||
    Date.now().toString(36) + Math.random().toString(36).slice(2)
  ).slice(0, 12).toUpperCase();

const money = v =>
  'KES ' + Number(v || 0).toLocaleString('en-KE', {
    maximumFractionDigits: 2
  });

const date = () => new Date().toISOString();

const activity = (type, description) => ({
  id: id('ACT'),
  date: date(),
  type,
  description,
  by: 'VAAL Administrator'
});

const badge = s =>
  `<span class="pu-status" data-status="${esc(s)}">${esc(s)}</span>`;

const btn = (action, label, record = '', cls = '') =>
  `<button type="button" class="${cls}" data-action="${action}" data-id="${esc(record)}">${esc(label)}</button>`;

const opts = (items, value) =>
  items.map(x => {
    const [v, l] = Array.isArray(x) ? x : [x, x];
    return `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(l)}</option>`;
  }).join('');


// Maintenance requests raised through the role portals (shared storage).
function tenantRequests(unit) {
  try {
    const all = JSON.parse(localStorage.getItem('vaal.maintenance.v1') || '[]');
    return all
      .filter(m => m.propertyId === unit.propertyId && m.unit === unit.number)
      .map(m => ({
        title: `${m.id} · ${m.title}${m.escalated ? ' (escalated to Administrator)' : ''}`,
        date: String(m.createdAt || '').slice(0, 10),
        details: `${m.status} · ${m.priority} priority · ${m.description}`
      }));
  } catch {
    return [];
  }
}

/* SHARED DEMO DATA */

function seed() {
  const properties = DEMO_PROPERTIES.map(p => {
    const owner = getLandlord(p.landlordId);

    return {
      id: p.id,
      name: p.name,
      location: p.location,
      address: p.address,
      category: p.category,
      classification: p.classification,
      description: `${p.name} — VAAL managed property.`,
      building: 'Main Building',
      floors: p.floors,
      capacity: p.capacity,
      unitTypes: getPropertyUnits(p.id)
        .map(u => u.type)
        .filter((v, i, a) => a.indexOf(v) === i)
        .join(', '),

      ownership: 'Private ownership',
      developer: 'VAAL Demo Developments',
      developerContact: '',
      landlord: owner?.name || 'Unassigned',
      landlordContact: owner?.email || '',
      owners: `${owner?.name || 'Unassigned'} — 100%`,

      agreement: `AGR-${p.id}`,
      agreementType: 'Property Management Agreement',
      start: dateISO(-300),
      expiry: dateISO(430),
      feeType: owner?.feeType === 'fixed' ? 'Fixed KES' : 'Percentage',
      fee: owner?.feeValue || 10,
      manager: p.manager,
      team: 'Property operations, finance and maintenance',
      terms: 'Demo management agreement.',

      budget: 2400000,
      budgetPeriod: 'Annual',
      service: 8000,
      serviceTerms: 'Monthly service charge',
      financeNotes: '',

      status: p.status,
      documents: [],
      photo: '',
      history: [
        activity('Registered', 'Shared VAAL demo property registered')
      ]
    };
  });

  const units = DEMO_UNITS.map(u => {
    const p = DEMO_PROPERTIES.find(
      property => property.id === u.propertyId
    );

    const owner = getLandlord(p?.landlordId);

    // Determine occupancy from the shared tenant records.
    const tenant = DEMO_TENANTS.find(
      t =>
        t.propertyId === u.propertyId &&
        t.unit === u.number &&
        t.status !== 'Expired'
    );

    const status = tenant ? 'Occupied' : 'Available';

    return {
      id: u.id,
      propertyId: u.propertyId,
      number: u.number,
      building: 'Main Building',
      floor: 1,
      type: u.type,
      size: 65,
      configuration: u.type,
      bedrooms: u.type === 'Studio' ? 0 :
        u.type === 'Villa' ? 3 : 2,
      bathrooms: 1,
      furnished: 'Furnished',
      description: `${u.number} at ${p?.name || 'VAAL property'}`,

      landlord: owner?.name || 'Unassigned',
      landlordContact: owner?.email || '',
      share: 100,
      owners: owner?.name || 'Unassigned',

      rent: u.rent,
      frequency: 'Monthly',
      service: 8000,
      serviceTerms: 'Monthly service charge',

      electricity: 'Individual meter',
      water: 'Shared supply',
      provider: 'Local utility provider',
      utilityTerms: 'As per tenancy agreement',

      inventory: 'Furniture, 1, Good',
      photos: [],

      status,
      available: status === 'Available' ? dateISO(0) : '',
      notes: tenant
        ? `Current tenant: ${tenant.name} (${tenant.id})`
        : 'Available for letting.',

      inspections: [
        {
          date: dateISO(-30),
          title: 'Routine inspection',
          details: 'Demo inspection record.'
        }
      ],

      maintenance: [],
      bookings: [],
      transactions: [],

      history: [
        activity('Registered', 'Shared VAAL demo unit registered'),
        activity('Status updated', `Initial status: ${status}`)
      ]
    };
  });

  return { properties, units };
}

// Shared with the role portals.
export { seed as seedPortfolio };

export function init(container, ctx) {
  const root = container.querySelector('.pu-workspace');
  const main = root.querySelector('[data-main]');
  const dialog = root.querySelector('[data-dialog]');
  const toast = root.querySelector('.pu-toast');

  let db;

  try {
    db = JSON.parse(localStorage.getItem(KEY)) || seed();

    if (
      !Array.isArray(db.properties) ||
      !Array.isArray(db.units)
    ) {
      db = seed();
    }
  } catch {
    db = seed();
  }

  // Make existing property and unit records available to Finance.
try {
  if (!localStorage.getItem(KEY)) {
    localStorage.setItem(KEY, JSON.stringify(db));
  }
} catch {}

  let tab = 'property',
    detail = null,
    section = 'Overview',
    query = '',
    filter = '',
    propFilter = '',
    sort = 'name',
    page = 1,
    grid = false,
    wizard = null,
    timer;

  const property = u =>
    db.properties.find(p => p.id === u.propertyId);

  const units = p =>
    db.units.filter(u => u.propertyId === p.id);

  const occupied = u =>
    ['Occupied', 'Owner Occupied'].includes(u.status);

  const rate = us =>
    us.length
      ? Math.round(us.filter(occupied).length / us.length * 100)
      : 0;

  const notify = t => {
    toast.textContent = t;
    toast.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => toast.hidden = true, 3500);
  };

  function save(next) {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      db = next;
      return true;
    } catch {
      notify('Unable to save: browser storage may be full.');
      return false;
    }
  }

  function update(kind, record) {
    const next = structuredClone(db);
    const list = kind === 'property' ? next.properties : next.units;
    const i = list.findIndex(x => x.id === record.id);

    if (i < 0) list.push(record);
    else list[i] = record;

    return save(next);
  }

  function stats() {
    const ps = db.properties.filter(p => p.status !== 'Archived');
    const us = db.units.filter(u => ps.some(p => p.id === u.propertyId));

    const now = new Date();
    const soon = new Date(now.getTime() + 90 * 86400000);

    root.querySelector('[data-stats]').innerHTML = [
      ['Active properties', ps.length],
      ['Registered units', us.length],
      ['Occupied units', us.filter(occupied).length],
      ['Available units', us.filter(u => u.status === 'Available').length],
      ['Occupancy rate', rate(us) + '%'],
      ['Under maintenance', us.filter(u => u.status === 'Under Maintenance').length],
      [
        'Agreements expiring ≤90 days',
        ps.filter(p =>
          p.expiry &&
          new Date(p.expiry) >= now &&
          new Date(p.expiry) <= soon
        ).length
      ]
    ].map(([l, v]) =>
      `<div class="pu-stat"><small>${esc(l)}</small><strong>${v}</strong></div>`
    ).join('');
  }

  function records() {
    let list = tab === 'property' ? db.properties : db.units;

    return list
      .filter(r => {
        const hay = tab === 'property'
          ? [r.name, r.id, r.location, r.category, r.manager]
          : [r.number, r.id, property(r)?.name, r.type, r.landlord];

        return (
          hay.join(' ').toLowerCase().includes(query.toLowerCase()) &&
          (!filter || (
            tab === 'property'
              ? (r.classification === filter || r.status === filter)
              : r.status === filter
          )) &&
          (!propFilter || tab === 'property' || r.propertyId === propFilter)
        );
      })
      .sort((a, b) =>
        sort === 'rent'
          ? Number(b.rent || 0) - Number(a.rent || 0)
          : sort === 'status'
            ? a.status.localeCompare(b.status)
            : String(a.name || a.number).localeCompare(String(b.name || b.number))
      );
  }

  function table(list, kind) {
    if (!list.length) {
      return '<div class="pu-empty">No matching records. Add a record or adjust your filters.</div>';
    }

    const p = kind === 'property';

    const headers = p
      ? ['Property', 'Classification', 'Floors', 'Units / capacity', 'Occupancy', 'Manager', 'Agreement expiry', 'Status', 'Actions']
      : ['Unit / Property', 'Type / Floor', 'Size', 'Beds / Baths', 'Furnishing', 'Landlord', 'Rent', 'Status', 'Actions'];

    return `
      <div class="pu-scroll">
        <table>
          <thead>
            <tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${list.map(r => `
              <tr>
                ${(p
                  ? [
                    `${btn('view-property', r.name, r.id, 'pu-link')}<small>${esc(r.id)} · ${esc(r.location)}</small>`,
                    esc(r.classification),
                    esc(r.floors),
                    `${units(r).length} / ${esc(r.capacity)}`,
                    rate(units(r)) + '%',
                    esc(r.manager),
                    esc(r.expiry),
                    badge(r.status),
                    btn('edit-property', 'Edit', r.id)
                  ]
                  : [
                    `${btn('view-unit', r.number, r.id, 'pu-link')}<small>${esc(property(r)?.name)} · ${esc(r.id)}</small>`,
                    `${esc(r.type)}<small>Floor ${esc(r.floor)}</small>`,
                    esc(r.size) + ' m²',
                    `${esc(r.bedrooms || 0)} / ${esc(r.bathrooms || 0)}`,
                    esc(r.furnished),
                    esc(r.landlord),
                    money(r.rent),
                    badge(r.status),
                    btn('status', 'Status', r.id) + ' ' + btn('edit-unit', 'Edit', r.id)
                  ]
                ).map(c => `<td>${c}</td>`).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function photo(src) {
    return typeof src === 'string' &&
      /^data:image\/(png|jpeg|webp|gif);base64,/.test(src)
      ? `<img class="pu-photo" src="${esc(src)}" alt="Property or unit photograph">`
      : '';
  }

  function listView() {
    const list = records();
    const pages = Math.max(1, Math.ceil(list.length / 8));

    page = Math.min(page, pages);

    const slice = list.slice((page - 1) * 8, page * 8);

    main.innerHTML = `
      <div class="pu-tabs" role="tablist">
        ${['property', 'unit'].map(t => `
          <button role="tab" aria-selected="${tab === t}" data-action="tab" data-id="${t}">
            ${t === 'property' ? 'Properties' : 'All Units'}
            (${t === 'property' ? db.properties.length : db.units.length})
          </button>
        `).join('')}
      </div>

      <div class="pu-filters">
        <input
          type="search"
          data-filter="query"
          aria-label="Search records"
          placeholder="Search ${tab === 'property' ? 'properties' : 'units'}…"
          value="${esc(query)}"
        >

        <select data-filter="filter" aria-label="Filter classification or status">
          ${opts([
            ['', 'All classifications / statuses'],
            ...(tab === 'property' ? [...classes, 'Active', 'Archived'] : statuses)
          ], filter)}
        </select>

        ${tab === 'unit' ? `
          <select data-filter="property" aria-label="Filter property">
            ${opts([
              ['', 'All properties'],
              ...db.properties.map(p => [p.id, p.name])
            ], propFilter)}
          </select>
        ` : ''}

        <select data-filter="sort" aria-label="Sort">
          ${opts([
            ['name', 'Name / number'],
            ['status', 'Status'],
            ...(tab === 'unit' ? [['rent', 'Highest rent']] : [])
          ], sort)}
        </select>

        ${btn('grid', grid ? 'Table view' : 'Card view')}
      </div>

      <div data-results>
        ${grid ? `
          <div class="pu-grid">
            ${slice.map(r => `
              <article class="pu-card">
                ${photo(tab === 'property' ? r.photo : r.photos?.[0])}
                <h3>${esc(r.name || r.number)}</h3>
                <p>${esc(r.location || property(r)?.name)}</p>
                <p>${esc(r.classification || r.type)} · ${tab === 'property' ? units(r).length + ' units' : money(r.rent)}</p>
                ${badge(r.status)}
                <p>
                  ${btn('view-' + tab, 'View details', r.id)}
                  ${btn('edit-' + tab, 'Edit', r.id)}
                </p>
              </article>
            `).join('') || '<p>No matching records.</p>'}
          </div>
        ` : table(slice, tab)}
      </div>

      <div class="pu-footer">
        <span>${list.length} records · Page ${page} of ${pages}</span>
        <div>
          <button data-action="prev" ${page === 1 ? 'disabled' : ''}>Previous</button>
          <button data-action="next" ${page === pages ? 'disabled' : ''}>Next</button>
        </div>
      </div>
    `;
  }

  const fieldsCard = (title, fields, r) => `
    <article class="pu-card">
      <h3>${esc(title)}</h3>
      <dl>
        ${fields
          .filter(x => !['files', 'photo', 'photos'].includes(x.type))
          .map(x => `
            <div>
              <dt>${esc(x.label)}</dt>
              <dd>${esc(r[x.key] || r[x.key] === 0 ? r[x.key] : 'Not recorded')}</dd>
            </div>
          `).join('')}
      </dl>
    </article>
  `;

  const timeline = r => `
    <div class="pu-timeline">
      ${(r.history || []).slice().reverse().map(a => `
        <article>
          <strong>${esc(a.type)}</strong>
          <p>${esc(a.description)}</p>
          <small>${esc(new Date(a.date).toLocaleString())} · ${esc(a.by)}</small>
        </article>
      `).join('') || 'No history recorded.'}
    </div>
  `;

  function detailView() {
    const p = detail.kind === 'property';
    const r = (p ? db.properties : db.units).find(x => x.id === detail.id);

    if (!r) {
      detail = null;
      return listView();
    }

    const tabs = p
      ? ['Overview', 'Units', 'Ownership', 'Agreements', 'Finance', 'Documents', 'Team', 'Activity History']
      : ['Overview', 'Ownership', 'Finance', 'Utilities', 'Inventory', 'Photographs', 'Inspections', 'Maintenance', 'Rental & Bookings', 'Lifecycle History'];

    let content = '';

    const cards = steps => `
      <div class="pu-grid">
        ${steps.map(i =>
          fieldsCard(
            (p ? propertySteps : unitSteps)[i][0],
            (p ? propertySteps : unitSteps)[i][1],
            r
          )
        ).join('')}
      </div>
    `;

    if (section === 'Overview') {
      content = cards([0, 1]) + (
        p
          ? `<p>Registered units: ${units(r).length} · Occupancy: ${rate(units(r))}%</p>`
          : `<p>Property: ${esc(property(r)?.name)} · ${badge(r.status)}</p>`
      );
    } else if (section === 'Units') {
      content = btn('add-unit', '+ Add Unit', r.id, 'pu-primary') + table(units(r), 'unit');
    } else if (section === 'Ownership') {
      content = cards([2]);
    } else if (section === 'Agreements' || section === 'Team') {
      content = cards([3]);
    } else if (section === 'Finance') {
      content = cards([p ? 4 : 3]) + recordList(r, 'transactions');
    } else if (section === 'Documents') {
      content = `
        <div class="pu-card">
          <h3>Document register</h3>
          ${(r.documents || []).map(d =>
            `<p>${esc(d.name)} · ${esc(d.type || 'Document')} · ${esc(d.date || '')}</p>`
          ).join('') || '<p>No documents recorded.</p>'}
          <p>Metadata only; files are not uploaded to a server.</p>
          ${btn('edit-property', 'Manage documents', r.id)}
        </div>
      `;
    } else if (section === 'Utilities') {
      content = cards([4]);
    } else if (section === 'Inventory') {
      content = cards([5]);
    } else if (section === 'Photographs') {
      content = `
        <div class="pu-grid">
          ${(r.photos || []).map(photo).join('') || '<p>No photographs.</p>'}
        </div>
        ${btn('edit-unit', 'Manage photographs', r.id)}
      `;
    } else if (section === 'Inspections') {
      content = recordList(r, 'inspections');
    } else if (section === 'Maintenance') {
      content = recordList(r, 'maintenance');
    } else if (section === 'Rental & Bookings') {
      content = recordList(r, 'bookings');
    } else {
      content = timeline(r);
    }

    main.innerHTML = `
      ${btn('back', '← Back to portfolio')}

      <div class="pu-detail-head">
        <div>
          <small>${esc(r.id)}</small>
          <h3>${esc(r.name || r.number)}</h3>
          <p>${esc(r.location || property(r)?.name)} · ${badge(r.status)}</p>
        </div>

        <div class="pu-actions">
          ${btn('edit-' + detail.kind, 'Edit ' + detail.kind, r.id, 'pu-primary')}
          ${p
            ? btn('archive', r.status === 'Archived' ? 'Restore' : 'Archive', r.id)
            : btn('status', 'Change status', r.id)}
        </div>
      </div>

      <div class="pu-tabs" role="tablist">
        ${tabs.map(t => `
          <button role="tab" aria-selected="${section === t}" data-action="section" data-id="${esc(t)}">
            ${esc(t)}
          </button>
        `).join('')}
      </div>

      ${content}
    `;
  }

  function recordList(r, key) {
    return `
      <div class="pu-card">
        <h3>${esc(key[0].toUpperCase() + key.slice(1))}</h3>

        ${[...(r[key] || []), ...(key === 'maintenance' ? tenantRequests(r) : [])].map(a => `
          <article>
            <strong>${esc(a.title)}</strong>
            <p>${esc(a.date)} · ${esc(a.details)}</p>
          </article>
        `).join('') || '<p>No records yet.</p>'}

        ${btn('record', '+ Add record', key)}
      </div>
    `;
  }

  function render() {
    stats();
    detail ? detailView() : listView();
  }

  function field(x, r) {
    let v = r[x.key] ?? '';
    let control;

    const attrs = `name="${x.key}" ${x.required ? 'required' : ''}`;

    if (x.type === 'select' || x.type === 'property') {
      const choices = x.type === 'property'
        ? db.properties
          .filter(p => p.status !== 'Archived' || p.id === v)
          .map(p => [p.id, p.name])
        : x.options;

      control = `<select ${attrs}>${opts([['', 'Select…'], ...choices], v)}</select>`;
    } else if (x.type === 'textarea') {
      control = `<textarea ${attrs}>${esc(v)}</textarea>`;
    } else if (['files', 'photo', 'photos'].includes(x.type)) {
      control = `
        <input ${attrs} type="file"
          ${x.type === 'files'
            ? 'multiple'
            : `accept="image/png,image/jpeg,image/webp,image/gif" ${x.type === 'photos' ? 'multiple' : ''}`}
        >

        ${x.type === 'files'
          ? `<small>${(v || []).length || 0} existing documents; new selections append.</small>`
          : `
            <div class="pu-grid">
              ${(Array.isArray(v) ? v : [v]).map(photo).join('')}
            </div>
            <small>New selection replaces current photographs.</small>
          `
        }

        ${v && v.length
          ? `<button type="button" data-action="clear-file" data-id="${x.key}">Clear existing</button>`
          : ''}
      `;
    } else {
      control = `
        <input ${attrs} type="${x.type}" value="${esc(v)}"
          ${x.type === 'number' ? 'min="0" step="any"' : ''}
        >
      `;
    }

    return `
      <label class="pu-field ${['textarea', 'files', 'photos', 'photo'].includes(x.type) ? 'pu-wide' : ''}">
        ${esc(x.label)}${x.required ? ' *' : ''}
        ${control}
      </label>
    `;
  }

  function showWizard(kind, existing, propertyId) {
    wizard = {
      kind,
      step: 0,
      editing: !!existing,
      draft: existing
        ? structuredClone(existing)
        : {
            id: id(kind === 'property' ? 'PROP' : 'UNIT'),
            status: kind === 'property' ? 'Active' : 'Available',
            propertyId: propertyId || '',
            history: []
          }
    };

    wizardDraw();
    dialog.showModal();
  }

  function wizardDraw() {
    const w = wizard;
    const steps = w.kind === 'property' ? propertySteps : unitSteps;
    const [title, fields] = steps[w.step];

    dialog.innerHTML = `
      <form data-form="wizard">
        <header>
          <div>
            <small>STEP ${w.step + 1} OF ${steps.length}</small>
            <h3>${w.editing ? 'Edit' : 'Register'} ${w.kind} · ${title}</h3>
          </div>
          ${btn('close', '×')}
        </header>

        <div class="pu-progress">
          <span style="width:${(w.step + 1) / steps.length * 100}%"></span>
        </div>

        <div class="pu-form-body">
          ${fields.map(x => field(x, w.draft)).join('')}
        </div>

        <p class="pu-error" role="alert"></p>

        <footer>
          ${btn('close', 'Cancel')}
          <div>
            ${w.step ? btn('wizard-prev', 'Previous') : ''}
            <button class="pu-primary" type="submit">
              ${w.step === steps.length - 1 ? 'Save ' + w.kind : 'Next →'}
            </button>
          </div>
        </footer>
      </form>
    `;
  }

  const readImage = file => new Promise((resolve, reject) => {
    if (
      file.size > 750000 ||
      !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)
    ) {
      return reject(new Error('Choose PNG, JPEG, WebP or GIF images below 750 KB.'));
    }

    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  async function capture(form) {
    const w = wizard;
    const fields = (w.kind === 'property' ? propertySteps : unitSteps)[w.step][1];

    for (const x of fields) {
      const el = form.elements[x.key];

      if (x.type === 'files') {
        if (el.files.length) {
          w.draft[x.key] = [
            ...(w.draft[x.key] || []),
            ...Array.from(el.files, d => ({
              name: d.name,
              type: d.type,
              date: date().slice(0, 10)
            }))
          ];
        }
      } else if (['photo', 'photos'].includes(x.type)) {
        if (el.files.length) {
          const images = await Promise.all(
            Array.from(el.files, readImage)
          );

          w.draft[x.key] = x.type === 'photo' ? images[0] : images;
        }
      } else {
        w.draft[x.key] = el.value.trim();
      }
    }
  }

  function validate(w) {
    const r = w.draft;

    if (w.kind === 'property') {
      if (r.start && r.expiry && r.expiry <= r.start) {
        return 'Agreement expiry must be later than commencement.';
      }

      if (
        r.capacity !== undefined &&
        (!Number.isInteger(+r.capacity) || +r.capacity < units(r).length || +r.capacity < 1)
      ) {
        return 'Capacity must be a positive integer and at least the registered unit count.';
      }

      if (
        r.floors !== undefined &&
        (!Number.isInteger(+r.floors) || +r.floors < 1)
      ) {
        return 'Floors must be a positive integer.';
      }

      if (r.feeType === 'Percentage' && +r.fee > 100) {
        return 'Percentage fee cannot exceed 100.';
      }
    } else {
      const p = property(r);

      if (!p) return 'Select a registered property.';
      if (p.status === 'Archived' && !w.editing) {
        return 'Cannot register a unit under an archived property.';
      }

      if (db.units.some(u =>
        u.id !== r.id &&
        u.propertyId === r.propertyId &&
        u.number.toLowerCase() === String(r.number).toLowerCase()
      )) {
        return 'Unit number already exists in this property.';
      }

      if (units(p).filter(u => u.id !== r.id).length >= Number(p.capacity)) {
        return 'Property unit capacity has been reached.';
      }

      if (r.share !== undefined && (+r.share <= 0 || +r.share > 100)) {
        return 'Ownership percentage must be greater than zero and at most 100.';
      }

      if (r.size !== undefined && +r.size <= 0) {
        return 'Unit size must be positive.';
      }
    }

    return '';
  }

  function modal(title, fields, kind, record) {
    dialog.innerHTML = `
      <form data-form="${kind}" data-id="${esc(record)}">
        <header>
          <h3>${title}</h3>
          ${btn('close', '×')}
        </header>

        <div class="pu-form-body">
          ${fields.map(x => field(x, {})).join('')}
        </div>

        <p class="pu-error" role="alert"></p>

        <footer>
          ${btn('close', 'Cancel')}
          <button class="pu-primary" type="submit">Save</button>
        </footer>
      </form>
    `;

    dialog.showModal();
  }

  function exportCSV() {
    const list = records();

    const keys = tab === 'property'
      ? ['id', 'name', 'location', 'classification', 'capacity', 'manager', 'expiry', 'status']
      : ['id', 'propertyId', 'number', 'type', 'size', 'landlord', 'rent', 'status'];

    const quote = v =>
      '"' + String(v ?? '')
        .replace(/^[=+\-@\t\r]/, "'$&")
        .replace(/"/g, '""') + '"';

    const csv = [
      keys.join(','),
      ...list.map(r => keys.map(k => quote(r[k])).join(','))
    ].join('\r\n');

    const url = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv;charset=utf-8' })
    );

    const a = document.createElement('a');
    a.href = url;
    a.download = tab + '-records.csv';
    a.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function submit(e) {
    const form = e.target;

    if (!form.dataset.form) return;

    e.preventDefault();

    const err = form.querySelector('.pu-error');

    try {
      if (form.dataset.form === 'wizard') {
        await capture(form);

        const w = wizard;
        const msg = validate(w);

        if (msg) {
          err.textContent = msg;
          return;
        }

        const steps = w.kind === 'property' ? propertySteps : unitSteps;

        if (w.step < steps.length - 1) {
          w.step++;
          wizardDraw();
          return;
        }

        const old = (w.kind === 'property' ? db.properties : db.units)
          .find(x => x.id === w.draft.id);

        const changes = old
          ? Object.keys(w.draft)
              .filter(k => k !== 'history' && JSON.stringify(old[k]) !== JSON.stringify(w.draft[k]))
              .map(k =>
                `${k}: ${['photo', 'photos', 'documents'].includes(k)
                  ? 'updated'
                  : String(old[k] ?? '—') + ' → ' + String(w.draft[k] ?? '—')}`
              )
              .join('\n')
          : 'New record created';

        w.draft.history = [
          ...(w.draft.history || []),
          activity(old ? 'Updated' : 'Registered', changes || 'Record saved')
        ];

        if (update(w.kind, w.draft)) {
          dialog.close();
          wizard = null;
          render();
          notify('Record saved successfully.');
        }
      } else {
        const values = Object.fromEntries(new FormData(form));

        if (form.dataset.form === 'status') {
          const u = structuredClone(
            db.units.find(x => x.id === form.dataset.id)
          );

          u.history.push(activity(
            'Status changed',
            `${u.status} → ${values.status}\nEffective: ${values.effective}\nReason: ${values.reason}\n${values.notes}`
          ));

          u.status = values.status;

          if (!update('unit', u)) return;
        } else {
          const r = structuredClone(
            (detail.kind === 'property' ? db.properties : db.units)
              .find(x => x.id === detail.id)
          );

          const key = form.dataset.id;

          r[key] = [...(r[key] || []), values];

          r.history.push(activity(
            'Record added',
            `${key}: ${values.title}\n${values.details}`
          ));

          if (!update(detail.kind, r)) return;
        }

        dialog.close();
        render();
        notify('Record saved.');
      }
    } catch (ex) {
      err.textContent = ex.message || 'Unable to save record.';
    }
  }

  function click(e) {
    const b = e.target.closest('[data-action]');
    if (!b) return;

    const a = b.dataset.action;
    const i = b.dataset.id;

    if (a === 'tab') {
      tab = i;
      query = filter = propFilter = '';
      sort = 'name';
      page = 1;
      detail = null;
      render();
    } else if (a === 'grid') {
      grid = !grid;
      render();
    } else if (a === 'prev' || a === 'next') {
      page += a === 'prev' ? -1 : 1;
      render();
    } else if (a === 'back') {
      detail = null;
      render();
    } else if (a === 'section') {
      section = i;
      render();
    } else if (a.startsWith('view-')) {
      detail = { kind: a.slice(5), id: i };
      section = 'Overview';
      render();
    } else if (a === 'add-property') {
      showWizard('property');
    } else if (a === 'add-unit') {
      if (!db.properties.some(p => p.status === 'Active')) {
        return notify('Register an active property first.');
      }
      showWizard('unit', null, i);
    } else if (a.startsWith('edit-')) {
      const kind = a.slice(5);

      showWizard(
        kind,
        (kind === 'property' ? db.properties : db.units)
          .find(r => r.id === i)
      );
    } else if (a === 'close') {
      dialog.close();
      wizard = null;
    } else if (a === 'wizard-prev') {
      const form = dialog.querySelector('form');

      capture(form).then(() => {
        if (wizard) {
          wizard.step--;
          wizardDraw();
        }
      }).catch(ex => {
        form.querySelector('.pu-error').textContent = ex.message;
      });
    } else if (a === 'clear-file') {
      wizard.draft[i] = i === 'photo' ? '' : [];

      const form = dialog.querySelector('form');

      capture(form).then(wizardDraw).catch(ex => {
        form.querySelector('.pu-error').textContent = ex.message;
      });
    } else if (a === 'archive') {
      const p = structuredClone(
        db.properties.find(r => r.id === i)
      );

      const status = p.status === 'Archived' ? 'Active' : 'Archived';

      if (confirm(`${status === 'Archived' ? 'Archive' : 'Restore'} ${p.name}? Unit records will be retained.`)) {
        p.status = status;
        p.history.push(activity('Property status changed', status));

        if (update('property', p)) {
          render();
          notify('Property updated.');
        }
      }
    } else if (a === 'status') {
      modal(
        'Change unit status — ' + db.units.find(u => u.id === i).status,
        [
          sel('status', 'New status', statuses),
          f('effective', 'Effective date', 'date', true),
          f('reason', 'Reason', 'text', true),
          f('notes', 'Notes', 'textarea')
        ],
        'status',
        i
      );
    } else if (a === 'record') {
      modal(
        'Add ' + i + ' record',
        [
          f('title', 'Reference / title', 'text', true),
          f('date', 'Record date', 'date', true),
          f('details', 'Details, amounts, personnel and status', 'textarea', true)
        ],
        'record',
        i
      );
    } else if (a === 'export') {
      exportCSV();
    }
  }

  function change(e) {
    const k = e.target.dataset.filter;
    if (!k) return;

    if (k === 'query') query = e.target.value;
    else if (k === 'filter') filter = e.target.value;
    else if (k === 'property') propFilter = e.target.value;
    else sort = e.target.value;

    page = 1;
    render();

    if (k === 'query') {
      const input = main.querySelector('[data-filter="query"]');
      input.focus();
      input.setSelectionRange(query.length, query.length);
    }
  }

  root.addEventListener('click', click);
  root.addEventListener('submit', submit);
  root.addEventListener('input', change);

  render();

  return () => {
    clearTimeout(timer);
    root.removeEventListener('click', click);
    root.removeEventListener('submit', submit);
    root.removeEventListener('input', change);

    if (dialog.open) dialog.close();
  };
}
