// All dates on the site are shown in Philippine time, no matter where the
// server (UTC on Vercel) or the visitor's phone happens to be.
export const TIME_ZONE = 'Asia/Manila';
const LOCALE = 'en-US';

export function toDate(value) {
  if (value === null || value === undefined || value === '') return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function format(value, options) {
  const d = toDate(value);
  if (!d) return '';
  return new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, ...options }).format(d);
}

export const formatShortDate = (v) => format(v, { month: 'short', day: 'numeric' });
export const formatDate = (v) => format(v, { month: 'short', day: 'numeric', year: 'numeric' });
export const formatLongDate = (v) => format(v, { weekday: 'long', month: 'long', day: 'numeric' });
export const formatTime = (v) => format(v, { hour: 'numeric', minute: '2-digit' });

export function formatDateTime(v) {
  const date = formatDate(v);
  if (!date) return '';
  return `${date}, ${formatTime(v)}`;
}

// "December 3 9:00 AM" style used by announcements.
export function formatPostedAt(v) {
  const date = format(v, { month: 'long', day: 'numeric' });
  if (!date) return '';
  return `${date} ${formatTime(v)}`;
}

function manilaDay(d) {
  const parts = new Intl.DateTimeFormat(LOCALE, {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(d);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return { y: get('year'), m: get('month'), d: get('day') };
}

// 'YYYY-MM-DD' for the calendar day in Manila.
export function manilaDayKey(value) {
  const d = toDate(value);
  if (!d) return '';
  const { y, m, d: day } = manilaDay(d);
  return `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// Whole calendar days from today to the given date, counted in Manila time.
export function daysUntil(value, now = new Date()) {
  const d = toDate(value);
  if (!d) return null;
  const a = manilaDay(d);
  const b = manilaDay(now);
  return Math.round((Date.UTC(a.y, a.m - 1, a.d) - Date.UTC(b.y, b.m - 1, b.d)) / 86400000);
}

const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})$/i;

// Turns what an admin types ("2026-12-10T09:00") into a real moment, treating
// anything without an explicit zone as Manila time (+08:00).
export function parseManilaInput(input) {
  if (input === null || input === undefined || input === '') return null;
  if (input instanceof Date) return Number.isNaN(input.getTime()) ? null : input;
  const s = String(input).trim();
  if (!s) return null;

  let d;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    d = new Date(`${s}T00:00:00+08:00`);
  } else if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}$/.test(s)) {
    d = new Date(`${s.replace(' ', 'T')}:00+08:00`);
  } else if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(s)) {
    d = new Date(`${s.replace(' ', 'T')}+08:00`);
  } else if (HAS_ZONE.test(s)) {
    d = new Date(s);
  } else {
    d = new Date(s);
  }
  return Number.isNaN(d.getTime()) ? null : d;
}

// Value for <input type="datetime-local"> in Manila time.
export function toManilaInputValue(value) {
  const d = toDate(value);
  if (!d) return '';
  const parts = new Intl.DateTimeFormat(LOCALE, {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(d);
  const get = (type) => parts.find((p) => p.type === type).value;
  const hour = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`;
}

// "just now", "5 min ago", "3 h ago", "2 days ago", then a plain date.
export function timeAgo(value, now = new Date()) {
  const d = toDate(value);
  if (!d) return '';
  const seconds = Math.max(0, Math.round((now.getTime() - d.getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return formatDate(d);
}

