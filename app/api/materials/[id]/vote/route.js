import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { getMaterial, toggleMaterialVote } from '@/lib/db';

// Toggles a "helpful" vote for the logged-in student.
export async function POST(req, { params }) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ error: 'Log in to vote.' }, { status: 401 });

  const { id } = await params;
  const material = await getMaterial(id).catch(() => null);
  if (!material) return NextResponse.json({ error: 'Material not found.' }, { status: 404 });
  if (material.uploadedBy && material.uploadedBy === student.userId) {
    return NextResponse.json({ error: "You can't vote for your own upload." }, { status: 400 });
  }

  try {
    const result = await toggleMaterialVote(id, student.userId);
    return NextResponse.json(result);
  } catch (err) {
    console.error('Vote failed:', err);
    return NextResponse.json({ error: 'Could not save your vote. Has the database migration been run?' }, { status: 500 });
  }
}
