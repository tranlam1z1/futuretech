'use client';

import { useT } from '../features/site/locale';
import type { PublicPage } from '@futuretech/contracts';
import { Card } from '@futuretech/ui';
import Link from 'next/link';

export function CourseCard({ page }: { page: Omit<PublicPage, 'body'> }) {
  const t = useT();
  return (
    <Card>
      <h2 className="text-lg font-semibold">
        <Link href={`/programs/${page.slug}`} className="text-primary underline">
          {page.title}
        </Link>
      </h2>
      {page.course && (
        <p className="text-sm text-muted-foreground">
          {page.course.programName} · {t('Cấp', 'Level')} {page.course.level} · {page.course.ageMin}
          –{page.course.ageMax} {t('tuổi', 'years')}
        </p>
      )}
      {page.summary && <p className="mt-2 text-sm">{page.summary}</p>}
    </Card>
  );
}
