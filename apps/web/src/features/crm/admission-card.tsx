'use client';

import { classPageSchema, leadAdmissionSchema } from '@futuretech/contracts';
import { Button, Card, ErrorState, Field, FormError, LoadingState, Select } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { ApiRequestError, apiAction, apiGet, apiGetAll } from '../../lib/api-client';
import { ENROLLMENT_STATUS } from '../academic/status';
import { useMe } from '../auth/use-me';
import { STATUS_LABELS, vnd } from '../billing/format';

const link = 'inline-flex min-h-11 items-center text-primary underline';

/** After enrolment: the class to join, then the contract and tuition. */
export function AdmissionCard({ leadId, studentId }: { leadId: string; studentId: string }) {
  const me = useMe();
  const data = useQuery({
    queryKey: ['lead-admission', leadId],
    queryFn: () => apiGet(`/leads/${leadId}/admission`, leadAdmissionSchema),
  });
  return (
    <Card>
      <h2 className="mb-2 font-semibold">Ghi danh và học phí</h2>
      {data.isPending && <LoadingState />}
      {data.isError && (
        <ErrorState description={data.error.message} onRetry={() => void data.refetch()} />
      )}
      {data.data && (
        <div className="space-y-2 text-sm">
          {data.data.enrollments.length === 0 && <p>Chưa ghi danh lớp nào.</p>}
          <ul>
            {data.data.enrollments.map((e) => (
              <li key={e.classId}>
                <Link href={`/staff/classes/${e.classId}`} className={link}>
                  {e.className}
                </Link>{' '}
                · {ENROLLMENT_STATUS[e.status as keyof typeof ENROLLMENT_STATUS]}
              </li>
            ))}
          </ul>
          {me.data?.permissions.includes('classes:manage') && (
            <EnrollInClass leadId={leadId} studentId={studentId} />
          )}
          {data.data.contracts && (
            <>
              <ul>
                {data.data.contracts.map((c) => (
                  <li key={c.id}>
                    Hợp đồng {c.planName} · {vnd(c.total)} ·{' '}
                    {STATUS_LABELS[c.status as keyof typeof STATUS_LABELS]}
                  </li>
                ))}
              </ul>
              <Link href="/staff/contracts" className={link}>
                Lập hợp đồng và thu học phí
              </Link>
            </>
          )}
        </div>
      )}
    </Card>
  );
}

function EnrollInClass({ leadId, studentId }: { leadId: string; studentId: string }) {
  const client = useQueryClient();
  const [classId, setClassId] = useState('');
  const classes = useQuery({
    queryKey: ['classes', 'enroll'],
    queryFn: () => apiGetAll('/classes', classPageSchema),
  });
  const enroll = useMutation({
    mutationFn: (overrideWarnings: boolean) =>
      apiAction(`/classes/${classId}/enrollments`, {
        studentId,
        overrideWarnings: overrideWarnings || undefined,
      }),
    onSuccess: () => {
      setClassId('');
      void client.invalidateQueries({ queryKey: ['lead-admission', leadId] });
    },
  });
  const warned = enroll.error instanceof ApiRequestError && enroll.error.code === 'WARNINGS';
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="w-72">
        <Field label="Ghi danh vào lớp">
          <Select
            value={classId}
            onChange={(e) => {
              setClassId(e.target.value);
              enroll.reset();
            }}
          >
            <option value="">Chọn lớp</option>
            {classes.data?.items
              .filter((c) => c.active)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.name} ({c.seatsTaken}/{c.capacity})
                </option>
              ))}
          </Select>
        </Field>
      </div>
      <Button disabled={!classId || enroll.isPending} onClick={() => enroll.mutate(warned)}>
        {warned ? 'Vẫn ghi danh' : 'Ghi danh'}
      </Button>
      <FormError message={enroll.error?.message} />
    </div>
  );
}
