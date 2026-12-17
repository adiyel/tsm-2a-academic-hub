import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { updateTodo, deleteTodo } from '@/lib/db-classwork';
import { validateTodoPayload } from '@/lib/todos';

export const dynamic = 'force-dynamic';

// Edit an item, or archive / restore it. Editing never sends a notification.
export async function PATCH(req, { params }) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const { id } = await params;
  const todoId = Number(id);
  if (!Number.isInteger(todoId)) return NextResponse.json({ error: 'Item not found.' }, { status: 404 });

  const body = await req.json().catch(() => null);
  const result = validateTodoPayload(body, { partial: true });
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });

  try {
    const todo = await updateTodo(todoId, result.value);
    if (!todo) return NextResponse.json({ error: 'Item not found.' }, { status: 404 });
    return NextResponse.json({ todo });
  } catch (err) {
    console.error('Could not update the to-do item:', err);
    return NextResponse.json({ error: 'Could not save the changes.' }, { status: 500 });
  }
}

export async function DELETE(_req, { params }) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const { id } = await params;
  const todoId = Number(id);
  if (!Number.isInteger(todoId)) return NextResponse.json({ error: 'Item not found.' }, { status: 404 });
  try {
    await deleteTodo(todoId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Could not delete the to-do item:', err);
    return NextResponse.json({ error: 'Could not delete the item.' }, { status: 500 });
  }
}
