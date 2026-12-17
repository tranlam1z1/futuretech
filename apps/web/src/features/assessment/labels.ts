import type { Assignment, Question } from '@futuretech/contracts';

export const QUESTION_KIND: Record<Question['kind'], string> = {
  SINGLE: 'Trắc nghiệm',
  TRUE_FALSE: 'Đúng/sai',
  FILL_BLANK: 'Điền khuyết',
  ORDERING: 'Kéo thả sắp xếp',
  ESSAY: 'Tự luận',
  CODE: 'Viết mã (giáo viên chấm)',
};
export const ASSIGNMENT_KIND: Record<Assignment['kind'], string> = {
  QUIZ: 'Trắc nghiệm',
  PROJECT: 'Dự án',
};
export const ASSIGNMENT_STATUS: Record<Assignment['status'], string> = {
  DRAFT: 'Nháp',
  PUBLISHED: 'Đang mở',
  CLOSED: 'Đã đóng',
};
export const SUBMISSION_STATUS = {
  IN_PROGRESS: 'Đang làm',
  SUBMITTED: 'Chờ chấm',
  GRADED: 'Đã chấm',
} as const;

export const dateTime = (iso: string): string =>
  new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(iso));

/** The browser's datetime-local value is Vietnam wall time; the API wants an instant. */
export const instantFromLocal = (value: string): string | null =>
  value ? new Date(`${value}:00+07:00`).toISOString() : null;
export const localFromInstant = (iso: string | null): string =>
  iso ? new Date(new Date(iso).getTime() + 7 * 3_600_000).toISOString().slice(0, 16) : '';

export const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };
