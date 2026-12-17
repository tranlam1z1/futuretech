import type { BlockKind } from '@futuretech/contracts';

export const BLOCK_LABELS: Record<BlockKind, string> = {
  BANNER: 'Banner trang chủ',
  ANNOUNCEMENT: 'Thông báo khuyến mại',
  GALLERY: 'Hình ảnh hoạt động',
  TESTIMONIAL: 'Cảm nhận phụ huynh, học viên',
  STUDENT_WORK: 'Sản phẩm học viên',
  EVENT: 'Cuộc thi và sự kiện',
  JOB: 'Tuyển dụng',
  PARTNER: 'Đối tác',
  PRODUCT: 'Bộ kit, sách, quà tặng',
  TEACHER: 'Đội ngũ giáo viên',
  FAQ: 'Câu hỏi thường gặp',
  POPUP: 'Popup theo trang',
};

export const BLOCK_LABELS_EN: Record<BlockKind, string> = {
  BANNER: 'Home banner',
  ANNOUNCEMENT: 'Announcements',
  GALLERY: 'Activity gallery',
  TESTIMONIAL: 'What parents and students say',
  STUDENT_WORK: 'Student work',
  EVENT: 'Competitions and events',
  JOB: 'Careers',
  PARTNER: 'Partners',
  PRODUCT: 'Kits, books and gifts',
  TEACHER: 'Our teachers',
  FAQ: 'Frequently asked questions',
  POPUP: 'Page popup',
};

/** Public pages: `/c/<section>`. Banners and announcements are shown in place instead. */
export const SECTIONS: Record<string, BlockKind> = {
  gallery: 'GALLERY',
  testimonials: 'TESTIMONIAL',
  'student-work': 'STUDENT_WORK',
  events: 'EVENT',
  careers: 'JOB',
  partners: 'PARTNER',
  shop: 'PRODUCT',
  teachers: 'TEACHER',
  faq: 'FAQ',
};
