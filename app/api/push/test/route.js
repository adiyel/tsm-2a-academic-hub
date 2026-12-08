import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { notifyUser } from '@/lib/push';

// Sends a test notification to the student's own devices.
export async function POST(req) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });

  const result = await notifyUser(student.userId, {
    title: 'Notifications are on 🎉',
    body: "You'll get announcements, new quizzes and exam reminders here.",
    url: '/',
    tag: 'test',
  });
  if (!result.enabled) {
    return NextResponse.json({ error: 'Notifications are not set up on the server yet.' }, { status: 503 });
  }
  return NextResponse.json({ sent: result.sent });
}
