// Module contract: pages/<id>/<id>.html + pages/<id>/<id>.js
// + pages/<id>/<id>.css.
// Scope every CSS rule under [data-module="<id>"].

let cleanup = null, cssEl = null, token = 0;

function cleanModuleHTML(html) {
    return html.replace(
        /<!--\s*Code injected by live-server\s*-->\s*<script\b[^>]*>[\s\S]*?<\/script>/gi,
        ''
    );
}

// Clears the current module (used when a role may not open the requested page).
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

export async function loadModule(id, container, ctx) {
    const mine = ++token;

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

    container.dataset.module = id;

    try {
        const res = await fetch(`pages/${id}/${id}.html`, {
            cache: 'no-store'
        });

        if (!res.ok) throw new Error(res.status);

        const html = await res.text();

        if (mine !== token) return;

        container.innerHTML = cleanModuleHTML(html);

        const css = document.createElement('link');

        css.rel = 'stylesheet';
        css.href = `pages/${id}/${id}.css`;

        document.head.append(css);
        cssEl = css;

        const mod = await import(`../pages/${id}/${id}.js`);

        if (mine !== token) return;

        cleanup = (await mod.init?.(container, ctx)) || null;

        container.classList.remove('page-enter');
        void container.offsetWidth;
        container.classList.add('page-enter');

    } catch (e) {
        console.warn('Module failed to load:', id, e);

        container.innerHTML = `
            <div class="ph">
                <h2>Page unavailable</h2>
                <p>This module could not be loaded.</p>
            </div>
        `;
    }
}