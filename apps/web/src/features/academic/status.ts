export const SESSION_STATUS = {
  PLANNED: 'Dự kiến',
  CONFIRMED: 'Đã xác nhận',
  TEACHING: 'Đang dạy',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
} as const;

export const ENROLLMENT_STATUS = {
  PENDING: 'Chờ',
  ACTIVE: 'Đang học',
  HOLD: 'Bảo lưu',
  TRANSFERRED: 'Đã chuyển lớp',
  COMPLETED: 'Hoàn thành',
  DROPPED: 'Đã nghỉ',
} as const;

export const ATTENDANCE = {
  PRESENT: 'Có mặt',
  LATE: 'Đi muộn',
  ABSENT_EXCUSED: 'Vắng có phép',
  ABSENT_UNEXCUSED: 'Vắng không phép',
  EXPECTED: 'Chờ học bù',
} as const;

/** What a refused schedule change means for the person making it. */
export function conflictText(details: unknown[]): string {
  const kind = (details[0] as { kind?: string } | undefined)?.kind;
  if (kind === 'ROOM') return 'Trùng lịch: phòng đã có lớp khác vào giờ này.';
  if (kind === 'TEACHER') return 'Trùng lịch: giáo viên đã có lớp khác vào giờ này.';
  return 'Trùng lịch phòng hoặc giáo viên.';
}
