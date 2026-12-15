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

export const LOST_REASONS = [
  'PRICE',
  'SCHEDULE',
  'DISTANCE',
  'NO_NEED',
  'CHOSE_OTHER',
  'NO_ANSWER',
  'OTHER',
] as const;
export type LostReason = (typeof LOST_REASONS)[number];

/** Steps that only a trial or enrolment action may reach; dragging a card cannot. */
const OWN_ACTION: Partial<Record<Stage, string>> = {
  TRIAL_BOOKED: 'Đặt lịch học thử để chuyển sang bước này',
  TRIALED: 'Ghi nhận kết quả học thử để chuyển sang bước này',
  ENROLLED: 'Dùng "Nhập học" để tạo hồ sơ học viên',
};

const NEXT: Record<Stage, readonly Stage[]> = {
  NEW: ['CONTACTED', 'LOST'],
  CONTACTED: ['REGISTERED', 'LOST'],
  TRIAL_BOOKED: ['CONTACTED', 'LOST'],
  TRIALED: ['REGISTERED', 'LOST'],
  REGISTERED: ['ENROLLED', 'LOST'],
  ENROLLED: [],
  LOST: ['CONTACTED'],
};

/** Why a card may not go from one step to another, or `null` when it may (manual moves). */
export function moveProblem(from: Stage, to: Stage): string | null {
  if (from === to) return 'Lead đã ở bước này';
  const own = OWN_ACTION[to];
  if (own && (to !== 'ENROLLED' || from === 'REGISTERED')) return own;
  if (to === 'TRIAL_BOOKED' || to === 'TRIALED') return own ?? null;
  if (!NEXT[from].includes(to)) return 'Không thể chuyển lead sang bước này';
  return null;
}

/** Moves made by actions of their own (trial, enrolment) follow this graph instead. */
export function actionMoveProblem(from: Stage, to: Stage): string | null {
  const ok: Partial<Record<Stage, readonly Stage[]>> = {
    TRIAL_BOOKED: ['NEW', 'CONTACTED', 'TRIALED', 'TRIAL_BOOKED'],
    TRIALED: ['TRIAL_BOOKED'],
    ENROLLED: ['REGISTERED'],
  };
  return ok[to]?.includes(from) ? null : 'Bước hiện tại không cho phép thao tác này';
}
