'use client';

import {
  assignmentDetailSchema,
  type Assignment,
  submissionListSchema,
  submissionSchema,
  type SubmissionRow,
} from '@futuretech/contracts';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  FormError,
  Input,
  LoadingState,
} from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { apiSend, apiGet } from '../../lib/api-client';
import { RecordFiles } from '../operations/record-files';
import { AssignmentDialog } from './assignment-dialog';
import {
  anything,
  ASSIGNMENT_KIND,
  ASSIGNMENT_STATUS,
  dateTime,
  SUBMISSION_STATUS,
} from './labels';

type Detail = ReturnType<typeof assignmentDetailSchema.parse>;

/** The items the teacher awards by hand: each essay of a quiz, or each rubric criterion. */
function itemsOf(a: Detail): { key: string; label: string; max: number }[] {
  if (a.kind === 'QUIZ') {
    return a.questions
      .filter((q) => q.kind === 'ESSAY' || q.kind === 'CODE')
      .map((q) => ({ key: q.id, label: q.prompt, max: q.points }));
  }
  return (a.rubric ?? []).map((c) => ({ key: c.name, label: c.name, max: c.max }));
}

function GradeDialog({
  a,
  row,
  onClose,
  onSaved,
}: {
  a: Detail;
  row: SubmissionRow;
  onClose: () => void;
  onSaved: () => void;
}) {
  const items = itemsOf(a);
  const save = useMutation({
    mutationFn: (form: FormData) =>
      apiSend(
        'PUT',
        `/submissions/${row.id}/grade`,
        {
          manualScores: Object.fromEntries(
            items.map((i) => [i.key, Number(form.get(`s:${i.key}`))]),
          ),
          comment: String(form.get('comment') ?? '').trim() || null,
          version: row.version,
        },
        submissionSchema,
      ),
    onSuccess: onSaved,
  });
  const questions = new Map(a.questions.map((q) => [q.id, q]));
  return (
    <Dialog title={`Chấm bài: ${row.studentName}`} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(new FormData(event.currentTarget));
        }}
      >
        <FormError message={save.error?.message} />
        <div className="space-y-1 rounded-md bg-muted p-3 text-sm">
          {row.text && <p className="whitespace-pre-wrap">{row.text}</p>}
          {row.link && (
            <p>
              Liên kết (mở cẩn thận):{' '}
              <a
                href={row.link}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="break-all text-primary underline"
              >
                {row.link}
              </a>
            </p>
          )}
          {a.kind === 'QUIZ' &&
            Object.entries(row.answers).map(([id, value]) => (
              <p key={id}>
                <span className="font-medium">{questions.get(id)?.prompt}:</span> {String(value)}
              </p>
            ))}
          {row.late && <p className="font-medium text-destructive">Nộp muộn</p>}
          {row.autoScore !== null && <p>Điểm tự chấm: {row.autoScore}</p>}
          {a.kind === 'PROJECT' && (
            <RecordFiles owner="SUBMISSION" ownerId={row.id} canWrite={false} media />
          )}
        </div>
        {items.map((i) => (
          <Field key={i.key} label={`${i.label} (tối đa ${i.max})`}>
            <Input
              name={`s:${i.key}`}
              type="number"
              min={0}
              max={i.max}
              step={1}
              required
              defaultValue={row.manualScores[i.key] ?? 0}
            />
          </Field>
        ))}
        <Field label="Nhận xét">
          <textarea
            name="comment"
            rows={3}
            maxLength={2000}
            defaultValue={row.comment ?? ''}
            className="w-full rounded-md border border-border bg-surface p-3 text-sm"
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.isPending}>
            Lưu điểm
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function AssignmentView({ id }: { id: string }) {
  const client = useQueryClient();
  const [grading, setGrading] = useState<SubmissionRow>();
  const [editing, setEditing] = useState(false);
  const detail = useQuery({
    queryKey: ['assignment', id],
    queryFn: () => apiGet(`/assignments/${id}`, assignmentDetailSchema),
  });
  const subs = useQuery({
    queryKey: ['submissions', id],
    queryFn: () => apiGet(`/assignments/${id}/submissions`, submissionListSchema),
  });
  const refresh = () => {
    setGrading(undefined);
    setEditing(false);
    void client.invalidateQueries({ queryKey: ['assignment', id] });
    void client.invalidateQueries({ queryKey: ['submissions', id] });
    void client.invalidateQueries({ queryKey: ['gradebook'] });
  };
  const act = useMutation({
    mutationFn: (path: string) => apiSend('POST', path, {}, anything),
    onSuccess: refresh,
  });
  if (detail.isPending || subs.isPending) return <LoadingState />;
  if (detail.isError || subs.isError) {
    const error = detail.error ?? subs.error;
    return (
      <ErrorState
        description={error?.message}
        onRetry={() => {
          void detail.refetch();
          void subs.refetch();
        }}
      />
    );
  }
  const a = detail.data;
  const unpublished = subs.data.items.filter((s) => s.status === 'GRADED' && !s.published).length;
  const asAssignment: Assignment = a;
  return (
    <div className="space-y-4">
      <Card>
        <h2 className="text-lg font-semibold">{a.title}</h2>
        <p className="text-sm text-muted-foreground">
          <Link href={`/staff/classes/${a.classId}/assessment`} className="text-primary underline">
            {a.className}
          </Link>{' '}
          · {ASSIGNMENT_KIND[a.kind]} · {ASSIGNMENT_STATUS[a.status]}
          {a.dueAt && ` · hạn ${dateTime(a.dueAt)}`}
          {a.status !== 'DRAFT' && ` · ${a.maxScore} điểm`}
        </p>
        {a.instructions && <p className="mt-2 whitespace-pre-wrap text-sm">{a.instructions}</p>}
        <FormError message={act.error?.message} />
        <div className="mt-3 flex flex-wrap gap-2">
          {a.status === 'DRAFT' && (
            <>
              <Button variant="outline" onClick={() => setEditing(true)}>
                Sửa bài
              </Button>
              <Button
                disabled={act.isPending}
                onClick={() => act.mutate(`/assignments/${id}/publish`)}
              >
                Đăng cho học viên
              </Button>
            </>
          )}
          {a.status === 'PUBLISHED' && (
            <Button
              variant="outline"
              disabled={act.isPending}
              onClick={() => act.mutate(`/assignments/${id}/close`)}
            >
              Đóng bài
            </Button>
          )}
          {a.status !== 'DRAFT' && (
            <Button
              disabled={act.isPending || unpublished === 0}
              onClick={() => act.mutate(`/assignments/${id}/grades/publish`)}
            >
              Công bố điểm ({unpublished})
            </Button>
          )}
        </div>
      </Card>

      {a.status !== 'DRAFT' && (
        <Card>
          <h2 className="mb-2 text-lg font-semibold">Bài nộp</h2>
          {subs.data.items.length === 0 ? (
            <EmptyState title="Chưa có bài nộp" />
          ) : (
            <ul className="divide-y divide-border">
              {subs.data.items.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                  <span className="font-medium">{s.studentName}</span>
                  <span className="text-muted-foreground">
                    Lần {s.attempt} · {s.submittedAt ? dateTime(s.submittedAt) : ''}
                    {s.late && ' · muộn'}
                  </span>
                  <span>{SUBMISSION_STATUS[s.status]}</span>
                  {s.score !== null && (
                    <span>
                      {s.score}/{a.maxScore}
                      {s.published ? ' · đã công bố' : ' · chưa công bố'}
                    </span>
                  )}
                  <Button
                    variant="outline"
                    aria-label={`Chấm bài của ${s.studentName}, lần ${s.attempt}`}
                    onClick={() => setGrading(s)}
                  >
                    {s.status === 'GRADED' ? 'Xem / sửa điểm' : 'Chấm'}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      {grading && (
        <GradeDialog a={a} row={grading} onClose={() => setGrading(undefined)} onSaved={refresh} />
      )}
      {editing && (
        <AssignmentDialog
          classId={a.classId}
          courseId={a.courseId}
          assignment={asAssignment}
          onClose={() => setEditing(false)}
          onSaved={refresh}
        />
      )}
    </div>
  );
}
