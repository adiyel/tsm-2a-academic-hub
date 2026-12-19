import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { buildBackup } from '@/lib/backup';
import { manilaDayKey } from '@/lib/datetime';

export const dynamic = 'force-dynamic';

// Hosting platforms refuse very large answers, so say so clearly instead of failing halfway.
const MAX_BYTES = 4_000_000;

// Downloads the backup as a .json file. Admin only, and it only reads.
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  try {
    const now = new Date();
    const body = JSON.stringify(await buildBackup(now), null, 1);
    if (Buffer.byteLength(body) > MAX_BYTES) {
      return NextResponse.json(
        { error: `The backup is ${(Buffer.byteLength(body) / 1e6).toFixed(1)} MB, which is too big to download in one go here. Ask your database provider for a full export, or tell the developer to split the backup.` },
        { status: 413 }
      );
    }
    return new Response(body, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="tsm2a-backup-${manilaDayKey(now)}.json"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('Backup failed:', err);
    return NextResponse.json({ error: 'Could not create the backup.' }, { status: 500 });
  }
}
