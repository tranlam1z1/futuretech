'use client';

import { studentDetailSchema } from '@futuretech/contracts';
import { Button, Card, ErrorState, LoadingState } from '@futuretech/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet } from '../../lib/api-client';
import { formatDay } from '../../lib/format';
import { useMe } from '../auth/use-me';
import { MessagesCard } from '../family/messages-card';
import { RecordFiles } from '../operations/record-files';
import { GuardiansCard } from './guardians-card';
import { SignInCodeCard } from './sign-in-code-card';
import { StudentDialog, useBranches } from './student-form';

export function StudentDetailView({ id, canManage }: { id: string; canManage: boolean }) {
  const me = useMe();
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  const branches = useBranches();
  const student = useQuery({
    queryKey: ['student', id],
    queryFn: () => apiGet(`/students/${id}`, studentDetailSchema),
  });
  if (student.isPending) return <LoadingState />;
  if (student.isError) {
    return (
      <ErrorState description={student.error.message} onRetry={() => void student.refetch()} />
    );
  }
  const data = student.data;
  const rows = [
    ['Mã học viên', data.code],
    ['Ngày sinh', formatDay(data.birthDate)],
    ['Cơ sở', branches.data?.items.find((b) => b.id === data.branchId)?.name ?? '—'],
    ['Trường', data.school ?? '—'],
    ['Lớp', data.grade ?? '—'],
    ['Sở thích', data.interests ?? '—'],
    ['Năng lực', data.abilities ?? '—'],
    ['Trạng thái', data.active ? 'Đang theo học' : 'Đã ngừng'],
  ];
  return (
    <div className="space-y-4">
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{data.name}</h2>
          {canManage && (
            <Button variant="outline" onClick={() => setEditing(true)}>
              Sửa hồ sơ
            </Button>
          )}
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <GuardiansCard student={data} canManage={canManage} />
      {canManage && <SignInCodeCard student={data} />}
      {canManage && (
        <Card>
          <h2 className="mb-2 text-lg font-semibold">Tệp đính kèm</h2>
          <RecordFiles owner="STUDENT" ownerId={id} canWrite />
        </Card>
      )}
      {me.data?.permissions.includes('classes:manage') && (
        <MessagesCard path={`/students/${id}/messages`} staff />
      )}
      {editing && (
        <StudentDialog
          student={data}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            void client.invalidateQueries({ queryKey: ['student', id] });
          }}
        />
      )}
    </div>
  );
}
