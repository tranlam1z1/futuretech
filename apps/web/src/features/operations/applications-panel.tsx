'use client';

import { jobApplicationsSchema } from '@futuretech/contracts';
import { Button, EmptyState, FormError } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiSend } from '../../lib/api-client';
import { cardClass, Loaded } from './common';

export function JobApplications() {
  const client = useQueryClient();
  const list = useQuery({
    queryKey: ['job-applications'],
    queryFn: () => apiGet('/job-applications', jobApplicationsSchema),
  });
  const handle = useMutation({
    mutationFn: (id: string) =>
      apiSend('POST', `/job-applications/${id}/handled`, {}, jobApplicationsSchema),
    onSuccess: (data) => client.setQueryData(['job-applications'], data),
  });
  return (
    <section className="space-y-3" aria-label="Hồ sơ ứng tuyển">
      <h2 className="text-lg font-semibold">Hồ sơ ứng tuyển</h2>
      <FormError message={handle.error?.message} />
      <Loaded query={list}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="Chưa có hồ sơ" />
          ) : (
            <ul className="space-y-2">
              {items.map((a) => (
                <li key={a.id} className={cardClass}>
                  <p className="font-medium">
                    {a.name} · {a.position}
                    {a.handled && ' · đã xử lý'}
                  </p>
                  <p>
                    {a.email}
                    {a.phone && (
                      <>
                        {' · '}
                        <a className="underline" href={`tel:${a.phone.replace(/[^+\d]/g, '')}`}>
                          {a.phone}
                        </a>
                      </>
                    )}{' '}
                    · {new Date(a.createdAt).toLocaleDateString('vi-VN')}
                  </p>
                  <p className="whitespace-pre-line">{a.message}</p>
                  {a.cvUrl && (
                    <a
                      href={a.cvUrl}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="inline-flex min-h-11 items-center break-all text-primary underline"
                    >
                      CV (liên kết do ứng viên gửi, mở cẩn thận): {a.cvUrl}
                    </a>
                  )}
                  {!a.handled && (
                    <Button
                      variant="outline"
                      disabled={handle.isPending}
                      onClick={() => handle.mutate(a.id)}
                    >
                      Đánh dấu đã xử lý
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </section>
  );
}
