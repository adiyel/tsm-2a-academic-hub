import { NextResponse } from 'next/server';
import { listElectionsPublic } from '@/lib/db-community';
import { maybeDispatchDueElectionNotifications } from '@/lib/election-notify';

export const dynamic = 'force-dynamic';

// Published elections for the Officers page. Opening this page also nudges any election notice that is due.
export async function GET() {
  try {
    await maybeDispatchDueElectionNotifications();
    return NextResponse.json({ elections: await listElectionsPublic() });
  } catch (err) {
    if (err?.code === '42P01') return NextResponse.json({ elections: [] }); // migration not run yet
    console.error('Could not load elections:', err.message);
    return NextResponse.json({ error: 'Could not load the elections.' }, { status: 500 });
  }
}
