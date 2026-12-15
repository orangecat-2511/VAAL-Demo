// VAAL PML Executive Dashboard — demonstration data only.
// Base financial values are stored in KES and converted for display using illustrative rates.
// Replace DEMO_RATES with an approved FX-rate feed for production reporting.

const DEMO_RATES = {
  KES: 1,
  INR: 0.64,       // illustrative INR per KES
  USD: 0.0077,     // illustrative USD per KES
  EUR: 0.0071,     // illustrative EUR per KES
  GBP: 0.0061,     // illustrative GBP per KES
  AED: 0.0283      // illustrative AED per KES
};

const CURRENCY_META = {
  KES: { locale: "en-KE", name: "Kenyan Shilling" },
  INR: { locale: "en-IN", name: "Indian Rupee" },
  USD: { locale: "en-US", name: "US Dollar" },
  EUR: { locale: "de-DE", name: "Euro" },
  GBP: { locale: "en-GB", name: "British Pound" },
  AED: { locale: "ar-AE", name: "UAE Dirham" }
};

const dashboardData = {
  portfolio: { properties: 42, units: 386, occupied: 352, available: 34, maintenance: 8 },
  finance: {
    rentalRevenue: 8400000,
    hospitalityRevenue: 3200000,
    collections: 10800000,
    receivables: 1400000,
    remittances: 6200000,
    operatingExpenses: 2100000,
    netOperatingIncome: 9500000
  },
  departments: [
    { name: "Residential", baseKes: 4200000 },
    { name: "Hospitality", baseKes: 2300000 },
    { name: "Commercial", baseKes: 600000 }
  ],
  monthlyRevenue: [
    { month: "Jul", rental: 6500000, hospitality: 2200000 },
    { month: "Aug", rental: 7000000, hospitality: 2500000 },
    { month: "Sep", rental: 7200000, hospitality: 2800000 },
    { month: "Oct", rental: 7500000, hospitality: 2900000 },
    { month: "Nov", rental: 7900000, hospitality: 3100000 },
    { month: "Dec", rental: 8400000, hospitality: 3200000 }
  ],
  attention: { approvals: 8, issues: 12, receivables: 19 }
};

let selectedCurrency = "KES";
let revenueChart;
let occupancyChart;

function formatMoney(baseKes, compact = false) {
  const converted = baseKes * DEMO_RATES[selectedCurrency];
  const meta = CURRENCY_META[selectedCurrency];
  const formatter = new Intl.NumberFormat(meta.locale, {
    style: "currency",
    currency: selectedCurrency,
    minimumFractionDigits: 0,
    maximumFractionDigits: compact ? 1 : 0,
    notation: compact ? "compact" : "standard"
  });
  return formatter.format(converted);
}

function updateCurrencyDisplay() {
  document.querySelectorAll(".money[data-base]").forEach((node) => {
    node.textContent = formatMoney(Number(node.dataset.base));
  });
  if (revenueChart) updateRevenueChart();
  if (occupancyChart) occupancyChart.update();
}

function chartCurrencyValue(value) {
  return value * DEMO_RATES[selectedCurrency];
}

function initRevenueChart() {
  const canvas = document.getElementById("revenueChart");
  if (!canvas || !window.Chart) return;
  revenueChart = new Chart(canvas, {
    type: "bar",
    data: {
      labels: dashboardData.monthlyRevenue.map((item) => item.month),
      datasets: [
        {
          label: "Rental revenue",
          data: dashboardData.monthlyRevenue.map((item) => chartCurrencyValue(item.rental)),
          backgroundColor: "#F5D000",
          borderRadius: 4,
          maxBarThickness: 22,
          categoryPercentage: .62,
          barPercentage: .82
        },
        {
          label: "Hospitality revenue",
          data: dashboardData.monthlyRevenue.map((item) => chartCurrencyValue(item.hospitality)),
          backgroundColor: "#303525",
          borderRadius: 4,
          maxBarThickness: 22,
          categoryPercentage: .62,
          barPercentage: .82
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#171717",
          padding: 10,
          titleFont: { family: "Manrope", size: 10 },
          bodyFont: { family: "Manrope", size: 10 },
          callbacks: { label: (context) => `${context.dataset.label}: ${formatMoney(context.raw)}` }
        }
      },
      scales: {
        x: { grid: { display: false }, border: { display: false }, ticks: { color: "#92928b", font: { family: "Manrope", size: 9 } } },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: "#f0f0ec", drawTicks: false },
          ticks: {
            color: "#92928b",
            padding: 9,
            font: { family: "Manrope", size: 8 },
            callback: (value) => new Intl.NumberFormat(CURRENCY_META[selectedCurrency].locale, {
              notation: "compact", maximumFractionDigits: 1
            }).format(value)
          }
        }
      }
    }
  });
}

function updateRevenueChart() {
  if (!revenueChart) return;
  revenueChart.data.datasets[0].data = dashboardData.monthlyRevenue.map((item) => chartCurrencyValue(item.rental));
  revenueChart.data.datasets[1].data = dashboardData.monthlyRevenue.map((item) => chartCurrencyValue(item.hospitality));
  revenueChart.update();
}

function initOccupancyChart() {
  const canvas = document.getElementById("occupancyChart");
  if (!canvas || !window.Chart) return;
  occupancyChart = new Chart(canvas, {
    type: "doughnut",
    data: {
      labels: ["Occupied", "Available", "Under maintenance"],
      datasets: [{
        data: [352, 34, 8],
        backgroundColor: ["#F5D000", "#D8D8D1", "#D97706"],
        borderWidth: 0,
        hoverOffset: 3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "78%",
      plugins: { legend: { display: false }, tooltip: { backgroundColor: "#171717", padding: 9 } }
    }
  });
}

function showModal(title, content) {
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalBody").innerHTML = content;
  document.getElementById("modalBackdrop").hidden = false;
}

function closeModal() {
  document.getElementById("modalBackdrop").hidden = true;
}

function initInteractions() {
  document.getElementById("currencySelect").addEventListener("change", (event) => {
    selectedCurrency = event.target.value;
    updateCurrencyDisplay();
  });

  document.getElementById("periodSelect").addEventListener("change", (event) => {
    const labels = { month: "DECEMBER 2026", quarter: "Q4 2026", year: "2026 YEAR TO DATE" };
    document.getElementById("periodChip").textContent = labels[event.target.value];
    // Static prototype: period label changes; replace with period-specific datasets when connected to a backend.
  });

  document.getElementById("quickActionsBtn").addEventListener("click", () => {
    showModal("Quick actions", `
      <div class="action-list">
        <button class="action-option" data-action="Add property"><span class="action-symbol">⌂</span><span><strong>Add property</strong><small>Create a property record and add units</small></span></button>
        <button class="action-option" data-action="Add tenant"><span class="action-symbol">♙</span><span><strong>Add tenant</strong><small>Create a tenant profile and tenancy record</small></span></button>
        <button class="action-option" data-action="Create booking"><span class="action-symbol">▣</span><span><strong>Create booking</strong><small>Open a new booking enquiry or reservation</small></span></button>
        <button class="action-option" data-action="Record payment"><span class="action-symbol">↗</span><span><strong>Record payment</strong><small>Capture a payment for reconciliation</small></span></button>
      </div>`);
  });

  document.getElementById("modalBody").addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]");
    if (action) {
      const name = action.dataset.action;
      showModal(name, `<p class="modal-note"><strong>${name}</strong> is represented as a prototype action. The relevant module form will be connected when that screen is implemented.</p>`);
    }
  });

  document.getElementById("exportBtn").addEventListener("click", exportDashboard);
  document.getElementById("modalClose").addEventListener("click", closeModal);
  document.getElementById("modalBackdrop").addEventListener("click", (event) => {
    if (event.target.id === "modalBackdrop") closeModal();
  });

  document.querySelectorAll("[data-open]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const isApprovals = link.dataset.open === "approvals";
      showModal(isApprovals ? "Pending approvals" : "Operational issues", isApprovals
        ? `<p class="modal-note"><strong>8 items</strong> are awaiting review in this demonstration dataset. Approval history and maker-checker controls will be shown in the relevant workflow.</p>`
        : `<p class="modal-note"><strong>12 operational issues</strong> are currently open in this demonstration dataset. Issues should be prioritised by severity, owner, response target and escalation state.</p>`);
    });
  });

  document.getElementById("assistantLauncher").addEventListener("click", () => {
    showModal("VAAL AI Assistant", `<p class="modal-note">The global AI assistant launcher is included in the application shell. In this front-end prototype, the assistant is a visual entry point only. Connect an approved AI service and permission-aware backend before enabling live answers or actions.</p>`);
  });

  document.getElementById("revenueView").addEventListener("click", () => {
    const button = document.getElementById("revenueView");
    button.innerHTML = button.textContent.includes("Monthly") ? 'Quarterly <span>⌄</span>' : 'Monthly <span>⌄</span>';
    showModal("Revenue chart view", `<p class="modal-note">The chart currently displays the six monthly sample periods from July to December 2026. The view selector is a prototype control; quarterly aggregation can be wired to the same dataset.</p>`);
  });

  document.getElementById("helpLink").addEventListener("click", (event) => {
    event.preventDefault();
    showModal("Help centre", `<p class="modal-note">Help centre content can be linked here when the VAAL support destination is confirmed.</p>`);
  });

  document.getElementById("viewAllAttention").addEventListener("click", (event) => {
    event.preventDefault();
    showModal("Attention required", `<p class="modal-note">This dashboard highlights 8 pending approvals, 12 operational issues and 19 receivables follow-ups. Detailed queues will live in the relevant modules.</p>`);
  });

  document.getElementById("mobileMenu").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeModal();
  });
}

function exportDashboard() {
  const rows = [
    ["VAAL PML — Executive Dashboard", "Sample data for demonstration"],
    ["Metric", "Value", "Base currency"],
    ["Total properties", dashboardData.portfolio.properties, "count"],
    ["Total units", dashboardData.portfolio.units, "count"],
    ["Occupancy rate", "91.2%", "percent"],
    ["Available units", dashboardData.portfolio.available, "count"],
    ...Object.entries(dashboardData.finance).map(([key, value]) => [key, value, "KES"])
  ];
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "vaal-pml-executive-dashboard-demo.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

document.addEventListener("DOMContentLoaded", () => {
  initRevenueChart();
  initOccupancyChart();
  initInteractions();
  updateCurrencyDisplay();
});