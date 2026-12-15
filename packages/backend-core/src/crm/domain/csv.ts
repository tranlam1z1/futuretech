export const MAX_IMPORT_ROWS = 500;
const HEADER = ['parentName', 'phone', 'email', 'childName', 'childBirthDate', 'program', 'note'];

export interface LeadRow {
  line: number;
  parentName: string;
  phone: string;
  email: string;
  childName: string;
  childBirthDate: string;
  program: string;
  note: string;
}
export interface CsvProblem {
  line: number;
  message: string;
}

/** RFC 4180 records: quoted fields, doubled quotes, CRLF or LF. Values stay plain text. */
function records(text: string): { line: number; cells: string[] }[] {
  const out: { line: number; cells: string[] }[] = [];
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let start = 1;
  const endCell = () => {
    cells.push(cell);
    cell = '';
  };
  const endRecord = () => {
    endCell();
    if (cells.some((c) => c.trim() !== '')) out.push({ line: start, cells });
    cells = [];
    start = line + 1;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else {
        if (c === '\n') line++;
        cell += c;
      }
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === ',') endCell();
    else if (c === '\r') continue;
    else if (c === '\n') {
      endRecord();
      line++;
      start = line;
    } else cell += c;
  }
  if (cell !== '' || cells.length > 0) endRecord();
  return out;
}

const validDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export function parseLeadCsv(text: string): { rows: LeadRow[]; problems: CsvProblem[] } {
  const all = records(text.replace(/^\uFEFF/, ''));
  const head = all[0];
  if (!head || head.cells.map((c) => c.trim()).join(',') !== HEADER.join(',')) {
    return {
      rows: [],
      problems: [{ line: 1, message: `Dòng đầu phải là: ${HEADER.join(',')}` }],
    };
  }
  const data = all.slice(1);
  if (data.length > MAX_IMPORT_ROWS) {
    return {
      rows: [],
      problems: [{ line: 1, message: `Tối đa ${MAX_IMPORT_ROWS} dòng mỗi lần nhập` }],
    };
  }
  const rows: LeadRow[] = [];
  const problems: CsvProblem[] = [];
  for (const { line, cells } of data) {
    const [parentName, phone, email, childName, childBirthDate, program, note] = HEADER.map(
      (_, i) => (cells[i] ?? '').trim(),
    ) as [string, string, string, string, string, string, string];
    const fail = (message: string) => problems.push({ line, message });
    if (!parentName) fail('Thiếu tên phụ huynh');
    else if (!phone && !email) fail('Cần số điện thoại hoặc email');
    else if (childBirthDate && !validDate(childBirthDate)) fail('Ngày sinh phải dạng YYYY-MM-DD');
    else rows.push({ line, parentName, phone, email, childName, childBirthDate, program, note });
  }
  return problems.length > 0 ? { rows: [], problems } : { rows, problems };
}
