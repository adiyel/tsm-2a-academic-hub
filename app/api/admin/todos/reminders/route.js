import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { runTodoReminders } from '@/lib/todo-reminders';

export const dynamic = 'force-dynamic';

// { mode: 'preview' } counts who would be reminded without sending anything.
// { mode: 'send' } sends the reminders now and skips today's automatic run, so nobody gets two.
export async function POST(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const send = body?.mode === 'send';
  try {
    return NextResponse.json(await runTodoReminders({ dryRun: !send, force: send }));
  } catch (err) {
    console.error('To-do reminders failed:', err);
    return NextResponse.json({ error: 'Could not check the reminders. Has the update 7 migration been run?' }, { status: 500 });
  }
}
