const money = new Intl.NumberFormat('vi-VN');
/** Whole dong with the thousands separator of Vietnamese locales. */
export const vnd = (amount: number) => `${money.format(amount)} ₫`;

export const STATUS_LABELS = {
  DRAFT: 'Nháp',
  CONFIRMED: 'Đã xác nhận',
  CANCELLED: 'Đã hủy',
} as const;
export const RECEIVABLE_LABELS = {
  OPEN: 'Chưa đến hạn',
  PARTIAL: 'Thu một phần',
  PAID: 'Đã thu đủ',
  OVERDUE: 'Quá hạn',
} as const;
export const METHOD_LABELS = { CASH: 'Tiền mặt', TRANSFER: 'Chuyển khoản', OTHER: 'Khác' } as const;
