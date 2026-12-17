# VAAL Management Suite: role-based frontend demo
HTML, CSS and vanilla JS only. No build step.

## Run
Open the folder in VS Code, right-click `index.html`, "Open with Live Server" (or `python3 -m http.server`). A server is required (ES modules + fetch).

## Brand assets (REQUIRED for the hero)
Authorized photographs are not bundled. Add:
- `assets/images/hero-desktop.webp` (wide panoramic, about 1920x730, aspect 21:8)
- `assets/images/hero-mobile.webp` (portrait, aspect 4:5, about 900x1125)
Until added, the hero shows a plain olive/charcoal panel. Do not use watermarked images.

## Structure
`css/` tokens, layout, components, home, ai-assistant, preview, responsive. `js/` app, router, config (navigation), `components/` (header, ai-assistant, device-preview). `pages/<module>/` per-module HTML, JS, CSS.

## Integrating a module
Edit only `pages/<id>/` (dashboard, properties, bookings, tenants, landlords, finance):
1. Replace `<id>.html` markup (no sidebar/header).
2. Put styles in `<id>.css`, every rule under `[data-module="<id>"]`.
3. `<id>.js` exports `init(container, ctx)`; attach listeners there and return a cleanup function (called on navigation, preventing duplicates). `ctx.go('#/route')` navigates, `ctx.ai` controls the assistant.
4. Nested routes (e.g. `#/properties/42`) load the same module; read `location.hash` in `init` and listen to `hashchange` (remove it in cleanup).
5. Use tokens from `css/tokens.css`; reuse `.btn`, `.link`, `.ph` from `components.css`.
New top-level modules: add to `NAV` in `js/config.js` and create the folder.

## Roles and access (demo)
Four roles: Administrator (the former Super Admin), Property Manager, Landlord, Tenant.
- `js/access.js` is the single place for roles, the capability matrix, per-manager permission flags (`vaal.access.v1`), scoped data reads and every guarded write.
- `js/config.js` holds the navigation per role; `js/app.js` refuses routes the role does not have; `js/router.js` only loads the original `pages/` modules for the Administrator.
- `portals/landlord`, `portals/tenant`, `portals/manager` each have their own HTML, CSS and JS. They read and write the same storage keys as the Administrator modules.
- Maintenance requests use one new shared key, `vaal.maintenance.v1`, and are shown to the Administrator in Properties & Units > unit > Maintenance.
- All checks run in the browser. They are demonstration controls, not production security; production enforcement needs a backend.

## Login (demo)
`js/main.js` is the entry point. It shows the login flow (`js/components/login.js`, `css/login.css`) and loads `js/app.js` only after sign-in.
Flow: pick a role (Administrator, Landlord, Property Manager, Tenant) -> "Send OTP" -> enter the dummy code **123456** -> "Logged in successfully" -> workspace.
Roles, sample accounts and the dummy OTP live in `js/auth.js`. The session is a flag in `sessionStorage` (cleared when the tab closes). "Sign out" is in the profile menu. Nothing is sent or verified on a server.

## Notes
All content, notifications and AI replies are simulated demonstration data. The device preview (`js/components/device-preview.js`) is presentation-only and removable (it is started from `js/main.js`).
