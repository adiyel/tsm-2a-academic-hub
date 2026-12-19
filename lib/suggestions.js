// Rules for the suggestion box, shared by the student form and the server.

export const SUGGESTION_CATEGORIES = [
  { key: 'idea', icon: '💡', label: 'Idea' },
  { key: 'problem', icon: '🛠️', label: 'Problem or bug' },
  { key: 'question', icon: '❓', label: 'Question' },
  { key: 'other', icon: '💬', label: 'Something else' },
];

export const SUGGESTION_MIN = 10;
export const SUGGESTION_MAX = 1000;
export const SUGGESTIONS_PER_DAY = 5;
export const SUGGESTION_STATUSES = ['new', 'done'];

export const getCategory = (key) => SUGGESTION_CATEGORIES.find((c) => c.key === key) || null;

// Tidy what the student typed: no hidden control characters, no walls of blank lines.
export function cleanMessage(value) {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// body: { category, message, anonymous }. Returns { value } or { error }.
export function validateSuggestionPayload(body) {
  if (!body || typeof body !== 'object') return { error: 'Invalid payload.' };
  const category = getCategory(body.category);
  if (!category) return { error: 'Choose what kind of message this is.' };

  const message = cleanMessage(body.message);
  if (message.length < SUGGESTION_MIN) return { error: `Write a little more (at least ${SUGGESTION_MIN} characters).` };
  if (message.length > SUGGESTION_MAX) return { error: `That is too long (max ${SUGGESTION_MAX} characters).` };

  return { value: { category: category.key, message, anonymous: Boolean(body.anonymous) } };
}
