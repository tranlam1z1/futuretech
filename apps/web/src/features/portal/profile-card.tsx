import type { ChildView } from '@futuretech/contracts';
import { Card } from '@futuretech/ui';
import { formatDay } from '../../lib/format';

export function ProfileCard({ child }: { child: ChildView }) {
  const rows = [
    ['Mã học viên', child.code],
    ['Ngày sinh', formatDay(child.birthDate)],
    ['Trường', child.school ?? '—'],
    ['Lớp', child.grade ?? '—'],
    ['Cơ sở', child.branchName],
  ];
  return (
    <Card>
      <h2 className="mb-3 text-lg font-semibold">{child.name}</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
