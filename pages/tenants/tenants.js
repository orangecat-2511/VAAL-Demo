import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString
} from "https://esm.sh/libphonenumber-js@1.13.18/max";

/* =========================================
   VAAL PML — TENANTS MODULE
   Vanilla JavaScript
========================================= */

import {
  DEMO_TENANTS,
  getProperty,
  getLandlord
} from '../../js/demo-data.js';

const seedTenants = DEMO_TENANTS.map(tenant => {
  const property = getProperty(tenant.propertyId);
  const landlord = getLandlord(tenant.landlordId);

  return {
    id: tenant.id,
    name: tenant.name,
    email: tenant.email,
    phone: tenant.phone,

    property: property?.name || 'Unassigned property',
    propertyId: tenant.propertyId,
    unit: tenant.unit,

    landlord: landlord?.name || 'Unassigned landlord',
    landlordId: tenant.landlordId,

    start: tenant.start,
    end: tenant.end,

    rent: tenant.rent,
    deposit: tenant.deposit,
    balance: tenant.balance,

    status: tenant.status === 'Expired'
      ? 'Ended'
      : tenant.status,

    kyc: tenant.kyc,

    docs: [
      ['National ID', tenant.kyc === 'Verified' ? 'Verified' : 'Pending review'],
      ['Tenancy agreement', 'On file'],
      ['Move-in inspection', 'On file']
    ],

    activity: [
      ['Tenant record loaded', 'VAAL demonstration data'],
      ['Property allocation confirmed', property?.name || 'Pending']
    ]
  };
});

// Shared with the role portals.
export { seedTenants };

/* =========================================
   FORMATTING HELPERS
========================================= */

// "KES 85,000", consistent with the Properties module
// (en-KE would otherwise render the currency as "Ksh").
const money = value =>
  "KES " + Number(value || 0).toLocaleString("en-KE", {
    maximumFractionDigits: 0
  });

const date = value =>
  value
    ? new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric"
      })
    : "—";

const initials = name =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0])
    .join("")
    .toUpperCase();

const esc = value =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));

const statusClass = status => ({
  Active: "active",
  Expiring: "expiring",
  Pending: "pending",
  Ended: "ended"
}[status] || "ended");


/* =========================================
   MODULE INITIALISATION
========================================= */


export function init(container, ctx) {

  // Resolve the complete Tenants module root.
  // The profile drawer, create modal and toast are
  // siblings of .tenants-page in the supplied HTML.
  const moduleRoot =
    container.matches?.('[data-module="tenants"]')
      ? container
      : container.closest?.('[data-module="tenants"]')
        || container.querySelector?.('[data-module="tenants"]')
        || container;

  // All selectors now search the complete module.
  const $ = selector => moduleRoot.querySelector(selector);
    // Populate the international phone country selector.
  const phoneCountry = $("#tenant-phone-country");

  const countryNames = new Intl.DisplayNames(["en"], {
    type: "region"
  });

  const countries = getCountries()
    .map(code => ({
      code,
      name: countryNames.of(code),
      callingCode: getCountryCallingCode(code)
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

    phoneCountry.innerHTML = countries
    .map(country => `
      <option
        value="${country.code}"
        ${country.code === "KE" ? "selected" : ""}
      >
        ${country.name} (+${country.callingCode})
      </option>
    `)
    .join("");

  phoneCountry.value = "KE";


  /* =========================================
     STATE AND DOM REFERENCES
  ========================================= */

  // The seed array is module-level, so tenants created in this
  // session survive navigating to another page and back.
  // A browser refresh restores the original demonstration data.
  const TENANT_KEY = 'vaal.tenants.v2';

let tenants = seedTenants;

try {
  const saved = JSON.parse(
    localStorage.getItem(TENANT_KEY)
  );

  if (Array.isArray(saved)) {
    tenants = saved;
  }

  localStorage.setItem(
    TENANT_KEY,
    JSON.stringify(tenants)
  );

} catch {}

  /* =========================================
     FINANCE SYNCHRONIZATION
  ========================================= */

  const FINANCE_KEY = "vaal.finance.demo.v2";

  const normalize = value =>
    String(value ?? "").trim().toLowerCase();

  const getToday = () => {
    const d = new Date();

    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0")
    ].join("-");
  };

  const getFinanceInvoices = () => {

    try {

      const finance = JSON.parse(
        localStorage.getItem(FINANCE_KEY)
      );

      return Array.isArray(finance?.invoices)
        ? finance.invoices
        : null;

    } catch {

      return null;

    }
  };

  const getTenantInvoices = (tenant, invoices) => {

    return invoices.filter(invoice => {

      if (
        ["cancelled", "void", "rejected"].includes(
          normalize(invoice.status)
        )
      ) {
        return false;
      }

      // Use the tenant ID whenever available.
      if (invoice.tenantId) {

        return normalize(invoice.tenantId) ===
          normalize(tenant.id);

      }

      // Match older demonstration invoices.
      const sameProperty = invoice.propertyId
        ? invoice.propertyId === tenant.propertyId
        : normalize(invoice.property) ===
          normalize(tenant.property);

      return sameProperty &&

        normalize(invoice.unit) ===
          normalize(tenant.unit) &&

        normalize(invoice.party) ===
          normalize(tenant.name);

    });
  };

  const invoiceReceived = invoice => {

    return (invoice.payments || []).reduce(
      (total, payment) =>
        total + Number(payment.amount || 0),
      0
    );
  };

  const invoiceBalance = invoice => {

    return Math.max(
      0,
      Math.round(
        (
          Number(invoice.amount || 0) -
          invoiceReceived(invoice)
        ) * 100
      ) / 100
    );
  };

  const syncTenantFinance = () => {

    const invoices = getFinanceInvoices();

    tenants = tenants.map(tenant => {

      // Preserve the sample balance if Finance
      // has not yet been initialized.
      if (invoices === null) {

        return {
          ...tenant,
          overdueBalance: 0,
          financeInvoices: []
        };

      }

      const records = getTenantInvoices(
        tenant,
        invoices
      );

      const totalBilled = records.reduce(
        (sum, invoice) =>
          sum + Number(invoice.amount || 0),
        0
      );

      const totalReceived = records.reduce(
        (sum, invoice) =>
          sum + invoiceReceived(invoice),
        0
      );

      const balance = records.reduce(
        (sum, invoice) =>
          sum + invoiceBalance(invoice),
        0
      );

      const overdueBalance = records
        .filter(invoice =>
          invoice.due &&
          invoice.due < getToday()
        )
        .reduce(
          (sum, invoice) =>
            sum + invoiceBalance(invoice),
          0
        );

      return {

        ...tenant,

        balance,

        totalBilled,

        totalReceived,

        overdueBalance,

        financeInvoices: records

      };

    });
  };

  syncTenantFinance();

  const search = $("#tenant-search");
  const propertyFilter = $("#tenant-property-filter");
  const rows = $("#tenant-rows");
  const empty = $("#tenant-empty");
  const toast = $("#tenant-toast");
  const profileOverlay = $("#tenant-profile-overlay");
  const modalOverlay = $("#tenant-modal-overlay");

  let activeTab = "all";
  let toastTimer = null;
  let lastFocus = null;


  /* =========================================
     TENANT STATISTICS
  ========================================= */

  const isArrears = tenant =>
  Number(tenant.overdueBalance || 0) > 0;

  
const renderStats = () => {

  const countStatus = status =>
    tenants.filter(t => t.status === status).length;

  const countArrears =
    tenants.filter(isArrears).length;

  $("#tenant-total").textContent =
    String(tenants.length).padStart(2, "0");

  $("#tenant-active").textContent =
    String(countStatus("Active")).padStart(2, "0");

  $("#tenant-expiring").textContent =
    String(countStatus("Expiring")).padStart(2, "0");

  $("#tenant-arrears").textContent =
    String(countArrears).padStart(2, "0");

  $("#tab-all").textContent = tenants.length;
  $("#tab-active").textContent = countStatus("Active");
  $("#tab-expiring").textContent = countStatus("Expiring");
  $("#tab-pending").textContent = countStatus("Pending");
  $("#tab-ended").textContent = countStatus("Ended");
  $("#tab-arrears").textContent = countArrears;

  $("#tenant-arrears-total").textContent =
  money(
    tenants.reduce(
      (sum, t) =>
        sum + Number(t.overdueBalance || 0),
      0
    )
  );
};


  /* =========================================
     SEARCH AND FILTERING
  ========================================= */

  const filtered = () => {

    const term = search.value.trim().toLowerCase();

    return tenants.filter(t => {

      const haystack = [
        t.id,
        t.name,
        t.email,
        t.phone,
        t.property,
        t.unit
      ].join(" ").toLowerCase();

      const matchesSearch =
        !term || haystack.includes(term);

      const matchesProperty =
        propertyFilter.value === "all" ||
        t.property === propertyFilter.value;

      const matchesTab =
      activeTab === "all" ||
      (
        activeTab === "arrears"
          ? isArrears(t)
          : t.status === activeTab
      );

    return (
      matchesSearch &&
      matchesProperty &&
      matchesTab
    );
    });
  };


  /* =========================================
     TENANT DIRECTORY
  ========================================= */

  const renderRows = () => {

    const list = filtered();

    rows.innerHTML = list.map(t => `
      <tr>

        <td>
          <div class="tenant-person">

            <span class="tenant-avatar">
              ${esc(initials(t.name))}
            </span>

            <span>
              <strong>${esc(t.name)}</strong>
              <small>${esc(t.id)} · ${esc(t.email)}</small>
            </span>

          </div>
        </td>

        <td>
          <div class="tenant-unit">
            <strong>${esc(t.property)}</strong>
            <small>Unit ${esc(t.unit)}</small>
          </div>
        </td>

        <td>
          <span class="tenant-date">
            ${date(t.start)} – ${date(t.end)}
          </span>
        </td>

        <td>
          <span class="tenant-money">
            ${money(t.rent)}
          </span>
        </td>

        <td>
          <span class="tenant-money ${t.balance > 0 ? "is-negative" : ""}">
            ${t.balance > 0 ? money(t.balance) : "—"}
          </span>
        </td>

        <td>
          <span class="tenant-status ${statusClass(t.status)}">
            ${esc(t.status)}
          </span>
        </td>

        <td>
          <button
            class="tenant-row-action"
            type="button"
            data-tenant-view="${esc(t.id)}"
          >
            View record
          </button>
        </td>

      </tr>
    `).join("");

    empty.hidden = list.length > 0;

    $("#tenant-table-caption").textContent =
      `Showing ${list.length} of ${tenants.length} tenant records`;

    $("#tenant-result-count").textContent =
      `${list.length} ${list.length === 1 ? "record" : "records"}`;
  };


  /* =========================================
     LEASE ATTENTION
  ========================================= */

  const renderAttention = () => {

    const expiring = tenants
      .filter(t => t.status === "Expiring")
      .sort((a, b) => a.end.localeCompare(b.end));

    $("#tenant-lease-attention").innerHTML =
      expiring.length
        ? expiring.map(t => `
            <div class="tenant-attention-item">

              <span>
                <strong>${esc(t.name)}</strong>
                <small>${esc(t.property)} · ${esc(t.unit)}</small>
              </span>

              <span class="tenant-attention-date">
                ${date(t.end)}
              </span>

            </div>
          `).join("")
        : `
            <div class="tenant-attention-item">
              No upcoming lease expiries in the sample records.
            </div>
          `;
  };


  /* =========================================
     TOAST NOTIFICATIONS
  ========================================= */

  const showToast = message => {

    toast.textContent = message;

    toast.classList.add("is-visible");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      toast.classList.remove("is-visible");
    }, 2600);
  };


  /* =========================================
     MODAL AND DRAWER CONTROLS
  ========================================= */

  const openOverlay = overlay => {

    lastFocus = document.activeElement;

    overlay.hidden = false;

    document.body.style.overflow = "hidden";

    overlay.querySelector("button")?.focus();
  };


  const closeOverlay = overlay => {

    overlay.hidden = true;

    if (profileOverlay.hidden && modalOverlay.hidden) {
      document.body.style.overflow = "";
    }

    lastFocus?.focus?.();
  };


  /* =========================================
     TENANT PROFILE
  ========================================= */

  const showProfile = id => {

    const t = tenants.find(item => item.id === id);

    if (!t) return;

    $("#tenant-profile-title").textContent = t.name;

    $("#tenant-profile-content").innerHTML = `

      <div class="tenant-profile-hero">

        <span class="tenant-avatar">
          ${esc(initials(t.name))}
        </span>

        <div>
          <h3>${esc(t.name)}</h3>

          <p>
            ${esc(t.id)} ·
            <span class="tenant-status ${statusClass(t.status)}">
              ${esc(t.status)}
            </span>
          </p>
        </div>

      </div>


      <section class="tenant-profile-section">

        <h4>Contact information</h4>

        <div class="tenant-detail-grid">

          <div class="tenant-detail-item">
            <span>Email address</span>
            <strong>${esc(t.email)}</strong>
          </div>

          <div class="tenant-detail-item">
            <span>Phone number</span>
            <strong>${esc(t.phone)}</strong>
          </div>

          <div class="tenant-detail-item">
            <span>KYC status</span>
            <strong>${esc(t.kyc)}</strong>
          </div>

          <div class="tenant-detail-item">
            <span>Tenant reference</span>
            <strong>${esc(t.id)}</strong>
          </div>

        </div>

      </section>


      <section class="tenant-profile-section">

        <h4>Property and tenancy</h4>

        <div class="tenant-detail-grid">

          <div class="tenant-detail-item">
            <span>Property</span>
            <strong>${esc(t.property)}</strong>
          </div>

          <div class="tenant-detail-item">
            <span>Unit</span>
            <strong>${esc(t.unit)}</strong>
          </div>

          <div class="tenant-detail-item">
            <span>Landlord</span>
            <strong>${esc(t.landlord)}</strong>
          </div>

          <div class="tenant-detail-item">
            <span>Lease commencement</span>
            <strong>${date(t.start)}</strong>
          </div>

          <div class="tenant-detail-item">
            <span>Lease expiry</span>
            <strong>${date(t.end)}</strong>
          </div>

          <div class="tenant-detail-item">
            <span>Monthly rent</span>
            <strong>${money(t.rent)}</strong>
          </div>

          <div class="tenant-detail-item">
            <span>Security deposit</span>
            <strong>${money(t.deposit)}</strong>
          </div>

          <div class="tenant-detail-item">
  <span>Outstanding balance</span>

  <strong class="${t.balance > 0 ? "is-negative" : ""}">
    ${money(t.balance)}
  </strong>
</div>

<div class="tenant-detail-item">
  <span>Total invoiced</span>
  <strong>${money(t.totalBilled)}</strong>
</div>

<div class="tenant-detail-item">
  <span>Total payments received</span>
  <strong>${money(t.totalReceived)}</strong>
</div>

<div class="tenant-detail-item">
  <span>Overdue amount</span>

  <strong class="${t.overdueBalance > 0 ? "is-negative" : ""}">
    ${money(t.overdueBalance)}
  </strong>
</div>

        </div>

      </section>


      <section class="tenant-profile-section">
      <section class="tenant-profile-section">

  <h4>Invoices and payments</h4>

  ${
    (t.financeInvoices || []).length

      ? t.financeInvoices.map(invoice => {

          const received = invoiceReceived(invoice);

          const outstanding = invoiceBalance(invoice);

          const paymentStatus =
            outstanding === 0
              ? "Paid"
              : invoice.due && invoice.due < getToday()
                ? "Overdue"
                : received > 0
                  ? "Partial"
                  : "Pending";

          return `

            <div class="tenant-doc-row">

              <span>

                <strong>
                  ${esc(invoice.category)}
                </strong>

                <small>
                  ${esc(invoice.id)}
                  ${invoice.period
                    ? " · " + esc(invoice.period)
                    : ""}
                </small>

                <small>
                  Due: ${date(invoice.due)}
                </small>

                <small>
                  Billed: ${money(invoice.amount)}
                </small>

                <small>
                  Received: ${money(received)}
                </small>

                <small>
                  Outstanding: ${money(outstanding)}
                </small>

              </span>

              <span class="tenant-doc-state">
                ${esc(paymentStatus)}
              </span>

            </div>

          `;

        }).join("")

      : `<div class="tenant-doc-row">
          No linked financial records available.
        </div>`
  }

</section>

        <h4>Documents and KYC</h4>

        ${t.docs.map(d => `
          <div class="tenant-doc-row">

            <span>
              ${esc(d[0])}
              <small>Demonstration document record</small>
            </span>

            <span class="tenant-doc-state">
              ${esc(d[1])}
            </span>

          </div>
        `).join("")}

      </section>


      <section class="tenant-profile-section">

        <h4>Recent activity</h4>

        ${t.activity.map(a => `
          <div class="tenant-activity-row">

            <span>
              ${esc(a[0])}
              <small>${esc(a[1])}</small>
            </span>

          </div>
        `).join("")}

      </section>


      <div class="tenant-form-note">

        <strong>Demonstration record</strong>

        <span>
          Tenant information and documents are demonstration data. Financial balances are synchronized with the Finance module.
          No live KYC provider, document repository or external payment gateway is connected
        </span>

      </div>

    `;

    openOverlay(profileOverlay);
  };


  /* =========================================
     CLEAR FILTERS
  ========================================= */

  const clearFilters = () => {

    search.value = "";

    propertyFilter.value = "all";

    activeTab = "all";

    moduleRoot.querySelectorAll("[data-tenant-tab]").forEach(button => {

      const on = button.dataset.tenantTab === "all";

      button.classList.toggle("is-active", on);

      button.setAttribute("aria-pressed", String(on));
    });

    renderRows();
  };


  /* =========================================
     EVENT HANDLERS
  ========================================= */

  const onSearch = () => renderRows();

  const onFilter = () => renderRows();


  const onTab = event => {

    const button = event.target.closest("[data-tenant-tab]");

    if (!button) return;

    activeTab = button.dataset.tenantTab;

    moduleRoot.querySelectorAll("[data-tenant-tab]").forEach(item => {

      const on = item === button;

      item.classList.toggle("is-active", on);

      item.setAttribute("aria-pressed", String(on));
    });

    renderRows();
  };


  const onRows = event => {

    const button = event.target.closest("[data-tenant-view]");

    if (button) {
      showProfile(button.dataset.tenantView);
    }
  };


  const onClose = event => {

    if (event.target.matches("[data-tenant-close]")) {

      const overlay = event.target.closest(".tenant-overlay");

      if (overlay) {
        closeOverlay(overlay);
      }
    }
  };


  const onOverlay = event => {

    if (event.target === profileOverlay) {
      closeOverlay(profileOverlay);
    }

    if (event.target === modalOverlay) {
      closeOverlay(modalOverlay);
    }
  };


  const onKey = event => {

    if (event.key === "Escape") {

      if (!profileOverlay.hidden) {
        closeOverlay(profileOverlay);
      }

      if (!modalOverlay.hidden) {
        closeOverlay(modalOverlay);
      }

      return;
    }

    // Keep keyboard focus inside the open dialog (aria-modal).
    if (event.key === "Tab") {

      const open = [profileOverlay, modalOverlay].find(o => !o.hidden);

      if (!open) return;

      const focusable = [...open.querySelectorAll(
        "button, input, select, textarea, a[href]"
      )].filter(el => !el.disabled && el.offsetParent !== null);

      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  };


  /* =========================================
     CREATE TENANT
  ========================================= */

  const openCreate = () => {

    $("#tenant-create-form").reset();

    openOverlay(modalOverlay);
  };


  const onCreate = event => {

    if (event.target.id !== "tenant-create-form") return;

    event.preventDefault();

    const form = event.target;

    if (!form.reportValidity()) return;

    const data = new FormData(form);

        // Validate the phone number using the selected country.
    const parsedPhone = parsePhoneNumberFromString(
      String(data.get("phone")).trim(),
      {
        defaultCountry: phoneCountry.value,
        extract: false
      }
    );

    if (!parsedPhone || !parsedPhone.isValid()) {
      showToast("Please enter a valid phone number for the selected country.");
      form.elements.phone.focus();
      return;
    }

    const start = data.get("start");

    const end = data.get("end");

    if (end <= start) {

      showToast("Lease expiry must be after commencement.");

      form.elements.end.focus();

      return;
    }

    // Next sequential reference, derived from the highest existing ID.
    const nextNumber = Math.max(
      0,
      ...tenants.map(t => parseInt(t.id.replace(/\D/g, ""), 10) || 0)
    ) + 1;

    const id = `TNT-${String(nextNumber).padStart(4, "0")}`;

    let portfolio;

try {
  portfolio = JSON.parse(
    localStorage.getItem('vaal.properties.v2')
  );
} catch {}

const propertyName = String(data.get('property'));

const propertyRecord = (portfolio?.properties || [])
  .find(p =>
    p.name === propertyName ||
    p.id === propertyName
  );

const propertyId =
  propertyRecord?.id ||
  seedTenants.find(
    t => t.property === propertyName
  )?.propertyId ||
  '';

const tenant = {

  id,

  propertyId,

      name: String(data.get("name")).trim(),

      email: String(data.get("email")).trim(),

      phone: parsedPhone.number,

      property: String(data.get("property")),

      unit: String(data.get("unit")).trim(),

      landlord: "Landlord allocation pending",

      start,

      end,

      rent: Number(data.get("rent")),

      deposit: Number(data.get("deposit") || 0),

      balance: 0,

      status: "Pending",

      kyc: "Pending review",

      docs: [
        ["KYC documents", "Awaiting upload"],
        ["Tenancy agreement", "Preparation required"]
      ],

      activity: [
        ["Tenant record created", "Just now"]
      ]
    };


    tenants.unshift(tenant);

try {

  localStorage.setItem(
    TENANT_KEY,
    JSON.stringify(tenants)
  );

} catch {

  tenants.shift();

  showToast('Unable to save tenant records.');

  return;

}

    renderStats();

    renderRows();

    renderAttention();

    closeOverlay(modalOverlay);

    showToast("Tenant record created in this demonstration.");
  };


  /* =========================================
     EXPORT TENANT DIRECTORY
  ========================================= */

  const exportCsv = () => {

    const columns = [
      "Tenant ID",
      "Tenant name",
      "Email",
      "Phone",
      "Property",
      "Unit",
      "Landlord",
      "Lease start",
      "Lease expiry",
      "Monthly rent (KES)",
      "Deposit (KES)",
      "Balance (KES)",
      "Status",
      "KYC status"
    ];

    const csv = [

      columns,

      ...filtered().map(t => [
        t.id,
        t.name,
        t.email,
        t.phone,
        t.property,
        t.unit,
        t.landlord,
        t.start,
        t.end,
        t.rent,
        t.deposit,
        t.balance,
        t.status,
        t.kyc
      ])

    ]

    .map(row =>
      row.map(value =>
        `"${String(value ?? "").replace(/"/g, '""')}"`
      ).join(",")
    )

    .join("\r\n");


    const url = URL.createObjectURL(
      new Blob([csv], {
        type: "text/csv;charset=utf-8"
      })
    );

    const anchor = document.createElement("a");

    anchor.href = url;

    anchor.download = "vaal-tenant-directory-demo.csv";

    anchor.click();

    URL.revokeObjectURL(url);

    showToast("Tenant directory exported.");
  };


  /* =========================================
     PAYMENT OVERDUE FILTER
  ========================================= */

  const showArrears = () => {

    activeTab = "arrears";

    moduleRoot.querySelectorAll("[data-tenant-tab]").forEach(button => {

      const on = button.dataset.tenantTab === "arrears";

      button.classList.toggle("is-active", on);

      button.setAttribute("aria-pressed", String(on));
    });

    renderRows();

    $("#tenant-search").focus();
  };


  /* =========================================
     REGISTER EVENT LISTENERS
  ========================================= */

  search.addEventListener("input", onSearch);

  propertyFilter.addEventListener("change", onFilter);

  container.querySelector(".tenant-tabs")
    .addEventListener("click", onTab);

  rows.addEventListener("click", onRows);

  moduleRoot.addEventListener("click", onClose);

  profileOverlay.addEventListener("click", onOverlay);

  modalOverlay.addEventListener("click", onOverlay);

  moduleRoot.addEventListener("keydown", onKey);

  $("#tenant-add").addEventListener("click", openCreate);

  $("#tenant-create-form").addEventListener("submit", onCreate);

  $("#tenant-export").addEventListener("click", exportCsv);

  $("#tenant-clear-filters").addEventListener("click", clearFilters);

  $("#tenant-show-arrears").addEventListener("click", showArrears);


  /* =========================================
     INITIAL RENDER
  ========================================= */

  renderStats();

  renderRows();

  renderAttention();


  /* =========================================
     CLEANUP WHEN LEAVING MODULE
  ========================================= */

  return () => {

   search.removeEventListener("input", onSearch);

    propertyFilter.removeEventListener("change", onFilter);

    container.querySelector(".tenant-tabs")
      .removeEventListener("click", onTab);

    rows.removeEventListener("click", onRows);

    moduleRoot.removeEventListener("click", onClose);

    profileOverlay.removeEventListener("click", onOverlay);

    modalOverlay.removeEventListener("click", onOverlay);

    moduleRoot.removeEventListener("keydown", onKey);

    $("#tenant-add").removeEventListener("click", openCreate);

    $("#tenant-create-form")
      .removeEventListener("submit", onCreate);

    $("#tenant-export").removeEventListener("click", exportCsv);

    $("#tenant-clear-filters")
      .removeEventListener("click", clearFilters);

    $("#tenant-show-arrears")
      .removeEventListener("click", showArrears);

    clearTimeout(toastTimer);

    document.body.style.overflow = "";
  };
}
