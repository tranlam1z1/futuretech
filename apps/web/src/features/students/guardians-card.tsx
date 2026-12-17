'use client';

import {
  issuedAccountSchema,
  relationshipSchema,
  type StudentDetail,
  studentDetailSchema,
} from '@futuretech/contracts';
import {
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Field,
  FormError,
  Input,
  Select,
} from '@futuretech/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiRequestError, apiAction, apiSend } from '../../lib/api-client';
import { FormDialog } from '../curriculum/form-dialog';

const RELATION = { FATHER: 'Bố', MOTHER: 'Mẹ', OTHER: 'Người giám hộ' } as const;

type Guardian = StudentDetail['guardians'][number];
type Action = 'verify' | 'revoke' | 'account';

const codeOf = (error: unknown) => (error instanceof ApiRequestError ? error.code : undefined);

/** A record shared with another branch is nameless until this branch verifies it. */
const nameOf = (guardian: Guardian) => guardian.name || `Hồ sơ số ${guardian.phone}`;

/** The account the server wants confirmed by name. */
const accountName = (error: unknown) =>
  error instanceof ApiRequestError
    ? String((error.details[0] as { accountName?: string } | undefined)?.accountName ?? '')
    : '';

const COPY: Record<Action, { title: string; confirm: string; message: (name: string) => string }> =
  {
    verify: {
      title: 'Xác minh phụ huynh',
      confirm: 'Đã đối chiếu, xác minh',
      message: (name) =>
        `Chỉ xác minh khi bạn đã đối chiếu trực tiếp giấy tờ của ${name}. Sau đó người này xem được hồ sơ học viên.`,
    },
    revoke: {
      title: 'Gỡ liên kết',
      confirm: 'Gỡ liên kết',
      message: (name) => `${name} sẽ không còn xem được hồ sơ học viên này.`,
    },
    account: {
      title: 'Cấp tài khoản phụ huynh',
      confirm: 'Cấp tài khoản',
      message: (name) => `${name} sẽ đăng nhập bằng số điện thoại và một mật khẩu tạm.`,
    },
  };

export function GuardiansCard({
  student,
  canManage,
}: {
  student: StudentDetail;
  canManage: boolean;
}) {
  const client = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [pending, setPending] = useState<{ action: Action; guardian: Guardian }>();
  const [editing, setEditing] = useState<Guardian>();
  const [password, setPassword] = useState<string>();
  const refresh = () => client.invalidateQueries({ queryKey: ['student', student.id] });

  const run = useMutation({
    mutationFn: async ({
      action,
      guardian,
      attachExisting,
    }: {
      action: Action;
      guardian: Guardian;
      attachExisting?: boolean;
    }) => {
      if (action !== 'account') {
        const path = `/guardian-links/${guardian.linkId}/${action}`;
        await apiSend('POST', path, {}, studentDetailSchema);
        return;
      }
      const path = `/guardians/${guardian.guardianId}/account`;
      const result = await apiSend('POST', path, { attachExisting }, issuedAccountSchema);
      setPassword(result.temporaryPassword ?? '');
    },
    onSuccess: () => {
      setPending(undefined);
      void refresh();
    },
  });
  const ask = (action: Action, guardian: Guardian) => {
    run.reset();
    setPending({ action, guardian });
  };
  const button = (label: string, accessible: string, action: Action, guardian: Guardian) => (
    <Button variant="outline" aria-label={accessible} onClick={() => ask(action, guardian)}>
      {label}
    </Button>
  );

  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Phụ huynh</h2>
        {canManage && <Button onClick={() => setAdding(true)}>Thêm phụ huynh</Button>}
      </div>
      {student.guardians.length === 0 && <EmptyState title="Chưa có phụ huynh" />}
      <ul className="divide-y divide-border">
        {student.guardians.map((g) => (
          <li key={g.linkId} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div className="text-sm">
              <p className="font-medium">{nameOf(g)}</p>
              <p className="text-muted-foreground">
                {RELATION[g.relationship]} ·{' '}
                <a className="underline" href={`tel:${g.phone.replace(/[^+\d]/g, '')}`}>
                  {g.phone}
                </a>
              </p>
              <p>
                {g.verified ? 'Đã xác minh' : 'Chưa xác minh'}
                {g.hasAccount && ' · Có tài khoản'}
              </p>
            </div>
            {canManage && (
              <div className="flex flex-wrap gap-1">
                {!g.verified && button('Xác minh', `Xác minh ${nameOf(g)}`, 'verify', g)}
                {g.verified &&
                  !g.hasAccount &&
                  button('Cấp tài khoản', `Cấp tài khoản cho ${nameOf(g)}`, 'account', g)}
                {g.name && g.phone && (
                  <Button
                    variant="outline"
                    aria-label={`Sửa ${nameOf(g)}`}
                    onClick={() => setEditing(g)}
                  >
                    Sửa
                  </Button>
                )}
                {button('Gỡ', `Gỡ ${nameOf(g)}`, 'revoke', g)}
              </div>
            )}
          </li>
        ))}
      </ul>

      {pending && codeOf(run.error) !== 'ATTACH_CONFIRM' && (
        <ConfirmDialog
          key="confirm"
          title={COPY[pending.action].title}
          message={COPY[pending.action].message(nameOf(pending.guardian))}
          confirmLabel={COPY[pending.action].confirm}
          busy={run.isPending}
          error={run.error?.message}
          onConfirm={() => run.mutate(pending)}
          onClose={() => setPending(undefined)}
        />
      )}
      {pending && codeOf(run.error) === 'ATTACH_CONFIRM' && (
        <ConfirmDialog
          key="attach"
          title="Số này đã có tài khoản"
          message={`Tài khoản "${accountName(run.error)}" đang dùng số này. Chỉ tiếp tục nếu đó đúng là phụ huynh: tài khoản sẽ xem được hồ sơ học viên.`}
          confirmLabel={`Thêm quyền cho ${accountName(run.error)}`}
          busy={run.isPending}
          onConfirm={() => run.mutate({ ...pending, attachExisting: true })}
          onClose={() => setPending(undefined)}
        />
      )}
      {password !== undefined && (
        <Dialog title="Tài khoản phụ huynh" onClose={() => setPassword(undefined)}>
          {password ? (
            <>
              <p className="text-sm">Mật khẩu tạm chỉ hiển thị một lần. Phải đổi khi đăng nhập.</p>
              <p
                data-testid="temporary-password"
                className="my-4 rounded-md bg-muted p-3 text-center font-mono break-all"
              >
                {password}
              </p>
            </>
          ) : (
            <p className="mb-4 text-sm">
              Đã thêm quyền phụ huynh vào tài khoản sẵn có. Mật khẩu không đổi.
            </p>
          )}
          <div className="flex justify-end">
            <Button onClick={() => setPassword(undefined)}>Đã ghi lại</Button>
          </div>
        </Dialog>
      )}
      {editing && (
        <FormDialog
          title={`Sửa phụ huynh ${editing.name}`}
          fields={[
            { name: 'name', label: 'Tên phụ huynh', value: editing.name },
            {
              name: 'phone',
              label: 'Số điện thoại',
              value: editing.phone,
              hint: 'Đổi số hoặc email: phải xác minh lại và tài khoản phụ huynh cũ bị khóa',
            },
            { name: 'email', label: 'Email', value: editing.email ?? '', required: false },
          ]}
          save={(values) =>
            apiAction(
              `/guardians/${editing.guardianId}`,
              {
                name: values.name,
                phone: values.phone,
                email: values.email,
                version: editing.version,
              },
              'PATCH',
            ).then(refresh)
          }
          onClose={() => setEditing(undefined)}
        />
      )}
      {adding && (
        <AddGuardianDialog
          studentId={student.id}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            void refresh();
          }}
        />
      )}
    </Card>
  );
}

function AddGuardianDialog({
  studentId,
  onClose,
  onSaved,
}: {
  studentId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const add = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiSend('POST', `/students/${studentId}/guardians`, body, studentDetailSchema),
    onSuccess: onSaved,
  });
  return (
    <Dialog title="Thêm phụ huynh" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          add.mutate(Object.fromEntries(new FormData(event.currentTarget)));
        }}
      >
        <FormError message={add.error?.message} />
        {codeOf(add.error) === 'GUARDIAN_EXISTS' && (
          <Button
            variant="outline"
            onClick={() => add.mutate({ ...add.variables, useExisting: true })}
          >
            Đúng người này, dùng hồ sơ đã có
          </Button>
        )}
        <Field label="Số điện thoại" hint="Số đã có sẽ dùng lại hồ sơ phụ huynh đó">
          <Input name="phone" inputMode="tel" required maxLength={20} />
        </Field>
        <Field label="Tên phụ huynh">
          <Input name="name" required maxLength={100} />
        </Field>
        <Field label="Email (không bắt buộc)">
          <Input name="email" type="email" />
        </Field>
        <Field label="Quan hệ">
          <Select name="relationship" defaultValue="MOTHER">
            {relationshipSchema.options.map((value) => (
              <option key={value} value={value}>
                {RELATION[value]}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={add.isPending}>
            Thêm
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
