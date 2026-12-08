export const NAME_MIN = 2;
export const NAME_MAX = 10;

// Names that could be mistaken for staff, the class officers or the site itself.
const RESERVED = new Set([
  'admin', 'administrator', 'mayor', 'anonymous', 'anon', 'anonymousstudent', 'teacher', 'prof',
  'professor', 'instructor', 'moderator', 'mod', 'staff', 'official', 'owner', 'system', 'student', 'tsm2a',
]);

// Returns { value } with the cleaned-up name, or { error } with a message for the student.
export function normalizeDisplayName(raw) {
  const value = String(raw ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  const length = [...value].length;

  if (length < NAME_MIN || length > NAME_MAX) {
    return { error: `Display name must be ${NAME_MIN}–${NAME_MAX} characters.` };
  }
  if (!/^[\p{L}\p{N}][\p{L}\p{N} ._'-]*$/u.test(value) || !/\p{L}/u.test(value)) {
    return { error: "Use letters, numbers, spaces and . _ - ' only, with at least one letter." };
  }
  const key = value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  if (RESERVED.has(key)) {
    return { error: 'That name is reserved. Please choose another.' };
  }
  return { value };
}
