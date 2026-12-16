
import {
  DEMO_PROPERTIES,
  DEMO_UNITS,
  DEMO_TENANTS,
  formatMoney
} from '../../js/demo-data.js';

export function init(container, ctx) {
  const currency = container.querySelector('#currency');
  const exportButton = container.querySelector('#dashboardExport');

  // Calculate portfolio figures from shared demo data.
  const totalProperties = DEMO_PROPERTIES.length;
  const totalUnits = DEMO_UNITS.length;

  const occupiedTenants = DEMO_TENANTS.filter(
    tenant => tenant.status !== 'Expired'
  );

  const occupiedUnits = new Set(
    occupiedTenants.map(tenant => `${tenant.propertyId}-${tenant.unit}`)
  ).size;

  const availableUnits = Math.max(0, totalUnits - occupiedUnits);

  const occupancyRate = totalUnits
    ? Math.round((occupiedUnits / totalUnits) * 100)
    : 0;

  // Update portfolio KPI figures.
  const kpiValues = container.querySelectorAll('.kpi-grid:first-of-type .kpi-value');

  if (kpiValues[0]) kpiValues[0].textContent = totalProperties;
  if (kpiValues[1]) kpiValues[1].textContent = totalUnits;
  if (kpiValues[2]) kpiValues[2].textContent = occupiedUnits;
  if (kpiValues[3]) kpiValues[3].textContent = availableUnits;

  // Update occupancy chart.
  const donut = container.querySelector('.donut');
  const donutPercentage = container.querySelector('.donut-inner strong');
  const legendValues = container.querySelectorAll('.occupancy-content .legend-item strong');

  if (donut) {
    donut.style.background =
      `conic-gradient(var(--olive) 0 ${occupancyRate}%, #e9e9e5 ${occupancyRate}% 100%)`;
  }

  if (donutPercentage) {
    donutPercentage.textContent = `${occupancyRate}%`;
  }

  if (legendValues[0]) legendValues[0].textContent = occupiedUnits;
  if (legendValues[1]) legendValues[1].textContent = availableUnits;
  if (legendValues[2]) legendValues[2].textContent = totalUnits;

  function syncExpenseKPIs() {
  let finance;

  try {
    finance = JSON.parse(
      localStorage.getItem('vaal.finance.demo.v2')
    );
  } catch {
    return;
  }

  if (!finance || !Array.isArray(finance.expenses)) {
    return;
  }

  const operatingExpenses = finance.expenses
    .filter(expense =>
      expense.fund === 'VAAL operating' &&
      ['Paid', 'Reconciled'].includes(expense.status)
    )
    .reduce(
      (total, expense) =>
        total + Number(expense.amount || 0),
      0
    );

  container.querySelectorAll('.kpi-label').forEach(label => {
    if (label.textContent.trim() === 'Operating Expenses') {
      const card = label.closest('.card');
      const value = card?.querySelector('.money[data-kes]');

      if (value) {
        value.dataset.kes = operatingExpenses;
      }
    }
  });
}

  function changeCurrency() {
    const selectedCurrency = currency?.value || 'KES';

    container.querySelectorAll('.money[data-kes]').forEach(element => {
      const amount = Number(element.dataset.kes);

      element.textContent = formatMoney(amount, selectedCurrency);
    });
  }

  // Export / print dashboard.
  function exportReport() {
    window.print();
  }

  currency?.addEventListener('change', changeCurrency);
  exportButton?.addEventListener('click', exportReport);

  // Initial currency display.
syncExpenseKPIs();
changeCurrency();

  // Cleanup when navigating away from dashboard.
  return () => {
    currency?.removeEventListener('change', changeCurrency);
    exportButton?.removeEventListener('click', exportReport);
  };
}
