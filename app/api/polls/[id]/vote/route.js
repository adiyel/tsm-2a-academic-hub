import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { votePoll, undoPollVote } from '@/lib/db-community';

function reply(result) {
  if (result.error) return NextResponse.json({ error: result.error }, { status: result.status || 400 });
  return NextResponse.json({ ok: true });
}

// Vote, or change an earlier vote.
export async function POST(req, { params }) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ error: 'Log in to vote.' }, { status: 401 });

  const { id } = await params;
  const body = await req.json().catch(() => null);
  const pollId = Number(id);
  const optionId = Number(body?.optionId);
  if (!Number.isInteger(pollId) || !Number.isInteger(optionId)) {
    return NextResponse.json({ error: 'Choose one of the options.' }, { status: 400 });
  }
  try {
    return reply(await votePoll(pollId, student.userId, optionId));
  } catch (err) {
    console.error('Vote failed:', err);
    return NextResponse.json({ error: 'Could not save your vote. Please try again.' }, { status: 500 });
  }
}

// Undo the vote (uses one of the student's changes).
export async function DELETE(req, { params }) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });

  const { id } = await params;
  const pollId = Number(id);
  if (!Number.isInteger(pollId)) return NextResponse.json({ error: 'Poll not found.' }, { status: 404 });
  try {
    return reply(await undoPollVote(pollId, student.userId));
  } catch (err) {
    console.error('Undo failed:', err);
    return NextResponse.json({ error: 'Could not undo your vote. Please try again.' }, { status: 500 });
  }
}
