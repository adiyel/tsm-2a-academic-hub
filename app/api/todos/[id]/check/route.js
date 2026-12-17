import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { setTodoChecked } from '@/lib/db-classwork';

export const dynamic = 'force-dynamic';

async function change(req, params, checked) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ error: 'Log in to tick items off.' }, { status: 401 });

  const { id } = await params;
  const todoId = Number(id);
  if (!Number.isInteger(todoId)) return NextResponse.json({ error: 'Item not found.' }, { status: 404 });

  try {
    const result = await setTodoChecked(todoId, student.userId, checked);
    if (result.error) return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    return NextResponse.json({ ok: true, done: checked });
  } catch (err) {
    console.error('Could not save the tick:', err);
    return NextResponse.json({ error: 'Could not save that. Please try again.' }, { status: 500 });
  }
}

// Tick the item off for this student.
export async function PUT(req, { params }) { return change(req, params, true); }

// Un-tick it.
export async function DELETE(req, { params }) { return change(req, params, false); }
