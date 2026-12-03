export function fmtManila(iso, opts = {}) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', {
    timeZone: 'Asia/Manila',
    ...opts,
  });
}

export function fmtManilaTime(iso) {
  return fmtManila(iso, { hour: 'numeric', minute: '2-digit' });
}

export function fmtManilaDate(iso) {
  return fmtManila(iso, { weekday: 'long', month: 'long', day: 'numeric' });
}
