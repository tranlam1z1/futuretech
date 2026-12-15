export type Identifier = { email: string } | { phone: string };

/** One canonical form per person, so lookups and uniqueness agree. */
export function normalizeIdentifier(raw: string): Identifier | null {
  const text = raw.trim();
  if (text.includes('@')) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) && text.length <= 254
      ? { email: text.toLowerCase() }
      : null;
  }
  // Vietnamese numbers only: 0xxxxxxxxx, 84xxxxxxxxx or +84xxxxxxxxx.
  const match = /^(?:\+84|84|0)(\d{9})$/.exec(text.replace(/[\s.-]/g, ''));
  return match ? { phone: `+84${match[1]}` } : null;
}
