import type { Metadata } from 'next';
import { LeadForm } from '../../../features/site/lead-form';
import { getT } from '../../../lib/locale';
import { getBranches, getCompetitions, siteUrl } from '../../../lib/public-api';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t('Cuộc thi', 'Competitions'),
    alternates: { canonical: `${siteUrl()}/competitions` },
  };
}

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

export default async function Page() {
  const t = await getT();
  const [competitions, branches] = await Promise.all([getCompetitions(), getBranches()]);
  const items = competitions?.items ?? [];
  // The sign-up lands with the branch's consultants; the programme field names the competition.
  const open = items
    .filter((c) => new Date(c.endsAt) > new Date())
    .map((c) => `Cuộc thi: ${c.title}`.slice(0, 150));
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{t('Cuộc thi', 'Competitions')}</h1>
      {items.length === 0 && (
        <p className="text-muted-foreground">
          {t('Chưa có cuộc thi nào.', 'There are no competitions yet.')}
        </p>
      )}
      {items.map((c) => (
        <article key={c.id} className="space-y-2 rounded-lg border border-border bg-surface p-4">
          <h2 className="text-xl font-semibold">{c.title}</h2>
          <p className="text-sm text-muted-foreground">
            {day(c.startsAt)} – {day(c.endsAt)} · {t('Vòng', 'Round')} {c.round}
          </p>
          <p className="whitespace-pre-line">{c.description}</p>
          {c.results.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="text-left font-semibold">{t('Kết quả', 'Results')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('Hạng', 'Place')}</th>
                    <th scope="col">{t('Thí sinh', 'Contestant')}</th>
                    <th scope="col">{t('Vòng', 'Round')}</th>
                    <th scope="col">{t('Điểm', 'Score')}</th>
                  </tr>
                </thead>
                <tbody>
                  {c.results.map((row, index) => (
                    <tr key={index}>
                      <td>{row.rank}</td>
                      <td>{row.name}</td>
                      <td>{row.round}</td>
                      <td>{row.score ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      ))}
      {open.length > 0 && branches && branches.items.length > 0 && (
        <section aria-labelledby="register">
          <h2 id="register" className="mb-3 text-xl font-semibold">
            {t('Đăng ký dự thi', 'Register to take part')}
          </h2>
          <LeadForm branches={branches.items} programs={open} defaultProgram={open[0]} />
        </section>
      )}
    </div>
  );
}
