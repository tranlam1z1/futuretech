'use client';

import { branchPageSchema, leadPageSchema } from '@futuretech/contracts';
import {
  Button,
  Card,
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
import { apiGet, apiSend, apiGetAll } from '../../lib/api-client';
import { CreateLeadDialog } from './create-lead-dialog';
import { ImportDialog } from './import-dialog';
import { MANUAL_NEXT, SOURCE_LABELS, STAGES, type Stage } from './labels';
import { useHiddenStages, useStageLabels } from './stage-labels';
import { StageControl } from './stage-control';

const LIMIT = 100;
const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };

/** The pipeline as columns. Each card can move on by its own control: no dragging needed. */
export function LeadBoard({ canWork }: { canWork: boolean }) {
  const stageLabels = useStageLabels();
  const hiddenStages = useHiddenStages();
  const client = useQueryClient();
  const [branchId, setBranchId] = useState('');
  const [search, setSearch] = useState('');
  const [mine, setMine] = useState(false);
  const [dialog, setDialog] = useState<'create' | 'import' | null>(null);
  const branches = useQuery({
    queryKey: ['branches', 'all'],
    queryFn: () => apiGetAll('/branches', branchPageSchema),
  });
  const params = new URLSearchParams({ pageSize: String(LIMIT) });
  if (branchId) params.set('branchId', branchId);
  if (search) params.set('search', search);
  if (mine) params.set('mine', '1');
  const leads = useQuery({
    queryKey: ['leads', params.toString()],
    queryFn: () => apiGet(`/leads?${params}`, leadPageSchema),
  });
  const refresh = () => client.invalidateQueries({ queryKey: ['leads'] });
  const [dragged, setDragged] = useState('');
  const move = useMutation({
    mutationFn: ({ id, stage, version }: { id: string; stage: Stage; version: number }) =>
      apiSend('PUT', `/leads/${id}/stage`, { stage, version }, anything),
    onSettled: () => void refresh(),
  });
  // Losing a lead needs a reason, so it is only offered by the control on the card.
  const drop = (stage: Stage) => {
    const lead = leads.data?.items.find((l) => l.id === dragged);
    setDragged('');
    if (!lead || stage === 'LOST' || !MANUAL_NEXT[lead.stage].includes(stage)) return;
    move.mutate({ id: lead.id, stage, version: lead.version });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-48">
          <Field label="Cơ sở">
            <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              <option value="">Tất cả cơ sở</option>
              {branches.data?.items.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="w-56">
          <Field label="Tìm lead" hint="Tên, số điện thoại hoặc email">
            <Input value={search} onChange={(e) => setSearch(e.target.value)} />
          </Field>
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Của
          tôi
        </label>
        {canWork && (
          <div className="ml-auto flex gap-2">
            <Button variant="outline" onClick={() => setDialog('import')}>
              Nhập CSV
            </Button>
            <Button onClick={() => setDialog('create')}>Thêm lead</Button>
          </div>
        )}
      </div>
      {leads.isPending && <LoadingState />}
      {leads.isError && (
        <ErrorState description={leads.error.message} onRetry={() => void leads.refetch()} />
      )}
      {leads.data && (
        <>
          {leads.data.total > LIMIT && (
            <p role="status" className="text-sm text-muted-foreground">
              Đang hiện {LIMIT} lead mới nhất trong {leads.data.total}. Dùng ô tìm hoặc lọc cơ sở để
              thu hẹp.
            </p>
          )}
          <FormError message={move.error?.message} />
          <div className="flex gap-3 overflow-x-auto pb-2">
            {STAGES.map((stage) => {
              const items = leads.data.items.filter((l) => l.stage === stage);
              // A hidden step still shows while it holds leads, so none disappears from view.
              if (hiddenStages.has(stage) && items.length === 0) return null;
              return (
                <section
                  key={stage}
                  className="w-64 shrink-0 space-y-2"
                  aria-label={stageLabels[stage]}
                  onDragOver={(e) => canWork && e.preventDefault()}
                  onDrop={() => drop(stage)}
                >
                  <h2 className="font-semibold">
                    {stageLabels[stage]} ({items.length})
                  </h2>
                  {items.length === 0 && <p className="text-sm text-muted-foreground">Trống</p>}
                  {items.map((lead) => (
                    <Card key={lead.id} draggable={canWork} onDragStart={() => setDragged(lead.id)}>
                      <Link
                        href={`/staff/leads/${lead.id}`}
                        className="block min-h-11 font-medium text-primary underline"
                      >
                        {lead.parentName}
                        {lead.childName ? ` · bé ${lead.childName}` : ''}
                      </Link>
                      <p className="text-sm text-muted-foreground">
                        {lead.code} · {SOURCE_LABELS[lead.source]}
                      </p>
                      <p className="text-sm">{lead.assigneeName ?? 'Chưa có người phụ trách'}</p>
                      {canWork && <StageControl lead={lead} onDone={() => void refresh()} />}
                    </Card>
                  ))}
                </section>
              );
            })}
          </div>
        </>
      )}
      {dialog === 'create' && (
        <CreateLeadDialog onClose={() => setDialog(null)} onSaved={() => void refresh()} />
      )}
      {dialog === 'import' && (
        <ImportDialog onClose={() => setDialog(null)} onSaved={() => void refresh()} />
      )}
    </div>
  );
}
