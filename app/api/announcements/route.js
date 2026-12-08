import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { listAnnouncements, createAnnouncement } from '@/lib/db';
import { notifyAll } from '@/lib/push';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ announcements: await listAnnouncements() });
}

export async function POST(req) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const title = String(body.title ?? '').trim();
  const text = String(body.body ?? '').trim();
  if (title.length < 3) return NextResponse.json({ error: 'Title is too short.' }, { status: 400 });
  if (text.length < 3) return NextResponse.json({ error: 'Body is too short.' }, { status: 400 });

  if (title.length > 120) return NextResponse.json({ error: 'Title is too long (max 120 characters).' }, { status: 400 });
  if (text.length > 4000) return NextResponse.json({ error: 'Message is too long (max 4000 characters).' }, { status: 400 });

  const created = await createAnnouncement({ title, body: text, pinned: Boolean(body.pinned) });

  // Optional push notification. A failure here never stops the announcement from being posted.
  let push = null;
  if (body.notify) {
    try {
      const preview = text.replace(/\*\*/g, '').replace(/\s+/g, ' ').slice(0, 110);
      push = await notifyAll({ title: `📢 ${title}`, body: preview, url: '/', tag: `announcement-${created?.id ?? 'new'}` });
    } catch (err) {
      console.error('Announcement push failed:', err);
      push = { enabled: true, sent: 0, failed: 1, removed: 0 };
    }
  }

  return NextResponse.json({ announcement: created, push }, { status: 201 });
}
