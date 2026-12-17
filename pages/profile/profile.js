import { getSession } from '../../js/auth.js';
import { navFor } from '../../js/config.js';

export function init(container, ctx) {

    const session = getSession();

    if (!session || session.role !== 'administrator') {
        container.innerHTML = `
            <div class="ph">
                <h2>Access denied</h2>
                <p>Your role does not have access to this page.</p>
            </div>
        `;

        return () => {};
    }

    const $ = selector =>
        container.querySelector(selector);

    $('#ap-initials').textContent =
        session.initials;

    $('#ap-name').textContent =
        session.name;

    $('#ap-title').textContent =
        session.title;

    $('#ap-fullname').textContent =
        session.name;

    $('#ap-email').textContent =
        session.identifier;

    $('#ap-id').textContent =
        session.userId;

    $('#ap-role').textContent =
        session.title;

    const permissions = $('#ap-permissions');

    permissions.replaceChildren();

    navFor(session.role)
        .filter(item =>
            item.id !== 'home' &&
            item.id !== 'profile'
        )
        .forEach(item => {

            const badge = document.createElement('span');

            badge.className = 'ap-permission';

            badge.textContent = item.label;

            permissions.appendChild(badge);
        });

    return () => {};
}