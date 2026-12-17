'use client';

import { transferListSchema } from '@futuretech/contracts';
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '../../lib/api-client';

export function TransferHistory({ studentId }: { studentId: string }) {
  const history = useQuery({
    queryKey: ['student-transfers', studentId],
    queryFn: () => apiGet(`/student-transfers/${studentId}`, transferListSchema),
  });
  if (!history.data?.items.length) return null;
  return (
    <section
      className="mt-4 rounded-lg border border-border bg-surface p-3 text-sm"
      aria-label="Lịch sử chuyển cơ sở"
    >
      <h2 className="font-semibold">Lịch sử chuyển cơ sở</h2>
      {history.data.items.map((t, index) => (
        <p key={index}>
          {new Date(t.at).toLocaleDateString('vi-VN')}: {t.from} → {t.to} ({t.by})
        </p>
      ))}
    </section>
  );
}
