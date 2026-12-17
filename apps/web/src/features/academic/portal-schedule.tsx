'use client';

import { scheduleSchema } from '@futuretech/contracts';
import { ErrorState, LoadingState } from '@futuretech/ui';
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '../../lib/api-client';
import { toCalendar } from '../../lib/ics';
import { rangeOfDays, today } from '../../lib/time';
import { ScheduleList } from './schedule-list';

const DAYS = 14;

/** What is coming up in the next two weeks, read-only, for a child or the student. */
export function PortalSchedule({ path }: { path: string }) {
  const { from, to } = rangeOfDays(today(), DAYS);
  const schedule = useQuery({
    queryKey: ['schedule', path, from],
    queryFn: () =>
      apiGet(
        `${path}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
        scheduleSchema,
      ),
  });
  return (
    <section aria-label="Lịch học sắp tới" className="mt-6 space-y-2">
      <h2 className="text-lg font-semibold">Lịch học 14 ngày tới</h2>
      {schedule.isPending && <LoadingState />}
      {schedule.isError && (
        <ErrorState description={schedule.error.message} onRetry={() => void schedule.refetch()} />
      )}
      {schedule.data && <ScheduleList sessions={schedule.data.items} />}
      {schedule.data && schedule.data.items.length > 0 && (
        <a
          href={`data:text/calendar;charset=utf-8,${encodeURIComponent(toCalendar(schedule.data.items))}`}
          download="lich-hoc.ics"
          className="inline-flex min-h-11 items-center text-primary underline"
        >
          Thêm vào Google Calendar hoặc lịch điện thoại (.ics)
        </a>
      )}
    </section>
  );
}
