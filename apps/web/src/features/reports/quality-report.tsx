'use client';

import { qualityReportSchema } from '@futuretech/contracts';
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '../../lib/api-client';
import { cardClass, Loaded } from '../operations/common';

const percent = (value: number | null) => (value === null ? 'N/A' : `${value}%`);

export function QualityReport() {
  const report = useQuery({
    queryKey: ['quality-report'],
    queryFn: () => apiGet('/quality-report', qualityReportSchema),
  });
  return (
    <section className="mt-8 space-y-3" aria-label="Nguy cơ bỏ học và chất lượng giảng dạy">
      <h2 className="text-lg font-semibold">Nguy cơ bỏ học và chất lượng giảng dạy</h2>
      <Loaded query={report}>
        {({ days, atRisk, teachers, lowScores, inactive }) => (
          <div className="grid gap-4 md:grid-cols-2">
            <div className={cardClass}>
              <h3 className="font-semibold">Vắng từ 2 buổi trong {days} ngày</h3>
              {atRisk.length === 0 && <p>Không có.</p>}
              {atRisk.map((s, index) => (
                <p key={index}>
                  {s.name}: vắng {s.absences} ({s.classes.join(', ')})
                </p>
              ))}
            </div>
            <div className={cardClass}>
              <h3 className="font-semibold">Điểm thấp, bỏ bài ({days} ngày)</h3>
              {lowScores.length === 0 && inactive.length === 0 && <p>Không có.</p>}
              {lowScores.map((s, index) => (
                <p key={`score-${index}`}>
                  {s.name}: điểm trung bình {s.average}%
                </p>
              ))}
              {inactive.map((s, index) => (
                <p key={`missed-${index}`}>
                  {s.name}: chưa nộp {s.missed} bài
                </p>
              ))}
            </div>
            <div className={cardClass}>
              <h3 className="font-semibold">Giáo viên ({days} ngày)</h3>
              {teachers.length === 0 && <p>Chưa có buổi học.</p>}
              {teachers.map((t, index) => (
                <p key={index}>
                  {t.name}: {t.sessions} buổi, hoàn thành {percent(t.completedRate)}, chuyên cần{' '}
                  {percent(t.attendanceRate)}
                  {t.satisfaction !== null &&
                    `, hài lòng ${t.satisfaction}/5 (${t.surveys} đánh giá)`}
                </p>
              ))}
            </div>
          </div>
        )}
      </Loaded>
    </section>
  );
}
