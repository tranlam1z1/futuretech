export type QuestionKind = 'SINGLE' | 'TRUE_FALSE' | 'FILL_BLANK' | 'ORDERING' | 'ESSAY' | 'CODE';

/** Written answers have no key: the teacher marks them. Code is read, never executed. */
export const isHandMarked = (kind: QuestionKind): boolean => kind === 'ESSAY' || kind === 'CODE';

/** A question as copied into an assignment. */
export interface QuestionCopy {
  id: string;
  kind: QuestionKind;
  prompt: string;
  options: string[];
  answer: unknown;
  points: number;
}

export interface RubricCriterion {
  name: string;
  max: number;
}

/** Sample rubric (GAP-08): used when a project is published without one. */
export const SAMPLE_RUBRIC: readonly RubricCriterion[] = [
  { name: 'Hoàn thành yêu cầu', max: 4 },
  { name: 'Sáng tạo', max: 2 },
  { name: 'Trình bày, giải thích', max: 2 },
  { name: 'Tư duy logic', max: 2 },
];

export const LATE_GRACE_MS = 30_000;

/** Same answer whatever the case, spacing or accents composition the child typed. */
export const normalizeAnswer = (value: string): string =>
  value.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');

/** Why a question's answer key does not fit its kind, or `null`. */
export function questionProblem(
  kind: QuestionKind,
  options: readonly string[],
  answer: unknown,
): string | null {
  switch (kind) {
    case 'SINGLE':
      if (options.length < 2 || options.length > 8) return 'Cần từ 2 đến 8 lựa chọn';
      if (new Set(options.map(normalizeAnswer)).size !== options.length) {
        return 'Các lựa chọn không được trùng nhau';
      }
      return Number.isInteger(answer) &&
        (answer as number) >= 0 &&
        (answer as number) < options.length
        ? null
        : 'Chọn đáp án đúng trong các lựa chọn';
    case 'TRUE_FALSE':
      return typeof answer === 'boolean' ? null : 'Chọn đúng hoặc sai';
    case 'FILL_BLANK':
      return Array.isArray(answer) &&
        answer.length >= 1 &&
        answer.length <= 10 &&
        answer.every((a) => typeof a === 'string' && normalizeAnswer(a).length > 0)
        ? null
        : 'Nhập ít nhất một đáp án chấp nhận';
    // The options are stored in the right order; they are the key.
    case 'ORDERING':
      if (options.length < 2 || options.length > 8) return 'Cần từ 2 đến 8 bước';
      if (new Set(options.map(normalizeAnswer)).size !== options.length) {
        return 'Các bước không được trùng nhau';
      }
      return answer == null ? null : 'Câu sắp xếp lấy đáp án từ thứ tự các bước';
    case 'ESSAY':
    case 'CODE':
      return options.length === 0 && answer == null ? null : 'Câu tự luận không có đáp án';
  }
}

/** Points earned by a closed question; written answers are marked by hand (`null`). */
export function markQuestion(question: QuestionCopy, given: unknown): number | null {
  if (isHandMarked(question.kind)) return null;
  let correct = false;
  if (question.kind === 'SINGLE') correct = given === question.answer;
  else if (question.kind === 'TRUE_FALSE') correct = given === question.answer;
  else if (question.kind === 'ORDERING') {
    correct =
      Array.isArray(given) &&
      given.length === question.options.length &&
      question.options.every((option, at) => given[at] === option);
  } else if (typeof given === 'string') {
    correct = (question.answer as string[]).some(
      (a) => normalizeAnswer(a) === normalizeAnswer(given),
    );
  }
  return correct ? question.points : 0;
}

export function markQuiz(questions: readonly QuestionCopy[], answers: Record<string, unknown>) {
  let auto = 0;
  for (const question of questions) auto += markQuestion(question, answers[question.id]) ?? 0;
  return { auto, needsHand: questions.some((q) => isHandMarked(q.kind)) };
}

export const quizMax = (questions: readonly QuestionCopy[]): number =>
  questions.reduce((sum, q) => sum + q.points, 0);

/** The teacher's points per essay or per rubric criterion, each inside its own limit. */
export function manualProblem(
  limits: Readonly<Record<string, number>>,
  given: Readonly<Record<string, number>>,
): string | null {
  for (const [key, value] of Object.entries(given)) {
    if (!(key in limits)) return 'Có mục chấm không thuộc bài này';
    if (!Number.isInteger(value) || value < 0 || value > limits[key]!) {
      return 'Điểm phải là số nguyên từ 0 đến mức tối đa của mục';
    }
  }
  const missing = Object.keys(limits).filter((key) => !(key in given));
  return missing.length > 0 ? 'Chưa chấm đủ các mục' : null;
}

export function isLate(input: {
  now: Date;
  dueAt: Date | null;
  startedAt: Date;
  timeLimitMin: number | null;
}): boolean {
  if (input.dueAt && input.now > input.dueAt) return true;
  if (input.timeLimitMin === null) return false;
  return (
    input.now.getTime() - input.startedAt.getTime() > input.timeLimitMin * 60_000 + LATE_GRACE_MS
  );
}

export interface CertificateRule {
  minAttendance: number;
  minAverage: number;
}

export const DEFAULT_CERTIFICATE_RULE: CertificateRule = { minAttendance: 80, minAverage: 50 };

/** Whole percent, rounded down so 79.9 % never passes an 80 % rule. */
export const percent = (part: number, whole: number): number =>
  whole <= 0 ? 0 : Math.floor((part * 100) / whole);

/** Course mark: 30 % attendance, 70 % assignments (D-weights). Without any mark, attendance alone. */
export const finalScore = (stats: {
  attendanceRate: number;
  averageScore: number;
  graded: number;
}): number =>
  stats.graded === 0
    ? stats.attendanceRate
    : Math.floor((stats.attendanceRate * 30 + stats.averageScore * 70) / 100);

export function certificateProblems(
  stats: { attendanceRate: number; averageScore: number; graded: number },
  rule: CertificateRule,
): string[] {
  const problems: string[] = [];
  if (stats.attendanceRate < rule.minAttendance) {
    problems.push(`Chuyên cần ${stats.attendanceRate}% thấp hơn mức ${rule.minAttendance}%`);
  }
  if (stats.graded === 0) problems.push('Chưa có điểm nào được công bố');
  else if (stats.averageScore < rule.minAverage) {
    problems.push(`Điểm trung bình ${stats.averageScore}% thấp hơn mức ${rule.minAverage}%`);
  }
  return problems;
}
