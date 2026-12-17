import type { Metadata } from 'next';
import { PrintButton } from '../../../components/print-button';
import { checkCertificate } from '../../../lib/public-api';

export const metadata: Metadata = {
  title: 'Tra cứu chứng chỉ',
  robots: { index: false },
};

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const code = (await searchParams).code?.trim().slice(0, 40);
  const result = code ? await checkCertificate(code) : null;
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-semibold">Tra cứu chứng chỉ</h1>
      <form className="no-print flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-sm">
          Mã chứng chỉ
          <input
            name="code"
            required
            maxLength={40}
            defaultValue={code}
            placeholder="FT-XXXXXXXXXXXX"
            className="min-h-11 rounded-md border border-border bg-surface px-3"
          />
        </label>
        <button
          type="submit"
          className="min-h-11 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          Tra cứu
        </button>
      </form>
      {code && !result && <p role="status">Không tìm thấy chứng chỉ với mã này.</p>}
      {result?.valid && (
        <>
          <article className="space-y-3 border-4 border-double border-primary p-8 text-center">
            <p className="text-sm uppercase tracking-widest">FutureTech</p>
            <h2 className="text-2xl font-semibold">Chứng chỉ hoàn thành khóa học</h2>
            <p className="text-sm">Chứng nhận học viên</p>
            <p className="text-xl font-semibold">{result.studentName}</p>
            <p className="text-sm">đã hoàn thành khóa học</p>
            <p className="text-lg font-medium">{result.courseName}</p>
            <p className="text-sm">
              Ngày cấp {day(result.issuedAt)} · Mã {result.code}
            </p>
            <p className="text-xs text-muted-foreground">
              Xác thực tại trang “Tra cứu chứng chỉ” bằng mã trên.
            </p>
          </article>
          <PrintButton label="In hoặc lưu PDF" />
        </>
      )}
      {result && (
        <dl
          role="status"
          className="no-print space-y-1 rounded-lg border border-border bg-surface p-4 text-sm"
        >
          <dt className="font-semibold">
            {result.valid ? 'Chứng chỉ hợp lệ' : 'Chứng chỉ đã bị thu hồi'}
          </dt>
          <dd>Mã: {result.code}</dd>
          <dd>Học viên: {result.studentName}</dd>
          <dd>Khóa học: {result.courseName}</dd>
          <dd>Ngày cấp: {day(result.issuedAt)}</dd>
          {result.revokedAt && <dd>Ngày thu hồi: {day(result.revokedAt)}</dd>}
        </dl>
      )}
    </div>
  );
}
