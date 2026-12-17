'use client';

import { classDetailSchema } from '@futuretech/contracts';
import { Button, Card, EmptyState, ErrorState, LoadingState } from '@futuretech/ui';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { apiGet } from '../../lib/api-client';
import { dayKey, timeOf } from '../../lib/time';
import { SESSION_STATUS } from '../academic/status';
import { ClassAssessment } from '../assessment/class-assessment';
import { useMe } from '../auth/use-me';
import { MessagesCard } from '../family/messages-card';
import { SignInCodeCard } from '../students/sign-in-code-card';
import { ClassProgress } from '../integrations/progress-report';

const link = 'inline-flex min-h-11 items-center text-primary underline';

/** One class for its teacher: sessions, students, assignments, grades, notices and progress. */
export function TeacherClass({ id }: { id: string }) {
  const me = useMe();
  const [talkingTo, setTalkingTo] = useState('');
  const [signingIn, setSigningIn] = useState<{ id: string; name: string }>();
  const klass = useQuery({
    queryKey: ['class', id],
    queryFn: () => apiGet(`/classes/${id}`, classDetailSchema),
  });
  if (klass.isPending) return <LoadingState />;
  if (klass.isError) {
    return <ErrorState description={klass.error.message} onRetry={() => void klass.refetch()} />;
  }
  const data = klass.data;
  const mayAssess = me.data?.permissions.includes('assessment:work') ?? false;
  return (
    <div className="space-y-4">
      <Card>
        <h2 className="text-lg font-semibold">{data.name}</h2>
        <p className="text-sm text-muted-foreground">
          {data.code} · {data.courseName} · {data.seatsTaken}/{data.capacity} học viên
        </p>
        {mayAssess && (
          <Link href={`/staff/curriculum/courses/${data.courseId}/questions`} className={link}>
            Ngân hàng câu hỏi của khóa
          </Link>
        )}
      </Card>

      <Card>
        <h2 className="mb-2 text-lg font-semibold">Buổi học</h2>
        <ul className="divide-y divide-border">
          {data.sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1 text-sm">
              <Link href={`/teacher/sessions/${s.id}`} className={link}>
                Buổi {s.number}
              </Link>
              <span>
                {dayKey(s.startsAt).split('-').reverse().join('/')} {timeOf(s.startsAt)}
              </span>
              <span>{SESSION_STATUS[s.status]}</span>
              <span className="text-muted-foreground">{s.lessonTitle ?? 'Chưa gắn bài'}</span>
              {mayAssess && (s.status === 'TEACHING' || s.status === 'COMPLETED') && (
                <Link href={`/staff/classes/${id}/report/${s.id}`} className={link}>
                  Báo cáo
                </Link>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="mb-2 text-lg font-semibold">Học viên</h2>
        {data.enrollments.length === 0 ? (
          <EmptyState title="Chưa có học viên" />
        ) : (
          <ul className="text-sm">
            {data.enrollments.map((e) => (
              <li key={e.id} className="py-1">
                {e.studentName} <span className="text-muted-foreground">{e.studentCode}</span>
                {mayAssess && (
                  <Button
                    variant="outline"
                    className="ml-2"
                    aria-label={`Trao đổi với phụ huynh của ${e.studentName}`}
                    onClick={() => setTalkingTo(e.studentId)}
                  >
                    Trao đổi
                  </Button>
                )}
                {mayAssess && (
                  <Button
                    variant="outline"
                    className="ml-2"
                    aria-label={`Cấp mã đăng nhập cho ${e.studentName}`}
                    onClick={() => setSigningIn({ id: e.studentId, name: e.studentName })}
                  >
                    Mã đăng nhập
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {signingIn && (
        <SignInCodeCard key={signingIn.id} classId={id} student={{ ...signingIn, active: true }} />
      )}

      {talkingTo && <MessagesCard key={talkingTo} path={`/students/${talkingTo}/messages`} staff />}

      {mayAssess && <ClassAssessment classId={id} canIssue={false} />}
      <ClassProgress classId={id} />
    </div>
  );
}
