import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { getExam, replaceExam, setExamPublished } from '@/lib/db';
import { validateExamPayload } from '@/lib/validate';
import { notifyNewExam } from '@/lib/push';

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
    const before = await getExam(g.examId);
    const ok = await replaceExam(g.examId, result.value);
    if (!ok) return NextResponse.json({ error: 'Exam not found.' }, { status: 404 });

    // Only a quiz that just went from draft to published is news. Fixing a typo is not.
    let push = null;
    if (result.value.published && before && !before.published && body.notify !== false) {
      push = await notifyNewExam({ ...result.value, examId: g.examId, questionCount: result.value.questions.length });
    }
    return NextResponse.json({ success: true, examId: g.examId, push });
  } catch (err) {
    console.error('Could not save exam:', err);
    return NextResponse.json({ error: 'Could not save the exam. Please try again.' }, { status: 500 });
  }
}

// Quick publish / unpublish from the quiz list.
export async function PATCH(req, { params }) {
  const g = await guard(params);
  if (g.response) return g.response;

  const body = await req.json().catch(() => null);
  if (typeof body?.published !== 'boolean') {
    return NextResponse.json({ error: 'Send { "published": true } or { "published": false }.' }, { status: 400 });
  }

  try {
    const before = await getExam(g.examId);
    if (!before) return NextResponse.json({ error: 'Exam not found.' }, { status: 404 });

    await setExamPublished(g.examId, body.published);

    let push = null;
    if (body.published && !before.published && body.notify !== false) {
      push = await notifyNewExam({ ...before, examId: g.examId, questionCount: before.questions.length });
    }
    return NextResponse.json({ success: true, published: body.published, push });
  } catch (err) {
    console.error('Could not change publish state:', err);
    return NextResponse.json({ error: 'Could not update the quiz.' }, { status: 500 });
  }
}
