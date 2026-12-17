'use client';

import { assigneesSchema, routingRulesSchema } from '@futuretech/contracts';
import { Button, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { cardClass, formText, Loaded, useBranches } from '../operations/common';
import { SOURCE_LABELS } from './labels';

export function RoutingRulesSection() {
  const client = useQueryClient();
  const branches = useBranches();
  const [chosen, setChosen] = useState('');
  const branchId = chosen || branches.data?.items[0]?.id || '';
  const rules = useQuery({
    queryKey: ['routing-rules'],
    queryFn: () => apiGet('/lead-routing-rules', routingRulesSchema),
  });
  const officers = useQuery({
    queryKey: ['assignees', branchId],
    queryFn: () => apiGet(`/leads/assignees?branchId=${branchId}`, assigneesSchema),
    enabled: !!branchId,
  });
  const save = useMutation({
    mutationFn: ({ path, body }: { path: string; body: object }) =>
      apiSend('POST', `/lead-routing-rules${path}`, body, routingRulesSchema),
    onSuccess: (data) => client.setQueryData(['routing-rules'], data),
  });
  return (
    <section className="mt-6 space-y-3" aria-label="Luật phân lead">
      <h2 className="text-lg font-semibold">Luật phân lead tự động</h2>
      <p className="text-sm text-muted-foreground">
        Lead mới khớp nguồn hoặc chương trình được chia vòng cho người trong luật. Không khớp luật
        nào thì chia vòng cho mọi tư vấn viên của cơ sở.
      </p>
      <FormError message={save.error?.message} />
      <form
        className={`${cardClass} flex flex-wrap items-end gap-3`}
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          save.mutate(
            {
              path: '',
              body: {
                branchId,
                source: formText(data, 'source') || undefined,
                program: formText(data, 'program') || undefined,
                assigneeId: formText(data, 'assigneeId'),
              },
            },
            { onSuccess: () => form.reset() },
          );
        }}
      >
        <Field label="Cơ sở">
          <Select value={branchId} onChange={(e) => setChosen(e.target.value)}>
            {branches.data?.items.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Nguồn">
          <Select name="source">
            <option value="">Mọi nguồn</option>
            {Object.entries(SOURCE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Chương trình chứa">
          <Input name="program" minLength={2} maxLength={100} />
        </Field>
        <Field label="Tư vấn viên">
          <Select name="assigneeId" required>
            {officers.data?.items.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="submit" disabled={save.isPending || !branchId}>
          Thêm luật
        </Button>
      </form>
      <Loaded query={rules}>
        {({ items }) => (
          <ul className="space-y-2">
            {items.map((r) => (
              <li key={r.id} className={`${cardClass} flex flex-wrap items-center gap-3`}>
                <span>
                  {r.branchName} · {r.source ? SOURCE_LABELS[r.source] : 'Mọi nguồn'} ·{' '}
                  {r.program ?? 'Mọi chương trình'} → {r.assigneeName}
                </span>
                <Button
                  variant="outline"
                  className="ml-auto"
                  disabled={save.isPending}
                  onClick={() => save.mutate({ path: `/${r.id}/remove`, body: {} })}
                >
                  Bỏ luật
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </section>
  );
}
