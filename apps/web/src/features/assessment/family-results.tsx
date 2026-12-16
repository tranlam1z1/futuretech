'use client';

import { gradeListSchema, ownCertificatesSchema } from '@futuretech/contracts';
import { Card, EmptyState, ErrorState, LoadingState } from '@futuretech/ui';
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '../../lib/api-client';
import { dateTime } from './labels';

/** Published grades and certificates: for a student's own portal and for a parent's child. */
export function FamilyResults({ base }: { base: string }) {
  const grades = useQuery({
    queryKey: ['results', base, 'grades'],
    queryFn: () => apiGet(`${base}/grades`, gradeListSchema),
  });
  const certs = useQuery({
    queryKey: ['results', base, 'certs'],
    queryFn: () => apiGet(`${base}/certificates`, ownCertificatesSchema),
  });
  if (grades.isPending || certs.isPending) return <LoadingState />;
  if (grades.isError || certs.isError) {
    return (
      <ErrorState
        description={(grades.error ?? certs.error)?.message}
        onRetry={() => {
          void grades.refetch();
          void certs.refetch();
        }}
      />
    );
  }
  return (
    <div className="mt-4 space-y-4">
      <Card>
        <h2 className="mb-2 text-lg font-semibold">Điểm và nhận xét</h2>
        {grades.data.items.length === 0 ? (
          <EmptyState title="Chưa có điểm được công bố" />
        ) : (
          <ul className="divide-y divide-border text-sm">
            {grades.data.items.map((g) => (
              <li key={g.id} className="py-2">
                <p>
                  <span className="font-medium">{g.title}</span> · {g.className} · {g.score}/
                  {g.maxScore}
                </p>
                {g.comment && <p className="text-muted-foreground">Nhận xét: {g.comment}</p>}
                <p className="text-muted-foreground">Công bố {dateTime(g.publishedAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {certs.data.items.length > 0 && (
        <Card>
          <h2 className="mb-2 text-lg font-semibold">Chứng chỉ</h2>
          <ul className="divide-y divide-border text-sm">
            {certs.data.items.map((c) => (
              <li key={c.id} className="py-2">
                <p className="font-medium">{c.courseName}</p>
                <p className="text-muted-foreground">
                  {c.className} · mã {c.code} · cấp {dateTime(c.issuedAt)} · chuyên cần{' '}
                  {c.attendanceRate}% · điểm TB {c.averageScore}%
                </p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
