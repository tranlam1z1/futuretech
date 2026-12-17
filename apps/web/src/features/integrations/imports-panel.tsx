'use client';

import {
  branchPageSchema,
  exportResultSchema,
  importJobListSchema,
  sheetTextSchema,
  studentImportResultSchema,
} from '@futuretech/contracts';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  FormError,
  Input,
  LoadingState,
  Select,
  Table,
} from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiSend, apiGetAll } from '../../lib/api-client';

const COLUMNS =
  'ma_ngoai, ho_ten, ngay_sinh, truong, khoi_lop, ten_phu_huynh, sdt_phu_huynh, email_phu_huynh, quan_he';
const STATUS = { CREATE: 'Sẽ tạo', EXISTS: 'Đã có, bỏ qua', ERROR: 'Lỗi' } as const;

const readFile = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không đọc được tệp'));
    reader.readAsText(file);
  });

const toBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error('Không đọc được tệp'));
    reader.readAsDataURL(file);
  });

/** An Excel file is turned into CSV by the server, so both go through the same checks. */
async function textOf(file: File) {
  if (!file.name.toLowerCase().endsWith('.xlsx')) return readFile(file);
  const body = { data: await toBase64(file) };
  return (await apiSend('POST', '/imports/xlsx', body, sheetTextSchema)).text;
}

function download(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** Import students from CSV (dry run first), export them, and see past runs. */
export function ImportsPanel() {
  const client = useQueryClient();
  const [source, setSource] = useState('pse');
  const [branchId, setBranchId] = useState('');
  const [file, setFile] = useState<File>();
  const [link, setLink] = useState('');
  const branches = useQuery({
    queryKey: ['branches', 'all'],
    queryFn: () => apiGetAll('/branches', branchPageSchema),
  });
  const jobs = useQuery({
    queryKey: ['imports'],
    queryFn: () => apiGet('/imports', importJobListSchema),
  });
  const run = useMutation({
    mutationFn: async (commit: boolean) =>
      apiSend(
        'POST',
        '/imports/students',
        {
          source,
          branchId,
          text: link
            ? (await apiSend('POST', '/imports/sheet', { url: link }, sheetTextSchema)).text
            : await textOf(file!),
          commit,
        },
        studentImportResultSchema,
      ),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['imports'] }),
  });
  const exporter = useMutation({
    mutationFn: () =>
      apiGet(`/exports/students${branchId ? `?branchId=${branchId}` : ''}`, exportResultSchema),
    onSuccess: (data) => download(data.filename, data.csv),
  });
  const result = run.data;
  const ready = Boolean((file || link) && branchId && source);
  const problems = result?.items.filter((i) => i.status === 'ERROR') ?? [];
  return (
    <div className="space-y-4">
      <Card>
        <h2 className="mb-1 text-lg font-medium">Nhập học viên từ CSV</h2>
        <p className="mb-3 text-sm text-muted-foreground">
          Dòng đầu là tên cột: {COLUMNS}. Ngày sinh YYYY-MM-DD hoặc DD/MM/YYYY; quan_he là cha, me
          hoặc khac. Tối đa 2000 dòng. Luôn chạy thử trước; chỉ ghi khi không có dòng lỗi. Phụ huynh
          được tạo ở trạng thái chưa xác minh.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Nguồn dữ liệu">
            <Input value={source} onChange={(e) => setSource(e.target.value)} maxLength={40} />
          </Field>
          <Field label="Cơ sở">
            <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              <option value="">Chọn cơ sở</option>
              {(branches.data?.items ?? [])
                .filter((b) => b.active)
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
            </Select>
          </Field>
          <Field
            label="Tệp CSV"
            hint="Nhận cả .xlsx; trong Excel để cột số điện thoại dạng văn bản"
          >
            <Input
              type="file"
              accept=".csv,text/csv,.xlsx"
              onChange={(e) => setFile(e.target.files?.[0])}
            />
          </Field>
        </div>
        <div className="mt-3">
          <Field
            label="Hoặc liên kết CSV của Google Sheets"
            hint="Tệp → Chia sẻ → Xuất bản lên web → CSV. Ai có liên kết này đều đọc được; ngừng xuất bản sau khi nhập."
          >
            <Input type="url" value={link} onChange={(e) => setLink(e.target.value)} />
          </Field>
        </div>
        <FormError message={run.error?.message ?? exporter.error?.message} />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={!ready || run.isPending}
            onClick={() => run.mutate(false)}
          >
            Chạy thử
          </Button>
          <Button disabled={!ready || run.isPending} onClick={() => run.mutate(true)}>
            Nhập thật
          </Button>
          <Button variant="outline" disabled={exporter.isPending} onClick={() => exporter.mutate()}>
            Xuất học viên (CSV)
          </Button>
        </div>
      </Card>

      {result && (
        <Card>
          <p role="status" className="mb-2 text-sm font-medium">
            {result.committed
              ? `Đã nhập: tạo ${result.created}, đã có ${result.existing}, tổng ${result.rows} dòng.`
              : problems.length > 0
                ? `Chưa ghi gì: ${problems.length} dòng lỗi trong ${result.rows} dòng.`
                : `Chạy thử: sẽ tạo ${result.created}, đã có ${result.existing}, tổng ${result.rows} dòng. Chưa ghi gì.`}
          </p>
          <Table label="Kết quả từng dòng" headers={['Dòng', 'Mã ngoài', 'Kết quả', 'Ghi chú']}>
            {result.items.slice(0, 500).map((i) => (
              <tr key={i.line}>
                <td>{i.line}</td>
                <td>{i.externalId}</td>
                <td className={i.status === 'ERROR' ? 'text-destructive' : undefined}>
                  {STATUS[i.status]}
                </td>
                <td>{i.message ?? i.warning ?? ''}</td>
              </tr>
            ))}
          </Table>
          {result.items.length > 500 && (
            <p className="mt-2 text-sm text-muted-foreground">Hiển thị 500 dòng đầu.</p>
          )}
        </Card>
      )}

      <Card>
        <h2 className="mb-2 text-lg font-medium">Lần nhập gần đây</h2>
        {jobs.isPending && <LoadingState />}
        {jobs.isError && (
          <ErrorState description={jobs.error.message} onRetry={() => void jobs.refetch()} />
        )}
        {jobs.data && jobs.data.items.length === 0 && (
          <EmptyState title="Chưa có lần nhập nào" description="Chạy thử một tệp để bắt đầu." />
        )}
        {jobs.data && jobs.data.items.length > 0 && (
          <Table
            label="Lần nhập"
            headers={['Thời gian', 'Nguồn', 'Loại', 'Dòng', 'Tạo', 'Đã có', 'Lỗi']}
          >
            {jobs.data.items.map((j) => (
              <tr key={j.id}>
                <td>{new Date(j.createdAt).toLocaleString('vi-VN')}</td>
                <td>{j.source}</td>
                <td>{j.mode === 'COMMIT' ? 'Nhập thật' : 'Chạy thử'}</td>
                <td>{j.rows}</td>
                <td>{j.created}</td>
                <td>{j.existing}</td>
                <td>{j.errors}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
