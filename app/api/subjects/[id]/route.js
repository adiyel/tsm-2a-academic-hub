import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { deleteSubject, updateSubject } from '@/lib/db';
import { validateSubjectPayload } from '@/lib/validate';

export async function DELETE(_req, { params }) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  const { id } = await params;
  await deleteSubject(id);
  return NextResponse.json({ ok: true });
}

// Rename, change the code or color. A new name also renames the quizzes that use the old one.
export async function PATCH(req, { params }) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const result = validateSubjectPayload(body);
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });

  try {
    const updated = await updateSubject(id, result.value);
    if (!updated) return NextResponse.json({ error: 'Subject not found.' }, { status: 404 });
    return NextResponse.json(updated);
  } catch (err) {
    if (err?.code === '23505' || String(err).includes('duplicate')) {
      return NextResponse.json({ error: 'Another subject already has that name.' }, { status: 400 });
    }
    console.error('Could not update subject:', err);
    return NextResponse.json({ error: 'Could not save the subject.' }, { status: 500 });
  }
}

