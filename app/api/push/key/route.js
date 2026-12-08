import { NextResponse } from 'next/server';
import { pushEnabled, vapidPublicKey } from '@/lib/push';

export const dynamic = 'force-dynamic';

// Tells the browser whether push is set up and gives it the public key.
export async function GET() {
  const enabled = pushEnabled();
  return NextResponse.json({ enabled, publicKey: enabled ? vapidPublicKey() : null });
}
