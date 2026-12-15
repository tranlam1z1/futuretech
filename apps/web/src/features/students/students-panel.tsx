'use client';

import { studentPageSchema } from '@futuretech/contracts';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingState,
  Pagination,
  Table,
} from '@futuretech/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiGet } from '../../lib/api-client';
import { formatDay } from '../../lib/format';
import { StudentDialog } from './student-form';

export function StudentsPanel({ canManage }: { canManage: boolean }) {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const students = useQuery({
    queryKey: ['students', page, search],
    queryFn: () =>
      apiGet(`/students?page=${page}&search=${encodeURIComponent(search)}`, studentPageSchema),
    placeholderData: keepPreviousData,
  });

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="w-full sm:w-72">
          <Field label="Tìm học viên">
            <Input
              type="search"
              value={search}
              placeholder="Tên hoặc mã HV"
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </Field>
        </div>
        {canManage && <Button onClick={() => setAdding(true)}>Thêm học viên</Button>}
      </div>
      {students.isPending && <LoadingState />}
      {students.isError && (
        <ErrorState description={students.error.message} onRetry={() => void students.refetch()} />
      )}
      {students.data?.total === 0 && (
        <EmptyState title={search ? 'Không tìm thấy học viên phù hợp' : 'Chưa có học viên nào'} />
      )}
      {students.data && students.data.total > 0 && (
        <>
          <Table label="Danh sách học viên" headers={['Họ tên', 'Mã', 'Ngày sinh', 'Trạng thái']}>
            {students.data.items.map((student) => (
              <tr key={student.id}>
                <td>
                  <Link
                    href={`/staff/students/${student.id}`}
                    className="flex min-h-11 items-center font-medium text-primary underline"
                  >
                    {student.name}
                  </Link>
                </td>
                <td className="font-mono">{student.code}</td>
                <td>{formatDay(student.birthDate)}</td>
                <td>{student.active ? 'Đang theo học' : 'Đã ngừng'}</td>
              </tr>
            ))}
          </Table>
          <Pagination {...students.data} onPage={setPage} />
        </>
      )}
      {adding && (
        <StudentDialog
          onClose={() => setAdding(false)}
          onSaved={(saved) => router.push(`/staff/students/${saved.id}`)}
        />
      )}
    </Card>
  );
}
