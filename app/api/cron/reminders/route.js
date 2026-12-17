import { NextResponse } from 'next/server';
import { listExamsBetween } from '@/lib/db';
import { notifyAll } from '@/lib/push';
import { dispatchDueElectionNotifications } from '@/lib/election-notify';
import { runTodoReminders } from '@/lib/todo-reminders';
import { manilaDayKey, parseManilaInput, formatTime } from '@/lib/datetime';

export const dynamic = 'force-dynamic';

const DAY_MS = 24 * 60 * 60 * 1000;

// Called by Vercel Cron (see vercel.json):
//   ?when=tomorrow  -> every evening, for exams on the next day
//   ?when=today     -> every morning, for exams on the same day
// Vercel sends "Authorization: Bearer <CRON_SECRET>" automatically when CRON_SECRET is set.
export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const when = new URL(req.url).searchParams.get('when') === 'tomorrow' ? 'tomorrow' : 'today';

  // Midnight at the start of today in Manila, then the target day is 24 hours later if "tomorrow".
  const todayStart = parseManilaInput(manilaDayKey(new Date()));
  const start = new Date(todayStart.getTime() + (when === 'tomorrow' ? DAY_MS : 0));
  const end = new Date(start.getTime() + DAY_MS);

  // Election notices that are due ("voting opens soon", "voting is open") ride along with this job.
  const elections = await dispatchDueElectionNotifications().catch((err) => {
    console.error('Election notices failed:', err.message);
    return { sent: 0 };
  });

  // The morning run also sends the to-do reminders (items due today or tomorrow that a student has not ticked off).
  const todos = when === 'today'
    ? await runTodoReminders().catch((err) => {
        console.error('To-do reminders failed:', err.message);
        return { error: true };
      })
    : null;

  const exams = await listExamsBetween(start, end);
  if (exams.length === 0) return NextResponse.json({ when, exams: 0, sent: 0, elections: elections.sent, todos });

  const single = exams.length === 1;
  const result = await notifyAll({
    title: single ? `📝 ${exams[0].title} is ${when}` : `📝 ${exams.length} exams ${when}`,
    body: single ? formatTime(exams[0].date) : exams.map((e) => `${e.title} · ${formatTime(e.date)}`).join('\n'),
    url: exams.length === 1 ? `/quiz/${exams[0].examId}` : '/quiz',
    tag: `exam-${when}`,
    category: 'reminders',
  });

  return NextResponse.json({ when, exams: exams.length, ...result, todos });
}
