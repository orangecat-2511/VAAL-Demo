// Entry point: show the login flow first, then load the app shell once signed in.
import { getSession, SESSION_KEY } from './auth.js';
import { mountLogin } from './components/login.js';
import { initDevicePreview } from './components/device-preview.js';

const embed = new URLSearchParams(location.search).has('embed');
if (embed) document.body.classList.add('embed');

const app = document.getElementById('app');
let booted = false;

async function boot() {
  if (booted) return;
  booted = true;
  document.body.classList.remove('is-login');
  app.innerHTML = '';
  await import('./app.js');
}

if (getSession()) {
  boot();
} else {
  document.body.classList.add('is-login');
  mountLogin(app, boot);
}

// The desktop view and the phone preview iframe share one session.
// If either side signs in or out, bring the other one in line.
const inSync = () => !!getSession() === booted;
const resync = () => { if (!document.body.classList.contains('phone-mode') && !inSync()) location.reload(); };

// While the phone preview is showing, leave this (hidden) page alone so the
// frame's own sign-in animation isn't interrupted; re-sync on return to desktop.
addEventListener('storage', e => { if (e.key === SESSION_KEY) resync(); });
document.getElementById('preview-bar')?.addEventListener('click', () => setTimeout(resync, 0));

if (!embed) initDevicePreview();
