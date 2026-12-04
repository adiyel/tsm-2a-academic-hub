import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const student = await getStudent(req, { allowMustChange: true });
  if (!student) return NextResponse.json({ loggedIn: false });

  return NextResponse.json({
    loggedIn: true,
    userId: student.userId,
    email: student.email,
    mustChangePassword: student.mustChange,
  });
}
