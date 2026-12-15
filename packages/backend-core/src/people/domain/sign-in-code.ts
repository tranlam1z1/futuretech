import { randomInt } from 'node:crypto';

// No 0/O, 1/I/L: a child reads these off a screen. 31^10 is about 49 bits for a 10-minute code.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateSignInCode(): string {
  const text = Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  return `${text.slice(0, 5)}-${text.slice(5)}`;
}

/** The stored form: what was typed, without case, spaces or dashes. */
export const normalizeSignInCode = (typed: string): string =>
  typed.toUpperCase().replace(/[\s-]/g, '');
