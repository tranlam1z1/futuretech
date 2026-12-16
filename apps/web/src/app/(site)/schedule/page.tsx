import type { Metadata } from 'next';
import { Card } from '@futuretech/ui';
import { getSchedule } from '../../../lib/public-api';

export const metadata: Metadata = { title: 'Lịch khai giảng' };

export default async function Page() {
  const schedule = await getSchedule();
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Lịch khai giảng</h1>
      {!schedule || schedule.items.length === 0 ? (
        <p className="text-muted-foreground">
          Chưa có lớp nào khai giảng trong 90 ngày tới. Hãy để lại thông tin để được báo khi có lớp
          mới.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {schedule.items.map((c) => (
            <Card key={`${c.className}-${c.startDate}-${c.branchName}`}>
              <h2 className="font-semibold">{c.className}</h2>
              <p className="text-sm">{c.courseName}</p>
              <p className="text-sm text-muted-foreground">
                {c.branchName}
                {c.branchAddress ? ` · ${c.branchAddress}` : ''}
              </p>
              <p className="mt-1 text-sm">
                Khai giảng {c.startDate.split('-').reverse().join('/')} ·{' '}
                {c.hasSeats ? 'Còn chỗ' : 'Hết chỗ, nhận danh sách chờ'}
              </p>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
