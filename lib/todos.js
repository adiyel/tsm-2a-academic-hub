// Rules for the class to-do list, kept separate from the database so they are easy to test.
import { parseManilaInput, daysUntil, formatShortDate, formatTime } from '@/lib/datetime';

// body: { title, details, subjectId, dueAt, archived }
// partial = true (editing): only the keys that are present are checked and returned.
export function validateTodoPayload(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object') return { error: 'Invalid payload.' };
  const has = (k) => Object.prototype.hasOwnProperty.call(body, k);
  const value = {};

  if (!partial || has('title')) {
    const title = String(body.title ?? '').trim();
    if (title.length < 3) return { error: 'Write what needs to get done (at least 3 characters).' };
    if (title.length > 140) return { error: 'The title is too long (max 140 characters).' };
    value.title = title;
  }

  if (!partial || has('details')) {
    const details = String(body.details ?? '').trim();
    if (details.length > 500) return { error: 'The details are too long (max 500 characters).' };
    value.details = details;
  }

  if (!partial || has('subjectId')) {
    if (body.subjectId === null || body.subjectId === undefined || body.subjectId === '') {
      value.subjectId = null;
    } else {
      const id = Number(body.subjectId);
      if (!Number.isInteger(id) || id <= 0) return { error: 'That subject is not valid.' };
      value.subjectId = id;
    }
  }

  if (!partial || has('dueAt')) {
    if (!body.dueAt) {
      value.dueAt = null;
    } else {
      const parsed = parseManilaInput(body.dueAt); // typed in Philippine time
      if (!parsed) return { error: 'The due date is not valid.' };
      value.dueAt = parsed.toISOString();
    }
  }

  if (has('archived')) value.archived = Boolean(body.archived);

  if (partial && Object.keys(value).length === 0) return { error: 'Nothing to change.' };
  return { value };
}

// How a due date should look to students: { label, tone }.
// tone: 'overdue' | 'today' | 'soon' | 'later' | 'none'
export function dueInfo(dueAt, now = new Date()) {
  if (!dueAt) return { label: '', tone: 'none' };
  const due = new Date(dueAt);
  if (Number.isNaN(due.getTime())) return { label: '', tone: 'none' };

  const days = daysUntil(due, now);
  const when = `${formatShortDate(due)}, ${formatTime(due)}`;
  if (due.getTime() < now.getTime()) return { label: `Overdue · was due ${when}`, tone: 'overdue' };
  if (days === 0) return { label: `Due today, ${formatTime(due)}`, tone: 'today' };
  if (days === 1) return { label: `Due tomorrow, ${formatTime(due)}`, tone: 'soon' };
  if (days <= 3) return { label: `Due ${when}`, tone: 'soon' };
  return { label: `Due ${when}`, tone: 'later' };
}

// Open items first (overdue, then soonest due, then no date), finished items last.
export function sortTodos(items) {
  const rank = (t) => (t.done ? 2 : 0);
  const due = (t) => (t.dueAt ? new Date(t.dueAt).getTime() : Number.MAX_SAFE_INTEGER);
  return [...items].sort((a, b) => rank(a) - rank(b) || due(a) - due(b) || b.id - a.id);
}
