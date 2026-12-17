'use client';

import { type LeadSummary } from '@futuretech/contracts';
import { Button, Dialog, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { apiSend } from '../../lib/api-client';
import { LOST_LABELS, MANUAL_NEXT, type Stage } from './labels';
import { useStageLabels } from './stage-labels';

const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };

/** Picks the next step of a lead. Losing one asks for a reason first. */
export function StageControl({
  lead,
  onDone,
}: {
  lead: Pick<LeadSummary, 'id' | 'stage' | 'version'>;
  onDone: () => void;
}) {
  const stageLabels = useStageLabels();
  const [asking, setAsking] = useState(false);
  const move = useMutation({
    mutationFn: (body: { stage: Stage; lostReason?: string; lostNote?: string }) =>
      apiSend('PUT', `/leads/${lead.id}/stage`, { ...body, version: lead.version }, anything),
    onSuccess: () => {
      setAsking(false);
      onDone();
    },
  });
  const options = MANUAL_NEXT[lead.stage];
  if (options.length === 0) return null;
  return (
    <div className="space-y-1">
      <Field label="Chuyển bước">
        <Select
          value=""
          disabled={move.isPending}
          onChange={(e) => {
            const stage = e.target.value as Stage;
            if (stage === 'LOST') setAsking(true);
            else if (stage) move.mutate({ stage });
          }}
        >
          <option value="">Giữ nguyên</option>
          {options.map((s) => (
            <option key={s} value={s}>
              {stageLabels[s]}
            </option>
          ))}
        </Select>
      </Field>
      {!asking && <FormError message={move.error?.message} />}
      {asking && (
        <Dialog title="Mất lead" onClose={() => setAsking(false)}>
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              move.mutate({
                stage: 'LOST',
                lostReason: String(form.get('reason')),
                lostNote: String(form.get('note') ?? '').trim() || undefined,
              });
            }}
          >
            <FormError message={move.error?.message} />
            <Field label="Lý do mất lead">
              <Select name="reason" required defaultValue="">
                <option value="" disabled>
                  Chọn lý do
                </option>
                {Object.entries(LOST_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Ghi chú">
              <Input name="note" maxLength={300} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAsking(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={move.isPending}>
                Xác nhận mất lead
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}
