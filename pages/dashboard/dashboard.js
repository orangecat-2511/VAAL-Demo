const currencyRates = {
  INR: { rate: 1, locale: 'en-IN', currency: 'INR' },
  USD: { rate: 0.007669 / 0.7058, locale: 'en-US', currency: 'USD' },
  EUR: { rate: 0.007139 / 0.7058, locale: 'de-DE', currency: 'EUR' },
  GBP: { rate: 0.005983 / 0.7058, locale: 'en-GB', currency: 'GBP' },
  KES: { rate: 1 / 0.7058, locale: 'en-KE', currency: 'KES' },
  AED: { rate: 0.02817 / 0.7058, locale: 'en-AE', currency: 'AED' }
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
