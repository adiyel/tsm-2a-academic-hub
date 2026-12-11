import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { saveImage } from '@/lib/db';
import { sniffImageType, MAX_IMAGE_BYTES } from '@/lib/images';

// Admin uploads a photo (officers, candidates). The browser shrinks it to a square first.
export async function POST(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

  let file;
  try {
    const form = await req.formData();
    file = form.get('file');
  } catch {
    return NextResponse.json({ error: 'Could not read the upload.' }, { status: 400 });
  }
  if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') {
    return NextResponse.json({ error: 'Choose a picture.' }, { status: 400 });
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: 'That picture is too large (max 600 KB).' }, { status: 413 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const type = sniffImageType(buffer);
  if (!type) return NextResponse.json({ error: 'Use a JPG, PNG or WebP picture.' }, { status: 400 });

  try {
    const id = await saveImage(buffer, type);
    return NextResponse.json({ id, url: `/api/images/${id}` }, { status: 201 });
  } catch (err) {
    console.error('Could not save picture:', err);
    return NextResponse.json({ error: 'Could not save the picture. Has the database migration been run?' }, { status: 500 });
  }
}
