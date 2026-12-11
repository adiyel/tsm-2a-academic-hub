import { parseManilaInput } from '@/lib/datetime';

export const EXAM_TYPES = ['Mock Quiz', 'Mock Examination'];
export const MATERIAL_TERMS = ['midterm', 'finals'];

export function validateExamPayload(body) {
  if (!body || typeof body !== 'object') return { error: 'Invalid payload.' };

  const title = String(body.title ?? '').trim();
  const subject = String(body.subject ?? '').trim();
  const type = String(body.type ?? 'Mock Quiz').trim();
  const questions = body.questions;

  let date = null;
  if (body.date) {
    // Dates without a time zone are treated as Philippine time.
    const parsed = parseManilaInput(body.date);
    if (!parsed) return { error: 'Exam date is not a valid date.' };
    date = parsed.toISOString();
  }

  if (title.length < 3) return { error: 'Exam title is required (at least 3 characters).' };
  if (title.length > 120) return { error: 'Exam title is too long (max 120 characters).' };
  if (subject.length < 2) return { error: 'Subject is required.' };
  if (subject.length > 80) return { error: 'Subject is too long (max 80 characters).' };
  if (!EXAM_TYPES.includes(type)) return { error: 'Invalid exam type.' };
  if (!Array.isArray(questions) || questions.length === 0) return { error: 'At least one question is required.' };
  if (questions.length > 300) return { error: 'An exam can have at most 300 questions.' };

  const validQuestions = [];
  for (const [i, q] of questions.entries()) {
    const questionText = String(q?.question ?? '').trim();
    const explanation = String(q?.explanation ?? '').trim();
    const options = Array.isArray(q?.options) ? q.options.map((o) => String(o).trim()) : [];
    const answerIndex = Number(q?.answerIndex);

    if (questionText.length < 5) return { error: `Item ${i + 1}: Question text is required.` };
    if (questionText.length > 1000) return { error: `Item ${i + 1}: Question text is too long.` };
    if (options.length !== 4 || options.some((o) => !o)) {
      return { error: `Item ${i + 1}: Exactly four non-empty options are required.` };
    }
    if (options.some((o) => o.length > 300)) return { error: `Item ${i + 1}: An option is too long (max 300 characters).` };
    if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex > 3) {
      return { error: `Item ${i + 1}: Choose which option is correct.` };
    }
    if (explanation.length < 5) return { error: `Item ${i + 1}: Explanation is required.` };
    if (explanation.length > 2000) return { error: `Item ${i + 1}: Explanation is too long.` };

    validQuestions.push({ question: questionText, options, answerIndex, explanation });
  }

  // Drafts (published: false) are hidden from students until published.
  const published = body.published === undefined ? true : Boolean(body.published);

  return { value: { title, subject, type, date, published, questions: validQuestions } };
}

export function validateScore(body) {
  const name = String(body?.name ?? '').trim().replace(/\s+/g, ' ');
  const score = Number(body?.score);
  const total = Number(body?.total);
  const durationSeconds = Number(body?.durationSeconds);

  if (name.length < 2 || name.length > 24) return { error: 'Name must be 2–24 characters.' };
  if (!Number.isInteger(score) || !Number.isInteger(total) || total < 1 || total > 500) {
    return { error: 'Invalid score payload.' };
  }
  if (score < 0 || score > total) return { error: 'Score cannot exceed the total number of items.' };

  const percent = Math.round((score / total) * 100);
  const duration =
    Number.isFinite(durationSeconds) && durationSeconds >= 0
      ? Math.min(Math.round(durationSeconds), 60 * 60 * 6)
      : null;

  return { value: { name, score, total, percent, durationSeconds: duration } };
}

export function validateSubjectPayload(body) {
  if (!body || typeof body !== 'object') return { error: 'Invalid payload.' };
  
  const name = String(body.name ?? '').trim();
  const code = String(body.code ?? '').trim().toUpperCase();
  const color = String(body.color ?? '#246b91').trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return { error: 'Pick a valid color.' };

  if (name.length < 2) return { error: 'Subject name is required.' };
  if (code && !/^[A-Z0-9 ]{2,15}$/.test(code)) {
    return { error: 'Code can only contain letters, numbers, and spaces (max 15 chars).' };
  }

  return { value: { name, code: code || null, color } };
}

export function validateMaterialPayload(body) {
  if (!body || typeof body !== 'object') return { error: 'Invalid payload.' };

  const title = String(body.title ?? '').trim();
  const description = String(body.description ?? '').trim();
  const url = String(body.url ?? '').trim();
  const term = String(body.term ?? '').trim().toLowerCase();
  const subjectId = Number(body.subjectId);

  if (!Number.isInteger(subjectId) || subjectId < 1) return { error: 'Choose a subject.' };
  if (title.length < 3) return { error: 'Title is required (min 3 chars).' };
  if (title.length > 120) return { error: 'Title too long (max 120 chars).' };
  if (description.length > 300) return { error: 'Description too long (max 300 chars).' };
  if (!MATERIAL_TERMS.includes(term)) return { error: 'Term must be Midterm or Finals.' };

  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { error: 'Only http:// and https:// links are allowed.' };
    }
  } catch {
    return { error: 'Invalid URL. Must start with http:// or https://' };
  }

  return { value: { title, description, url, term, subjectId } };
}

export function validateAnnouncementPayload(body) {
  if (!body || typeof body !== 'object') return { error: 'Invalid payload.' };

  const title = String(body.title ?? '').trim();
  const text = String(body.body ?? '').trim();

  if (!title) return { error: 'Add a title.' };
  if (!text) return { error: 'Add a message.' };
  if (title.length > 120) return { error: 'Title is too long (max 120 characters).' };
  if (text.length > 4000) return { error: 'Message is too long (max 4000 characters).' };

  return { value: { title, body: text, pinned: Boolean(body.pinned) } };
}

export const POLL_RESULTS_MODES = ['after_vote', 'after_close'];

export function validatePollPayload(body) {
  if (!body || typeof body !== 'object') return { error: 'Invalid payload.' };

  const question = String(body.question ?? '').trim();
  const description = String(body.description ?? '').trim();
  const resultsMode = String(body.resultsMode ?? 'after_vote');
  const maxChanges = body.maxChanges === undefined || body.maxChanges === '' ? 2 : Number(body.maxChanges);

  if (question.length < 5) return { error: 'Write the poll question (at least 5 characters).' };
  if (question.length > 200) return { error: 'The question is too long (max 200 characters).' };
  if (description.length > 500) return { error: 'The description is too long (max 500 characters).' };
  if (!POLL_RESULTS_MODES.includes(resultsMode)) return { error: 'Choose when results are shown.' };
  if (!Number.isInteger(maxChanges) || maxChanges < 0 || maxChanges > 5) {
    return { error: 'Vote changes must be a whole number from 0 to 5.' };
  }

  const options = Array.isArray(body.options) ? body.options.map((o) => String(o ?? '').trim()).filter(Boolean) : [];
  if (options.length < 2) return { error: 'Add at least two options.' };
  if (options.length > 10) return { error: 'A poll can have at most 10 options.' };
  if (options.some((o) => o.length > 100)) return { error: 'An option is too long (max 100 characters).' };
  if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) {
    return { error: 'Each option must be different.' };
  }

  let closesAt = null;
  if (body.closesAt) {
    const parsed = parseManilaInput(body.closesAt);
    if (!parsed) return { error: 'The closing date is not valid.' };
    if (parsed.getTime() <= Date.now()) return { error: 'The closing time must be in the future.' };
    closesAt = parsed.toISOString();
  }

  return { value: { question, description, options, resultsMode, maxChanges, closesAt } };
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validateOfficerPayload(body) {
  if (!body || typeof body !== 'object') return { error: 'Invalid payload.' };

  const fullName = String(body.fullName ?? '').trim();
  const positionTitle = String(body.positionTitle ?? '').trim();
  const termLabel = String(body.termLabel ?? '').trim() || 'Current term';
  const sortOrder = body.sortOrder === undefined || body.sortOrder === '' ? 0 : Number(body.sortOrder);
  const photoId = body.photoId ? String(body.photoId) : null;

  if (fullName.length < 2 || fullName.length > 80) return { error: 'Enter the officer’s full name (2–80 characters).' };
  if (positionTitle.length < 2 || positionTitle.length > 60) return { error: 'Enter the position (2–60 characters).' };
  if (termLabel.length > 80) return { error: 'The term label is too long (max 80 characters).' };
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 999) return { error: 'Order must be a whole number from 0 to 999.' };
  if (photoId && !UUID_PATTERN.test(photoId)) return { error: 'Invalid photo.' };

  return { value: { fullName, positionTitle, termLabel, sortOrder, photoId, isCurrent: body.isCurrent !== false } };
}

export function validateElectionPayload(body) {
  if (!body || typeof body !== 'object') return { error: 'Invalid payload.' };

  const title = String(body.title ?? '').trim();
  const termLabel = String(body.termLabel ?? '').trim();
  const startsAt = parseManilaInput(body.startsAt);
  const endsAt = parseManilaInput(body.endsAt);

  if (title.length < 3 || title.length > 120) return { error: 'Give the election a title (3–120 characters).' };
  if (termLabel.length < 3 || termLabel.length > 80) return { error: 'Add the semester or term (for example “2nd Semester AY 2026–2027”).' };
  if (!startsAt) return { error: 'Choose when voting starts.' };
  if (!endsAt) return { error: 'Choose when voting ends.' };
  if (endsAt.getTime() <= startsAt.getTime()) return { error: 'Voting must end after it starts.' };

  const positions = Array.isArray(body.positions) ? body.positions : [];
  if (positions.length < 1) return { error: 'Add at least one position.' };
  if (positions.length > 15) return { error: 'An election can have at most 15 positions.' };

  const cleanPositions = [];
  const seenTitles = new Set();
  for (const [i, p] of positions.entries()) {
    const positionTitle = String(p?.title ?? '').trim();
    if (positionTitle.length < 2 || positionTitle.length > 60) return { error: `Position ${i + 1}: enter a title (2–60 characters).` };
    if (seenTitles.has(positionTitle.toLowerCase())) return { error: `“${positionTitle}” appears twice.` };
    seenTitles.add(positionTitle.toLowerCase());

    const candidates = Array.isArray(p?.candidates) ? p.candidates : [];
    if (candidates.length < 1) return { error: `${positionTitle}: add at least one candidate.` };
    if (candidates.length > 15) return { error: `${positionTitle}: at most 15 candidates.` };

    const cleanCandidates = [];
    for (const [j, c] of candidates.entries()) {
      const fullName = String(c?.fullName ?? '').trim();
      const platform = String(c?.platform ?? '').trim();
      const photoId = c?.photoId ? String(c.photoId) : null;
      if (fullName.length < 2 || fullName.length > 80) return { error: `${positionTitle}, candidate ${j + 1}: enter the full name.` };
      if (platform.length > 500) return { error: `${positionTitle}, ${fullName}: the platform is too long (max 500 characters).` };
      if (photoId && !UUID_PATTERN.test(photoId)) return { error: `${positionTitle}, ${fullName}: invalid photo.` };
      cleanCandidates.push({ fullName, platform, photoId });
    }
    const names = cleanCandidates.map((c) => c.fullName.toLowerCase());
    if (new Set(names).size !== names.length) return { error: `${positionTitle}: the same candidate is listed twice.` };

    cleanPositions.push({ title: positionTitle, candidates: cleanCandidates });
  }

  return {
    value: {
      title, termLabel, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), positions: cleanPositions,
    },
  };
}

