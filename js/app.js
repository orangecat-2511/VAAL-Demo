import {
    ICONS,
    navFor,
    moreFor,
    BOTTOM,
    DEFAULT_ROUTE,
    ALL_ROUTE_IDS
} from './config.js';

import {
    loadModule,
    unloadModule
} from './router.js';

import {
    initHeader,
    headerHTML,
    closePops
} from './components/header.js';

import {
    mountAssistant
} from './components/ai-assistant.js';

import {
    getSession,
    endSession,
    canAccess
} from './auth.js';

// Validate the initial session.

const session = getSession();

if (!session) {
    endSession();

    location.hash = '';
    location.reload();

    throw new Error('No active session');
}

// Role-specific navigation.

const ROUTES = navFor(session.role);

const NAV = ROUTES.filter(n => n.id !== 'profile');

const MORE_ITEMS = moreFor(session.role)
    .filter(n => n.id !== 'profile');

const BOTTOM_ITEMS = (BOTTOM[session.role] || [])
    .map(id => NAV.find(n => n.id === id))
    .filter(Boolean);

const allowed = id =>
    canAccess(session.role, id);

// Device preview.

const embed = new URLSearchParams(
    location.search
).has('embed');

if (embed) {
    document.body.classList.add('embed');
}

const app = document.getElementById('app');

const link = n => `
    <a
        href="${n.route}"
        data-id="${n.id}"
        data-tip="${n.label}"
    >
        ${ICONS[n.icon]}

        <span>${n.label}</span>
    </a>
`;

app.innerHTML = `

<div class="shell" id="shell">

    <aside
        class="sidebar"
        id="sidebar"
        aria-label="Main sidebar"
    >

        <button
            class="sidebar-close"
            id="drawer-close"
            type="button"
            aria-label="Close menu"
        >
            ${ICONS.close}
        </button>

        <div class="logo">

            <span class="logo-mark">V</span>

            <div class="logo-text">

                <span class="logo-name">
                    VAAL
                </span>

                <span class="logo-subtitle">
                    REAL ESTATE · PML
                </span>

            </div>

        </div>

        <nav class="nav" aria-label="Primary">

            ${NAV.map(link).join('')}

        </nav>

        <button
            class="side-out"
            type="button"
            data-signout
            data-tip="Sign out"
        >
            ${ICONS.logout}

            <span>Sign out</span>
        </button>

        <div class="me">

            <span
                class="avatar"
                id="me-av"
                aria-hidden="true"
            ></span>

            <div>

                <b id="me-name"></b>

                <small id="me-role"></small>

            </div>

        </div>

    </aside>

    <div class="main">

        <header class="topbar">

            <button
                class="icon-btn menu-btn"
                id="menu"
                type="button"
                aria-label="Open menu"
                aria-controls="sidebar"
            >
                ${ICONS.menu}
            </button>

            <button
                class="icon-btn"
                id="collapse-btn"
                type="button"
                aria-label="Collapse sidebar"
                aria-pressed="false"
            >
                ${ICONS.panel}
            </button>

            <div class="logo-mobile">

                <span class="logo-mark">V</span>

            </div>

            <h1 id="title">Workspace</h1>

            ${headerHTML}

        </header>

        <div
            class="access-denied"
            id="denied"
            role="alert"
            hidden
        ></div>

        <main
            class="content"
            id="view"
            tabindex="-1"
        ></main>

    </div>

    <nav
        class="bottom-nav"
        aria-label="Mobile navigation"
    >

        ${BOTTOM_ITEMS.map(n => `
            <a href="${n.route}" data-id="${n.id}">

                ${ICONS[n.icon]}

                ${n.short || n.label}

            </a>
        `).join('')}

        <button
            type="button"
            id="more-btn"
            ${MORE_ITEMS.length ? '' : 'hidden'}
            aria-haspopup="dialog"
            aria-expanded="false"
        >
            ${ICONS.more}

            More
        </button>

    </nav>

    <div
        class="sheet-back"
        id="more-back"
        hidden
    ></div>

    <div
        class="sheet"
        id="more-sheet"
        role="dialog"
        aria-label="More modules"
        hidden
    >

        <h2>More</h2>

        ${MORE_ITEMS.map(n => `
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

const collapseBtn =
    document.getElementById('collapse-btn');

// Sidebar collapse.

const setCollapsed = c => {
    shell.classList.toggle('collapsed', c);

    collapseBtn.setAttribute(
        'aria-pressed',
        c
    );

    collapseBtn.setAttribute(
        'aria-label',
        c ? 'Expand sidebar' : 'Collapse sidebar'
    );

    try {
        localStorage.setItem(
            'vaal.collapsed',
            c ? '1' : '0'
        );
    } catch {}
};

let stored = '0';

try {
    stored = localStorage.getItem(
        'vaal.collapsed'
    );
} catch {}

setCollapsed(stored === '1');

collapseBtn.onclick = () =>
    setCollapsed(
        !shell.classList.contains('collapsed')
    );

// Mobile sidebar drawer.

const drawer = on => {
    shell.classList.toggle(
        'drawer-open',
        on
    );

    if (on) {
        document
            .getElementById('drawer-close')
            .focus();

    } else if (shell.dataset.d) {
        document
            .getElementById('menu')
            .focus();
    }

    shell.dataset.d = on ? '1' : '';
};

document.getElementById('menu').onclick = () => {
    closePops();

    drawer(true);
};

document.getElementById('drawer-close').onclick =
    () => drawer(false);

shell.addEventListener('click', e => {
    if (
        e.target === shell ||
        e.target.closest('.nav a')
    ) {
        drawer(false);
    }
});

// Mobile More menu.

const sheet = document.getElementById('more-sheet');
const back = document.getElementById('more-back');
const moreBtn = document.getElementById('more-btn');

const more = on => {
    sheet.hidden = back.hidden = !on;

    moreBtn.setAttribute(
        'aria-expanded',
        on
    );

    if (on) {
        sheet.querySelector('a')?.focus();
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

// Display the signed-in user's identity.

document.getElementById('me-av').textContent =
    session.initials;

document.getElementById('me-name').textContent =
    session.name;

document.getElementById('me-role').textContent =
    session.title;

document.getElementById('pf-av').textContent =
    session.initials;

document.getElementById('pf-name').textContent =
    session.name;

document.getElementById('pf-role').textContent =
    session.title;

// Sign out from any existing logout control.

document.querySelectorAll('[data-signout]').forEach(b => {
    b.onclick = () => {
        unloadModule(view);

        endSession();

        location.hash = '';

        location.reload();
    };
});

// AI assistant and header.

const ai = mountAssistant(app);

initHeader(app, NAV);

// Access denied notification.

const deniedEl = document.getElementById('denied');

let deniedTimer;

function showDenied(message) {
    deniedEl.textContent = message;

    deniedEl.hidden = false;

    clearTimeout(deniedTimer);

    deniedTimer = setTimeout(() => {
        deniedEl.hidden = true;
    }, 6000);
}

// Shared module context.

const ctx = {
    ai,

    session,

    go: r => {
        const id = String(r)
            .replace(/^#\//, '')
            .split('/')[0];

        if (allowed(id)) {
            location.hash = r;

        } else {
            showDenied(
                'Access denied: your role does not have access to that page.'
            );

            location.hash =
                DEFAULT_ROUTE[session.role];
        }
    }
};

// Route handling.

async function route() {

    // Revalidate authentication on every navigation.

    const activeSession = getSession();

    if (
        !activeSession ||
        activeSession.role !== session.role ||
        activeSession.userId !== session.userId
    ) {
        unloadModule(view);

        endSession();

        location.hash = '';

        location.reload();

        return;
    }

    ctx.session = activeSession;

    const id = (
        location.hash ||
        DEFAULT_ROUTE[session.role]
    )
        .slice(2)
        .split('/')[0];

    const item = ROUTES.find(n => n.id === id);

    // Reject routes that do not belong to this role.

    if (!item || !allowed(id)) {

        if (
            id &&
            id !== 'home' &&
            ALL_ROUTE_IDS.has(id)
        ) {
            showDenied(
                'Access denied: your role does not have access to that page. You have been redirected to your workspace.'
            );
        }

        location.replace(
            DEFAULT_ROUTE[session.role]
        );

        return;
    }

    document.getElementById('title').textContent =
        item.title;

    document.title =
        `${item.title} · VAAL Management Suite`;

    // Update active navigation items.

    document.querySelectorAll('[data-id]').forEach(a => {

        const on = a.dataset.id === item.id;

        a.classList.toggle(
            'active',
            on
        );

        if (on) {
            a.setAttribute(
                'aria-current',
                'page'
            );

        } else {
            a.removeAttribute(
                'aria-current'
            );
        }
    });

    moreBtn.classList.toggle(
        'active',
        MORE_ITEMS.some(n => n.id === item.id)
    );

    closePops();

    more(false);

    ctx.item = item;

    // Load the correct workspace.

    if (item.portal) {

        await loadModule(
            `${item.portal}-portal`,
            view,
            ctx,
            `portals/${item.portal}/${item.portal}`
        );

    } else {

        await loadModule(
            item.id,
            view,
            ctx
        );
    }

    window.scrollTo(0, 0);
}

addEventListener('hashchange', route);

route();