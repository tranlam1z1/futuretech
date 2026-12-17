import type { Metadata } from 'next';
import { PrintButton } from '../../../components/print-button';
import { checkCertificate, getCertificateTemplate } from '../../../lib/public-api';
import { getT } from '../../../lib/locale';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t('Tra cứu chứng chỉ', 'Check a certificate'), robots: { index: false } };
}

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const t = await getT();
  const code = (await searchParams).code?.trim().slice(0, 40);
  const result = code ? await checkCertificate(code) : null;
  // The standard wording still prints when the template cannot be read.
  const template = result?.valid ? await getCertificateTemplate().catch(() => null) : null;
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-semibold">{t('Tra cứu chứng chỉ', 'Check a certificate')}</h1>
      <form className="no-print flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-sm">
          {t('Mã chứng chỉ', 'Certificate code')}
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
          {t('Tra cứu', 'Check')}
        </button>
      </form>
      {code && !result && (
        <p role="status">
          {t('Không tìm thấy chứng chỉ với mã này.', 'No certificate has this code.')}
        </p>
      )}
      {result?.valid && (
        <>
          <article className="space-y-3 border-4 border-double border-primary p-8 text-center">
            <p className="text-sm uppercase tracking-widest">FutureTech</p>
            <h2 className="text-2xl font-semibold">
              {template?.title ||
                t('Chứng chỉ hoàn thành khóa học', 'Certificate of course completion')}
            </h2>
            <p className="text-sm">{t('Chứng nhận học viên', 'This certifies that')}</p>
            <p className="text-xl font-semibold">{result.studentName}</p>
            <p className="text-sm">{t('đã hoàn thành khóa học', 'has completed the course')}</p>
            <p className="text-lg font-medium">{result.courseName}</p>
            <p className="text-sm">
              {t('Ngày cấp', 'Issued')} {day(result.issuedAt)} · {t('Mã', 'Code')} {result.code}
            </p>
            {template?.message && <p className="text-sm whitespace-pre-line">{template.message}</p>}
            {(template?.signerName || template?.signerTitle) && (
              <div className="pt-6 text-right text-sm">
                <p>{template.signerTitle}</p>
                <p className="pt-10 font-semibold">{template.signerName}</p>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              {t(
                'Xác thực tại trang “Tra cứu chứng chỉ” bằng mã trên.',
                'Verify this code on the “Check a certificate” page.',
              )}
            </p>
          </article>
          <PrintButton label={t('In hoặc lưu PDF', 'Print or save as PDF')} />
        </>
      )}
      {result && (
        <div
          role="status"
          className="no-print space-y-1 rounded-lg border border-border bg-surface p-4 text-sm"
        >
          <dl className="space-y-1">
            <dt className="font-semibold">
              {result.valid
                ? t('Chứng chỉ hợp lệ', 'The certificate is valid')
                : t('Chứng chỉ đã bị thu hồi', 'The certificate was revoked')}
            </dt>
            <dd>
              {t('Mã', 'Code')}: {result.code}
            </dd>
            <dd>
              {t('Học viên', 'Student')}: {result.studentName}
            </dd>
            <dd>
              {t('Khóa học', 'Course')}: {result.courseName}
            </dd>
            <dd>
              {t('Ngày cấp', 'Issued')}: {day(result.issuedAt)}
            </dd>
            {result.revokedAt && (
              <dd>
                {t('Ngày thu hồi', 'Revoked')}: {day(result.revokedAt)}
              </dd>
            )}
          </dl>
        </div>
      )}
    </div>
  );
}
