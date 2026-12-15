/** Every date and time the people here read is Vietnam time, whatever the device says. */
const ZONE = 'Asia/Ho_Chi_Minh';
const OFFSET = '+07:00';

const clock = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: ZONE,
});
const dayKeyFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const title = new Intl.DateTimeFormat('vi-VN', {
  weekday: 'long',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: ZONE,
});

export const timeOf = (iso: string): string => clock.format(new Date(iso));
/** `2027-01-04`, the Vietnamese calendar day of an instant. */
export const dayKey = (iso: string): string => dayKeyFormat.format(new Date(iso));
export const dayTitle = (iso: string): string => title.format(new Date(iso));

/** An instant from a Vietnamese date (`2027-01-04`) and time (`17:30`). */
export const instantOf = (date: string, time: string): string =>
  new Date(`${date}T${time}:00${OFFSET}`).toISOString();

export const today = (): string => dayKey(new Date().toISOString());

export function addDays(date: string, days: number): string {
  const moved = new Date(`${date}T00:00:00Z`);
  moved.setUTCDate(moved.getUTCDate() + days);
  return moved.toISOString().slice(0, 10);
}

/** Monday of the week containing `date`. */
export function weekStart(date: string): string {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
  return addDays(date, 1 - weekday);
}

/** The instants covering whole Vietnamese days, `to` being the last millisecond. */
export function rangeOfDays(from: string, days: number) {
  return {
    from: instantOf(from, '00:00'),
    to: new Date(Date.parse(instantOf(addDays(from, days), '00:00')) - 1).toISOString(),
  };
}
