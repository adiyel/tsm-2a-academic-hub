// A readable copy of the site's data, for Admin → Backup. Read-only: it never changes anything.
import { query } from '@/lib/db';

// Left out on purpose:
//  - images: the photos are binary files and would make the download too big (re-upload them if ever lost)
//  - push_subscriptions: each phone's private notification address; students just turn notifications on again
//  - login_attempts: short-lived anti-guessing counters
const SKIP_TABLES = new Set(['images', 'push_subscriptions', 'login_attempts']);
const SKIP_COLUMNS = { users: new Set(['password_hash']) }; // password hashes are never exported
const SECRET_KEY = /token|secret|password|private|api[_-]?key/i;

const quote = (name) => `"${String(name).replace(/"/g, '""')}"`;

// Settings (for example the Facebook and Instagram connections) hold access tokens. Blank them out.
export function redactSecrets(value) {
  if (Array.isArray(value)) return value.map(redactSecrets);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, v] of Object.entries(value)) out[key] = SECRET_KEY.test(key) && v ? '[hidden]' : redactSecrets(v);
    return out;
  }
  return value;
}

export async function buildBackup(now = new Date()) {
  const { rows: tables } = await query(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`
  );

  const data = {};
  const counts = {};
  for (const { table_name: name } of tables) {
    if (SKIP_TABLES.has(name)) continue;
    const { rows } = await query(`SELECT * FROM ${quote(name)}`);
    const hide = SKIP_COLUMNS[name];
    data[name] = rows.map((row) => {
      const copy = {};
      for (const [column, value] of Object.entries(row)) {
        if (hide && hide.has(column)) continue;
        copy[column] = name === 'site_settings' && column === 'value' ? redactSecrets(value) : value;
      }
      return copy;
    });
    counts[name] = rows.length;
  }

  return {
    backup: {
      site: 'TSM 2A Academic Hub',
      createdAt: now.toISOString(),
      note: 'A readable copy of the data. Password hashes, access tokens, notification addresses and uploaded photos are not included.',
      rows: counts,
    },
    tables: data,
  };
}
