import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sql, setPassword } from '@/lib/db';
import { getStudent, setStudentSession } from '@/lib/student-auth';
import { validateNewPassword } from '@/lib/passwords';

export async function PATCH(req) {
  const student = await getStudent(req, { allowMustChange: true });
  if (!student) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const currentPassword = String(body?.currentPassword ?? '');
  const newPassword = body?.newPassword;
  if (!currentPassword || !newPassword) {
    return NextResponse.json({ error: 'Fill in both password fields.' }, { status: 400 });
  }

  const problem = validateNewPassword(newPassword, currentPassword);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  try {
    const { rows } = await sql`SELECT * FROM users WHERE id = ${student.userId}`;
    const user = rows[0];
    if (!user) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });

    const valid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!valid) return NextResponse.json({ error: 'Incorrect current password.' }, { status: 400 });

    const hash = await bcrypt.hash(newPassword, 10);
    await setPassword(student.userId, hash, { mustChange: false });

    // Reissue the session without the "must change password" flag.
    const welcomeDone = user.welcome_done_at === undefined ? true : user.welcome_done_at !== null;
    const res = NextResponse.json({ success: true, welcomeDone });
    await setStudentSession(res, { userId: student.userId, email: student.email, mustChange: false });
    return res;
  } catch (err) {
    console.error('Password change failed:', err);
    return NextResponse.json({ error: 'Password change failed. Please try again.' }, { status: 500 });
  }
}
