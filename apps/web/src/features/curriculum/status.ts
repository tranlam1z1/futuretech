import type { LessonStatusName } from '@futuretech/contracts';

export const STATUS_LABELS: Record<LessonStatusName, string> = {
  DRAFT: 'Bản nháp',
  IN_REVIEW: 'Chờ duyệt',
  PUBLISHED: 'Đang công bố',
  ARCHIVED: 'Lưu trữ',
};
