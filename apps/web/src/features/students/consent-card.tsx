'use client';

import { consentSchema } from '@futuretech/contracts';
import { Button, Field, FormError, Input } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';

const SOURCE = { PARENT_PORTAL: 'Phụ huynh, trên cổng', STAFF_RECORD: 'Nhân viên ghi' } as const;

/**
 * Q07 (D-065): consent to show the child on the public website and social media. `base` is
 * `/me/children/<id>` for a parent or `/students/<id>` for staff; staff must name the form.
 */
export function ConsentCard({ base, staff }: { base: string; staff?: { canManage: boolean } }) {
  const client = useQueryClient();
  const [note, setNote] = useState('');
  const consent = useQuery({
    queryKey: ['consents', base],
    queryFn: () => apiGet(`${base}/consents`, consentSchema),
  });
  const save = useMutation({
    mutationFn: (granted: boolean) =>
      apiSend(
        'PUT',
        `${base}/consents/public-media`,
        staff ? { granted, note } : { granted },
        consentSchema,
      ),
    onSuccess: (data) => {
      setNote('');
      client.setQueryData(['consents', base], data);
    },
  });
  if (!consent.data) return null;
  const { granted, history } = consent.data;
  const mayChange = !staff || staff.canManage;
  return (
    <section
      className="mt-4 space-y-2 rounded-lg border border-border bg-surface p-3 text-sm"
      aria-label="Đồng ý đăng ảnh công khai"
    >
      <h2 className="font-semibold">Ảnh, video công khai</h2>
      <p role="status">
        {granted
          ? 'Đã đồng ý cho trung tâm đăng ảnh, video có con lên website và mạng xã hội.'
          : 'Chưa đồng ý: trung tâm không đăng ảnh, video có con lên website và mạng xã hội.'}
      </p>
      <p className="text-muted-foreground">
        Ảnh trong báo cáo sau buổi chỉ gửi riêng cho gia đình, không cần đồng ý này. Rút lại đồng ý
        thì ảnh đã đăng được gỡ khỏi website ngay.
      </p>
      {mayChange && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(!granted);
          }}
        >
          {staff && (
            <Field label="Căn cứ (số phiếu đồng ý, yêu cầu của phụ huynh)">
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                required
                minLength={3}
                maxLength={300}
              />
            </Field>
          )}
          <Button type="submit" variant={granted ? 'outline' : 'primary'} disabled={save.isPending}>
            {granted ? 'Rút lại đồng ý' : 'Đồng ý đăng ảnh'}
          </Button>
        </form>
      )}
      <FormError message={save.error?.message} />
      {staff && history.length > 0 && (
        <ul aria-label="Lịch sử đồng ý" className="text-muted-foreground">
          {history.map((h) => (
            <li key={h.at}>
              {new Date(h.at).toLocaleString('vi-VN')}: {h.granted ? 'Đồng ý' : 'Rút lại'} ·{' '}
              {SOURCE[h.source]}
              {h.recordedBy && ` (${h.recordedBy})`}
              {h.note && ` · ${h.note}`}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
