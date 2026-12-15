const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
/** Vietnam has no daylight saving time. */
const VN_OFFSET = 7 * HOUR;

export interface Window {
  from: Date;
  until: Date;
  /** Both edges belong to the window. */
  contains(ms: number): boolean;
}

const window = (from: number, until: number): Window => ({
  from: new Date(from),
  until: new Date(until),
  contains: (ms) => ms >= from && ms <= until,
});

/** Reading and preparing a lesson: 7 days before the session until a day after it ends. */
export const readWindow = (startsAt: Date, endsAt: Date): Window =>
  window(startsAt.getTime() - 7 * DAY, endsAt.getTime() + DAY);

/** Teaching it: from an hour before the session until the end of that Vietnamese day. */
export function teachWindow(startsAt: Date, endsAt: Date): Window {
  const local = new Date(endsAt.getTime() + VN_OFFSET);
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  return window(startsAt.getTime() - HOUR, midnight + DAY - VN_OFFSET);
}
