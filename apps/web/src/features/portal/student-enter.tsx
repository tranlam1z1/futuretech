'use client';

import { signInSchema, studentSignInSchema } from '@futuretech/contracts';
import { Button, Card, Field, FormError, Input } from '@futuretech/ui';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { apiSend } from '../../lib/api-client';

/** Big, one field, one button: for children. A scanned QR only fills the field in. */
export function StudentEnter() {
  const router = useRouter();
  const client = useQueryClient();
  const form = useForm({ resolver: zodResolver(studentSignInSchema), defaultValues: { code: '' } });
  const { errors, isSubmitting } = form.formState;

  useEffect(() => {
    const scanned = window.location.hash.slice(1);
    if (!scanned) return;
    form.setValue('code', scanned);
    // Keep the code out of history and off the shared screen's address bar.
    window.history.replaceState(null, '', window.location.pathname);
  }, [form]);

  return (
    <Card>
      <form
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit(async (values) => {
          try {
            await apiSend('POST', '/auth/student', values, signInSchema);
            client.clear();
            router.replace('/student');
          } catch (error) {
            form.setError('root', { message: (error as Error).message });
          }
        })}
      >
        <FormError message={errors.root?.message} />
        <Field
          label="Mã của em"
          hint="Thầy cô đưa cho em mã hoặc mã QR"
          error={errors.code?.message}
        >
          <Input
            autoComplete="off"
            autoCapitalize="characters"
            className="text-center font-mono text-xl tracking-widest uppercase"
            {...form.register('code')}
          />
        </Field>
        <Button type="submit" className="min-h-14 w-full text-lg" disabled={isSubmitting}>
          Vào lớp
        </Button>
      </form>
    </Card>
  );
}
