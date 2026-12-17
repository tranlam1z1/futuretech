'use client';

import {
  type Assignment,
  assignmentListSchema,
  certificateSchema,
  classCertificatesSchema,
  classDetailSchema,
  gradebookSchema,
} from '@futuretech/contracts';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  ErrorState,
  FormError,
  LoadingState,
  Table,
} from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { Announcements } from './staff-messages';
import { JoinCode } from './join-code';
import { AssignmentDialog } from './assignment-dialog';
import { ASSIGNMENT_KIND, ASSIGNMENT_STATUS, dateTime } from './labels';

function Assignments({ classId, courseId }: { classId: string; courseId: string }) {
  const client = useQueryClient();
  const [creating, setCreating] = useState(false);
  const list = useQuery({
    queryKey: ['assignments', classId],
    queryFn: () => apiGet(`/classes/${classId}/assignments`, assignmentListSchema),
  });
  if (list.isPending) return <LoadingState />;
  if (list.isError) {
    return <ErrorState description={list.error.message} onRetry={() => void list.refetch()} />;
  }
  const refresh = () => {
    setCreating(false);
    void client.invalidateQueries({ queryKey: ['assignments', classId] });
  };
  return (
    <Card>
      <JoinCode classId={classId} />
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Bài tập và kiểm tra</h2>
        <Button onClick={() => setCreating(true)}>Tạo bài</Button>
      </div>
      {list.data.items.length === 0 ? (
        <EmptyState
          title="Chưa có bài nào"
          description="Tạo bài trắc nghiệm hoặc bài dự án cho lớp."
        />
      ) : (
        <ul className="divide-y divide-border">
          {list.data.items.map((a: Assignment) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
              <Link
                href={`/staff/assignments/${a.id}`}
                className="inline-flex min-h-11 items-center font-medium text-primary underline"
              >
                {a.title}
              </Link>
              <span className="text-muted-foreground">
                {ASSIGNMENT_KIND[a.kind]} · {ASSIGNMENT_STATUS[a.status]}
                {a.dueAt && ` · hạn ${dateTime(a.dueAt)}`}
              </span>
              <span>
                Đã nộp {a.submitted} · đã chấm {a.graded}
              </span>
            </li>
          ))}
        </ul>
      )}
      {creating && (
        <AssignmentDialog
          classId={classId}
          courseId={courseId}
          assignment={null}
          onClose={() => setCreating(false)}
          onSaved={refresh}
        />
      )}
    </Card>
  );
}

function Gradebook({ classId }: { classId: string }) {
  const book = useQuery({
    queryKey: ['gradebook', classId],
    queryFn: () => apiGet(`/classes/${classId}/gradebook`, gradebookSchema),
  });
  if (book.isPending) return <LoadingState />;
  if (book.isError) {
    return <ErrorState description={book.error.message} onRetry={() => void book.refetch()} />;
  }
  const { assignments, rows } = book.data;
  return (
    <Card>
      <h2 className="mb-1 text-lg font-semibold">Sổ điểm</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Điểm cao nhất của các lần làm. Điểm in nghiêng chưa công bố cho gia đình.
      </p>
      {rows.length === 0 || assignments.length === 0 ? (
        <EmptyState
          title="Chưa có điểm"
          description="Sổ điểm hiện khi lớp có học viên và bài đã đăng."
        />
      ) : (
        <Table
          label="Sổ điểm"
          headers={[
            'Học viên',
            ...assignments.map((a) => `${a.title} (/${a.maxScore})`),
            'Trung bình',
          ]}
        >
          {rows.map((row) => (
            <tr key={row.enrollmentId}>
              <td>{row.studentName}</td>
              {row.cells.map((cell) => (
                <td
                  key={cell.assignmentId}
                  className={cell.published ? '' : 'italic text-muted-foreground'}
                >
                  {cell.score ?? '—'}
                </td>
              ))}
              <td>
                {row.averagePercent === null ? '—' : `${row.averagePercent}%`}
                {row.sessions?.map((s) => (
                  <p key={`s${s.number}`} className="text-muted-foreground">
                    Buổi {s.number}: {s.percent === null ? '—' : `${s.percent}%`}
                  </p>
                ))}
                {row.chapters.map((c) => (
                  <p key={c.title} className="text-muted-foreground">
                    {c.title}: {c.percent === null ? '—' : `${c.percent}%`}
                  </p>
                ))}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}

function Certificates({ classId }: { classId: string }) {
  const client = useQueryClient();
  const list = useQuery({
    queryKey: ['certificates', classId],
    queryFn: () => apiGet(`/classes/${classId}/certificates`, classCertificatesSchema),
  });
  const [revoking, setRevoking] = useState<{ id: string; name: string }>();
  const change = useMutation({
    mutationFn: ({ path, body }: { path: string; body: object }) =>
      apiSend('POST', path, body, certificateSchema),
    onSuccess: () => {
      setRevoking(undefined);
      void client.invalidateQueries({ queryKey: ['certificates', classId] });
    },
  });
  if (list.isPending) return <LoadingState />;
  if (list.isError) {
    return <ErrorState description={list.error.message} onRetry={() => void list.refetch()} />;
  }
  const { rule, items } = list.data;
  return (
    <Card>
      <h2 className="mb-1 text-lg font-semibold">Chứng chỉ</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Điều kiện: chuyên cần từ {rule.minAttendance}% số buổi đã học và điểm trung bình từ{' '}
        {rule.minAverage}% các bài đã đóng (bài không làm tính 0 điểm).
      </p>
      <FormError message={change.error?.message} />
      {items.length === 0 ? (
        <EmptyState title="Chưa có học viên" />
      ) : (
        <ul className="divide-y divide-border">
          {items.map((i) => (
            <li key={i.enrollmentId} className="space-y-1 py-2 text-sm">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-medium">{i.studentName}</span>
                <span>Chuyên cần {i.attendanceRate}%</span>
                <span>Điểm TB {i.averageScore}%</span>
                <span>Tổng kết {i.finalScore}%</span>
                {i.certificate ? (
                  <span className={i.certificate.revoked ? 'text-destructive' : 'font-medium'}>
                    {i.certificate.revoked
                      ? `Đã thu hồi (${i.certificate.revokeReason})`
                      : `Đã cấp ${i.certificate.code}`}
                  </span>
                ) : (
                  <Button
                    variant="outline"
                    disabled={i.problems.length > 0 || change.isPending}
                    aria-label={`Cấp chứng chỉ cho ${i.studentName}`}
                    onClick={() =>
                      change.mutate({
                        path: `/enrollments/${i.enrollmentId}/certificate`,
                        body: {},
                      })
                    }
                  >
                    Cấp chứng chỉ
                  </Button>
                )}
                {i.certificate && !i.certificate.revoked && (
                  <Button
                    variant="outline"
                    aria-label={`Thu hồi chứng chỉ của ${i.studentName}`}
                    onClick={() => setRevoking({ id: i.certificate!.id, name: i.studentName })}
                  >
                    Thu hồi
                  </Button>
                )}
              </div>
              {!i.certificate && i.problems.length > 0 && (
                <p className="text-muted-foreground">{i.problems.join(' · ')}</p>
              )}
            </li>
          ))}
        </ul>
      )}
      {revoking && (
        <Dialog
          title={`Thu hồi chứng chỉ của ${revoking.name}`}
          onClose={() => setRevoking(undefined)}
        >
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              const reason = String(new FormData(event.currentTarget).get('reason') ?? '').trim();
              change.mutate({ path: `/certificates/${revoking.id}/revoke`, body: { reason } });
            }}
          >
            <FormError message={change.error?.message} />
            <Field label="Lý do thu hồi">
              <Input name="reason" required maxLength={500} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRevoking(undefined)}>
                Hủy
              </Button>
              <Button type="submit" disabled={change.isPending}>
                Thu hồi
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </Card>
  );
}

/** Assignments, gradebook and (for the academic office) certificates of one class. */
export function ClassAssessment({ classId, canIssue }: { classId: string; canIssue: boolean }) {
  const klass = useQuery({
    queryKey: ['class', classId],
    queryFn: () => apiGet(`/classes/${classId}`, classDetailSchema),
  });
  if (klass.isPending) return <LoadingState />;
  if (klass.isError) {
    return <ErrorState description={klass.error.message} onRetry={() => void klass.refetch()} />;
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {klass.data.name} · {klass.data.courseName}
      </p>
      <Assignments classId={classId} courseId={klass.data.courseId} />
      <Gradebook classId={classId} />
      <Announcements classId={classId} />
      {canIssue && <Certificates classId={classId} />}
    </div>
  );
}
