'use client';

import { stageLabelListSchema } from '@futuretech/contracts';
import { Button, Field, FormError, Input } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiSend } from '../../lib/api-client';
import { cardClass, formText } from '../operations/common';
import { STAGE_LABELS, STAGES, type Stage } from './labels';

const useCustom = () =>
  useQuery({
    queryKey: ['stage-labels'],
    queryFn: () => apiGet('/lead-stage-labels', stageLabelListSchema),
  });

/** The centre's wording where it has one, else the built-in one (also while loading). */
export function useStageLabels(): Record<Stage, string> {
  const custom = useCustom();
  return {
    ...STAGE_LABELS,
    ...Object.fromEntries(custom.data?.items.map((i) => [i.stage, i.label]) ?? []),
  };
}

export function StageLabelSection() {
  const client = useQueryClient();
  const labels = useStageLabels();
  const save = useMutation({
    mutationFn: (body: object) => apiSend('PUT', '/lead-stage-labels', body, stageLabelListSchema),
    onSuccess: (data) => client.setQueryData(['stage-labels'], data),
  });
  return (
    <section className="space-y-3" aria-label="Tên bước tuyển sinh">
      <h2 className="text-lg font-semibold">Tên các bước tuyển sinh</h2>
      <FormError message={save.error?.message} />
      {STAGES.map((stage) => (
        <form
          key={`${stage}-${labels[stage]}`}
          className={`${cardClass} flex flex-wrap items-end gap-3`}
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate({ stage, label: formText(new FormData(event.currentTarget), 'label') });
          }}
        >
          <Field label={STAGE_LABELS[stage]} hint="Để trống để dùng tên mặc định">
            <Input name="label" maxLength={40} defaultValue={labels[stage]} />
          </Field>
          <Button type="submit" variant="outline" disabled={save.isPending}>
            Lưu
          </Button>
        </form>
      ))}
    </section>
  );
}
