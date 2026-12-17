'use client';

import { childProgressSchema, gradeListSchema, ownCertificatesSchema } from '@futuretech/contracts';
import { Card, EmptyState, ErrorState, LoadingState } from '@futuretech/ui';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { apiGet } from '../../lib/api-client';
import { RecordFiles } from '../operations/record-files';
import { dateTime } from './labels';
import { CertificateQr } from './certificate-qr';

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
  const progress = useQuery({
    queryKey: ['results', base, 'progress'],
    queryFn: () => apiGet(`${base}/progress`, childProgressSchema),
  });
  if (grades.isPending || certs.isPending || progress.isPending) return <LoadingState />;
  if (grades.isError || certs.isError || progress.isError) {
    return (
      <ErrorState
        description={(grades.error ?? certs.error ?? progress.error)?.message}
        onRetry={() => {
          void grades.refetch();
          void certs.refetch();
          void progress.refetch();
        }}
      />
    );
  }
  return (
    <div className="mt-4 space-y-4">
      <Card>
        <h2 className="mb-1 text-lg font-semibold">Chuyên cần</h2>
        <p className="text-sm">
          Có mặt {progress.data.attendance.present}/{progress.data.attendance.total} buổi đã điểm
          danh.
        </p>
      </Card>
      <Card>
        <h2 className="mb-2 text-lg font-semibold">Báo cáo sau buổi học</h2>
        {progress.data.reports.length === 0 ? (
          <EmptyState title="Chưa có báo cáo" />
        ) : (
          <ul className="divide-y divide-border text-sm">
            {progress.data.reports.map((r) => (
              <li key={r.id} className="py-2">
                <p className="font-medium">
                  {r.className} · buổi {r.sessionNumber}
                </p>
                <p className="whitespace-pre-wrap">{r.summary}</p>
                {r.comment && <p className="text-muted-foreground">Nhận xét: {r.comment}</p>}
                <RecordFiles owner="REPORT" ownerId={r.id} canWrite={false} media />
              </li>
            ))}
          </ul>
        )}
      </Card>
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
                <Link
                  href={`/certificates?code=${encodeURIComponent(c.code)}`}
                  className="inline-flex min-h-11 items-center text-primary underline"
                >
                  Xem và in chứng chỉ
                </Link>
                {!c.revoked && <CertificateQr code={c.code} />}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
