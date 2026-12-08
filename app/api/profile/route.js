import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { sql } from '@/lib/db';
import { normalizeDisplayName } from '@/lib/displayname';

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
  const alwaysAnonymous = Boolean(body.alwaysAnonymous);

  try {
    const { rows } = await sql`SELECT display_name FROM users WHERE id = ${student.userId}`;
    const current = rows[0]?.display_name ?? null;
    const submitted = String(body.displayName ?? '');

    // A name that was saved before these rules existed can stay as it is, so changing
    // only the anonymity checkbox never fails. Any new name has to follow the rules.
    let displayName = current;
    if (submitted !== current) {
      const result = normalizeDisplayName(submitted);
      if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });
      displayName = result.value;

      // Names are unique (ignoring upper/lower case) so nobody can pose as a classmate.
      const { rows: taken } = await sql`
        SELECT 1 FROM users WHERE lower(display_name) = lower(${displayName}) AND id <> ${student.userId} LIMIT 1
      `;
      if (taken.length > 0) {
        return NextResponse.json({ error: 'That name is already taken. Try another one.' }, { status: 409 });
      }
    }

    await sql`
      UPDATE users
      SET display_name = ${displayName}, always_anonymous = ${alwaysAnonymous}
      WHERE id = ${student.userId}
    `;
    return NextResponse.json({ success: true, displayName });
  } catch (err) {
    console.error('Profile update failed:', err);
    return NextResponse.json({ error: 'Update failed. Please try again.' }, { status: 500 });
  }
}
