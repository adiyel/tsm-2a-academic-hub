import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { addScore, listScores, rankOfScore, clearScores, sql } from '@/lib/db';
import { isAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const raw = Number(new URL(req.url).searchParams.get('limit'));
  const limit = Number.isFinite(raw) && raw > 0 ? Math.min(raw, 200) : 100;

  const admin = await isAdmin();
  return NextResponse.json({ scores: await listScores(limit, { admin }) });
}

export async function POST(req) {
  const body = await req.json().catch(() => null);
  
  const scoreNum = Number(body?.score);
  const totalNum = Number(body?.total);
  
  if (!Number.isInteger(scoreNum) || !Number.isInteger(totalNum) || totalNum < 1 || scoreNum < 0 || scoreNum > totalNum) {
    return NextResponse.json({ error: 'Invalid score payload.' }, { status: 400 });
  }
  
  const percent = Math.round((scoreNum / totalNum) * 100);
  const durationSeconds = Number(body?.durationSeconds) || null;

  const userPayload = await getStudent(req);

  if (!userPayload) {
    return NextResponse.json({ error: 'You must be logged in to submit a score.' }, { status: 401 });
  }

  const { rows } = await sql`SELECT display_name FROM users WHERE id = ${userPayload.userId}`;
  const dbUser = rows[0];
  
  const finalName = dbUser?.display_name || userPayload.email.split('@')[0];

  const scoreData = {
    name: finalName,
    userId: userPayload.userId,
    isAnonymous: Boolean(body.isAnonymous),
    score: scoreNum,
    total: totalNum,
    percent: percent,
    durationSeconds: durationSeconds,
  };

  const row = await addScore(scoreData);
  const rank = await rankOfScore(row);
  return NextResponse.json({ score: row, rank }, { status: 201 });
}

export async function DELETE() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  await clearScores();
  return NextResponse.json({ ok: true });
}
