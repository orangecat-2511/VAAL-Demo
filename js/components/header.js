import { ICONS } from '../config.js';
import { getSession, canAccess } from '../auth.js';

const pops = [];

export function closePops(except) {
    pops.forEach(p => {
        if (p.el !== except) {
            p.el.hidden = true;

            p.btn.setAttribute(
                'aria-expanded',
                'false'
            );
        }
    });
}

function register(btn, el, onOpen) {
    pops.push({ btn, el });

    btn.addEventListener('click', e => {
        e.stopPropagation();

        const open = el.hidden;

        closePops(el);

        el.hidden = !open;

        btn.setAttribute(
            'aria-expanded',
            open
        );

        if (open) {
            onOpen?.();
        }
    });

    el.addEventListener('click', e =>
        e.stopPropagation()
    );
}

export function initHeader(root, NAV) {
    const $ = s => root.querySelector(s);

    // Search permitted modules only.

    const sIn = $('#search-in');
    const sList = $('#search-list');

    const render = q => {
        const role = getSession()?.role;

        const results = NAV.filter(n =>
            canAccess(role, n.id) &&
            (n.label + ' ' + n.title)
                .toLowerCase()
                .includes(q.toLowerCase())
        );

        sList.innerHTML = results.length
            ? results.map(n => `
                <li>
                    <a href="${n.route}">
                        ${n.label}
                    </a>
                </li>
            `).join('')
            : '<li class="empty">No matching modules</li>';
    };

    register(
        $('#search-btn'),
        $('#search-pop'),
        () => {
            sIn.value = '';

            render('');

            sIn.focus();
        }
    );

    sIn.addEventListener('input', () =>
        render(sIn.value)
    );

    sIn.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
            sList.querySelector('a')?.click();
        }
    });

    sList.addEventListener('click', e => {
        if (e.target.closest('a')) {
            closePops();
        }
    });

    // Notifications.

    const nBtn = $('#notif-btn');
    const nList = $('#notif-list');

    register(
        nBtn,
        $('#notif-pop')
    );

    $('#notif-read').addEventListener('click', () => {
        nList.querySelectorAll('.note').forEach(n =>
            n.classList.add('read')
        );

        nBtn.querySelector('.dot')?.remove();
    });

    // Profile.
register(
    $('#profile-btn'),
    $('#profile-pop')
);

const profileLink = $('#profile-link');

profileLink.hidden = !canAccess(
    getSession()?.role,
    'profile'
);

    document.addEventListener('click', () =>
        closePops()
    );

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            const open = pops.find(
                p => !p.el.hidden
            );

            closePops();

            open?.btn.focus();
        }
    });
}

export const headerHTML = `

<div class="pop-wrap" id="search-wrap">

    <button
        class="icon-btn"
        id="search-btn"
        aria-label="Search modules"
        aria-expanded="false"
        aria-haspopup="true"
    >
        ${ICONS.search}
    </button>

    <div class="pop" id="search-pop" hidden>

        <input
            class="search-in"
            id="search-in"
            type="search"
            placeholder="Search modules"
            aria-label="Search modules"
        >

        <ul id="search-list"></ul>

    </div>

</div>

<div class="pop-wrap">

    <button
        class="icon-btn"
        id="notif-btn"
        aria-label="Notifications"
        aria-expanded="false"
        aria-haspopup="true"
    >
        ${ICONS.bell}

        <span class="dot"></span>
    </button>

    <div class="pop" id="notif-pop" hidden>

        <div class="pop-head">

            Notifications

            <button
                class="link"
                id="notif-read"
                type="button"
            >
                Mark all as read
            </button>

        </div>

        <ul id="notif-list">

            <li class="row note">
                <i></i>

                <div>
                    Welcome to the VAAL Management Suite demo

                    <small>
                        Demonstration notification · Just now
                    </small>
                </div>
            </li>

            <li class="row note">
                <i></i>

                <div>
                    Module content will be integrated by each team

                    <small>
                        Demonstration notification · Today
                    </small>
                </div>
            </li>

        </ul>

    </div>

</div>

<div class="pop-wrap">

    <button
        class="icon-btn"
        id="profile-btn"
        aria-label="Profile"
        aria-expanded="false"
        aria-haspopup="true"
    >
        ${ICONS.user}
    </button>

    <div class="pop" id="profile-pop" hidden>

        <div class="profile-card">

            <span class="avatar" id="pf-av"></span>

            <div>

                <b id="pf-name"></b>

                <small id="pf-role"></small>

                <span
                    class="tag"
                    style="margin:6px 0 0"
                >
                    Demo account
                </span>

            </div>

        </div>

        <div class="pop-foot">
    <a class="link" id="profile-link" href="#/profile" hidden>
        My Profile
    </a>
    <button class="link" data-signout type="button">Sign out</button>
</div>

    </div>

</div>
`;