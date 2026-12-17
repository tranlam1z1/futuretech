'use client';

import { copiedCourseSchema } from '@futuretech/contracts';
import { Button, Field, FormError, Input } from '@futuretech/ui';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { apiSend } from '../../lib/api-client';

export function CopyCourse({ courseId }: { courseId: string }) {
  const router = useRouter();
  const copy = useMutation({
    mutationFn: (body: { code: string; name: string }) =>
      apiSend('POST', `/courses/${courseId}/copy`, body, copiedCourseSchema),
    onSuccess: ({ id }) => router.push(`/staff/curriculum/courses/${id}`),
  });
  return (
    <details className="mt-6 rounded-lg border border-border bg-surface p-3 text-sm">
      <summary className="min-h-11 cursor-pointer font-medium">Sao chép khóa học này</summary>
      <form
        className="space-y-3 pt-2"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          copy.mutate({ code: String(data.get('code')), name: String(data.get('name')) });
        }}
      >
        <FormError message={copy.error?.message} />
        <Field label="Mã khóa mới">
          <Input name="code" required maxLength={40} />
        </Field>
        <Field label="Tên khóa mới">
          <Input name="name" required maxLength={150} />
        </Field>
        <Button type="submit" disabled={copy.isPending}>
          Sao chép
        </Button>
      </form>
    </details>
  );
}
