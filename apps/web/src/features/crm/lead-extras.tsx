'use client';

import { attachmentUploadSchema, fileLinkSchema, leadExtrasSchema } from '@futuretech/contracts';
import { Button, Field, FormError, Input } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiAction, apiGet, apiSend } from '../../lib/api-client';
import { cardClass, formText, Loaded } from '../operations/common';

const LEVEL = { HOT: 'Nóng', WARM: 'Ấm', COLD: 'Lạnh' } as const;
const when = (iso: string) => new Date(iso).toLocaleString('vi-VN');

export function LeadExtrasPanel({ id, canWork }: { id: string; canWork: boolean }) {
  const client = useQueryClient();
  const key = ['lead-extras', id];
  const extras = useQuery({
    queryKey: key,
    queryFn: () => apiGet(`/lead-extras/${id}`, leadExtrasSchema),
  });
  const referral = useMutation({
    mutationFn: (body: object) =>
      apiSend('PUT', `/lead-extras/${id}/referral`, body, leadExtrasSchema),
    onSuccess: (data) => client.setQueryData(key, data),
  });
  const upload = useMutation({
    mutationFn: async (file: File) => {
      const ticket = await apiSend(
        'POST',
        `/lead-extras/${id}/attachments`,
        { fileName: file.name, mimeType: file.type, size: file.size },
        attachmentUploadSchema,
      );
      const sent = await fetch(ticket.uploadUrl, {
        method: 'PUT',
        headers: { 'content-type': file.type },
        body: file,
      }).catch(() => undefined);
      if (!sent?.ok) throw new Error('Không tải được tệp lên kho lưu trữ');
      await apiAction(`/lead-attachments/${ticket.id}/complete`);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });
  const download = useMutation({
    mutationFn: (fileId: string) => apiGet(`/lead-attachments/${fileId}`, fileLinkSchema),
    onSuccess: ({ url }) => window.location.assign(url),
  });
  return (
    <Loaded query={extras}>
      {(data) => (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <section className={cardClass} aria-label="Điểm lead">
            <h2 className="font-semibold">
              Điểm lead: {data.score} ({LEVEL[data.level]})
            </h2>
            <ul>
              {data.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </section>
          <section className={`${cardClass} space-y-2`} aria-label="Giới thiệu">
            <h2 className="font-semibold">Người giới thiệu</h2>
            {data.referral ? (
              <p>
                {data.referral.studentName}
                {data.referral.rewardNote && ` · quà: ${data.referral.rewardNote}`}
                {data.referral.rewardedAt ? ' · đã trao' : ' · chưa trao'}
              </p>
            ) : (
              <p className="text-muted-foreground">Chưa ghi nhận.</p>
            )}
            {canWork && (
              <form
                className="space-y-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  referral.mutate({
                    studentNumber: Number(formText(form, 'studentNumber')),
                    rewardNote: formText(form, 'rewardNote') || null,
                    rewarded: form.get('rewarded') === 'on',
                  });
                }}
              >
                <FormError message={referral.error?.message} />
                <Field label="Số học viên giới thiệu">
                  <Input name="studentNumber" type="number" min={1} required />
                </Field>
                <Field label="Quà cảm ơn">
                  <Input name="rewardNote" maxLength={300} />
                </Field>
                <label className="flex min-h-11 items-center gap-2">
                  <input type="checkbox" name="rewarded" /> Đã trao quà
                </label>
                <Button type="submit" variant="outline" disabled={referral.isPending}>
                  Lưu
                </Button>
              </form>
            )}
          </section>
          <section className={`${cardClass} space-y-2`} aria-label="Tệp đính kèm">
            <h2 className="font-semibold">Tệp đính kèm</h2>
            <FormError message={upload.error?.message ?? download.error?.message} />
            {data.attachments.map((a) => (
              <p key={a.id}>
                <Button variant="outline" onClick={() => download.mutate(a.id)}>
                  Tải {a.fileName}
                </Button>
              </p>
            ))}
            {canWork && (
              <Field label="Thêm tệp (PDF, ảnh)">
                <Input
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  disabled={upload.isPending}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) upload.mutate(file);
                    e.target.value = '';
                  }}
                />
              </Field>
            )}
          </section>
          {data.history.length > 0 && (
            <section className={cardClass} aria-label="Học phí và phản hồi">
              <h2 className="font-semibold">Học phí và phản hồi</h2>
              {data.history.map((h, index) => (
                <p key={index}>
                  {when(h.at)} · {h.text}
                </p>
              ))}
            </section>
          )}
        </div>
      )}
    </Loaded>
  );
}
