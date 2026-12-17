// The morning to-do reminder: one notification per student, listing only the items due today or
// tomorrow that this student has not ticked off yet.
import { getSetting, setSetting } from '@/lib/db';
import { sendPush } from '@/lib/push';
import { listUpcomingTodos, listReminderSubscriptions, listChecksFor } from '@/lib/db-classwork';
import { daysUntil, manilaDayKey, formatTime } from '@/lib/datetime';

const LAST_RUN_KEY = 'todo_reminders_last_run';

// items: [{ title, subjectName, subjectCode, dueAt, day }] where day is 0 (today) or 1 (tomorrow).
// Returns { title, body } for the notification. The news comes first, as with every other notification.
export function composeTodoReminder(items) {
  const sorted = [...items].sort((a, b) => a.day - b.day || new Date(a.dueAt) - new Date(b.dueAt));
  const word = (day) => (day === 0 ? 'today' : 'tomorrow');

  if (sorted.length === 1) {
    const [item] = sorted;
    return {
      title: `⏰ Due ${word(item.day)}: ${item.title}`,
      body: [item.subjectCode || item.subjectName, formatTime(item.dueAt)].filter(Boolean).join(' · '),
    };
  }

  const today = sorted.filter((i) => i.day === 0).length;
  const tomorrow = sorted.length - today;
  const title = `⏰ ${[today && `${today} due today`, tomorrow && `${tomorrow} due tomorrow`].filter(Boolean).join(', ')}`;
  const shown = sorted.slice(0, 3).map((i) => i.title);
  const more = sorted.length - shown.length;
  return { title, body: [...shown, more > 0 ? `+${more} more` : ''].filter(Boolean).join(' · ') };
}

// Works out who to remind and sends it. dryRun only counts. Without force, it sends at most once per day,
// so a retried job or a manual "send now" never reminds anyone twice.
export async function runTodoReminders({ dryRun = false, force = false, now = new Date() } = {}) {
  const day = manilaDayKey(now);

  if (!dryRun && !force) {
    const last = await getSetting(LAST_RUN_KEY).catch(() => null);
    if (last?.day === day) return { skipped: 'Reminders were already sent today.', day };
  }

  const due = (await listUpcomingTodos(now))
    .map((t) => ({ ...t, day: daysUntil(t.dueAt, now) }))
    .filter((t) => t.day === 0 || t.day === 1);

  const result = { day, items: due.length, students: 0, devices: 0, sent: 0, failed: 0, removed: 0, enabled: true, sample: null };
  if (due.length === 0) {
    if (!dryRun) await markRun(day);
    return result;
  }

  const [subscriptions, checks] = await Promise.all([listReminderSubscriptions(), listChecksFor(due.map((t) => t.id))]);

  const byStudent = new Map();
  for (const sub of subscriptions) {
    if (!byStudent.has(sub.user_id)) byStudent.set(sub.user_id, []);
    byStudent.get(sub.user_id).push(sub);
  }

  const jobs = [];
  for (const [userId, subs] of byStudent) {
    const todo = due.filter((t) => !checks.get(userId)?.has(t.id));
    if (todo.length === 0) continue;
    jobs.push({ subs, items: todo, message: composeTodoReminder(todo) });
  }

  result.students = jobs.length;
  result.devices = jobs.reduce((n, j) => n + j.subs.length, 0);
  const best = [...jobs].sort((a, b) => b.items.length - a.items.length)[0];
  result.sample = best ? best.message : null;
  if (dryRun) return result;

  await Promise.all(jobs.map(async (job) => {
    const sent = await sendPush(job.subs, {
      ...job.message,
      url: '/',
      tag: `todo-reminder-${day}`, // a second reminder the same day replaces the first
      category: 'todo_reminders',
      important: false,
    });
    result.enabled = sent.enabled;
    result.sent += sent.sent;
    result.failed += sent.failed;
    result.removed += sent.removed;
  }));

  if (result.enabled) await markRun(day);
  return result;
}

async function markRun(day) {
  try {
    await setSetting(LAST_RUN_KEY, { day, at: new Date().toISOString() });
  } catch (err) {
    console.error('Could not record the to-do reminder run:', err.message);
  }
}
