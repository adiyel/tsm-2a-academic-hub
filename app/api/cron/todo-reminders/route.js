import { NextResponse } from 'next/server';
import { runTodoReminders } from '@/lib/todo-reminders';

export const dynamic = 'force-dynamic';

// The morning to-do reminder. The 7 AM job in vercel.json already runs it (through /api/cron/reminders),
// so this address is only for an outside timer. It sends at most once a day, so calling it twice is harmless.
// Header: Authorization: Bearer <CRON_SECRET>
export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  try {
    return NextResponse.json(await runTodoReminders());
  } catch (err) {
    console.error('To-do reminder job failed:', err);
    return NextResponse.json({ error: 'Failed.' }, { status: 500 });
  }
}
