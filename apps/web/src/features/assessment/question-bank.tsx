'use client';

import { type Question, questionListSchema, questionSchema } from '@futuretech/contracts';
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
  Select,
} from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { QUESTION_KIND } from './labels';

const lines = (text: string): string[] =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

/** Turns the form's text fields into the API's shape for each kind. */
function bodyOf(kind: Question['kind'], form: FormData) {
  const text = (name: string) => String(form.get(name) ?? '');
  const base = { kind, prompt: text('prompt').trim(), points: Number(text('points')) };
  if (kind === 'SINGLE') {
    return { ...base, options: lines(text('options')), answer: Number(text('single')) - 1 };
  }
  if (kind === 'TRUE_FALSE') return { ...base, options: [], answer: text('truth') === 'true' };
  if (kind === 'FILL_BLANK') return { ...base, options: [], answer: lines(text('accepted')) };
  if (kind === 'ORDERING') return { ...base, options: lines(text('steps')), answer: null };
  return { ...base, options: [], answer: null };
}

function QuestionDialog({
  courseId,
  question,
  onClose,
}: {
  courseId: string;
  question: Question | null;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const [kind, setKind] = useState<Question['kind']>(question?.kind ?? 'SINGLE');
  const save = useMutation({
    mutationFn: (form: FormData) => {
      const body = bodyOf(kind, form);
      return question
        ? apiSend(
            'PUT',
            `/questions/${question.id}`,
            { ...body, active: true, version: question.version },
            questionSchema,
          )
        : apiSend('POST', `/courses/${courseId}/questions`, body, questionSchema);
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['questions', courseId] });
      onClose();
    },
  });
  const answers = Array.isArray(question?.answer) ? (question.answer as string[]) : [];
  return (
    <Dialog title={question ? 'Sửa câu hỏi' : 'Thêm câu hỏi'} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(new FormData(event.currentTarget));
        }}
      >
        <FormError message={save.error?.message} />
        <Field label="Loại câu hỏi">
          <Select
            value={kind}
            disabled={question !== null}
            onChange={(event) => setKind(event.target.value as Question['kind'])}
          >
            {Object.entries(QUESTION_KIND).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Câu hỏi">
          <Input name="prompt" required maxLength={2000} defaultValue={question?.prompt} />
        </Field>
        {kind === 'SINGLE' && (
          <>
            <Field label="Các lựa chọn" hint="Mỗi dòng một lựa chọn, từ 2 đến 8 dòng">
              <textarea
                name="options"
                required
                rows={4}
                defaultValue={question?.options.join('\n')}
                className="w-full rounded-md border border-border bg-surface p-3 text-sm"
              />
            </Field>
            <Field label="Đáp án đúng là lựa chọn số">
              <Input
                name="single"
                type="number"
                min={1}
                max={8}
                required
                defaultValue={typeof question?.answer === 'number' ? question.answer + 1 : 1}
              />
            </Field>
          </>
        )}
        {kind === 'TRUE_FALSE' && (
          <Field label="Đáp án">
            <Select name="truth" defaultValue={String(question?.answer ?? true)}>
              <option value="true">Đúng</option>
              <option value="false">Sai</option>
            </Select>
          </Field>
        )}
        {kind === 'FILL_BLANK' && (
          <Field label="Đáp án chấp nhận" hint="Mỗi dòng một đáp án; không phân biệt hoa thường">
            <textarea
              name="accepted"
              required
              rows={3}
              defaultValue={answers.join('\n')}
              className="w-full rounded-md border border-border bg-surface p-3 text-sm"
            />
          </Field>
        )}
        {kind === 'ORDERING' && (
          <Field label="Các bước theo đúng thứ tự" hint="Mỗi dòng một bước, từ 2 đến 8 dòng">
            <textarea
              name="steps"
              required
              rows={4}
              defaultValue={question?.options.join('\n')}
              className="w-full rounded-md border border-border bg-surface p-3 text-sm"
            />
          </Field>
        )}
        <Field label="Điểm">
          <Input
            name="points"
            type="number"
            min={1}
            max={100}
            required
            defaultValue={question?.points ?? 1}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.isPending}>
            Lưu
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function QuestionBank({ courseId, canAuthor }: { courseId: string; canAuthor: boolean }) {
  const client = useQueryClient();
  const [editing, setEditing] = useState<Question | null | 'new'>();
  const list = useQuery({
    queryKey: ['questions', courseId],
    queryFn: () => apiGet(`/courses/${courseId}/questions`, questionListSchema),
  });
  const retire = useMutation({
    mutationFn: (q: Question) =>
      apiSend(
        'PUT',
        `/questions/${q.id}`,
        {
          kind: q.kind,
          prompt: q.prompt,
          options: q.options,
          answer: q.answer,
          points: q.points,
          active: !q.active,
          version: q.version,
        },
        questionSchema,
      ),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['questions', courseId] }),
  });
  if (list.isPending) return <LoadingState />;
  if (list.isError) {
    return <ErrorState description={list.error.message} onRetry={() => void list.refetch()} />;
  }
  const items = list.data.items;
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Ngân hàng câu hỏi</h2>
        {canAuthor && <Button onClick={() => setEditing('new')}>Thêm câu hỏi</Button>}
      </div>
      <FormError message={retire.error?.message} />
      {items.length === 0 ? (
        <EmptyState
          title="Chưa có câu hỏi"
          description="Thêm câu hỏi để dùng trong bài kiểm tra."
        />
      ) : (
        <ul className="divide-y divide-border">
          {items.map((q) => (
            <li key={q.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
              <span className="font-medium">{q.prompt}</span>
              <span className="text-muted-foreground">
                {QUESTION_KIND[q.kind]} · {q.points} điểm{!q.active && ' · đã ngừng dùng'}
              </span>
              {canAuthor && (
                <span className="flex gap-1">
                  <Button
                    variant="outline"
                    aria-label={`Sửa câu: ${q.prompt}`}
                    onClick={() => setEditing(q)}
                  >
                    Sửa
                  </Button>
                  <Button
                    variant="outline"
                    aria-label={`${q.active ? 'Ngừng dùng' : 'Dùng lại'} câu: ${q.prompt}`}
                    onClick={() => retire.mutate(q)}
                  >
                    {q.active ? 'Ngừng dùng' : 'Dùng lại'}
                  </Button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {editing !== undefined && (
        <QuestionDialog
          courseId={courseId}
          question={editing === 'new' ? null : editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </Card>
  );
}
