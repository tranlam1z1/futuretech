import type { CourseView } from '@futuretech/contracts';
import type { FieldSpec } from './form-dialog';

export function courseFields(course: CourseView | undefined, others: CourseView[]): FieldSpec[] {
  return [
    { name: 'name', label: 'Tên khóa', value: course?.name },
    { name: 'level', label: 'Cấp độ', type: 'number', value: course?.level ?? 1 },
    { name: 'ageMin', label: 'Tuổi từ', type: 'number', value: course?.ageMin ?? 6 },
    { name: 'ageMax', label: 'Tuổi đến', type: 'number', value: course?.ageMax ?? 9 },
    {
      name: 'prerequisiteId',
      label: 'Khóa tiên quyết',
      value: course?.prerequisiteId ?? '',
      options: [
        { value: '', label: 'Không có' },
        ...others
          .filter((other) => other.id !== course?.id)
          .map((other) => ({ value: other.id, label: `${other.code} · ${other.name}` })),
      ],
    },
  ];
}

export const courseBody = (values: Record<string, string>) => ({
  name: values.name,
  level: Number(values.level),
  ageMin: Number(values.ageMin),
  ageMax: Number(values.ageMax),
  prerequisiteId: values.prerequisiteId || null,
});
