import type { SessionItem } from '@futuretech/contracts';

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '');
const text = (value: string) => value.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

/** iCalendar file that Google Calendar, Outlook and phones import. Cancelled sessions are left out. */
export function toCalendar(sessions: SessionItem[], now = new Date()): string {
  const events = sessions
    .filter((s) => s.status !== 'CANCELLED')
    .flatMap((s) => [
      'BEGIN:VEVENT',
      `UID:${s.id}@futuretech`,
      `DTSTAMP:${stamp(now.toISOString())}`,
      `DTSTART:${stamp(s.startsAt)}`,
      `DTEND:${stamp(s.endsAt)}`,
      `SUMMARY:${text(`${s.className} - buổi ${s.number}`)}`,
      `LOCATION:${text(s.roomName)}`,
      'END:VEVENT',
    ]);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FutureTech//Lich hoc//VI',
    ...events,
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
