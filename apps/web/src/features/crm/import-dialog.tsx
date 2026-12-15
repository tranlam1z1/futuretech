'use client';

import { branchPageSchema, importResultSchema } from '@futuretech/contracts';
import { Button, Dialog, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';

const readFile = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không đọc được tệp'));
    reader.readAsText(file);
  });

/** Imports leads from a CSV file. The whole file is refused when any row is wrong. */
export function ImportDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [branchId, setBranchId] = useState('');
  const [file, setFile] = useState<File>();
  const branches = useQuery({
    queryKey: ['branches', 'all'],
    queryFn: () => apiGet('/branches?pageSize=100', branchPageSchema),
  });
  const run = useMutation({
    mutationFn: async () =>
      apiSend(
        'POST',
        '/leads/import',
        { branchId, csv: await readFile(file!) },
        importResultSchema,
      ),
    onSuccess: (result) => {
      if (result.created > 0) onSaved();
    },
  });
  const result = run.data;
  return (
    <Dialog title="Nhập lead từ CSV" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          run.mutate();
        }}
      >
        <p className="text-sm text-muted-foreground">
          Dòng đầu: parentName,phone,email,childName,childBirthDate,program,note. Tối đa 500 dòng.
          Ngày sinh dạng YYYY-MM-DD.
        </p>
        <FormError message={run.error?.message} />
        <Field label="Cơ sở">
          <Select value={branchId} required onChange={(e) => setBranchId(e.target.value)}>
            <option value="" disabled>
              Chọn cơ sở
            </option>
            {(branches.data?.items ?? [])
              .filter((b) => b.active)
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Tệp CSV">
          <Input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setFile(e.target.files?.[0])}
          />
        </Field>
        {result && result.problems.length === 0 && (
          <p role="status" className="text-sm">
            Đã tạo {result.created} lead, bỏ qua {result.duplicates} lead trùng
          </p>
        )}
        {result && result.problems.length > 0 && (
          <ul
            role="alert"
            className="list-disc rounded-md border border-destructive p-3 pl-7 text-sm text-destructive"
          >
            {result.problems.slice(0, 20).map((p) => (
              <li key={`${p.line}-${p.message}`}>
                Dòng {p.line}: {p.message}
              </li>
            ))}
          </ul>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
          <Button type="submit" disabled={run.isPending || !branchId || !file}>
            Nhập lead
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
