import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString
} from "https://esm.sh/libphonenumber-js@1.13.18/max";

/* =========================================
   VAAL PML — TENANTS MODULE
   Vanilla JavaScript
========================================= */

const seedTenants = [
  {
    id: "TNT-0241",
    name: "Amara Njeri",
    email: "amara.njeri@example.com",
    phone: "+254 712 345 810",
    property: "Riverside Court",
    unit: "A-204",
    landlord: "Riverside Holdings Ltd.",
    start: "2026-02-01",
    end: "2027-01-31",
    rent: 85000,
    deposit: 85000,
    balance: 0,
    status: "Active",
    kyc: "Verified",
    docs: [
      ["National ID", "Verified"],
      ["Tenancy agreement", "On file"],
      ["Move-in inspection", "On file"]
    ],
    activity: [
      ["Rent payment recorded", "01 Dec 2026"],
      ["Move-in inspection completed", "01 Feb 2026"]
    ]
  },
  {
    id: "TNT-0240",
    name: "Daniel Mwangi",
    email: "daniel.mwangi@example.com",
    phone: "+254 722 410 993",
    property: "The Olive Residences",
    unit: "B-108",
    landlord: "Olive Property Partners",
    start: "2025-07-01",
    end: "2026-12-31",
    rent: 112000,
    deposit: 112000,
    balance: 56000,
    status: "Expiring",
    kyc: "Verified",
    docs: [
      ["National ID", "Verified"],
      ["Tenancy agreement", "On file"]
    ],
    activity: [
      ["Lease renewal reminder prepared", "10 Dec 2026"],
      ["Part payment recorded", "05 Dec 2026"]
    ]
  },
  {
    id: "TNT-0239",
    name: "Faith Wanjiku",
    email: "faith.wanjiku@example.com",
    phone: "+254 701 662 140",
    property: "Parkview Apartments",
    unit: "C-301",
    landlord: "Parkview Estates Ltd.",
    start: "2026-04-15",
    end: "2027-04-14",
    rent: 74000,
    deposit: 74000,
    balance: 148000,
    status: "Active",
    kyc: "Pending review",
    docs: [
      ["National ID", "Pending review"],
      ["Tenancy agreement", "On file"]
    ],
    activity: [
      ["Payment reminder prepared", "12 Dec 2026"],
      ["Tenant record created", "15 Apr 2026"]
    ]
  },
  {
    id: "TNT-0238",
    name: "Peter Otieno",
    email: "peter.otieno@example.com",
    phone: "+254 733 205 118",
    property: "Westlands Heights",
    unit: "D-502",
    landlord: "Westlands Residential Ltd.",
    start: "2026-01-01",
    end: "2026-12-31",
    rent: 96000,
    deposit: 96000,
    balance: 0,
    status: "Expiring",
    kyc: "Verified",
    docs: [
      ["National ID", "Verified"],
      ["Tenancy agreement", "On file"],
      ["Move-in inspection", "On file"]
    ],
    activity: [
      ["Lease expiry follow-up scheduled", "08 Dec 2026"],
      ["Rent payment recorded", "01 Dec 2026"]
    ]
  },
  {
    id: "TNT-0237",
    name: "Grace Kamau",
    email: "grace.kamau@example.com",
    phone: "+254 714 550 284",
    property: "Riverside Court",
    unit: "A-106",
    landlord: "Riverside Holdings Ltd.",
    start: "2026-06-01",
    end: "2027-05-31",
    rent: 78000,
    deposit: 78000,
    balance: 0,
    status: "Active",
    kyc: "Verified",
    docs: [
      ["National ID", "Verified"],
      ["Tenancy agreement", "On file"]
    ],
    activity: [
      ["Rent payment recorded", "02 Dec 2026"]
    ]
  },
  {
    id: "TNT-0236",
    name: "Brian Kiptoo",
    email: "brian.kiptoo@example.com",
    phone: "+254 725 110 472",
    property: "The Olive Residences",
    unit: "B-212",
    landlord: "Olive Property Partners",
    start: "2026-11-01",
    end: "2027-10-31",
    rent: 92000,
    deposit: 92000,
    balance: 0,
    status: "Active",
    kyc: "Verified",
    docs: [
      ["National ID", "Verified"],
      ["Tenancy agreement", "On file"]
    ],
    activity: [
      ["Tenancy commenced", "01 Nov 2026"],
      ["Move-in inspection completed", "01 Nov 2026"]
    ]
  },
  {
    id: "TNT-0235",
    name: "Lydia Achieng",
    email: "lydia.achieng@example.com",
    phone: "+254 710 900 611",
    property: "Parkview Apartments",
    unit: "C-115",
    landlord: "Parkview Estates Ltd.",
    start: "2026-10-01",
    end: "2027-09-30",
    rent: 68000,
    deposit: 68000,
    balance: 34000,
    status: "Active",
    kyc: "Verified",
    docs: [
      ["National ID", "Verified"],
      ["Tenancy agreement", "On file"]
    ],
    activity: [
      ["Part payment recorded", "03 Dec 2026"],
      ["Payment reminder prepared", "11 Dec 2026"]
    ]
  },
  {
    id: "TNT-0234",
    name: "Samuel Maina",
    email: "samuel.maina@example.com",
    phone: "+254 799 340 226",
    property: "Riverside Court",
    unit: "A-011",
    landlord: "Riverside Holdings Ltd.",
    start: "2025-01-01",
    end: "2026-10-31",
    rent: 65000,
    deposit: 65000,
    balance: 0,
    status: "Ended",
    kyc: "Verified",
    docs: [
      ["National ID", "Verified"],
      ["Tenancy agreement", "On file"],
      ["Move-out inspection", "On file"]
    ],
    activity: [
      ["Move-out inspection completed", "31 Oct 2026"],
      ["Tenancy closed", "31 Oct 2026"]
    ]
  }
];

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
  const tenants = seedTenants;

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

  const isArrears = tenant => tenant.balance > 0;

  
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
    money(tenants.reduce((sum, t) => sum + t.balance, 0));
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
            <span>Account balance</span>
            <strong class="${t.balance > 0 ? "is-negative" : ""}">
              ${money(t.balance)}
            </strong>
          </div>

        </div>

      </section>


      <section class="tenant-profile-section">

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
          Tenant information, documents, balances and activity
          are sample data. No live KYC provider, document
          repository or payment ledger is connected.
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

    const tenant = {

      id,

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
