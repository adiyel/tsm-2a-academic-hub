// Database functions for Quick Alerts history and the class to-do list.
import { sql, query } from '@/lib/db';

const MISSING_TABLE = '42P01'; // the migration has not been run yet

/* ============================== QUICK ALERTS ============================== */

const mapAlert = (r) => ({
  id: r.id,
  type: r.type,
  subjectId: r.subject_id,
  subjectName: r.subject_name || '',
  title: r.title,
  body: r.body || '',
  url: r.url,
  important: r.important,
  sentCount: r.sent_count,
  failedCount: r.failed_count,
  createdAt: r.created_at,
});

// Returns the saved row, or null when the history table does not exist yet
// (the alert is still sent, it just is not remembered).
export async function createClassAlert(a) {
  try {
    const { rows } = await sql`
      INSERT INTO class_alerts (type, subject_id, subject_name, title, body, url, important)
      VALUES (${a.type}, ${a.subjectId}, ${a.subjectName || null}, ${a.title}, ${a.body}, ${a.url}, ${Boolean(a.important)})
      RETURNING *`;
    return mapAlert(rows[0]);
  } catch (err) {
    if (err?.code === MISSING_TABLE) return null;
    throw err;
  }
}

export async function finishClassAlert(id, { sent = 0, failed = 0 } = {}) {
  await sql`UPDATE class_alerts SET sent_count = ${sent}, failed_count = ${failed} WHERE id = ${Number(id)}`;
}

// The exact same notice sent in the last two minutes is almost certainly a double tap.
export async function wasJustSent(title, body) {
  try {
    const { rows } = await sql`
      SELECT 1 FROM class_alerts
      WHERE title = ${title} AND body = ${body} AND created_at > NOW() - INTERVAL '2 minutes'
      LIMIT 1`;
    return rows.length > 0;
  } catch (err) {
    if (err?.code === MISSING_TABLE) return false;
    throw err;
  }
}

export async function listClassAlerts(limit = 10) {
  try {
    const { rows } = await sql`SELECT * FROM class_alerts ORDER BY created_at DESC LIMIT ${Number(limit)}`;
    return rows.map(mapAlert);
  } catch (err) {
    if (err?.code === MISSING_TABLE) return [];
    throw err;
  }
}

/* ================================ TO-DO LIST ================================ */

const mapTodo = (r) => ({
  id: r.id,
  title: r.title,
  details: r.details || '',
  subjectId: r.subject_id,
  subjectName: r.subject_name || '',
  subjectCode: r.subject_code || '',
  subjectColor: r.subject_color || '',
  dueAt: r.due_at || null,
  archived: Boolean(r.archived),
  createdAt: r.created_at,
});

// What students (and visitors who are not logged in) see: open items, with this student's ticks.
export async function listTodosForStudent(userId) {
  const { rows } = await sql`
    SELECT t.*, s.name AS subject_name, s.code AS subject_code, s.color AS subject_color,
           (c.user_id IS NOT NULL) AS done
    FROM todos t
    LEFT JOIN subjects s ON s.id = t.subject_id
    LEFT JOIN todo_checks c ON c.todo_id = t.id AND c.user_id = ${Number(userId) || 0}
    WHERE t.archived = FALSE
    ORDER BY t.due_at ASC NULLS LAST, t.created_at DESC`;
  return rows.map((r) => ({ ...mapTodo(r), done: Boolean(r.done) }));
}

// Everything, with how many students ticked each item.
export async function listTodosAdmin() {
  const { rows } = await sql`
    SELECT t.*, s.name AS subject_name, s.code AS subject_code, s.color AS subject_color,
           (SELECT COUNT(*)::int FROM todo_checks c WHERE c.todo_id = t.id) AS done_count
    FROM todos t
    LEFT JOIN subjects s ON s.id = t.subject_id
    ORDER BY t.archived ASC, t.due_at ASC NULLS LAST, t.created_at DESC`;
  const total = (await sql`SELECT COUNT(*)::int AS n FROM users`).rows[0]?.n ?? 0;
  return { todos: rows.map((r) => ({ ...mapTodo(r), doneCount: r.done_count })), totalStudents: total };
}

async function getTodo(id) {
  const { rows } = await sql`
    SELECT t.*, s.name AS subject_name, s.code AS subject_code, s.color AS subject_color
    FROM todos t LEFT JOIN subjects s ON s.id = t.subject_id WHERE t.id = ${Number(id)}`;
  return rows[0] ? mapTodo(rows[0]) : null;
}

export async function createTodo({ title, details, subjectId, dueAt }) {
  const { rows } = await sql`
    INSERT INTO todos (title, details, subject_id, due_at)
    VALUES (${title}, ${details || null}, ${subjectId ?? null}, ${dueAt ?? null})
    RETURNING id`;
  return getTodo(rows[0].id);
}

// Only the keys present in `values` change (so "archive" never touches the title).
const COLUMNS = { title: 'title', details: 'details', subjectId: 'subject_id', dueAt: 'due_at', archived: 'archived' };

export async function updateTodo(id, values) {
  const sets = [];
  const params = [];
  for (const [key, column] of Object.entries(COLUMNS)) {
    if (!Object.prototype.hasOwnProperty.call(values, key)) continue;
    params.push(key === 'details' ? values[key] || null : values[key]);
    sets.push(`${column} = $${params.length}`);
  }
  if (sets.length === 0) return getTodo(id);
  params.push(Number(id));
  const { rowCount } = await query(`UPDATE todos SET ${sets.join(', ')} WHERE id = $${params.length}`, params);
  return rowCount ? getTodo(id) : null;
}

export async function deleteTodo(id) {
  await sql`DELETE FROM todos WHERE id = ${Number(id)}`;
  return true;
}

// Tick or untick one item for one student.
export async function setTodoChecked(todoId, userId, checked) {
  const { rows } = await sql`SELECT archived FROM todos WHERE id = ${Number(todoId)}`;
  if (!rows[0] || rows[0].archived) return { error: 'That item is no longer on the list.', status: 404 };
  if (checked) {
    await sql`
      INSERT INTO todo_checks (todo_id, user_id) VALUES (${Number(todoId)}, ${Number(userId)})
      ON CONFLICT (todo_id, user_id) DO NOTHING`;
  } else {
    await sql`DELETE FROM todo_checks WHERE todo_id = ${Number(todoId)} AND user_id = ${Number(userId)}`;
  }
  return { ok: true };
}

/* ============================ TO-DO REMINDERS ============================ */

// Open items due in the next three days (the caller keeps only "today" and "tomorrow" in Manila time).
export async function listUpcomingTodos(now = new Date()) {
  try {
    const { rows } = await sql`
      SELECT t.id, t.title, t.due_at, s.name AS subject_name, s.code AS subject_code
      FROM todos t
      LEFT JOIN subjects s ON s.id = t.subject_id
      WHERE t.archived = FALSE AND t.due_at > ${now.toISOString()}::timestamptz
        AND t.due_at < ${now.toISOString()}::timestamptz + INTERVAL '3 days'
      ORDER BY t.due_at ASC`;
    return rows.map((r) => ({
      id: r.id, title: r.title, dueAt: r.due_at, subjectName: r.subject_name || '', subjectCode: r.subject_code || '',
    }));
  } catch (err) {
    if (err?.code === MISSING_TABLE) return [];
    throw err;
  }
}

// Every phone that may receive to-do reminders, with the student it belongs to.
// Students who switched "To-do reminders" off are left out.
export async function listReminderSubscriptions() {
  try {
    const { rows } = await sql`
      SELECT ps.user_id, ps.endpoint, ps.p256dh, ps.auth
      FROM push_subscriptions ps
      JOIN users u ON u.id = ps.user_id
      WHERE COALESCE((u.notification_prefs ->> 'todo_reminders')::boolean, TRUE)`;
    return rows;
  } catch (err) {
    if (err?.code !== '42703') throw err; // preferences column missing: send to everyone
    const { rows } = await sql`SELECT user_id, endpoint, p256dh, auth FROM push_subscriptions`;
    return rows;
  }
}

// Which of these items each student has already ticked: Map(userId -> Set(todoId)).
export async function listChecksFor(todoIds) {
  const map = new Map();
  if (!todoIds.length) return map;
  const { rows } = await query('SELECT todo_id, user_id FROM todo_checks WHERE todo_id = ANY($1::int[])', [todoIds]);
  for (const r of rows) {
    if (!map.has(r.user_id)) map.set(r.user_id, new Set());
    map.get(r.user_id).add(r.todo_id);
  }
  return map;
}

/* ======================= NOTIFICATION COVERAGE (admin) ======================= */

// How many students can actually be reached by a push notification:
// { total, withNotifications, receivingClassUpdates, missing: [{ id, name }] }
// "missing" are the students with no device turned on, for the admin to nudge in person.
export async function getNotificationCoverage() {
  const read = async (withPrefs) => {
    const { rows } = withPrefs
      ? await sql`
          SELECT u.id, COALESCE(NULLIF(TRIM(u.display_name), ''), u.email) AS name,
                 EXISTS (SELECT 1 FROM push_subscriptions ps WHERE ps.user_id = u.id) AS has_push,
                 COALESCE((u.notification_prefs ->> 'class_updates')::boolean, TRUE) AS wants_class_updates
          FROM users u ORDER BY LOWER(COALESCE(NULLIF(TRIM(u.display_name), ''), u.email))`
      : await sql`
          SELECT u.id, COALESCE(NULLIF(TRIM(u.display_name), ''), u.email) AS name,
                 EXISTS (SELECT 1 FROM push_subscriptions ps WHERE ps.user_id = u.id) AS has_push,
                 TRUE AS wants_class_updates
          FROM users u ORDER BY LOWER(COALESCE(NULLIF(TRIM(u.display_name), ''), u.email))`;
    return rows;
  };

  let rows;
  try {
    rows = await read(true);
  } catch (err) {
    if (err?.code !== '42703') throw err; // preferences column missing: count everyone as wanting class updates
    rows = await read(false);
  }

  return {
    total: rows.length,
    withNotifications: rows.filter((r) => r.has_push).length,
    receivingClassUpdates: rows.filter((r) => r.has_push && r.wants_class_updates).length,
    missing: rows.filter((r) => !r.has_push).map((r) => ({ id: r.id, name: r.name })),
  };
}

/* ============================= SUGGESTION BOX ============================= */

const mapSuggestion = (r) => ({
  id: r.id,
  category: r.category,
  message: r.message,
  status: r.status,
  sender: r.user_id ? (r.sender_name || 'A student') : null, // null = sent without a name
  createdAt: r.created_at,
});

// userId is saved only when the student chose to put their name on it.
export async function createSuggestion({ userId, category, message }) {
  const { rows } = await sql`
    INSERT INTO suggestions (user_id, category, message)
    VALUES (${userId ?? null}, ${category}, ${message})
    RETURNING id, user_id, category, message, status, created_at`;
  return mapSuggestion(rows[0]);
}

export async function listSuggestions(limit = 300) {
  const { rows } = await sql`
    SELECT s.*, COALESCE(NULLIF(TRIM(u.display_name), ''), u.email) AS sender_name
    FROM suggestions s
    LEFT JOIN users u ON u.id = s.user_id
    ORDER BY (s.status = 'new') DESC, s.created_at DESC
    LIMIT ${Number(limit)}`;
  return rows.map(mapSuggestion);
}

export async function setSuggestionStatus(id, status) {
  const { rowCount } = await sql`UPDATE suggestions SET status = ${status} WHERE id = ${Number(id)}`;
  return rowCount > 0;
}

export async function deleteSuggestion(id) {
  const { rowCount } = await sql`DELETE FROM suggestions WHERE id = ${Number(id)}`;
  return rowCount > 0;
}
