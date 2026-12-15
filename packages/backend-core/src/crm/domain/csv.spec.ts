import { expect, test } from 'vitest';
import { MAX_IMPORT_ROWS, parseLeadCsv } from './csv.js';

const header = 'parentName,phone,email,childName,childBirthDate,program,note';

test('reads rows, quoted commas and doubled quotes, with CRLF', () => {
  const result = parseLeadCsv(
    `${header}\r\nNguyễn A,0912345678,a@example.test,Bé B,2018-05-01,Robotics,"Gọi chiều, ""gấp"""\r\n`,
  );
  expect(result.problems).toEqual([]);
  expect(result.rows).toEqual([
    {
      line: 2,
      parentName: 'Nguyễn A',
      phone: '0912345678',
      email: 'a@example.test',
      childName: 'Bé B',
      childBirthDate: '2018-05-01',
      program: 'Robotics',
      note: 'Gọi chiều, "gấp"',
    },
  ]);
});

test('reports a row with no phone and no email, a bad date, and a missing name', () => {
  const result = parseLeadCsv(
    `${header}\nA,,,,,,\n,0912345678,,,,,\nB,0912345678,,,2018-13-40,,\n`,
  );
  expect(result.rows).toEqual([]);
  expect(result.problems.map((p) => p.line)).toEqual([2, 3, 4]);
});

test('refuses a file with the wrong header or too many rows', () => {
  expect(parseLeadCsv('a,b\n1,2').problems[0]?.line).toBe(1);
  const many = Array.from(
    { length: MAX_IMPORT_ROWS + 1 },
    (_, i) => `A,09123456${String(i).padStart(2, '0')},,,,,`,
  );
  const result = parseLeadCsv([header, ...many].join('\n'));
  expect(result.rows).toEqual([]);
  expect(result.problems[0]?.message).toMatch(/500/);
});

test('keeps a formula as plain text', () => {
  const result = parseLeadCsv(`${header}\n=HYPERLINK("x"),0912345678,,,,,\n`);
  expect(result.rows[0]?.parentName).toBe('=HYPERLINK("x")');
});

test('accepts a file saved with a byte order mark, as Excel does', () => {
  const result = parseLeadCsv(`\uFEFF${header}\nA,0912345678,,,,,\n`);
  expect(result.problems).toEqual([]);
  expect(result.rows).toHaveLength(1);
});
