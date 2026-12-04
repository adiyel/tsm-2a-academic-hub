import { NextResponse } from 'next/server';
import { clearStudentSession } from '@/lib/student-auth';

export async function POST() {
  const res = NextResponse.json({ success: true });
  clearStudentSession(res);
  return res;
}
