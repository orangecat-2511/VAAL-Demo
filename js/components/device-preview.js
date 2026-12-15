// Presentation-only desktop/mobile preview. To remove before production: delete this file, its import in app.js,
// #preview-bar and #phone in index.html, and css/preview.css.
export function initDevicePreview() {
  const frame = document.getElementById('phone-frame'), phone = document.getElementById('phone');
  const buttons = document.querySelectorAll('#preview-bar button');
  const set = mobile => {
    if (mobile) frame.src = `${location.pathname}?embed=1${location.hash || '#/home'}`;
    else { let h = ''; try { h = frame.contentWindow.location.hash; } catch {} if (h && h !== location.hash) location.hash = h; frame.removeAttribute('src'); }
    phone.hidden = !mobile; document.body.classList.toggle('phone-mode', mobile);
    buttons.forEach(b => { const on = (b.dataset.view === 'mobile') === mobile; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    try { sessionStorage.setItem('vaal.view', mobile ? 'mobile' : 'desktop'); } catch {}
  };
  buttons.forEach(b => b.addEventListener('click', () => set(b.dataset.view === 'mobile')));
  let v = null; try { v = sessionStorage.getItem('vaal.view'); } catch {}
  if (v === 'mobile') set(true);
}
