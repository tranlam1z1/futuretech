'use client';

import {
  announcementListSchema,
  announcementResultSchema,
  reportResultSchema,
  sessionReportsSchema,
  classDetailSchema,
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
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { RecordFiles } from '../operations/record-files';
import { dateTime } from './labels';

const area = 'w-full rounded-md border border-border bg-surface p-3 text-sm';

export function Announcements({ classId }: { classId: string }) {
  const client = useQueryClient();
  const [done, setDone] = useState<number>();
  const list = useQuery({
    queryKey: ['announcements', classId],
    queryFn: () => apiGet(`/classes/${classId}/announcements`, announcementListSchema),
  });
  const send = useMutation({
    mutationFn: (body: { title: string; body: string }) =>
      apiSend('POST', `/classes/${classId}/announcements`, body, announcementResultSchema),
    onSuccess: (data) => {
      setDone(data.recipients);
      void client.invalidateQueries({ queryKey: ['announcements', classId] });
    },
  });
  return (
    <Card>
      <h2 className="mb-1 text-lg font-semibold">Thông báo cho lớp</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Gửi trong ứng dụng cho học viên và phụ huynh đã xác minh của lớp. Email, Zalo và SMS chưa
        được kết nối.
      </p>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          send.mutate({ title: String(form.get('title')), body: String(form.get('body')) });
          event.currentTarget.reset();
        }}
      >
        <FormError message={send.error?.message} />
        {done !== undefined && !send.error && (
          <p role="status" className="text-sm">
            Đã gửi cho {done} người.
          </p>
        )}
        <Field label="Tiêu đề thông báo">
          <Input name="title" required maxLength={150} />
        </Field>
        <Field label="Nội dung thông báo">
          <textarea name="body" required rows={3} maxLength={2000} className={area} />
        </Field>
        <Button type="submit" disabled={send.isPending}>
          Gửi thông báo
        </Button>
      </form>
      {list.isError && (
        <ErrorState description={list.error.message} onRetry={() => void list.refetch()} />
      )}
      {list.data && list.data.items.length > 0 && (
        <ul className="mt-4 divide-y divide-border text-sm">
          {list.data.items.map((a) => (
            <li key={a.id} className="py-2">
              <span className="font-medium">{a.title}</span> · {dateTime(a.createdAt)} ·{' '}
              {a.recipients} người nhận
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** One summary for the session and an optional comment per student, published together. */
export function ReportForm({ sessionId, classId }: { sessionId: string; classId: string }) {
  const client = useQueryClient();
  const klass = useQuery({
    queryKey: ['class', classId],
    queryFn: () => apiGet(`/classes/${classId}`, classDetailSchema),
  });
  const sent = useQuery({
    queryKey: ['reports', sessionId],
    queryFn: () => apiGet(`/sessions/${sessionId}/reports`, sessionReportsSchema),
  });
  const publish = useMutation({
    mutationFn: (body: object) =>
      apiSend('POST', `/sessions/${sessionId}/report`, body, reportResultSchema),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['reports', sessionId] }),
  });
  if (klass.isPending || sent.isPending) return <LoadingState />;
  if (klass.isError || sent.isError) {
    const error = klass.error ?? sent.error;
    return (
      <ErrorState
        description={error?.message}
        onRetry={() => {
          void klass.refetch();
          void sent.refetch();
        }}
      />
    );
  }
  const kids = klass.data.enrollments.filter(
    (e) => e.status === 'ACTIVE' || e.status === 'COMPLETED',
  );
  const old = new Map(sent.data.items.map((r) => [r.studentId, r]));
  const first = sent.data.items[0];
  return (
    <Card>
      <h2 className="mb-1 text-lg font-semibold">Báo cáo sau buổi học</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Phụ huynh thấy nội dung buổi học, nhận xét và ảnh, video của con mình. Gửi báo cáo trước rồi
        mới thêm được ảnh. Chỉ tải ảnh khi phụ huynh đã đồng ý.
      </p>
      {kids.length === 0 ? (
        <EmptyState title="Lớp chưa có học viên" />
      ) : (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            publish.mutate({
              summary: String(form.get('summary')),
              comments: kids.map((k) => ({
                studentId: k.studentId,
                comment: String(form.get(`c:${k.studentId}`) ?? ''),
              })),
            });
          }}
        >
          <FormError message={publish.error?.message} />
          {publish.data && (
            <p role="status" className="text-sm">
              Đã gửi báo cáo cho {publish.data.students} học viên ({publish.data.notified} thông báo
              mới).
            </p>
          )}
          <Field label="Nội dung buổi học">
            <textarea
              name="summary"
              required
              rows={3}
              maxLength={2000}
              defaultValue={first?.summary}
              className={area}
            />
          </Field>
          {kids.map((k) => (
            <Field key={k.studentId} label={`Nhận xét về ${k.studentName}`}>
              <Input
                name={`c:${k.studentId}`}
                maxLength={1000}
                required={false}
                defaultValue={old.get(k.studentId)?.comment ?? ''}
              />
            </Field>
          ))}
          <Button type="submit" disabled={publish.isPending}>
            Gửi báo cáo
          </Button>
        </form>
      )}
      {sent.data.items.map((r) => (
        <div key={r.id} className="mt-4">
          <h3 className="text-sm font-medium">Ảnh, video của {r.studentName}</h3>
          <RecordFiles owner="REPORT" ownerId={r.id} canWrite media />
        </div>
      ))}
    </Card>
  );
}
