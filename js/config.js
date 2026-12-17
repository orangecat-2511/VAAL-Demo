const I = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const ICONS = {
  home: I('<path d="M3 11l9-8 9 8M5 10v10h14V10"/>'), dash: I('<path d="M3 3v18h18M7 15l4-4 3 3 5-6"/>'),
  prop: I('<path d="M4 21V5l8-3v19M12 9h8v12M8 8h1M8 12h1M8 16h1"/>'), book: I('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  ten: I('<circle cx="9" cy="8" r="3"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M17 11a3 3 0 100-6"/>'), land: I('<path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6"/>'),
  fin: I('<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>'),
  search: I('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'), bell: I('<path d="M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8M10 21h4"/>'),
  user: I('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'), menu: I('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  close: I('<path d="M6 6l12 12M18 6L6 18"/>'), more: I('<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'),
  sparkles: I('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>'),
  logout: I('<path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3M10 8l-4 4 4 4M6 12h10"/>'),
  panel: I('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>'), send: I('<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>'),
};
export const NAV = [
  { id: 'home', label: 'Home', title: 'Workspace', route: '#/home', icon: 'home' },
  { id: 'dashboard', label: 'Executive Dashboard', title: 'Executive Dashboard', route: '#/dashboard', icon: 'dash' },
  { id: 'properties', label: 'Properties & Units', title: 'Properties & Units', route: '#/properties', icon: 'prop' },
  { id: 'bookings', label: 'Central Booking', title: 'Central Booking System', route: '#/bookings', icon: 'book' },
  { id: 'tenants', label: 'Tenants', title: 'Tenants', route: '#/tenants', icon: 'ten' },
  { id: 'landlords', label: 'Landlords', title: 'Landlords', route: '#/landlords', icon: 'land' },
  { id: 'finance', label: 'Finance', title: 'Finance', route: '#/finance', icon: 'fin' },
];
export const MORE = ['dashboard', 'tenants', 'landlords', 'finance'];
export const SUGGEST = ['What can I manage through this platform?', 'How do I access the business modules?', 'How can VAAL Intelligence assist me?'];
