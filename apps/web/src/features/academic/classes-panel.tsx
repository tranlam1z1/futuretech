'use client';

import { classPageSchema, type roomSchema, roomListSchema } from '@futuretech/contracts';
import type { z } from 'zod';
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
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiGet, apiSend, apiGetAll } from '../../lib/api-client';
import { FormDialog } from '../curriculum/form-dialog';
import { ClassFormDialog } from './class-form';

type Room = z.infer<typeof roomSchema>;
const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };

export function ClassesPanel({ canManage }: { canManage: boolean }) {
  const router = useRouter();
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [addingRoom, setAddingRoom] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room>();
  const classes = useQuery({
    queryKey: ['classes', page, search],
    queryFn: () =>
      apiGet(`/classes?page=${page}&search=${encodeURIComponent(search)}`, classPageSchema),
    placeholderData: keepPreviousData,
  });
  const rooms = useQuery({
    queryKey: ['rooms', 'all'],
    queryFn: () => apiGet('/rooms', roomListSchema),
    enabled: canManage,
  });

  return (
    <div className="space-y-4">
      <Card>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div className="w-full sm:w-72">
            <Field label="Tìm lớp">
              <Input
                type="search"
                value={search}
                placeholder="Tên hoặc mã lớp"
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </Field>
          </div>
          {canManage && <Button onClick={() => setAdding(true)}>Thêm lớp học</Button>}
        </div>
        {classes.isPending && <LoadingState />}
        {classes.isError && (
          <ErrorState description={classes.error.message} onRetry={() => void classes.refetch()} />
        )}
        {classes.data?.total === 0 && (
          <EmptyState title={search ? 'Không tìm thấy lớp phù hợp' : 'Chưa có lớp học nào'} />
        )}
        {classes.data && classes.data.total > 0 && (
          <>
            <Table label="Danh sách lớp" headers={['Lớp', 'Mã', 'Khóa học', 'Giáo viên', 'Sĩ số']}>
              {classes.data.items.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link
                      href={`/staff/classes/${c.id}`}
                      className="flex min-h-11 items-center font-medium text-primary underline"
                    >
                      {c.name}
                    </Link>
                  </td>
                  <td className="font-mono">{c.code}</td>
                  <td>{c.courseName}</td>
                  <td>{c.teacherName}</td>
                  <td>
                    {c.seatsTaken}/{c.capacity}
                    {!c.active && ' · đã ngừng'}
                  </td>
                </tr>
              ))}
            </Table>
            <Pagination {...classes.data} onPage={setPage} />
          </>
        )}
      </Card>

      {canManage && (
        <Card>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Phòng học</h2>
            <Button variant="outline" onClick={() => setAddingRoom(true)}>
              Thêm phòng
            </Button>
          </div>
          {rooms.data?.items.length === 0 && <p className="text-sm">Chưa có phòng nào.</p>}
          <ul className="text-sm">
            {rooms.data?.items.map((room) => (
              <li key={room.id} className="flex flex-wrap items-center gap-x-3 py-1">
                <span>
                  {room.name}
                  {room.capacity && ` · ${room.capacity} chỗ`}
                  {!room.active && ' · đã ngừng'}
                </span>
                <Button
                  variant="outline"
                  aria-label={`Sửa phòng ${room.name}`}
                  onClick={() => setEditingRoom(room)}
                >
                  Sửa
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {adding && (
        <ClassFormDialog
          onClose={() => setAdding(false)}
          onCreated={(id) => router.push(`/staff/classes/${id}`)}
        />
      )}
      {editingRoom && (
        <FormDialog
          title={`Sửa phòng ${editingRoom.name}`}
          fields={[
            { name: 'name', label: 'Tên phòng', value: editingRoom.name },
            {
              name: 'capacity',
              label: 'Số chỗ',
              type: 'number',
              required: false,
              value: editingRoom.capacity ? String(editingRoom.capacity) : '',
            },
            {
              name: 'active',
              label: 'Trạng thái',
              value: String(editingRoom.active),
              options: [
                { value: 'true', label: 'Đang dùng' },
                { value: 'false', label: 'Ngừng dùng' },
              ],
            },
          ]}
          save={(values) =>
            apiSend(
              'PATCH',
              `/rooms/${editingRoom.id}`,
              {
                name: values.name,
                capacity: values.capacity ? Number(values.capacity) : null,
                active: values.active === 'true',
                version: editingRoom.version,
              },
              anything,
            ).then(() => client.invalidateQueries({ queryKey: ['rooms'] }))
          }
          onClose={() => setEditingRoom(undefined)}
        />
      )}
      {addingRoom && (
        <BranchRoomDialog
          onClose={() => setAddingRoom(false)}
          onSaved={() => void client.invalidateQueries({ queryKey: ['rooms'] })}
        />
      )}
    </div>
  );
}

function BranchRoomDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const branches = useQuery({
    queryKey: ['branches', 'all'],
    queryFn: () => apiGetAll('/branches', branchPageSchemaLite),
  });
  return (
    <FormDialog
      title="Thêm phòng học"
      fields={[
        {
          name: 'branchId',
          label: 'Cơ sở',
          value: '',
          options: [
            { value: '', label: 'Chọn cơ sở' },
            ...(branches.data?.items ?? [])
              .filter((b) => b.active)
              .map((b) => ({ value: b.id, label: b.name })),
          ],
        },
        { name: 'name', label: 'Tên phòng' },
        { name: 'capacity', label: 'Số chỗ', type: 'number', required: false },
      ]}
      save={(values) =>
        apiSend(
          'POST',
          '/rooms',
          {
            branchId: values.branchId,
            name: values.name,
            capacity: values.capacity ? Number(values.capacity) : null,
          },
          anything,
        ).then(onSaved)
      }
      onClose={onClose}
    />
  );
}

import { branchPageSchema as branchPageSchemaLite } from '@futuretech/contracts';
