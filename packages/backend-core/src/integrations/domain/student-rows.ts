import { normalizeIdentifier } from '../../identity/domain/identifier.js';
import type { Cells } from './csv.js';

export const STUDENT_COLUMNS = [
  'ma_ngoai',
  'ho_ten',
  'ngay_sinh',
  'truong',
  'khoi_lop',
  'ten_phu_huynh',
  'sdt_phu_huynh',
  'email_phu_huynh',
  'quan_he',
] as const;

export type Relationship = 'FATHER' | 'MOTHER' | 'OTHER';

export interface StudentRow {
  line: number;
  externalId: string;
  name: string;
  birthDate: string;
  school: string | null;
  grade: string | null;
  guardian: {
    name: string;
    phone: string;
    email: string | null;
    relationship: Relationship;
  } | null;
}

export type Parsed =
  { ok: true; row: StudentRow } | { ok: false; line: number; externalId: string; message: string };

const RELATIONSHIPS: Record<string, Relationship> = {
  cha: 'FATHER',
  bo: 'FATHER',
  bố: 'FATHER',
  father: 'FATHER',
  me: 'MOTHER',
  mẹ: 'MOTHER',
  mother: 'MOTHER',
  khac: 'OTHER',
  khác: 'OTHER',
  other: 'OTHER',
};

/** `YYYY-MM-DD` or `DD/MM/YYYY`, a real calendar day, not in the future. */
export function parseBirthDate(raw: string, today: Date): string | null {
  const text = raw.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const vn = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  const [y, m, d] = iso ? [iso[1], iso[2], iso[3]] : vn ? [vn[3], vn[2], vn[1]] : [];
  if (!y || !m || !d) return null;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  const same =
    date.getUTCFullYear() === Number(y) &&
    date.getUTCMonth() === Number(m) - 1 &&
    date.getUTCDate() === Number(d);
  if (!same || date > today || Number(y) < 1990) return null;
  return date.toISOString().slice(0, 10);
}

export function checkHeader(header: Cells): string | null {
  const names = header.map((h) => h.trim().toLowerCase());
  const missing = STUDENT_COLUMNS.filter((c) => !names.includes(c));
  return missing.length ? `Thiếu cột: ${missing.join(', ')}` : null;
}

/** Turns one line of the file into a row, or says what is wrong with it. */
export function parseStudentRow(header: Cells, cells: Cells, line: number, today: Date): Parsed {
  const names = header.map((h) => h.trim().toLowerCase());
  const get = (column: (typeof STUDENT_COLUMNS)[number]) =>
    (cells[names.indexOf(column)] ?? '').trim();
  const externalId = get('ma_ngoai');
  const fail = (message: string): Parsed => ({ ok: false, line, externalId, message });

  if (!externalId) return fail('Thiếu ma_ngoai');
  if (externalId.length > 100) return fail('ma_ngoai quá dài (tối đa 100 ký tự)');
  const name = get('ho_ten');
  if (!name || name.length > 200) return fail('Họ tên trống hoặc quá dài');
  const birthDate = parseBirthDate(get('ngay_sinh'), today);
  if (!birthDate) return fail('Ngày sinh không hợp lệ (dùng YYYY-MM-DD hoặc DD/MM/YYYY)');
  const school = get('truong');
  const grade = get('khoi_lop');
  if (school.length > 200 || grade.length > 50) return fail('Trường hoặc khối lớp quá dài');

  const guardianName = get('ten_phu_huynh');
  const phoneRaw = get('sdt_phu_huynh');
  const emailRaw = get('email_phu_huynh');
  const relation = get('quan_he').toLowerCase();
  let guardian: StudentRow['guardian'] = null;
  if (guardianName || phoneRaw || emailRaw) {
    if (!guardianName || !phoneRaw) return fail('Phụ huynh cần cả tên và số điện thoại');
    const phone = normalizeIdentifier(phoneRaw);
    if (!phone || !('phone' in phone)) return fail('Số điện thoại phụ huynh không hợp lệ');
    const email = emailRaw ? normalizeIdentifier(emailRaw) : null;
    if (emailRaw && (!email || !('email' in email))) return fail('Email phụ huynh không hợp lệ');
    if (relation && !RELATIONSHIPS[relation]) return fail('quan_he phải là cha, me hoặc khac');
    guardian = {
      name: guardianName.slice(0, 200),
      phone: phone.phone,
      email: email && 'email' in email ? email.email : null,
      relationship: RELATIONSHIPS[relation] ?? 'OTHER',
    };
  }
  return {
    ok: true,
    row: {
      line,
      externalId,
      name,
      birthDate,
      school: school || null,
      grade: grade || null,
      guardian,
    },
  };
}
