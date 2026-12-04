import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { getExam, replaceExam } from '@/lib/db';
import { validateExamPayload } from '@/lib/validate';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function guard(params) {
  if (!(await isAdmin())) {
    return { response: NextResponse.json({ error: 'Unauthorized.' }, { status: 401 }) };
  }
  const { examId } = await params;
  if (!UUID.test(examId)) {
    return { response: NextResponse.json({ error: 'Exam not found.' }, { status: 404 }) };
  }
  return { examId };
}

export async function GET(_req, { params }) {
  const g = await guard(params);
  if (g.response) return g.response;

  const exam = await getExam(g.examId);
  if (!exam) return NextResponse.json({ error: 'Exam not found.' }, { status: 404 });
  return NextResponse.json({ exam });
}

export async function PUT(req, { params }) {
  const g = await guard(params);
  if (g.response) return g.response;

  const body = await req.json().catch(() => null);
  const result = validateExamPayload(body);
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });

  try {
    const ok = await replaceExam(g.examId, result.value);
    if (!ok) return NextResponse.json({ error: 'Exam not found.' }, { status: 404 });
    return NextResponse.json({ success: true, examId: g.examId });
  } catch (err) {
    console.error('Could not save exam:', err);
    return NextResponse.json({ error: 'Could not save the exam. Please try again.' }, { status: 500 });
  }
}
