import { NAV, MORE, ICONS } from './config.js';
import { loadModule, unloadModule } from './router.js';
import { initHeader, headerHTML, closePops } from './components/header.js';
import { mountAssistant } from './components/ai-assistant.js';
import { getSession, endSession, canAccess, landingFor } from './auth.js';

const session = getSession();

// Only the modules this role may open are shown in the menus.
const allowed = id => canAccess(session.role, id);
const navItems = NAV.filter(n => allowed(n.id));
const moreIds = MORE.filter(allowed);

const embed = new URLSearchParams(location.search).has('embed');

if (embed) document.body.classList.add('embed');

const app = document.getElementById('app');

const link = n => `
    <a href="${n.route}" data-id="${n.id}" data-tip="${n.label}">
        ${ICONS[n.icon]}
        <span>${n.label}</span>
    </a>
`;

app.innerHTML = `
<div class="shell" id="shell">

    <aside class="sidebar" id="sidebar" aria-label="Main sidebar">

        <button class="sidebar-close" id="drawer-close"
                type="button" aria-label="Close menu">
            ${ICONS.close}
        </button>

        <div class="logo">
            <span class="logo-mark">V</span>

            <div class="logo-text">
                <span class="logo-name">VAAL</span>
                <span class="logo-subtitle">REAL ESTATE · PML</span>
            </div>
        </div>

        <nav class="nav" aria-label="Primary">
            ${navItems.map(link).join('')}
        </nav>

        <button class="side-out" type="button" data-signout data-tip="Sign out">
            ${ICONS.logout}
            <span>Sign out</span>
        </button>

        <div class="me">
            <span class="avatar" id="me-av" aria-hidden="true"></span>

            <div>
                <b id="me-name"></b>
                <small id="me-role"></small>
            </div>
        </div>

    </aside>

    <div class="main">

        <header class="topbar">

            <button class="icon-btn menu-btn" id="menu"
                    type="button" aria-label="Open menu"
                    aria-controls="sidebar">
                ${ICONS.menu}
            </button>

            <button class="icon-btn" id="collapse-btn"
                    type="button" aria-label="Collapse sidebar"
                    aria-pressed="false">
                ${ICONS.panel}
            </button>

            <div class="logo-mobile">
                <span class="logo-mark">V</span>
            </div>

            <h1 id="title">Workspace</h1>

            ${headerHTML}

            <button class="icon-btn" type="button" data-signout
                    aria-label="Sign out" title="Sign out">
                ${ICONS.logout}
            </button>

        </header>

        <main class="content" id="view" tabindex="-1"></main>

    </div>

    <nav class="bottom-nav" aria-label="Mobile navigation">

        <a href="#/home" data-id="home">
            ${ICONS.home}
            Home
        </a>

        ${allowed('properties') ? `
        <a href="#/properties" data-id="properties">
            ${ICONS.prop}
            Properties
        </a>` : ''}

        ${allowed('bookings') ? `
        <a href="#/bookings" data-id="bookings">
            ${ICONS.book}
            Bookings
        </a>` : ''}

        <button type="button" id="more-btn" ${moreIds.length ? '' : 'hidden'}
                aria-haspopup="dialog" aria-expanded="false">
            ${ICONS.more}
            More
        </button>

    </nav>

    <div class="sheet-back" id="more-back" hidden></div>

    <div class="sheet" id="more-sheet"
         role="dialog" aria-label="More modules" hidden>

        <h2>More</h2>

        ${moreIds.map(id => NAV.find(n => n.id === id))
            .map(n => `
                <a href="${n.route}" data-id="${n.id}">
                    ${ICONS[n.icon]}
                    ${n.label}
                </a>
            `).join('')}

    </div>

</div>
`;

const shell = document.getElementById('shell');
const view = document.getElementById('view');

const collapseBtn = document.getElementById('collapse-btn');

const setCollapsed = c => {
    shell.classList.toggle('collapsed', c);

    collapseBtn.setAttribute('aria-pressed', c);

    collapseBtn.setAttribute(
        'aria-label',
        c ? 'Expand sidebar' : 'Collapse sidebar'
    );

    try {
        localStorage.setItem('vaal.collapsed', c ? '1' : '0');
    } catch {}
};

let stored = '0';

try {
    stored = localStorage.getItem('vaal.collapsed');
} catch {}

setCollapsed(stored === '1');

collapseBtn.onclick = () =>
    setCollapsed(!shell.classList.contains('collapsed'));

const drawer = on => {
    shell.classList.toggle('drawer-open', on);

    if (on) {
        document.getElementById('drawer-close').focus();
    } else if (shell.dataset.d) {
        document.getElementById('menu').focus();
    }

    shell.dataset.d = on ? '1' : '';
};

document.getElementById('menu').onclick = () => {
    closePops();
    drawer(true);
};

document.getElementById('drawer-close').onclick = () =>
    drawer(false);

shell.addEventListener('click', e => {
    if (e.target === shell || e.target.closest('.nav a')) {
        drawer(false);
    }
});

const sheet = document.getElementById('more-sheet');
const back = document.getElementById('more-back');
const moreBtn = document.getElementById('more-btn');

const more = on => {
    sheet.hidden = back.hidden = !on;

    moreBtn.setAttribute('aria-expanded', on);

    if (on) {
        sheet.querySelector('a').focus();
    }
};

moreBtn.onclick = () => {
    closePops();
    more(sheet.hidden);
};

back.onclick = () => more(false);

sheet.addEventListener('click', e => {
    if (e.target.closest('a')) {
        more(false);
    }
});

document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        drawer(false);
        more(false);
    }
});

document.getElementById('me-av').textContent = session.initials;
document.getElementById('me-name').textContent = session.name;
document.getElementById('me-role').textContent = session.title;
document.getElementById('pf-av').textContent = session.initials;
document.getElementById('pf-name').textContent = session.name;
document.getElementById('pf-role').textContent = session.title;

document.querySelectorAll('[data-signout]').forEach(b => {
    b.onclick = () => {
        endSession();
        location.hash = '';
        location.reload();
    };
});

const ai = mountAssistant(app);

initHeader(app);

const ctx = {
    ai,
    // Navigating to a page this role can't open lands on its own start page.
    go: r => {
        const id = String(r).replace(/^#\//, '').split('/')[0];
        location.hash = allowed(id) ? r : `#/${landingFor(session.role)}`;
    }
};

function restricted(item) {
    const home = NAV.find(n => n.id === landingFor(session.role));

    document.getElementById('title').textContent = 'Access restricted';
    document.title = 'Access restricted · VAAL Management Suite';

    document.querySelectorAll('[data-id]').forEach(a => {
        a.classList.remove('active');
        a.removeAttribute('aria-current');
    });

    moreBtn.classList.remove('active');
    closePops();
    more(false);

    unloadModule(view);

    view.innerHTML = `
        <div class="ph">
            <h2>Access restricted</h2>
            <p></p>
            <p style="margin-top:var(--space-5)"><a class="btn" href="${home.route}"></a></p>
        </div>
    `;

    view.querySelector('p').textContent =
        `The ${session.title} role doesn't include ${item.label}.`;

    view.querySelector('.btn').textContent = `Go to ${home.label}`;

    window.scrollTo(0, 0);
}

async function route() {

    const id = (location.hash || '#/home')
        .slice(2)
        .split('/')[0];

    const item = NAV.find(n => n.id === id);

    if (!item) {
        location.replace('#/home');
        return;
    }

    if (!allowed(item.id)) {
        return restricted(item);
    }

    document.getElementById('title').textContent = item.title;

    document.title = `${item.title} · VAAL Management Suite`;

    document.querySelectorAll('[data-id]').forEach(a => {

        const on = a.dataset.id === item.id;

        a.classList.toggle('active', on);

        on
            ? a.setAttribute('aria-current', 'page')
            : a.removeAttribute('aria-current');

    });

    moreBtn.classList.toggle(
        'active',
        MORE.includes(item.id)
    );

    closePops();
    more(false);

    ctx.item = item;

    await loadModule(item.id, view, ctx);

    window.scrollTo(0, 0);
}

addEventListener('hashchange', route);

route();
