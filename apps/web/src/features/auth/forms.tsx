'use client';

import { changePasswordSchema, loginSchema, signInSchema } from '@futuretech/contracts';
import { Button, Field, FormError, Input } from '@futuretech/ui';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { apiSend } from '../../lib/api-client';
import { useT } from '../site/locale';
import { useRefreshMe } from './use-me';

const message = (error: unknown) => (error instanceof Error ? error.message : undefined);

/** Posts a sign-in step, then re-reads the account to learn what comes next. */
function useStep<T>(path: string) {
  const refresh = useRefreshMe();
  const t = useT();
  return async (values: T, onError: (text: string) => void) => {
    try {
      await apiSend('POST', path, values, signInSchema);
      await refresh();
    } catch (error) {
      onError(message(error) ?? t('Không thực hiện được', 'That did not work'));
    }
  };
}

export function CredentialsForm() {
  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '' },
  });
  const submit = useStep<z.infer<typeof loginSchema>>('/auth/login');
  const t = useT();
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
        label={t('Email hoặc số điện thoại', 'Email or phone number')}
        error={
          errors.identifier && t(errors.identifier.message!, 'Enter your email or phone number')
        }
      >
        <Input autoComplete="username" {...form.register('identifier')} />
      </Field>
      <Field
        label={t('Mật khẩu', 'Password')}
        error={errors.password && t(errors.password.message!, 'Enter your password')}
      >
        <Input type="password" autoComplete="current-password" {...form.register('password')} />
      </Field>
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {t('Đăng nhập', 'Sign in')}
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
  const t = useT();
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
        {t(
          'Bạn đang dùng mật khẩu tạm. Hãy đặt mật khẩu mới để tiếp tục.',
          'You are using a temporary password. Set a new one to continue.',
        )}
      </p>
      <FormError message={errors.root?.message} />
      <Field
        label={t('Mật khẩu hiện tại', 'Current password')}
        error={
          errors.currentPassword &&
          t(errors.currentPassword.message!, 'Enter your current password')
        }
      >
        <Input
          type="password"
          autoComplete="current-password"
          {...form.register('currentPassword')}
        />
      </Field>
      <Field
        label={t('Mật khẩu mới', 'New password')}
        hint={t('Ít nhất 12 ký tự', 'At least 12 characters')}
        error={errors.newPassword && t(errors.newPassword.message!, 'Use 12 to 128 characters')}
      >
        <Input type="password" autoComplete="new-password" {...form.register('newPassword')} />
      </Field>
      <Field
        label={t('Nhập lại mật khẩu mới', 'New password again')}
        error={errors.repeat && t(errors.repeat.message!, 'The two passwords differ')}
      >
        <Input type="password" autoComplete="new-password" {...form.register('repeat')} />
      </Field>
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {t('Đổi mật khẩu', 'Change password')}
      </Button>
    </form>
  );
}
