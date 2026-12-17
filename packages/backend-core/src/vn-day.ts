/**
 * Calendar days in Vietnam (UTC+7, no daylight saving).
 *
 * `@db.Date` columns come back from Prisma as UTC midnight of that day, so a query on one
 * must compare it with UTC midnight of the Vietnamese day: `new Date()` or a UTC day is
 * a day behind from 00:00 to 07:00 in Vietnam, and `new Date()` with its time also drops
 * rows whose last valid day is today.
 */
const VN_OFFSET_MS = 7 * 3_600_000;
const DAY_MS = 24 * 3_600_000;

/** Today in Vietnam, as `YYYY-MM-DD`. */
export const vnToday = (now = new Date()): string =>
  new Date(now.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);

/** The Vietnamese day `days` after today, as the UTC midnight a `@db.Date` column holds. */
export const vnDay = (days = 0, now = new Date()): Date =>
  new Date(new Date(`${vnToday(now)}T00:00:00Z`).getTime() + days * DAY_MS);
