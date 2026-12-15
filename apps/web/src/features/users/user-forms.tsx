'use client';

import {
  type BranchView,
  createdUserSchema,
  type GrantInput,
  roleSchema,
  type RoleName,
  userSchema,
  type UserView,
} from '@futuretech/contracts';
import { Button, Dialog, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { apiSend } from '../../lib/api-client';
import { ROLE_LABELS } from '../../lib/labels';

interface FormProps {
  branches: BranchView[];
  onClose: () => void;
  onSaved: () => void;
}

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

function Actions({ label, busy, onClose }: { label: string; busy: boolean; onClose: () => void }) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button variant="outline" onClick={onClose}>
        Hủy
      </Button>
      <Button type="submit" disabled={busy}>
        {label}
      </Button>
    </div>
  );
}

function ContactFields({ user }: { user?: UserView }) {
  return (
    <>
      <Field label="Họ tên">
        <Input name="name" required maxLength={100} defaultValue={user?.name} />
      </Field>
      <Field label="Email" hint="Cần email hoặc số điện thoại">
        <Input name="email" type="email" defaultValue={user?.email ?? ''} />
      </Field>
      <Field label="Số điện thoại">
        <Input name="phone" inputMode="tel" defaultValue={user?.phone ?? ''} />
      </Field>
    </>
  );
}

function RoleFields({ branches }: { branches: BranchView[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Vai trò">
        <Select name="role" defaultValue="">
          <option value="">Chưa gán</option>
          {roleSchema.options.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Cơ sở" hint="Để trống cho vai trò toàn trung tâm">
        <Select name="branchId" defaultValue="">
          <option value="">Toàn trung tâm</option>
          {branches
            .filter((branch) => branch.active)
            .map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
        </Select>
      </Field>
    </div>
  );
}

const grantsFrom = (form: FormData): GrantInput[] => {
  const role = text(form, 'role') as RoleName | '';
  return role ? [{ role, branchId: text(form, 'branchId') || null }] : [];
};

const submit = (run: (form: FormData) => void) => (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  run(new FormData(event.currentTarget));
};

/** Inputs stay filled when the server refuses, so nothing has to be typed again. */
export function CreateUserDialog({
  branches,
  onClose,
  onSaved,
  onPassword,
}: FormProps & { onPassword: (value: string) => void }) {
  const create = useMutation({
    mutationFn: (form: FormData) =>
      apiSend(
        'POST',
        '/users',
        {
          name: text(form, 'name'),
          email: text(form, 'email'),
          phone: text(form, 'phone'),
          roles: grantsFrom(form),
        },
        createdUserSchema,
      ),
    onSuccess: (result) => {
      onSaved();
      onPassword(result.temporaryPassword);
    },
  });
  return (
    <Dialog title="Thêm tài khoản" onClose={onClose}>
      <form className="space-y-3" onSubmit={submit(create.mutate)}>
        <FormError message={create.error?.message} />
        <ContactFields />
        <RoleFields branches={branches} />
        <Actions label="Tạo tài khoản" busy={create.isPending} onClose={onClose} />
      </form>
    </Dialog>
  );
}

export function EditUserDialog({
  user,
  onClose,
  onSaved,
}: Omit<FormProps, 'branches'> & { user: UserView }) {
  const update = useMutation({
    mutationFn: (form: FormData) =>
      apiSend(
        'PATCH',
        `/users/${user.id}`,
        {
          name: text(form, 'name'),
          email: text(form, 'email'),
          phone: text(form, 'phone'),
          version: user.version,
        },
        userSchema,
      ),
    onSuccess: onSaved,
  });
  return (
    <Dialog title={`Sửa ${user.name}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={submit(update.mutate)}>
        <FormError message={update.error?.message} />
        <ContactFields user={user} />
        <Actions label="Lưu thay đổi" busy={update.isPending} onClose={onClose} />
      </form>
    </Dialog>
  );
}

export function RolesDialog({ user, branches, onClose, onSaved }: FormProps & { user: UserView }) {
  const [grants, setGrants] = useState<GrantInput[]>(user.roles);
  const save = useMutation({
    mutationFn: () =>
      apiSend(
        'PUT',
        `/users/${user.id}/roles`,
        { roles: grants, version: user.version },
        userSchema,
      ),
    onSuccess: onSaved,
  });
  const branchName = (id: string | null) =>
    id ? (branches.find((b) => b.id === id)?.name ?? 'Cơ sở khác') : 'Toàn trung tâm';
  return (
    <Dialog title={`Vai trò của ${user.name}`} onClose={onClose}>
      <div className="space-y-3">
        <FormError message={save.error?.message} />
        <ul className="space-y-2">
          {grants.length === 0 && (
            <li className="text-sm text-muted-foreground">Chưa có vai trò</li>
          )}
          {grants.map((grant, index) => (
            <li
              key={`${grant.role}-${grant.branchId}`}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <span>
                {ROLE_LABELS[grant.role]} · {branchName(grant.branchId)}
              </span>
              <Button
                variant="outline"
                onClick={() => setGrants(grants.filter((_, i) => i !== index))}
              >
                Bỏ
              </Button>
            </li>
          ))}
        </ul>
        <form
          className="space-y-3 border-t border-border pt-3"
          onSubmit={submit((form) => {
            const added = grantsFrom(form).filter(
              (g) => !grants.some((x) => x.role === g.role && x.branchId === g.branchId),
            );
            setGrants([...grants, ...added]);
          })}
        >
          <RoleFields branches={branches} />
          <Button type="submit" variant="outline">
            Thêm vai trò vào danh sách
          </Button>
        </form>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button disabled={save.isPending} onClick={() => save.mutate()}>
            Lưu vai trò
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
