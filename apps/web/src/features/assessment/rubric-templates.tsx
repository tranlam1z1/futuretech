'use client';

import { rubricTemplateListSchema } from '@futuretech/contracts';
import { Button, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';

const useTemplates = (courseId: string) =>
  useQuery({
    queryKey: ['rubrics', courseId],
    queryFn: () => apiGet(`/courses/${courseId}/rubrics`, rubricTemplateListSchema),
  });

export function RubricPicker({
  courseId,
  onPick,
}: {
  courseId: string;
  onPick: (text: string) => void;
}) {
  const templates = useTemplates(courseId);
  if (!templates.data?.items.length) return null;
  return (
    <Field label="Dùng rubric mẫu của khóa">
      <Select
        value=""
        onChange={(e) => {
          const found = templates.data.items.find((t) => t.id === e.target.value);
          if (found) onPick(found.criteria.map((c) => `${c.name}: ${c.max}`).join('\n'));
        }}
      >
        <option value="">Chọn mẫu</option>
        {templates.data.items.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name} (bản {t.version})
          </option>
        ))}
      </Select>
    </Field>
  );
}

export function SaveRubric({
  courseId,
  criteria,
}: {
  courseId: string;
  criteria: { name: string; max: number }[];
}) {
  const client = useQueryClient();
  const [name, setName] = useState('');
  const save = useMutation({
    mutationFn: () =>
      apiSend('PUT', `/courses/${courseId}/rubrics`, { name, criteria }, rubricTemplateListSchema),
    onSuccess: (data) => client.setQueryData(['rubrics', courseId], data),
  });
  if (criteria.length === 0) return null;
  return (
    <div className="flex flex-wrap items-end gap-2">
      <FormError message={save.error?.message} />
      <Field label="Lưu thành mẫu với tên">
        <Input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Button
        variant="outline"
        disabled={!name.trim() || save.isPending}
        onClick={() => save.mutate()}
      >
        Lưu mẫu
      </Button>
    </div>
  );
}
