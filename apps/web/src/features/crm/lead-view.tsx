'use client';

import { assigneesSchema, leadDetailSchema } from '@futuretech/contracts';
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
import { apiGet, apiSend } from '../../lib/api-client';
import { useMe } from '../auth/use-me';
import { dayKey, timeOf } from '../../lib/time';
import { AdmissionCard } from './admission-card';
import { EditLeadDialog } from './edit-lead-dialog';
import { BookTrialDialog, EnrollDialog, TaskDialog } from './lead-dialogs';
import { EVENT_LABELS, LOST_LABELS, SOURCE_LABELS, TRIAL_LABELS } from './labels';
import { useStageLabels } from './stage-labels';
import { StageControl } from './stage-control';

const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };
const stamp = (iso: string) => `${dayKey(iso).split('-').reverse().join('/')} ${timeOf(iso)}`;
const CAN_BOOK = ['NEW', 'CONTACTED', 'TRIAL_BOOKED', 'TRIALED'];

export function LeadView({ id }: { id: string }) {
  const me = useMe();
  const stageLabels = useStageLabels();
  const client = useQueryClient();
  const [dialog, setDialog] = useState<'trial' | 'task' | 'enroll' | 'edit' | null>(null);
  const lead = useQuery({
    queryKey: ['lead', id],
    queryFn: () => apiGet(`/leads/${id}`, leadDetailSchema),
  });
  const branchId = lead.data?.branchId;
  const assignees = useQuery({
    queryKey: ['assignees', branchId],
    queryFn: () => apiGet(`/leads/assignees?branchId=${branchId}`, assigneesSchema),
    enabled: !!lead.data?.canAssign,
  });
  const refresh = () => {
    void client.invalidateQueries({ queryKey: ['lead', id] });
    void client.invalidateQueries({ queryKey: ['leads'] });
  };
  const act = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: refresh,
  });
  if (lead.isPending) return <LoadingState />;
  if (lead.isError)
    return <ErrorState description={lead.error.message} onRetry={() => void lead.refetch()} />;
  const l = lead.data;
  const utm = [l.utm.source, l.utm.medium, l.utm.campaign, l.utm.content]
    .filter(Boolean)
    .join(' / ');

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="text-lg font-semibold">
          {l.parentName} · {l.code}
        </h2>
        <p className="text-sm">
          {stageLabels[l.stage]}
          {l.lostReason && ` · ${LOST_LABELS[l.lostReason]}`}
          {l.lostNote && ` (${l.lostNote})`}
        </p>
        <div className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <div>
            Điện thoại:{' '}
            {l.phone ? (
              <a className="underline" href={`tel:${l.phone.replace(/[^+\d]/g, '')}`}>
                {l.phone}
              </a>
            ) : (
              '—'
            )}
          </div>
          <div>Email: {l.email ?? '—'}</div>
          <div>
            Con: {l.childName ?? '—'}
            {l.childBirthDate && ` (${l.childBirthDate.split('-').reverse().join('/')})`}
            {l.childSchool && ` · trường ${l.childSchool}`}
            {l.childGrade && ` · lớp ${l.childGrade}`}
          </div>
          <div>Quan tâm: {l.program ?? '—'}</div>
          <div>Kênh: {SOURCE_LABELS[l.source]}</div>
          <div>{utm ? `Chiến dịch: ${utm}` : 'Chiến dịch: —'}</div>
          <div>Phụ trách: {l.assigneeName ?? 'Chưa có'}</div>
          <div>Đồng ý liên hệ: {l.consent ? 'Có' : 'Chưa ghi nhận'}</div>
        </div>
        {l.note && <p className="mt-2 text-sm">{l.note}</p>}
        {l.tags.length > 0 && <p className="mt-2 text-sm">Thẻ: {l.tags.join(', ')}</p>}
        {l.studentId && (
          <Link
            href={`/staff/students/${l.studentId}`}
            className="mt-2 inline-flex min-h-11 items-center text-primary underline"
          >
            Xem hồ sơ học viên
          </Link>
        )}
      </Card>

      {l.duplicates.length > 0 && (
        <Card>
          <h2 className="font-semibold">Cùng số điện thoại hoặc email</h2>
          <ul className="mt-1 space-y-1 text-sm">
            {l.duplicates.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-2">
                <Link href={`/staff/leads/${d.id}`} className="text-primary underline">
                  {d.code} · {d.parentName}
                </Link>
                <span>{stageLabels[d.stage]}</span>
                {l.canAssign && (
                  <Button
                    variant="outline"
                    aria-label={`Gộp ${d.code} vào lead này`}
                    disabled={act.isPending}
                    onClick={() =>
                      act.mutate(() =>
                        apiSend('POST', `/leads/${d.id}/merge`, { intoId: l.id }, anything),
                      )
                    }
                  >
                    Gộp vào lead này
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {(l.canWork || l.canAssign) && (
        <Card>
          <h2 className="mb-2 font-semibold">Thao tác</h2>
          <FormError message={act.error?.message} />
          <div className="flex flex-wrap items-end gap-3">
            {l.canWork && <StageControl lead={l} onDone={refresh} />}
            {l.canAssign && (
              <Field label="Người phụ trách">
                <Select
                  value={l.assigneeId ?? ''}
                  onChange={(e) =>
                    act.mutate(() =>
                      apiSend(
                        'PUT',
                        `/leads/${l.id}/assignee`,
                        { assigneeId: e.target.value || null, version: l.version },
                        anything,
                      ),
                    )
                  }
                >
                  <option value="">Chưa giao</option>
                  {assignees.data?.items.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {l.canWork && CAN_BOOK.includes(l.stage) && (
              <Button variant="outline" onClick={() => setDialog('trial')}>
                Đặt lịch học thử
              </Button>
            )}
            {l.canWork && l.stage === 'REGISTERED' && (
              <Button onClick={() => setDialog('enroll')}>Nhập học</Button>
            )}
            {l.canWork && (
              <Button variant="outline" onClick={() => setDialog('edit')}>
                Sửa thông tin
              </Button>
            )}
            {l.canWork && (
              <Button variant="outline" onClick={() => setDialog('task')}>
                Thêm việc
              </Button>
            )}
          </div>
          {l.canWork && (
            <TagsForm
              key={l.version}
              lead={l}
              onSave={(tags) =>
                act.mutate(() =>
                  apiSend('PUT', `/leads/${l.id}/tags`, { tags, version: l.version }, anything),
                )
              }
            />
          )}
        </Card>
      )}

      {l.stage === 'ENROLLED' && l.studentId && me.data?.permissions.includes('students:read') && (
        <AdmissionCard leadId={l.id} studentId={l.studentId} />
      )}

      {(l.trials.length > 0 || l.tasks.length > 0) && (
        <Card>
          {l.trials.length > 0 && (
            <>
              <h2 className="font-semibold">Học thử</h2>
              <ul className="mb-2 text-sm">
                {l.trials.map((t) => (
                  <li key={t.id}>
                    {stamp(t.startsAt)} · {t.className} · {TRIAL_LABELS[t.status]}
                    {t.result && ` · ${t.result}`}
                  </li>
                ))}
              </ul>
            </>
          )}
          {l.tasks.length > 0 && (
            <>
              <h2 className="font-semibold">Việc cần làm</h2>
              <ul className="text-sm">
                {l.tasks.map((t) => (
                  <li key={t.id}>
                    {t.title} · {t.assigneeName} · hạn {stamp(t.dueAt)}
                    {t.doneAt && ' · đã xong'}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      )}

      <Card>
        <h2 className="mb-2 font-semibold">Dòng thời gian</h2>
        {l.canWork && (
          <NoteForm
            onSave={(body) =>
              act.mutateAsync(() => apiSend('POST', `/leads/${l.id}/events`, body, anything))
            }
          />
        )}
        <ol className="mt-3 space-y-2 text-sm">
          {l.events.map((e) => (
            <li key={e.id} className="border-l-2 border-border pl-3">
              <span className="font-medium">{EVENT_LABELS[e.kind] ?? e.kind}</span>{' '}
              <span className="text-muted-foreground">
                {stamp(e.createdAt)}
                {e.actorName && ` · ${e.actorName}`}
              </span>
              {e.body && <p>{e.body}</p>}
            </li>
          ))}
        </ol>
      </Card>

      {dialog === 'trial' && (
        <BookTrialDialog
          leadId={l.id}
          branchId={l.branchId}
          onClose={() => setDialog(null)}
          onSaved={refresh}
        />
      )}
      {dialog === 'edit' && (
        <EditLeadDialog lead={l} onClose={() => setDialog(null)} onSaved={refresh} />
      )}
      {dialog === 'task' && (
        <TaskDialog
          leadId={l.id}
          branchId={l.branchId}
          onClose={() => setDialog(null)}
          onSaved={refresh}
        />
      )}
      {dialog === 'enroll' && (
        <EnrollDialog
          leadId={l.id}
          version={l.version}
          childName={l.childName}
          childBirthDate={l.childBirthDate}
          onClose={() => setDialog(null)}
          onSaved={refresh}
        />
      )}
    </div>
  );
}

function NoteForm({
  onSave,
}: {
  onSave: (body: { kind: string; body: string }) => Promise<unknown>;
}) {
  const [kind, setKind] = useState('NOTE');
  const [body, setBody] = useState('');
  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        void onSave({ kind, body: body.trim() }).then(() => setBody(''));
      }}
    >
      <Field label="Loại">
        <Select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="NOTE">Ghi chú</option>
          <option value="CALL">Cuộc gọi</option>
          <option value="MESSAGE">Tin nhắn</option>
          <option value="EMAIL">Email</option>
        </Select>
      </Field>
      <div className="space-y-1">
        <label htmlFor="lead-note" className="block text-sm font-medium">
          Nội dung
        </label>
        <textarea
          id="lead-note"
          required
          maxLength={2000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="min-h-20 w-full rounded-md border border-border bg-surface p-2 text-sm"
        />
      </div>
      <Button type="submit" disabled={!body.trim()}>
        Ghi vào dòng thời gian
      </Button>
    </form>
  );
}

function TagsForm({
  lead,
  onSave,
}: {
  lead: { tags: string[] };
  onSave: (tags: string[]) => void;
}) {
  const [value, setValue] = useState(lead.tags.join(', '));
  return (
    <form
      className="mt-3 flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(
          value
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        );
      }}
    >
      <div className="w-72">
        <Field label="Thẻ" hint="Cách nhau bằng dấu phẩy, tối đa 10">
          <Input value={value} onChange={(e) => setValue(e.target.value)} />
        </Field>
      </div>
      <Button type="submit" variant="outline">
        Lưu thẻ
      </Button>
    </form>
  );
}
