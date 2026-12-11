import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { listActivity } from '@/lib/db';
import { manilaDayKey, parseManilaInput } from '@/lib/datetime';

export const dynamic = 'force-dynamic';

const ONLINE_MS = 5 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// Who is using the site right now, and when each student was last active.
export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  try {
    const now = new Date();
    const todayStart = parseManilaInput(manilaDayKey(now)); // midnight today, Philippine time
    const weekStart = new Date(now.getTime() - 7 * DAY_MS);

    const students = (await listActivity()).map((s) => {
      const last = s.lastActiveAt ? new Date(s.lastActiveAt) : null;
      let status = 'none'; // nothing recorded yet
      if (last) {
        if (now - last <= ONLINE_MS) status = 'online';
        else if (last >= weekStart) status = 'recent';
        else status = 'idle';
      }
      return { ...s, status };
    });

    const summary = {
      total: students.length,
      onlineNow: students.filter((s) => s.status === 'online').length,
      activeToday: students.filter((s) => s.lastActiveAt && new Date(s.lastActiveAt) >= todayStart).length,
      activeWeek: students.filter((s) => s.lastActiveAt && new Date(s.lastActiveAt) >= weekStart).length,
      noActivity: students.filter((s) => s.status === 'none').length,
    };

    return NextResponse.json({ summary, students, serverTime: now.toISOString() });
  } catch (err) {
    console.error('Could not load activity:', err.message);
    return NextResponse.json(
      { error: 'Could not load activity. Has the database migration been run?' },
      { status: 500 }
    );
  }
}
