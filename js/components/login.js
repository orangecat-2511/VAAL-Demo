// Demo login: choose role -> request OTP -> verify dummy OTP -> "logged in successfully".
import { ICONS } from '../config.js';
import { ROLES, getRole, DEMO_OTP, startSession } from '../auth.js';
import { findIdentity } from '../access.js';

const ICON = {
  ...ICONS,
  shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/></svg>'
};

const OTP_LEN = DEMO_OTP.length;
const RESEND_SECONDS = 30;
const VERIFY_DELAY = 700;
const REDIRECT_DELAY = 2400;

function mask(value) {
  const v = value.trim();
  if (v.includes('@')) {
    const [u, d] = v.split('@');
    return `${u[0]}${'•'.repeat(Math.max(2, u.length - 1))}@${d}`;
  }
  const digits = v.replace(/\D/g, '');
  return `•••• ${digits.slice(-3)}`;
}

export function mountLogin(root, onDone) {
  root.innerHTML = `
  <div class="auth">
    <aside class="auth-brand">
      <div class="auth-logo"><span class="logo-mark">V</span>
        <div class="logo-text"><span class="logo-name">VAAL</span><span class="logo-subtitle">REAL ESTATE · PML</span></div></div>
      <div class="auth-pitch">
        <h1>One workspace for every property, tenant and payment.</h1>
        <p>Sign in with your role to continue to the VAAL Management Suite.</p>
      </div>
      <small class="auth-foot">Demonstration environment · no real accounts or messages</small>
    </aside>
    <main class="auth-main"><div class="auth-card" id="auth-card"></div></main>
  </div>`;

  const card = root.querySelector('#auth-card');
  let timers = [];
  const clearTimers = () => { timers.forEach(t => { clearTimeout(t); clearInterval(t); }); timers = []; };
  const state = { role: ROLES[0].id, identifier: ROLES[0].identifier };

  const show = html => {
    clearTimers();
    card.innerHTML = html;
    card.classList.remove('step-in');
    void card.offsetWidth;
    card.classList.add('step-in');
    const h = card.querySelector('h2');
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
  };

  /* ---------- Step 1: role + identifier ---------- */
  function stepRole() {
    show(`
      <p class="auth-step">Step 1 of 2</p>
      <h2>Sign in</h2>
      <p class="auth-sub">Choose how you use VAAL, then we’ll send a one-time code.</p>
      <form id="role-form" novalidate>
        <fieldset class="roles">
          <legend>I am signing in as</legend>
          ${ROLES.map(r => `
            <label class="role">
              <input type="radio" name="role" value="${r.id}" ${r.id === state.role ? 'checked' : ''}>
              <span class="role-ic">${ICON[r.icon]}</span>
              <span class="role-tx"><b>${r.label}</b><small>${r.blurb}</small></span>
            </label>`).join('')}
        </fieldset>
        <label class="field" for="ident">Email or mobile number</label>
        <input class="input" id="ident" name="ident" type="text" autocomplete="username" inputmode="email" aria-describedby="ident-err">
        <p class="err" id="ident-err" role="alert" hidden></p>
        <button class="btn auth-btn" type="submit">Send OTP</button>
        <p class="auth-note">${ICON.lock}<span>Demo only. Each role is pre-filled with a sample account.</span></p>
      </form>`);

    const form = card.querySelector('#role-form');
    const ident = card.querySelector('#ident');
    const err = card.querySelector('#ident-err');
    ident.value = state.identifier;

    form.addEventListener('change', e => {
      if (e.target.name !== 'role') return;
      state.role = e.target.value;
      state.identifier = getRole(state.role).identifier;
      ident.value = state.identifier;
      err.hidden = true;
      ident.removeAttribute('aria-invalid');
    });

    form.addEventListener('submit', e => {
      e.preventDefault();
      const v = ident.value.trim();
      const ok = /^\S+@\S+\.\S+$/.test(v) || v.replace(/\D/g, '').length >= 8;
      if (!ok) {
        err.textContent = 'Enter a valid email address or mobile number.';
        err.hidden = false;
        ident.setAttribute('aria-invalid', 'true');
        ident.focus();
        return;
      }
      // Only an identifier that belongs to an existing record of the chosen
      // role can continue (no arbitrary e-mail reaches landlord/tenant data).
      if (!findIdentity(state.role, v)) {
        err.textContent = `That ${getRole(state.role).label.toLowerCase()} account was not found. Use the pre-filled demo account, or an email/mobile registered in VAAL.`;
        err.hidden = false;
        ident.setAttribute('aria-invalid', 'true');
        ident.focus();
        return;
      }
      state.identifier = v;
      stepOtp();
    });
  }

  /* ---------- Step 2: dummy OTP ---------- */
  function stepOtp() {
    const role = getRole(state.role);
    show(`
      <button class="auth-back" type="button" id="back">${ICON.back}<span>Change role</span></button>
      <p class="auth-step">Step 2 of 2</p>
      <h2>Enter your code</h2>
      <p class="auth-sub">We sent a ${OTP_LEN}-digit code to <b id="sent-to"></b> for your <b>${role.label}</b> account.</p>
      <form id="otp-form" novalidate>
        <div class="otp" id="otp" role="group" aria-label="${OTP_LEN}-digit one-time code">
          ${Array.from({ length: OTP_LEN }, (_, i) =>
            `<input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="1" aria-label="Digit ${i + 1}" ${i === 0 ? 'autocomplete="one-time-code"' : 'autocomplete="off"'}>`).join('')}
        </div>
        <p class="err" id="otp-err" role="alert" hidden></p>
        <p class="otp-hint">Demo code: <b>${DEMO_OTP}</b> <button class="link" type="button" id="fill">Fill it in</button></p>
        <button class="btn auth-btn" type="submit" id="verify">Verify &amp; sign in</button>
        <p class="auth-resend"><span id="resend-txt"></span></p>
      </form>`);

    card.querySelector('#sent-to').textContent = mask(state.identifier);
    card.querySelector('#back').addEventListener('click', stepRole);

    const boxes = [...card.querySelectorAll('#otp input')];
    const err = card.querySelector('#otp-err');
    const verify = card.querySelector('#verify');
    const otpEl = card.querySelector('#otp');
    const value = () => boxes.map(b => b.value).join('');
    const clearErr = () => { err.hidden = true; otpEl.classList.remove('bad'); };

    boxes[0].focus();

    boxes.forEach((b, i) => {
      b.addEventListener('input', () => {
        b.value = b.value.replace(/\D/g, '').slice(-1);
        clearErr();
        if (b.value && boxes[i + 1]) boxes[i + 1].focus();
      });
      b.addEventListener('keydown', e => {
        if (e.key === 'Backspace' && !b.value && boxes[i - 1]) { boxes[i - 1].focus(); boxes[i - 1].value = ''; }
        if (e.key === 'ArrowLeft' && boxes[i - 1]) boxes[i - 1].focus();
        if (e.key === 'ArrowRight' && boxes[i + 1]) boxes[i + 1].focus();
      });
      b.addEventListener('focus', () => b.select());
      b.addEventListener('paste', e => {
        e.preventDefault();
        const d = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, OTP_LEN);
        d.split('').forEach((c, k) => { boxes[k].value = c; });
        clearErr();
        boxes[Math.min(d.length, OTP_LEN - 1)].focus();
      });
    });

    card.querySelector('#fill').addEventListener('click', () => {
      DEMO_OTP.split('').forEach((c, i) => { boxes[i].value = c; });
      clearErr();
      verify.focus();
    });

    // Resend countdown (cosmetic)
    const resendTxt = card.querySelector('#resend-txt');
    const startCountdown = () => {
      let left = RESEND_SECONDS;
      const paint = () => {
        if (left > 0) {
          resendTxt.textContent = `Resend code in ${left}s`;
        } else {
          resendTxt.innerHTML = `Didn’t get it? <button class="link" type="button" id="resend">Resend code</button>`;
          resendTxt.querySelector('#resend').addEventListener('click', () => {
            boxes.forEach(b => { b.value = ''; });
            clearErr();
            boxes[0].focus();
            startCountdown();
          });
        }
      };
      paint();
      const t = setInterval(() => { left -= 1; paint(); if (left <= 0) clearInterval(t); }, 1000);
      timers.push(t);
    };
    startCountdown();

    card.querySelector('#otp-form').addEventListener('submit', e => {
      e.preventDefault();
      const code = value();
      if (code.length < OTP_LEN) {
        err.textContent = `Enter all ${OTP_LEN} digits.`;
        err.hidden = false;
        boxes[code.length]?.focus();
        return;
      }
      verify.disabled = true;
      verify.classList.add('busy');
      verify.textContent = 'Verifying…';
      timers.push(setTimeout(() => {
        if (code === DEMO_OTP) return stepSuccess();
        verify.disabled = false;
        verify.classList.remove('busy');
        verify.textContent = 'Verify & sign in';
        err.textContent = `That code isn’t right. For this demo use ${DEMO_OTP}.`;
        err.hidden = false;
        otpEl.classList.add('bad');
        boxes.forEach(b => { b.value = ''; });
        boxes[0].focus();
      }, VERIFY_DELAY));
    });
  }

  /* ---------- Step 3: success ---------- */
  function stepSuccess() {
    const session = startSession(state.role, state.identifier);
    if (!session) return stepRole();
    show(`
      <div class="ok" aria-hidden="true">${ICON.check}</div>
      <h2>Logged in successfully</h2>
      <p class="auth-sub">Your one-time code was verified.</p>
      <div class="who">
        <span class="avatar" id="who-av"></span>
        <div><b id="who-name"></b><small id="who-role"></small></div>
        <span class="tag">Authenticated</span>
      </div>
      <button class="btn auth-btn" type="button" id="go">Continue to workspace</button>
      <div class="redirect" aria-hidden="true"><i></i></div>
      <p class="auth-note"><span>Taking you to your workspace…</span></p>`);

    card.querySelector('#who-av').textContent = session.initials;
    card.querySelector('#who-name').textContent = session.name;
    card.querySelector('#who-role').textContent = session.title;

    let went = false;
    const go = () => { if (went) return; went = true; clearTimers(); location.hash = '#/home'; onDone(); };
    card.querySelector('#go').addEventListener('click', go);
    card.querySelector('#go').focus();
    timers.push(setTimeout(go, REDIRECT_DELAY));
  }

  stepRole();
}
