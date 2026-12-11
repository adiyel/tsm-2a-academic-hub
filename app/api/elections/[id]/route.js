import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { getElectionPublic } from '@/lib/db-community';

export const dynamic = 'force-dynamic';

// One election: candidates, the student's own votes, and results once voting has ended.
export async function GET(req, { params }) {
  const { id } = await params;
  const electionId = Number(id);
  if (!Number.isInteger(electionId) || electionId < 1) {
    return NextResponse.json({ error: 'Election not found.' }, { status: 404 });
  }
  const student = await getStudent(req);
  try {
    const data = await getElectionPublic(electionId, student?.userId ?? null);
    if (!data) return NextResponse.json({ error: 'Election not found.' }, { status: 404 });
    return NextResponse.json({ ...data, loggedIn: Boolean(student), serverTime: new Date().toISOString() });
  } catch (err) {
    console.error('Could not load election:', err.message);
    return NextResponse.json({ error: 'Could not load the election.' }, { status: 500 });
  }
}
