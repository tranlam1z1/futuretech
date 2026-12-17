'use client';

import {
  type OwnAssignment,
  ownAssignmentListSchema,
  ownAssignmentSchema,
} from '@futuretech/contracts';
import {
  Button,
  Card,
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
import { OrderInput } from './order-input';
import { apiGet, apiSend } from '../../lib/api-client';
import { RecordFiles } from '../operations/record-files';
import { ASSIGNMENT_KIND, dateTime } from './labels';

export function StudentAssignments() {
  const list = useQuery({
    queryKey: ['own-assignments'],
    queryFn: () => apiGet('/me/student/assignments', ownAssignmentListSchema),
  });
  if (list.isPending) return <LoadingState />;
  if (list.isError) {
    return <ErrorState description={list.error.message} onRetry={() => void list.refetch()} />;
  }
  if (list.data.items.length === 0) {
    return (
      <EmptyState
        title="Chưa có bài tập"
        description="Khi giáo viên đăng bài, bài sẽ hiện ở đây."
      />
    );
  }
  return (
    <ul className="space-y-2">
      {list.data.items.map((a) => (
        <li key={a.id}>
          <Link
            href={`/student/assignments/${a.id}`}
            className="block min-h-11 rounded-lg border border-border bg-surface p-4 hover:bg-muted"
          >
            <span className="font-medium">{a.title}</span>
            <span className="block text-sm text-muted-foreground">
              {a.className} · {ASSIGNMENT_KIND[a.kind]}
              {a.dueAt && ` · hạn ${dateTime(a.dueAt)}`}
              {a.status === 'CLOSED' && ' · đã đóng'}
            </span>
            <span className="block text-sm">
              {a.inProgress ? 'Đang làm dở' : a.submitted ? 'Đã nộp' : 'Chưa nộp'}
              {` · ${a.attemptsUsed}/${a.maxAttempts} lần`}
              {a.bestScore !== null && ` · điểm ${a.bestScore}/${a.maxScore}`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

type Answers = Record<string, number | boolean | string | string[]>;

function Quiz({
  a,
  onSubmit,
  busy,
}: {
  a: OwnAssignment;
  onSubmit: (answers: Answers) => void;
  busy: boolean;
}) {
  const [answers, setAnswers] = useState<Answers>({});
  const set = (id: string, value: number | boolean | string | string[]) =>
    setAnswers((now) => ({ ...now, [id]: value }));
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(answers);
      }}
    >
      {a.questions.map((q, index) => (
        <fieldset key={q.id} className="space-y-1 rounded-lg border border-border p-3">
          <legend className="px-1 text-sm font-medium">
            Câu {index + 1} ({q.points} điểm): {q.prompt}
          </legend>
          {q.kind === 'SINGLE' &&
            q.options.map((option, at) => (
              <label key={at} className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="radio"
                  name={q.id}
                  checked={answers[q.id] === at}
                  onChange={() => set(q.id, at)}
                />
                {option}
              </label>
            ))}
          {q.kind === 'TRUE_FALSE' &&
            [true, false].map((value) => (
              <label key={String(value)} className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="radio"
                  name={q.id}
                  checked={answers[q.id] === value}
                  onChange={() => set(q.id, value)}
                />
                {value ? 'Đúng' : 'Sai'}
              </label>
            ))}
          {q.kind === 'FILL_BLANK' && (
            <Input
              aria-label={`Trả lời câu ${index + 1}`}
              maxLength={200}
              onChange={(event) => set(q.id, event.target.value)}
            />
          )}
          {q.kind === 'ORDERING' && (
            <OrderInput options={q.options} onChange={(order) => set(q.id, order)} />
          )}
          {(q.kind === 'ESSAY' || q.kind === 'CODE') && (
            <textarea
              spellCheck={q.kind !== 'CODE'}
              style={q.kind === 'CODE' ? { fontFamily: 'monospace' } : undefined}
              aria-label={`Trả lời câu ${index + 1}`}
              rows={4}
              maxLength={5000}
              onChange={(event) => set(q.id, event.target.value)}
              className="w-full rounded-md border border-border bg-surface p-3 text-sm"
            />
          )}
        </fieldset>
      ))}
      <Button type="submit" disabled={busy}>
        Nộp bài
      </Button>
    </form>
  );
}

function Project({
  a,
  onSubmit,
  busy,
}: {
  a: OwnAssignment;
  onSubmit: (body: { text: string; link: string }) => void;
  busy: boolean;
}) {
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        onSubmit({ text: String(form.get('text') ?? ''), link: String(form.get('link') ?? '') });
      }}
    >
      {a.rubric.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Cô thầy chấm theo: {a.rubric.map((c) => `${c.name} (${c.max})`).join(', ')}
        </p>
      )}
      <Field label="Mô tả bài làm">
        <textarea
          name="text"
          rows={5}
          maxLength={5000}
          className="w-full rounded-md border border-border bg-surface p-3 text-sm"
        />
      </Field>
      <Field label="Liên kết đến sản phẩm" hint="Bắt đầu bằng https://">
        <Input name="link" type="url" maxLength={500} required={false} />
      </Field>
      <Button type="submit" disabled={busy}>
        Nộp bài
      </Button>
    </form>
  );
}

export function StudentAssignment({ id }: { id: string }) {
  const client = useQueryClient();
  const path = `/me/student/assignments/${id}`;
  const query = useQuery({
    queryKey: ['own-assignment', id],
    queryFn: () => apiGet(path, ownAssignmentSchema),
  });
  const run = useMutation({
    mutationFn: ({ action, body }: { action: 'start' | 'submit'; body?: object }) =>
      apiSend('POST', `${path}/${action}`, body ?? {}, ownAssignmentSchema),
    onSuccess: (data) => {
      client.setQueryData(['own-assignment', id], data);
      void client.invalidateQueries({ queryKey: ['own-assignments'] });
    },
  });
  if (query.isPending) return <LoadingState />;
  if (query.isError) {
    return <ErrorState description={query.error.message} onRetry={() => void query.refetch()} />;
  }
  const a = query.data;
  const running = a.attempts.find((t) => t.status === 'IN_PROGRESS');
  const canTry = a.status === 'PUBLISHED' && a.attempts.length < a.maxAttempts;
  return (
    <div className="space-y-4">
      <Card>
        <h2 className="text-lg font-semibold">{a.title}</h2>
        <p className="text-sm text-muted-foreground">
          {ASSIGNMENT_KIND[a.kind]} · {a.maxScore} điểm
          {a.dueAt && ` · hạn ${dateTime(a.dueAt)}`}
          {a.timeLimitMin && ` · ${a.timeLimitMin} phút`}
          {a.status === 'CLOSED' && ' · đã đóng'}
        </p>
        {a.instructions && <p className="mt-2 whitespace-pre-wrap text-sm">{a.instructions}</p>}
      </Card>
      <FormError message={run.error?.message} />
      {a.kind === 'QUIZ' && running && (
        <Quiz
          a={a}
          busy={run.isPending}
          onSubmit={(answers) => run.mutate({ action: 'submit', body: { answers } })}
        />
      )}
      {a.kind === 'QUIZ' && !running && canTry && (
        <Button disabled={run.isPending} onClick={() => run.mutate({ action: 'start' })}>
          {a.timeLimitMin ? `Bắt đầu làm bài (${a.timeLimitMin} phút)` : 'Bắt đầu làm bài'}
        </Button>
      )}
      {a.kind === 'PROJECT' && canTry && (
        <Card>
          <Project
            a={a}
            busy={run.isPending}
            onSubmit={(body) => run.mutate({ action: 'submit', body })}
          />
        </Card>
      )}
      {a.attempts.filter((t) => t.status !== 'IN_PROGRESS').length > 0 && (
        <Card>
          <h2 className="mb-2 text-lg font-semibold">Các lần nộp</h2>
          <ul className="divide-y divide-border text-sm">
            {a.attempts
              .filter((t) => t.status !== 'IN_PROGRESS')
              .map((t) => (
                <li key={t.id} className="py-2">
                  <p>
                    Lần {t.attempt} · {t.submittedAt && dateTime(t.submittedAt)}
                    {t.late && ' · nộp muộn'}
                  </p>
                  <p>
                    {t.graded
                      ? `Điểm: ${t.score}/${a.maxScore}`
                      : 'Đang chờ cô thầy chấm và công bố điểm'}
                  </p>
                  {t.comment && <p className="text-muted-foreground">Nhận xét: {t.comment}</p>}
                  {a.kind === 'PROJECT' && (
                    <RecordFiles owner="SUBMISSION" ownerId={t.id} canWrite={!t.graded} media />
                  )}
                </li>
              ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
