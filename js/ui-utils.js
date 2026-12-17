// Small formatting helpers shared by the role portals (no layout, no styling).
export const esc = value =>
  String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

export const money = value =>
  'KES ' + Number(value || 0).toLocaleString('en-KE', { maximumFractionDigits: 0 });

export const fmtDate = value =>
  value
    ? new Date(String(value).length > 10 ? value : `${value}T12:00:00`)
        .toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';

// Status text -> one of: ok, warn, bad, info, mute (class names used by portal CSS).
export const tone = status => ({
  Active: 'ok', Paid: 'ok', Occupied: 'ok', Reconciled: 'ok', Resolved: 'ok', Confirmed: 'ok', 'Up to date': 'ok', Verified: 'ok',
  Pending: 'warn', Partial: 'warn', Expiring: 'warn', Outstanding: 'warn', Scheduled: 'warn', Approved: 'info',
  'Pending approval': 'warn', Submitted: 'warn', Reserved: 'warn', 'In progress': 'info', 'Checked-in': 'info',
  Overdue: 'bad', Rejected: 'bad', Cancelled: 'bad', Urgent: 'bad', High: 'warn',
  Ended: 'mute', Expired: 'mute', Available: 'info', Closed: 'mute'
}[status] || 'mute');

export const pill = status => `<span class="pill ${tone(status)}">${esc(status)}</span>`;

export const daysUntil = value => {
  if (!value) return null;
  const a = new Date(`${value}T12:00:00`);
  const b = new Date();
  b.setHours(12, 0, 0, 0);
  return Math.round((a - b) / 86400000);
};
