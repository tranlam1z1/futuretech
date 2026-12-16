import type { PublicPage } from '@futuretech/contracts';
import { Card } from '@futuretech/ui';
import Link from 'next/link';

export function CourseCard({ page }: { page: Omit<PublicPage, 'body'> }) {
  return (
    <Card>
      <h2 className="text-lg font-semibold">
        <Link href={`/programs/${page.slug}`} className="text-primary underline">
          {page.title}
        </Link>
      </h2>
      {page.course && (
        <p className="text-sm text-muted-foreground">
          {page.course.programName} · Cấp {page.course.level} · {page.course.ageMin}–
          {page.course.ageMax} tuổi
        </p>
      )}
      {page.summary && <p className="mt-2 text-sm">{page.summary}</p>}
    </Card>
  );
}
