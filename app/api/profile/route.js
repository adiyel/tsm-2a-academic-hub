import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { sql } from '@/lib/db';

export async function GET(req) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { rows } = await sql`SELECT id, email, display_name, always_anonymous, created_at FROM users WHERE id = ${student.userId}`;
    const user = rows[0];
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    // Get stats
    const { rows: stats } = await sql`
      SELECT 
        COUNT(*)::int as total_quizzes,
        COALESCE(AVG(percent), 0)::int as average_accuracy,
        COALESCE(MAX(score), 0)::int as highest_score,
        (SELECT score FROM scores WHERE user_id = ${user.id} ORDER BY created_at DESC LIMIT 1) as recent_score
      FROM scores WHERE user_id = ${user.id}
    `;
    
    // Get recent 5
    const { rows: recent } = await sql`
      SELECT score, total, percent, created_at 
      FROM scores WHERE user_id = ${user.id} 
      ORDER BY created_at DESC LIMIT 5
    `;

    return NextResponse.json({ user, stats: stats[0], recent });
  } catch (err) {
    console.error('Profile load failed:', err);
    return NextResponse.json({ error: 'Could not load your profile.' }, { status: 500 });
  }
}

export async function PATCH(req) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  try {
    await sql`
      UPDATE users 
      SET display_name = ${body.displayName}, always_anonymous = ${body.alwaysAnonymous} 
      WHERE id = ${student.userId}
    `;
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Update failed' }, { status: 400 });
  }
}
