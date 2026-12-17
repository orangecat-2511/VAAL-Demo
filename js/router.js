import { getSession } from './auth.js';

// Module contract:
// pages/<id>/<id>.html
// pages/<id>/<id>.css
// pages/<id>/<id>.js
//
// Role portals:
// portals/<portal>/<portal>.html
// portals/<portal>/<portal>.css
// portals/<portal>/<portal>.js

let cleanup = null;
let cssEl = null;
let token = 0;

function cleanModuleHTML(html) {
    return html.replace(
        /<!--\s*Code injected by live-server\s*-->\s*<script\b[^>]*>[\s\S]*?<\/script>/gi,
        ''
    );
}

// Clears the current module and invalidates pending loads.

export function unloadModule(container) {
    token++;

    if (cleanup) {
        try {
            cleanup();
        } catch (e) {
            console.warn(e);
        }

        cleanup = null;
    }

    cssEl?.remove();
    cssEl = null;

    delete container.dataset.module;
}

// Loads Administrator modules or role-specific portals.

export async function loadModule(
    id,
    container,
    ctx,
    base = `pages/${id}/${id}`
) {
    unloadModule(container);

    const mine = token;
    const session = getSession();

    const allowedBase = session?.role === 'administrator'
        ? `pages/${id}/${id}`
        : `portals/${session?.role}/${session?.role}`;

    // Prevent loading modules belonging to another role.

    if (!session || base !== allowedBase) {
        container.innerHTML = `
            <div class="ph">
                <h2>Access denied</h2>
                <p>Your role does not have access to this module.</p>
            </div>
        `;

        return;
    }

    container.dataset.module = id;

    try {
        const res = await fetch(`${base}.html`, {
            cache: 'no-store'
        });

        if (!res.ok) {
            throw new Error(res.status);
        }

        const html = await res.text();

        if (mine !== token) return;

        container.innerHTML = cleanModuleHTML(html);

        const css = document.createElement('link');

        css.rel = 'stylesheet';
        css.href = `${base}.css`;

        document.head.append(css);
        cssEl = css;

        const mod = await import(`../${base}.js`);

        if (mine !== token) return;

        const nextCleanup =
            (await mod.init?.(container, ctx)) || null;

        if (mine !== token) {
            if (typeof nextCleanup === 'function') {
                try {
                    nextCleanup();
                } catch (e) {
                    console.warn(e);
                }
            }

            return;
        }

        cleanup = nextCleanup;

        container.classList.remove('page-enter');

        void container.offsetWidth;

        container.classList.add('page-enter');

    } catch (e) {
        if (mine !== token) return;

        console.warn('Module failed to load:', id, e);

        container.innerHTML = `
            <div class="ph">
                <h2>Page unavailable</h2>
                <p>This module could not be loaded.</p>
            </div>
        `;
    }
}