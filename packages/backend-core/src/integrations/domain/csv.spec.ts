import { describe, expect, it } from 'vitest';
import { parseCsv, safeCell, toCsv } from './csv.js';
import { checkHeader, parseBirthDate, parseStudentRow, STUDENT_COLUMNS } from './student-rows.js';

const today = new Date('2026-12-16T00:00:00Z');
const header = [...STUDENT_COLUMNS];

describe('parseCsv', () => {
  it('reads quotes, doubled quotes and line breaks inside a cell', () => {
    expect(parseCsv('a,b\r\n"x, y","he said ""hi""\nbye"\r\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'he said "hi"\nbye'],
    ]);
  });
  it('uses ; when the header does, strips BOM and skips blank lines', () => {
    expect(parseCsv(`${String.fromCharCode(0xfeff)}a;b\n\n1;2\n`)).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });
  it('keeps an empty last cell', () => {
    expect(parseCsv('a,b\n1,')).toEqual([
      ['a', 'b'],
      ['1', ''],
    ]);
  });
});

describe('export safety', () => {
  it('prefixes formulas but not phone numbers', () => {
    expect(safeCell('=1+1')).toBe("'=1+1");
    expect(safeCell('@x')).toBe("'@x");
    expect(safeCell('-cmd')).toBe("'-cmd");
    expect(safeCell('+84901234567')).toBe('+84901234567');
  });
  it('round-trips through parseCsv', () => {
    const text = toCsv([
      ['a', 'b,c'],
      ['"q"', 'x'],
    ]);
    expect(parseCsv(text)).toEqual([
      ['a', 'b,c'],
      ['"q"', 'x'],
    ]);
  });
});

describe('student rows', () => {
  const cells = (o: Partial<Record<(typeof STUDENT_COLUMNS)[number], string>>) =>
    header.map((c) => o[c] ?? '');
  const ok = { ma_ngoai: 'P1', ho_ten: 'An', ngay_sinh: '15/03/2015' } as const;

  it('parses both date formats and rejects impossible or future days', () => {
    expect(parseBirthDate('2015-03-15', today)).toBe('2015-03-15');
    expect(parseBirthDate('5/3/2015', today)).toBe('2015-03-05');
    expect(parseBirthDate('31/02/2015', today)).toBeNull();
    expect(parseBirthDate('2027-01-01', today)).toBeNull();
    expect(parseBirthDate('abc', today)).toBeNull();
  });
  it('names missing columns', () => {
    expect(checkHeader(['ho_ten'])).toContain('ma_ngoai');
    expect(checkHeader(header)).toBeNull();
  });
  it('accepts a student without guardian', () => {
    const r = parseStudentRow(header, cells(ok), 2, today);
    expect(r).toMatchObject({ ok: true, row: { birthDate: '2015-03-15', guardian: null } });
  });
  it('normalises the guardian phone and relationship', () => {
    const r = parseStudentRow(
      header,
      cells({ ...ok, ten_phu_huynh: 'Bình', sdt_phu_huynh: '090 123 4567', quan_he: 'Mẹ' }),
      3,
      today,
    );
    expect(r).toMatchObject({
      ok: true,
      row: { guardian: { phone: '+84901234567', relationship: 'MOTHER' } },
    });
  });
  it.each([
    [{ ho_ten: 'An', ngay_sinh: '2015-01-01' }, 'ma_ngoai'],
    [{ ma_ngoai: 'x', ngay_sinh: '2015-01-01' }, 'Họ tên'],
    [{ ...ok, ngay_sinh: 'x' }, 'Ngày sinh'],
    [{ ...ok, ten_phu_huynh: 'B' }, 'cả tên và số'],
    [{ ...ok, ten_phu_huynh: 'B', sdt_phu_huynh: '123' }, 'Số điện thoại'],
    [{ ...ok, ten_phu_huynh: 'B', sdt_phu_huynh: '0901234567', quan_he: 'ông' }, 'quan_he'],
  ])('rejects %j', (input, message) => {
    const r = parseStudentRow(header, cells(input), 4, today);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain(message);
  });
});
