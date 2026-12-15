'use client';

import { trialListSchema, trialSchema } from '@futuretech/contracts';
import {
  Button,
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
import Link from 'next/link';
import { useState } from 'react';
import { z } from 'zod';
import { apiGet, apiSend } from '../../lib/api-client';
import { dayKey, timeOf } from '../../lib/time';
import { TRIAL_LABELS } from './labels';

type Trial = z.infer<typeof trialSchema>;

export function RecordTrialDialog({
  trial,
  onClose,
  onSaved,
}: {
  trial: Trial;
  onClose: () => void;
  onSaved: () => void;
}) {
  const save = useMutation({
    mutationFn: (body: { status: string; result?: string }) =>
      apiSend('PUT', `/trials/${trial.id}`, { ...body, version: trial.version }, trialSchema),
    onSuccess: () => {
      onSaved();
      onClose();
    },
  });
  return (
    <Dialog title={`Kết quả học thử: ${trial.parentName}`} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          save.mutate({
            status: String(form.get('status')),
            result: String(form.get('result') ?? '').trim() || undefined,
          });
        }}
      >
        <FormError message={save.error?.message} />
        <Field label="Kết quả">
          <Select name="status" required defaultValue="">
            <option value="" disabled>
              Chọn kết quả
            </option>
            {(['ATTENDED', 'NO_SHOW', 'CANCELLED'] as const).map((s) => (
              <option key={s} value={s}>
                {TRIAL_LABELS[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Nhận xét" hint="Mức độ hứng thú, lớp nên học">
          <Input name="result" maxLength={1000} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.isPending}>
            Lưu kết quả
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Coming trial lessons, and the place to write down how each one went. */
export function TrialsPanel({ canWork }: { canWork: boolean }) {
  const client = useQueryClient();
  const [open, setOpen] = useState<Trial>();
  const trials = useQuery({
    queryKey: ['trials'],
    queryFn: () => apiGet('/trials', trialListSchema),
  });
  if (trials.isPending) return <LoadingState />;
  if (trials.isError)
    return <ErrorState description={trials.error.message} onRetry={() => void trials.refetch()} />;
  if (trials.data.items.length === 0) return <EmptyState title="Chưa có lịch học thử" />;
  return (
    <>
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
        {trials.data.items.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm">
            <span className="font-mono">
              {dayKey(t.startsAt).split('-').reverse().join('/')} {timeOf(t.startsAt)}–
              {timeOf(t.endsAt)}
            </span>
            <span className="font-medium">{t.className}</span>
            <Link href={`/staff/leads/${t.leadId}`} className="text-primary underline">
              {t.leadCode} · {t.parentName}
            </Link>
            <span>{TRIAL_LABELS[t.status]}</span>
            {t.result && <span className="text-muted-foreground">{t.result}</span>}
            {canWork && t.status === 'SCHEDULED' && (
              <Button
                variant="outline"
                aria-label={`Ghi kết quả ${t.parentName}`}
                onClick={() => setOpen(t)}
              >
                Ghi kết quả
              </Button>
            )}
          </li>
        ))}
      </ul>
      {open && (
        <RecordTrialDialog
          trial={open}
          onClose={() => setOpen(undefined)}
          onSaved={() => void client.invalidateQueries({ queryKey: ['trials'] })}
        />
      )}
    </>
  );
}
