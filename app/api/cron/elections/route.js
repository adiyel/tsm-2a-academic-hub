import { NextResponse } from 'next/server';
import { dispatchDueElectionNotifications } from '@/lib/election-notify';

export const dynamic = 'force-dynamic';

// Sends due election notices. Call it as often as you can (an outside "pinger" every 5 minutes works well),
// with the header  Authorization: Bearer <CRON_SECRET>
export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  try {
    return NextResponse.json(await dispatchDueElectionNotifications());
  } catch (err) {
    console.error('Election cron failed:', err);
    return NextResponse.json({ error: 'Failed.' }, { status: 500 });
  }
}
