import type { SessionItem } from '@futuretech/contracts';
import { EmptyState } from '@futuretech/ui';
import Link from 'next/link';
import { dayKey, dayTitle, timeOf } from '../../lib/time';
import { SESSION_STATUS } from './status';

/** Sessions grouped by Vietnamese calendar day, in time order. */
export function ScheduleList({
  sessions,
  href,
}: {
  sessions: SessionItem[];
  href?: (session: SessionItem) => string;
}) {
  if (sessions.length === 0) return <EmptyState title="Không có buổi học nào" />;
  const days = new Map<string, SessionItem[]>();
  for (const session of sessions) {
    const key = dayKey(session.startsAt);
    days.set(key, [...(days.get(key) ?? []), session]);
  }
  return (
    <div className="space-y-4">
      {[...days.values()].map((items) => (
        <section key={dayKey(items[0]!.startsAt)}>
          <h2 className="mb-1 font-semibold capitalize">{dayTitle(items[0]!.startsAt)}</h2>
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
            {items.map((s) => {
              const cancelled = s.status === 'CANCELLED';
              const body = (
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm">
                  <span className="font-mono">
                    {timeOf(s.startsAt)}–{timeOf(s.endsAt)}
                  </span>
                  <span className={cancelled ? 'line-through' : 'font-medium'}>{s.className}</span>
                  <span className="text-muted-foreground">
                    Buổi {s.number} · {s.roomName} · {s.teacherName}
                  </span>
                  {s.status !== 'PLANNED' && (
                    <span className={cancelled ? 'font-medium text-destructive' : ''}>
                      {SESSION_STATUS[s.status]}
                    </span>
                  )}
                </span>
              );
              return (
                <li key={s.id}>
                  {s.meetingUrl && !cancelled && (
                    <a
                      href={s.meetingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center px-3 text-sm text-primary underline"
                    >
                      Vào lớp trực tuyến: {s.className}
                    </a>
                  )}
                  {href ? (
                    <Link href={href(s)} className="block min-h-11 hover:bg-muted">
                      {body}
                    </Link>
                  ) : (
                    body
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
