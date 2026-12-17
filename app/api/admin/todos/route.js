import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { listSubjects } from '@/lib/db';
import { listTodosAdmin, createTodo } from '@/lib/db-classwork';
import { validateTodoPayload } from '@/lib/todos';
import { notifyNewTodo } from '@/lib/push';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  try {
    const [{ todos, totalStudents }, subjects] = await Promise.all([listTodosAdmin(), listSubjects()]);
    return NextResponse.json({
      todos,
      totalStudents,
      subjects: subjects.map((s) => ({ id: s.id, name: s.name, code: s.code })),
    });
  } catch (err) {
    console.error('Could not load the to-do list:', err.message);
    return NextResponse.json({ error: 'Could not load the to-do list. Has the database migration been run?' }, { status: 500 });
  }
}

export async function POST(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const result = validateTodoPayload(body);
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });

  try {
    const todo = await createTodo(result.value);
    let push = null;
    if (body.notify) push = await notifyNewTodo({ id: todo.id, title: todo.title, subjectName: todo.subjectName, dueAt: todo.dueAt });
    return NextResponse.json({ todo, push }, { status: 201 });
  } catch (err) {
    console.error('Could not add the to-do item:', err);
    return NextResponse.json({ error: 'Could not save the item. Has the database migration been run?' }, { status: 500 });
  }
}
