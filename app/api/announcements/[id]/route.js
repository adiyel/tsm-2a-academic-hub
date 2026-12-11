import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { deleteAnnouncement, updateAnnouncement } from '@/lib/db';
import { validateAnnouncementPayload } from '@/lib/validate';

export async function DELETE(_req, { params }) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  const { id } = await params;
  await deleteAnnouncement(id);
  return NextResponse.json({ ok: true });
}

// Fix a typo, pin or unpin. Editing never sends a new push notification.
export async function PATCH(req, { params }) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const result = validateAnnouncementPayload(body);
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });

  try {
    const updated = await updateAnnouncement(id, result.value);
    if (!updated) return NextResponse.json({ error: 'Announcement not found.' }, { status: 404 });
    return NextResponse.json({ announcement: updated });
  } catch (err) {
    console.error('Could not update announcement:', err);
    return NextResponse.json({ error: 'Could not save the announcement.' }, { status: 500 });
  }
}

