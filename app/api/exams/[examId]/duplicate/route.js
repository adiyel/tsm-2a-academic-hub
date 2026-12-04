import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { duplicateExam } from '@/lib/db';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(_req, { params }) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  const { examId } = await params;
  if (!UUID.test(examId)) {
    return NextResponse.json({ error: 'Exam not found.' }, { status: 404 });
  }

  try {
    const newId = await duplicateExam(examId);
    if (!newId) return NextResponse.json({ error: 'Exam not found.' }, { status: 404 });
    return NextResponse.json({ success: true, examId: newId }, { status: 201 });
  } catch (err) {
    console.error('Could not duplicate exam:', err);
    return NextResponse.json({ error: 'Could not duplicate the exam.' }, { status: 500 });
  }
}
