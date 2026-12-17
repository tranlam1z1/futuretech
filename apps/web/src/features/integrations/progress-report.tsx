'use client';

import { classProgressListSchema, studentProgressListSchema } from '@futuretech/contracts';
import { Card, EmptyState, ErrorState, Field, LoadingState, Select, Table } from '@futuretech/ui';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { apiGet } from '../../lib/api-client';

const pct = (value: number | null) => (value === null ? '—' : `${value}%`);

/** Learning progress of the classes the account may see. No data shows as "—", not 0. */
export function ProgressReport() {
  const [course, setCourse] = useState('');
  const list = useQuery({
    queryKey: ['progress'],
    queryFn: () => apiGet('/reports/progress', classProgressListSchema),
  });
  if (list.isPending) return <LoadingState />;
  if (list.isError) {
    return <ErrorState description={list.error.message} onRetry={() => void list.refetch()} />;
  }
  if (list.data.items.length === 0) {
    return <EmptyState title="Chưa có lớp nào" description="Không có lớp trong phạm vi của bạn." />;
  }
  const courses = [...new Set(list.data.items.map((c) => c.courseName))].sort();
  const items = list.data.items.filter((c) => !course || c.courseName === course);
  return (
    <Card>
      <div className="mb-3 max-w-sm">
        <Field label="Khóa học">
          <Select value={course} onChange={(e) => setCourse(e.target.value)}>
            <option value="">Tất cả khóa</option>
            {courses.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Select>
        </Field>
      </div>
      <p className="mb-2 text-sm text-muted-foreground">
        Chuyên cần tính trên các buổi đã điểm danh. Hoàn thành bài là số bài đã nộp trên số bài đã
        giao. Điểm trung bình chỉ tính bài đã công bố. Thời gian học là tổng thời lượng theo lịch
        của các buổi có mặt.
      </p>
      <Table
        label="Tiến độ theo lớp"
        headers={[
          'Lớp',
          'Khóa',
          'Học viên',
          'Buổi đã học',
          'Chuyên cần',
          'Hoàn thành bài',
          'Điểm TB',
          'Giờ học',
        ]}
      >
        {items.map((c) => (
          <tr key={c.classId}>
            <td>
              <Link href={`/staff/reports/${c.classId}`} className="text-primary underline">
                {c.className}
              </Link>
            </td>
            <td>{c.courseName}</td>
            <td>{c.students}</td>
            <td>{c.sessionsHeld}</td>
            <td>{pct(c.attendanceRate)}</td>
            <td>{pct(c.completionRate)}</td>
            <td>{pct(c.averageScore)}</td>
            <td>{c.learnedHours}</td>
          </tr>
        ))}
      </Table>
    </Card>
  );
}

export function ClassProgress({ classId }: { classId: string }) {
  const detail = useQuery({
    queryKey: ['progress', classId],
    queryFn: () => apiGet(`/classes/${classId}/progress`, studentProgressListSchema),
  });
  if (detail.isPending) return <LoadingState />;
  if (detail.isError) {
    return <ErrorState description={detail.error.message} onRetry={() => void detail.refetch()} />;
  }
  const { className, sessionsHeld, assignments, students } = detail.data;
  return (
    <Card>
      <h2 className="mb-1 text-lg font-medium">{className}</h2>
      <p className="mb-2 text-sm text-muted-foreground">
        {sessionsHeld} buổi đã học · {assignments} bài đã giao
      </p>
      {students.length === 0 ? (
        <EmptyState title="Lớp chưa có học viên" description="Ghi danh học viên để xem tiến độ." />
      ) : (
        <Table
          label="Tiến độ theo học viên"
          headers={['Học viên', 'Chuyên cần', 'Bài đã nộp', 'Hoàn thành bài', 'Điểm TB', 'Giờ học']}
        >
          {students.map((s) => (
            <tr key={s.studentId}>
              <td>{s.name}</td>
              <td>{pct(s.attendanceRate)}</td>
              <td>
                {s.completed}/{assignments}
              </td>
              <td>{pct(s.completionRate)}</td>
              <td>{pct(s.averageScore)}</td>
              <td>{s.learnedHours}</td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}
