const currencyRates = {
  INR: { rate: 1, locale: 'en-IN', currency: 'INR' },
  USD: { rate: 0.012, locale: 'en-US', currency: 'USD' },
  EUR: { rate: 0.011, locale: 'de-DE', currency: 'EUR' },
  GBP: { rate: 0.0095, locale: 'en-GB', currency: 'GBP' },
  KES: { rate: 1.55, locale: 'en-KE', currency: 'KES' },
  AED: { rate: 0.044, locale: 'en-AE', currency: 'AED' }
};

export function init(container, ctx) {
  const currency = container.querySelector('#currency');
  const exportButton = container.querySelector('#dashboardExport');
  function changeCurrency() {
    const config = currencyRates[currency.value];
    container.querySelectorAll('.money[data-inr]').forEach(element => {
      element.textContent = new Intl.NumberFormat(config.locale, {
        style: 'currency', currency: config.currency, maximumFractionDigits: 0
      }).format(Number(element.dataset.inr) * config.rate);
    });
  }
  const exportReport = () => window.print();
  currency.addEventListener('change', changeCurrency);
  exportButton.addEventListener('click', exportReport);
  changeCurrency();
  return () => {
    currency.removeEventListener('change', changeCurrency);
    exportButton.removeEventListener('click', exportReport);
  };
}
