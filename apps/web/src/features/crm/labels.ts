export const STAGES = [
  'NEW',
  'CONTACTED',
  'TRIAL_BOOKED',
  'TRIALED',
  'REGISTERED',
  'ENROLLED',
  'LOST',
] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABELS: Record<Stage, string> = {
  NEW: 'Lead mới',
  CONTACTED: 'Đã liên hệ',
  TRIAL_BOOKED: 'Hẹn học thử',
  TRIALED: 'Đã học thử',
  REGISTERED: 'Chốt đăng ký',
  ENROLLED: 'Nhập học',
  LOST: 'Mất',
};

/** Steps a person may pick by hand. Trial steps and enrolment have their own buttons. */
export const MANUAL_NEXT: Record<Stage, Stage[]> = {
  NEW: ['CONTACTED', 'LOST'],
  CONTACTED: ['REGISTERED', 'LOST'],
  TRIAL_BOOKED: ['CONTACTED', 'LOST'],
  TRIALED: ['REGISTERED', 'LOST'],
  REGISTERED: ['LOST'],
  ENROLLED: [],
  LOST: ['CONTACTED'],
};

export const SOURCE_LABELS: Record<string, string> = {
  WEBSITE: 'Website',
  MANUAL: 'Nhập tay',
  IMPORT: 'Nhập tệp',
  HOTLINE: 'Hotline',
  FACEBOOK: 'Facebook',
  ZALO: 'Zalo',
  TIKTOK: 'TikTok',
  REFERRAL: 'Giới thiệu',
  OTHER: 'Khác',
};
/** Sources a person may record by hand. Website and file import are set by the system. */
export const MANUAL_SOURCES = [
  'MANUAL',
  'HOTLINE',
  'FACEBOOK',
  'ZALO',
  'TIKTOK',
  'REFERRAL',
  'OTHER',
];

export const LOST_LABELS: Record<string, string> = {
  PRICE: 'Học phí',
  SCHEDULE: 'Lịch học không phù hợp',
  DISTANCE: 'Xa nhà',
  NO_NEED: 'Chưa có nhu cầu',
  CHOSE_OTHER: 'Chọn nơi khác',
  NO_ANSWER: 'Không liên lạc được',
  OTHER: 'Lý do khác',
};

export const EVENT_LABELS: Record<string, string> = {
  CREATED: 'Tạo lead',
  NOTE: 'Ghi chú',
  CALL: 'Cuộc gọi',
  MESSAGE: 'Tin nhắn',
  EMAIL: 'Email',
  STAGE: 'Đổi bước',
  ASSIGNED: 'Giao người phụ trách',
  MERGED: 'Gộp hồ sơ',
  RESUBMITTED: 'Gửi lại biểu mẫu',
  TRIAL: 'Học thử',
  TASK: 'Việc cần làm',
  ENROLLED: 'Nhập học',
  TAGS: 'Gắn thẻ',
};

export const TRIAL_LABELS: Record<string, string> = {
  SCHEDULED: 'Đã hẹn',
  ATTENDED: 'Đã đến học',
  NO_SHOW: 'Vắng mặt',
  CANCELLED: 'Đã hủy',
};
