'use client';

import { Button, Dialog, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation } from '@tanstack/react-query';

export interface FieldSpec {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'checkbox';
  value?: string | number | boolean;
  options?: { value: string; label: string }[];
  required?: boolean;
  hint?: string;
}

/** The small catalogue forms: a few fields, one save. Values stay when the server refuses. */
export function FormDialog({
  title,
  fields,
  save,
  onClose,
}: {
  title: string;
  fields: FieldSpec[];
  save: (values: Record<string, string>, form: FormData) => Promise<unknown>;
  onClose: () => void;
}) {
  const run = useMutation({
    mutationFn: (form: FormData) =>
      save(Object.fromEntries([...form].map(([k, v]) => [k, String(v).trim()])), form),
    onSuccess: onClose,
  });
  return (
    <Dialog title={title} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          run.mutate(new FormData(event.currentTarget));
        }}
      >
        <FormError message={run.error?.message} />
        {fields.map((field) =>
          field.type === 'checkbox' ? (
            <label key={field.name} className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" name={field.name} defaultChecked={Boolean(field.value)} />
              {field.label}
            </label>
          ) : (
            <Field key={field.name} label={field.label} hint={field.hint}>
              {field.options ? (
                <Select name={field.name} defaultValue={String(field.value ?? '')}>
                  {field.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  name={field.name}
                  type={field.type ?? 'text'}
                  required={field.required ?? true}
                  defaultValue={String(field.value ?? '')}
                />
              )}
            </Field>
          ),
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={run.isPending}>
            Lưu
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export const tagsFrom = (text: string): string[] =>
  text
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);
