import { NextResponse } from 'next/server';
import { listOfficers } from '@/lib/db-community';

export const dynamic = 'force-dynamic';

// Public: current officers and earlier terms.
export async function GET() {
  try {
    return NextResponse.json(await listOfficers());
  } catch (err) {
    if (err?.code === '42P01') return NextResponse.json({ current: [], past: [] }); // migration not run yet
    console.error('Could not load officers:', err.message);
    return NextResponse.json({ error: 'Could not load the officers.' }, { status: 500 });
  }
}
