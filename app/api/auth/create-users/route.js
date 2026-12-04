import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { createStudent } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
import { MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH } from '@/lib/passwords';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const emails = body?.emails;
  const defaultPassword = String(body?.defaultPassword ?? '');

  if (!Array.isArray(emails) || emails.length === 0) {
    return NextResponse.json({ error: 'Add at least one email address.' }, { status: 400 });
  }
  if (emails.length > 500) {
    return NextResponse.json({ error: 'Add at most 500 emails at a time.' }, { status: 400 });
  }
  if (defaultPassword.length < MIN_PASSWORD_LENGTH || Buffer.byteLength(defaultPassword) > MAX_PASSWORD_LENGTH) {
    return NextResponse.json(
      { error: `The starting password must be ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} characters.` },
      { status: 400 }
    );
  }

  const hash = await bcrypt.hash(defaultPassword, 10);
  let created = 0;
  let skipped = 0;
  const invalid = [];

  for (const raw of emails) {
    const email = String(raw ?? '').trim().toLowerCase();
    if (!email) continue;
    if (!EMAIL_PATTERN.test(email) || email.length > 200) {
      invalid.push(email);
      continue;
    }
    try {
      if (await createStudent(email, hash)) created++;
      else skipped++;
    } catch (err) {
      console.error('Could not create student:', err.message);
      invalid.push(email);
    }
  }

  return NextResponse.json({ success: true, count: created, skipped, invalid });
}
