import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { getStudent } from '@/lib/student-auth';
import { getMaterial, addMaterialReport, clearMaterialReports } from '@/lib/db';

const REASONS = ['broken', 'wrong', 'inappropriate'];

// A student reports a link (broken, wrong subject, or inappropriate).
export async function POST(req, { params }) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ error: 'Log in to report a link.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const reason = String(body?.reason ?? '');
  if (!REASONS.includes(reason)) {
    return NextResponse.json({ error: 'Choose a reason.' }, { status: 400 });
  }

  const { id } = await params;
  const material = await getMaterial(id).catch(() => null);
  if (!material) return NextResponse.json({ error: 'Material not found.' }, { status: 404 });

  try {
    await addMaterialReport(id, student.userId, reason);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Report failed:', err);
    return NextResponse.json({ error: 'Could not send your report. Has the database migration been run?' }, { status: 500 });
  }
}

// Admin dismisses all reports on a material.
export async function DELETE(_req, { params }) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const { id } = await params;
  try {
    await clearMaterialReports(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Could not clear reports:', err);
    return NextResponse.json({ error: 'Could not clear the reports.' }, { status: 500 });
  }
}
