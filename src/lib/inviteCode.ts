/** Alphabet omits ambiguous characters: 0/O, 1/I/L. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const INVITE_CODE_LENGTH = 8;

/** Random 8-char invite code, e.g. "X7K2M9PQ". */
export function generateInviteCode(): string {
  let code = '';
  for (let i = 0; i < INVITE_CODE_LENGTH; i++) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return code;
}

/** Uppercases and strips whitespace so hand-typed codes match. */
export function normalizeInviteCode(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, '');
}

export function isValidInviteCodeFormat(code: string): boolean {
  return new RegExp(`^[${ALPHABET}]{${INVITE_CODE_LENGTH}}$`).test(code);
}
