import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { getFailureInfo, recordFailure } from '@/lib/db';
import { createSuggestion } from '@/lib/db-classwork';
import { validateSuggestionPayload, SUGGESTIONS_PER_DAY } from '@/lib/suggestions';

export const dynamic = 'force-dynamic';

const DAY_SECONDS = 24 * 60 * 60;

// A student sends a message to the class admin. Needs a login (so it cannot be spammed by strangers),
// but when "send without my name" is ticked, the message is saved with no name at all.
export async function POST(req) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ error: 'Log in to send a message.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const result = validateSuggestionPayload(body);
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });
  const { category, message, anonymous } = result.value;

  // A few per day each. The counter only knows how many were sent, never what they said,
  // so it works the same for messages sent without a name.
  const key = `suggest:user:${student.userId}`;
  try {
    const { count, oldest } = await getFailureInfo(key, DAY_SECONDS);
    if (count >= SUGGESTIONS_PER_DAY) {
      const retry = Math.max(60, Math.ceil(((oldest ? oldest.getTime() : Date.now()) + DAY_SECONDS * 1000 - Date.now()) / 1000));
      const hours = Math.max(1, Math.ceil(retry / 3600));
      return NextResponse.json(
        { error: `You have sent ${SUGGESTIONS_PER_DAY} messages today. You can send more in about ${hours} hour${hours === 1 ? '' : 's'}.` },
        { status: 429, headers: { 'Retry-After': String(retry) } }
      );
    }
  } catch (err) {
    console.error('Suggestion limit check failed, allowing it:', err.message);
  }

  try {
    await createSuggestion({ userId: anonymous ? null : student.userId, category, message });
    await recordFailure(key).catch((err) => console.error('Could not count the suggestion:', err.message));
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    console.error('Could not save the suggestion:', err);
    return NextResponse.json({ error: 'Could not send your message. Please try again in a moment.' }, { status: 500 });
  }
}
