'use client';

import { dashboardSchema, type SessionItem } from '@futuretech/contracts';
import { EmptyState, ErrorState, LoadingState } from '@futuretech/ui';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { apiGet } from '../../lib/api-client';
import { dayTitle, timeOf } from '../../lib/time';

const list = 'divide-y divide-border rounded-lg border border-border bg-surface';
const row = 'flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm hover:bg-muted';

function Group({ title, items }: { title: string; items: SessionItem[] }) {
  if (items.length === 0) return null;
  return (
    <section>
      <h2 className="mb-1 font-semibold">{title}</h2>
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
        {items.map((s) => (
          <li key={s.id}>
            <Link
              href={`/teacher/sessions/${s.id}`}
              className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm hover:bg-muted"
            >
              <span className="font-mono">
                {timeOf(s.startsAt)}–{timeOf(s.endsAt)}
              </span>
              <span className="font-medium">{s.className}</span>
              <span className="text-muted-foreground">
                {dayTitle(s.startsAt)} · Buổi {s.number} · {s.roomName}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A teacher's day: what is on today, what is owed, what still lacks a lesson. */
export function TeacherDashboard() {
  const data = useQuery({
    queryKey: ['teacher-dashboard'],
    queryFn: () => apiGet('/teacher/dashboard', dashboardSchema),
  });
  if (data.isPending) return <LoadingState />;
  if (data.isError) {
    return <ErrorState description={data.error.message} onRetry={() => void data.refetch()} />;
  }
  const { today, pendingAttendance, withoutLesson, unfinished, toGrade, needSupport, classes } =
    data.data;
  return (
    <div className="space-y-6">
      {today.length === 0 ? (
        <EmptyState title="Hôm nay không có buổi dạy" />
      ) : (
        <Group title="Hôm nay" items={today} />
      )}
      <Group title="Chưa bấm hoàn thành" items={unfinished} />
      <Group title="Chờ điểm danh" items={pendingAttendance} />
      {toGrade.length > 0 && (
        <section>
          <h2 className="mb-1 font-semibold">Bài cần chấm</h2>
          <ul className={list}>
            {toGrade.map((a) => (
              <li key={a.assignmentId}>
                <Link href={`/staff/assignments/${a.assignmentId}`} className={row}>
                  <span className="font-medium">{a.title}</span>
                  <span className="text-muted-foreground">{a.className}</span>
                  <span>{a.waiting} bài chờ chấm</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {needSupport.length > 0 && (
        <section>
          <h2 className="mb-1 font-semibold">Học viên cần hỗ trợ (vắng từ 2 buổi trong 30 ngày)</h2>
          <ul className={list}>
            {needSupport.map((s) => (
              <li key={`${s.classId}:${s.studentId}`}>
                <Link href={`/teacher/classes/${s.classId}`} className={row}>
                  <span className="font-medium">{s.name}</span>
                  <span className="text-muted-foreground">{s.className}</span>
                  <span>Vắng {s.absences} buổi</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Group title="Buổi sắp tới chưa có bài giảng" items={withoutLesson} />
      {classes.length > 0 && (
        <section>
          <h2 className="mb-1 font-semibold">Lớp của tôi</h2>
          <ul className={list}>
            {classes.map((c) => (
              <li key={c.id}>
                <Link href={`/teacher/classes/${c.id}`} className={row}>
                  <span className="font-medium">{c.name}</span>
                  <span className="text-muted-foreground">{c.courseName}</span>
                  <span>
                    {c.seatsTaken}/{c.capacity} học viên
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
