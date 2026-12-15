export interface Rule {
  /** ISO weekday: 1 Monday … 7 Sunday. */
  weekday: number;
  start: string;
  end: string;
  roomId: string;
}

export interface Planned extends Rule {
  date: string;
}

const MIN_MINUTES = 30;
const MAX_MINUTES = 5 * 60;
const MAX_WEEKS = 80;
/** Vietnam has no daylight saving time. */
const VN_OFFSET = '+07:00';
const VN_OFFSET_MS = 7 * 60 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

function minutes(time: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export function rulesProblem(rules: Rule[]): string | null {
  if (rules.length === 0) return 'Cần ít nhất một khung giờ mỗi tuần';
  for (const rule of rules) {
    if (!Number.isInteger(rule.weekday) || rule.weekday < 1 || rule.weekday > 7) {
      return 'Thứ trong tuần không hợp lệ';
    }
    const [from, to] = [minutes(rule.start), minutes(rule.end)];
    if (from === null || to === null) return 'Giờ không hợp lệ';
    if (to - from < MIN_MINUTES) return 'Mỗi buổi học tối thiểu 30 phút';
    if (to - from > MAX_MINUTES) return 'Mỗi buổi học tối đa 5 giờ';
  }
  for (const [i, a] of rules.entries()) {
    for (const b of rules.slice(i + 1)) {
      const overlaps =
        a.weekday === b.weekday &&
        minutes(a.start)! < minutes(b.end)! &&
        minutes(b.start)! < minutes(a.end)!;
      if (overlaps) return 'Hai khung giờ trong cùng một ngày bị chồng nhau';
    }
  }
  return null;
}

/** Local calendar days, one rule per matching weekday, in date then time order. */
export function generateSessions(input: {
  startDate: string;
  count: number;
  rules: Rule[];
}): Planned[] {
  const out: Planned[] = [];
  const day = new Date(`${input.startDate}T00:00:00Z`);
  for (let i = 0; i < MAX_WEEKS * 7 && out.length < input.count; i++) {
    const weekday = day.getUTCDay() || 7;
    const todays = input.rules
      .filter((rule) => rule.weekday === weekday)
      .sort((a, b) => a.start.localeCompare(b.start));
    for (const rule of todays) {
      if (out.length < input.count) out.push({ ...rule, date: day.toISOString().slice(0, 10) });
    }
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return out;
}

export function sessionTimes(date: string, start: string, end: string) {
  return {
    startsAt: new Date(`${date}T${start}:00${VN_OFFSET}`),
    endsAt: new Date(`${date}T${end}:00${VN_OFFSET}`),
  };
}

/** Teachers may record or correct attendance until the end of the day after the session. */
export function attendanceWindowEnd(startsAt: Date): Date {
  const local = new Date(startsAt.getTime() + VN_OFFSET_MS);
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  return new Date(midnight + 2 * DAY_MS - VN_OFFSET_MS);
}
