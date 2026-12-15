'use client';

import {
  changePasswordSchema,
  loginSchema,
  mfaCodeSchema,
  signInSchema,
} from '@futuretech/contracts';
import { Button, Field, FormError, Input } from '@futuretech/ui';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { apiSend } from '../../lib/api-client';
import { useRefreshMe } from './use-me';

const message = (error: unknown) => (error instanceof Error ? error.message : undefined);

/** Posts a sign-in step, then re-reads the account to learn what comes next. */
function useStep<T>(path: string) {
  const refresh = useRefreshMe();
  return async (values: T, onError: (text: string) => void) => {
    try {
      await apiSend('POST', path, values, signInSchema);
      await refresh();
    } catch (error) {
      onError(message(error) ?? 'Không thực hiện được');
    }
  };
}

export function CredentialsForm() {
  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '' },
  });
  const submit = useStep<z.infer<typeof loginSchema>>('/auth/login');
  const { errors, isSubmitting } = form.formState;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((values) =>
        submit(values, (text) => form.setError('root', { message: text })),
      )}
    >
      <FormError message={errors.root?.message} />
      <Field label="Email hoặc số điện thoại" error={errors.identifier?.message}>
        <Input autoComplete="username" {...form.register('identifier')} />
      </Field>
      <Field label="Mật khẩu" error={errors.password?.message}>
        <Input type="password" autoComplete="current-password" {...form.register('password')} />
      </Field>
      <Button type="submit" disabled={isSubmitting} className="w-full">
        Đăng nhập
      </Button>
    </form>
  );
}

export function MfaVerifyForm() {
  const form = useForm({ resolver: zodResolver(mfaCodeSchema), defaultValues: { code: '' } });
  const submit = useStep<z.infer<typeof mfaCodeSchema>>('/auth/mfa/verify');
  const { errors, isSubmitting } = form.formState;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((values) =>
        submit(values, (text) => form.setError('root', { message: text })),
      )}
    >
      <FormError message={errors.root?.message} />
      <Field
        label="Mã xác thực"
        hint="6 chữ số trong ứng dụng xác thực, hoặc một mã khôi phục"
        error={errors.code?.message}
      >
        <Input autoComplete="one-time-code" {...form.register('code')} />
      </Field>
      <Button type="submit" disabled={isSubmitting} className="w-full">
        Xác nhận
      </Button>
    </form>
  );
}

const passwordFormSchema = changePasswordSchema
  .extend({ repeat: z.string() })
  .refine((v) => v.newPassword === v.repeat, {
    path: ['repeat'],
    message: 'Hai mật khẩu không khớp',
  });

export function PasswordChangeForm() {
  const form = useForm({
    resolver: zodResolver(passwordFormSchema),
    defaultValues: { currentPassword: '', newPassword: '', repeat: '' },
  });
  const submit = useStep<z.infer<typeof changePasswordSchema>>('/auth/password');
  const { errors, isSubmitting } = form.formState;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit(({ currentPassword, newPassword }) =>
        submit({ currentPassword, newPassword }, (text) =>
          form.setError('root', { message: text }),
        ),
      )}
    >
      <p className="text-sm text-muted-foreground">
        Bạn đang dùng mật khẩu tạm. Hãy đặt mật khẩu mới để tiếp tục.
      </p>
      <FormError message={errors.root?.message} />
      <Field label="Mật khẩu hiện tại" error={errors.currentPassword?.message}>
        <Input
          type="password"
          autoComplete="current-password"
          {...form.register('currentPassword')}
        />
      </Field>
      <Field label="Mật khẩu mới" hint="Ít nhất 12 ký tự" error={errors.newPassword?.message}>
        <Input type="password" autoComplete="new-password" {...form.register('newPassword')} />
      </Field>
      <Field label="Nhập lại mật khẩu mới" error={errors.repeat?.message}>
        <Input type="password" autoComplete="new-password" {...form.register('repeat')} />
      </Field>
      <Button type="submit" disabled={isSubmitting} className="w-full">
        Đổi mật khẩu
      </Button>
    </form>
  );
}
