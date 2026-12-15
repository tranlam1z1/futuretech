'use client';

import { branchPageSchema, leadPageSchema } from '@futuretech/contracts';
import { Button, Card, ErrorState, Field, Input, LoadingState, Select } from '@futuretech/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { apiGet } from '../../lib/api-client';
import { CreateLeadDialog } from './create-lead-dialog';
import { ImportDialog } from './import-dialog';
import { SOURCE_LABELS, STAGE_LABELS, STAGES } from './labels';
import { StageControl } from './stage-control';

const LIMIT = 100;

/** The pipeline as columns. Each card can move on by its own control: no dragging needed. */
export function LeadBoard({ canWork }: { canWork: boolean }) {
  const client = useQueryClient();
  const [branchId, setBranchId] = useState('');
  const [search, setSearch] = useState('');
  const [mine, setMine] = useState(false);
  const [dialog, setDialog] = useState<'create' | 'import' | null>(null);
  const branches = useQuery({
    queryKey: ['branches', 'all'],
    queryFn: () => apiGet('/branches?pageSize=100', branchPageSchema),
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
          <div className="flex gap-3 overflow-x-auto pb-2">
            {STAGES.map((stage) => {
              const items = leads.data.items.filter((l) => l.stage === stage);
              return (
                <section
                  key={stage}
                  className="w-64 shrink-0 space-y-2"
                  aria-label={STAGE_LABELS[stage]}
                >
                  <h2 className="font-semibold">
                    {STAGE_LABELS[stage]} ({items.length})
                  </h2>
                  {items.length === 0 && <p className="text-sm text-muted-foreground">Trống</p>}
                  {items.map((lead) => (
                    <Card key={lead.id}>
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
