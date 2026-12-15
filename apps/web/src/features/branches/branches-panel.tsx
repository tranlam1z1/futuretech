'use client';

import { branchPageSchema, branchSchema, type BranchView } from '@futuretech/contracts';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  FormError,
  Input,
  LoadingState,
  Pagination,
  Table,
} from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';

export function BranchesPanel({ canManage }: { canManage: boolean }) {
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<BranchView | 'new'>();
  const branches = useQuery({
    queryKey: ['branches', page],
    queryFn: () => apiGet(`/branches?page=${page}`, branchPageSchema),
  });

  return (
    <Card>
      {canManage && (
        <div className="mb-4 flex justify-end">
          <Button onClick={() => setEditing('new')}>Thêm cơ sở</Button>
        </div>
      )}
      {branches.isPending && <LoadingState />}
      {branches.isError && (
        <ErrorState description={branches.error.message} onRetry={() => void branches.refetch()} />
      )}
      {branches.data?.total === 0 && <EmptyState title="Chưa có cơ sở nào" />}
      {branches.data && branches.data.total > 0 && (
        <>
          <Table
            label="Danh sách cơ sở"
            headers={['Mã', 'Tên', 'Địa chỉ', 'Trạng thái', 'Thao tác']}
          >
            {branches.data.items.map((branch) => (
              <tr key={branch.id}>
                <td className="font-mono">{branch.code}</td>
                <td className="font-medium">{branch.name}</td>
                <td>{branch.address ?? '—'}</td>
                <td>{branch.active ? 'Hoạt động' : 'Ngừng'}</td>
                <td>
                  {canManage && (
                    <Button
                      variant="outline"
                      aria-label={`Sửa ${branch.name}`}
                      onClick={() => setEditing(branch)}
                    >
                      Sửa
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
          <Pagination {...branches.data} onPage={setPage} />
        </>
      )}
      {editing && (
        <BranchDialog
          branch={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </Card>
  );
}

function BranchDialog({ branch, onClose }: { branch?: BranchView; onClose: () => void }) {
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: (form: FormData) => {
      const text = (name: string) => String(form.get(name) ?? '').trim();
      const common = { name: text('name'), address: text('address') };
      return branch
        ? apiSend(
            'PATCH',
            `/branches/${branch.id}`,
            { ...common, active: form.has('active'), version: branch.version },
            branchSchema,
          )
        : apiSend('POST', '/branches', { ...common, code: text('code') }, branchSchema);
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['branches'] });
      onClose();
    },
  });
  return (
    <Dialog title={branch ? `Sửa ${branch.name}` : 'Thêm cơ sở'} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(new FormData(event.currentTarget));
        }}
      >
        <FormError message={save.error?.message} />
        {!branch && (
          <Field label="Mã cơ sở" hint="Ví dụ: CS-01. Không đổi được sau khi tạo">
            <Input name="code" required maxLength={20} />
          </Field>
        )}
        <Field label="Tên cơ sở">
          <Input name="name" required maxLength={100} defaultValue={branch?.name} />
        </Field>
        <Field label="Địa chỉ">
          <Input name="address" maxLength={200} defaultValue={branch?.address ?? ''} />
        </Field>
        {branch && (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" name="active" defaultChecked={branch.active} />
            Cơ sở đang hoạt động
          </label>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {branch ? 'Lưu thay đổi' : 'Tạo cơ sở'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
