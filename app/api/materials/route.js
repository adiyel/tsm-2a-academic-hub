import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { getStudent } from '@/lib/student-auth';
import { listMaterials, createMaterial, getUserById, listSubjects } from '@/lib/db';
import { notifyNewMaterial } from '@/lib/push';
import { validateMaterialPayload } from '@/lib/validate';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const url = new URL(req.url);
  const subjectId = url.searchParams.get('subjectId');
  const term = url.searchParams.get('term');
  const type = url.searchParams.get('type');

  const student = await getStudent(req);
  const admin = await isAdmin();

  const materials = await listMaterials({
    subjectId: subjectId ? Number(subjectId) : undefined,
    term: term || undefined,
    type: type || undefined,
    userId: student?.userId ?? null,
    includeReports: admin,
  });
  return NextResponse.json({ materials });
}

export async function POST(req) {
  try {
    const user = await getStudent(req);
    const admin = await isAdmin();

    // Allow if they are a student OR an admin
    if (!user && !admin) {
      return NextResponse.json({ error: 'You must be logged in to contribute.' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    // Force subjectId to be a Number
    if (body.subjectId) {
      body.subjectId = Number(body.subjectId);
    }

    const result = validateMaterialPayload(body);
    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    // Official materials are always credited to "Admin"; students are credited by name.
    let displayName = 'Admin';
    if (!admin && user) {
      const dbUser = await getUserById(user.userId);
      displayName = dbUser?.name || (user.email ? user.email.split('@')[0] : 'Student');
    }

    const materialData = {
      ...result.value,
      type: admin ? 'official' : 'community',
      uploadedBy: admin ? null : (user?.userId || null),
      uploadedByName: displayName,
    };

    const created = await createMaterial(materialData);

    // Official reviewers go out to everyone. Student uploads don't, so nobody can spam the class;
    // they are announced when the admin verifies them (see /api/materials/[id]).
    let push = null;
    if (admin && body.notify !== false) {
      const subjects = await listSubjects().catch(() => []);
      const subject = subjects.find((s) => s.id === created.subjectId);
      push = await notifyNewMaterial(created, subject?.name);
    }
    return NextResponse.json({ material: created, push }, { status: 201 });

  } catch (error) {
    // Log the real error for the developer, but never send database details to the browser.
    console.error('Material upload failed:', error);
    return NextResponse.json({ error: 'Could not save the material. Please try again.' }, { status: 500 });
  }
}
