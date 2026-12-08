import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { getStudent } from '@/lib/student-auth';
import { listQuestions, createExam } from '@/lib/db';
import { notifyNewExam } from '@/lib/push';
import { validateExamPayload } from '@/lib/validate';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const url = new URL(req.url);
  const all = url.searchParams.get('all') === '1';
  const title = url.searchParams.get('title');
  const examId = url.searchParams.get('examId');

  // Admin path: fetch everything, including hidden questions
  if (all) {
    if (!(await isAdmin())) {
      return NextResponse.json(
        { error: 'Unauthorized.' },
        { status: 401 }
      );
    }

    const questions = await listQuestions({ activeOnly: false });

    return NextResponse.json({ questions });
  }

  // Student path: must be logged in
  const student = await getStudent(req);

  if (!student) {
    return NextResponse.json(
      { error: 'Unauthorized.' },
      { status: 401 }
    );
  }

  // Fetch all active questions
  let questions = await listQuestions({ activeOnly: true });

  // Filter by examId OR title
  if (examId) {
    questions = questions.filter(
      q => q.examId === examId || q.quizTitle === examId
    );
  } else if (title) {
    questions = questions.filter(
      q => q.quizTitle === title
    );
  }

  return NextResponse.json({ questions });
}

export async function POST(req) {
  if (!(await isAdmin())) {
    return NextResponse.json(
      { error: 'Unauthorized.' },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => null);

  // Create a new exam (from the quiz editor or a JSON import)
  const result = validateExamPayload(body);

  if (result.error) {
    return NextResponse.json(
      { error: result.error },
      { status: 400 }
    );
  }

  try {
    const examId = await createExam(result.value);

    // Tell students right away, unless it is a draft or the admin turned notifications off.
    let push = null;
    if (result.value.published && body.notify !== false) {
      push = await notifyNewExam({ ...result.value, examId, questionCount: result.value.questions.length });
    }
    return NextResponse.json({ success: true, examId, push }, { status: 201 });
  } catch (err) {
    console.error('Could not create exam:', err);
    return NextResponse.json(
      { error: 'Could not save the exam. Please try again.' },
      { status: 500 }
    );
  }
}
