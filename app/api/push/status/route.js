import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { listPushSubscriptions } from '@/lib/db';
import { pushEnabled } from '@/lib/push';

export const dynamic = 'force-dynamic';

// Does this student have notifications on for any device? The home page uses it to decide whether to
// show the gentle "turn on notifications" reminder. Visitors who are not logged in get { loggedIn: false }.
export async function GET(req) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ loggedIn: false });
  try {
    const subs = await listPushSubscriptions(student.userId);
    return NextResponse.json({ loggedIn: true, pushReady: Boolean(pushEnabled()), hasSubscription: subs.length > 0 });
  } catch (err) {
    console.error('Could not read notification status:', err.message);
    return NextResponse.json({ loggedIn: true, pushReady: false, hasSubscription: true }); // when unsure, do not nag
  }
}
