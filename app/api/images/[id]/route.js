import { getImage } from '@/lib/db';
import { UUID_RE } from '@/lib/images';

// Pictures never change (a replaced photo gets a new id), so browsers may keep them for a year.
export async function GET(_req, { params }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) return new Response('Not found', { status: 404 });

  const image = await getImage(id).catch(() => null);
  if (!image) return new Response('Not found', { status: 404 });

  return new Response(image.data, {
    headers: {
      'Content-Type': image.content_type,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
