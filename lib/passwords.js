import { randomInt } from 'node:crypto';

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 72; // bcrypt only uses the first 72 bytes

// No 0/O, 1/I/L so a temporary password is easy to read out in a group chat.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateTempPassword() {
  let s = '';
  for (let i = 0; i < 8; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}

// Returns an error message, or null when the new password is acceptable.
export function validateNewPassword(newPassword, currentPassword) {
  if (typeof newPassword !== 'string') return 'Enter a new password.';
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    return `New password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (Buffer.byteLength(newPassword) > MAX_PASSWORD_LENGTH) {
    return `New password is too long (max ${MAX_PASSWORD_LENGTH} characters).`;
  }
  if (newPassword === currentPassword) {
    return 'Choose a password that is different from your current one.';
  }
  return null;
}
