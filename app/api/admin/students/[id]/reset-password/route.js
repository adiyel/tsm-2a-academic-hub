import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { isAdmin } from '@/lib/auth';
import { sql, setPassword } from '@/lib/db';
import { generateTempPassword } from '@/lib/passwords';

// Gives a student a one-time temporary password. They must replace it when they log in.
export async function POST(_req, { params }) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const { id } = await params;
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId < 1) {
    return NextResponse.json({ error: 'Invalid student.' }, { status: 400 });
  }

  try {
    const { rows } = await sql`SELECT id, email FROM users WHERE id = ${userId}`;
    if (!rows[0]) return NextResponse.json({ error: 'Student not found.' }, { status: 404 });

    const tempPassword = generateTempPassword();
    const hash = await bcrypt.hash(tempPassword, 10);
    const forced = await setPassword(userId, hash, { mustChange: true });

    return NextResponse.json({ email: rows[0].email, tempPassword, forced });
  } catch (err) {
    console.error('Password reset failed:', err);
    return NextResponse.json({ error: 'Could not reset the password.' }, { status: 500 });
  }
}
