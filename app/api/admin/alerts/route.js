import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { listSubjects, listPushSubscriptions, createAnnouncement } from '@/lib/db';
import { createClassAlert, finishClassAlert, listClassAlerts, wasJustSent, getNotificationCoverage } from '@/lib/db-classwork';
import { validateAlertPayload } from '@/lib/class-alerts';
import { notifyClassAlert, pushEnabled } from '@/lib/push';

export const dynamic = 'force-dynamic';

// Subjects for the form, the last notices that were sent, and how many devices a notice would reach.
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  try {
    const [subjects, history, subs, coverage] = await Promise.all([
      listSubjects(),
      listClassAlerts(10),
      listPushSubscriptions(null, 'class_updates').catch(() => []),
      getNotificationCoverage().catch(() => null),
    ]);
    return NextResponse.json({
      subjects: subjects.map((s) => ({ id: s.id, name: s.name, code: s.code })),
      history,
      devices: subs.length,
      coverage,
      pushReady: Boolean(pushEnabled()),
    });
  } catch (err) {
    console.error('Could not load quick alerts:', err.message);
    return NextResponse.json({ error: 'Could not load Quick Alerts.' }, { status: 500 });
  }
}

// Send one notice to the class. The text is whatever the admin finished editing.
export async function POST(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const result = validateAlertPayload(body);
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });
  const a = result.value;

  try {
    let subject = null;
    if (a.subjectId !== null) {
      subject = (await listSubjects()).find((s) => s.id === a.subjectId) || null;
      if (!subject) return NextResponse.json({ error: 'That subject no longer exists.' }, { status: 400 });
    }

    if (await wasJustSent(a.title, a.body)) {
      return NextResponse.json({ error: 'That exact notice was just sent. Change the text if you meant to send another one.' }, { status: 409 });
    }

    // Subject notices open that subject's resources page; everything else opens the home page.
    const url = subject ? `/resources/${subject.id}` : '/';
    const saved = await createClassAlert({ ...a, subjectName: subject?.name || null, url });

    const push = await notifyClassAlert({ id: saved?.id, title: a.title, body: a.body, url, important: a.important });
    if (saved) await finishClassAlert(saved.id, { sent: push.sent, failed: push.failed }).catch(() => {});

    // Optional: also keep it on the home page for students who did not get the notification.
    let announced = false;
    if (a.alsoAnnounce) {
      try {
        await createAnnouncement({ title: a.title, body: a.body || a.title, pinned: false });
        announced = true;
      } catch (err) {
        console.error('Could not post the alert as an announcement:', err.message);
      }
    }

    return NextResponse.json({ alert: saved, push, announced }, { status: 201 });
  } catch (err) {
    console.error('Could not send the alert:', err);
    return NextResponse.json({ error: 'Could not send the alert.' }, { status: 500 });
  }
}
