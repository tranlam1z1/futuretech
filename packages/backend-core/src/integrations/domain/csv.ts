/** Largest file and row count one import accepts. */
export const MAX_ROWS = 2000;
export const MAX_BYTES = 1_000_000;

/** Byte order mark: Excel reads UTF-8 only when the file starts with it. */
const BOM = String.fromCharCode(0xfeff);

export type Cells = readonly string[];

/** Excel in Vietnamese locales saves with `;`, Google Sheets with `,`. */
function delimiterOf(text: string): ',' | ';' {
  const first = text.split(/\r?\n/, 1)[0] ?? '';
  return first.split(';').length > first.split(',').length ? ';' : ',';
}

/** RFC 4180 parser: quoted cells, doubled quotes, line breaks inside quotes, BOM. */
export function parseCsv(input: string): Cells[] {
  const text = input.startsWith(BOM) ? input.slice(1) : input;
  const delimiter = delimiterOf(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const endCell = () => {
    row.push(cell);
    cell = '';
  };
  const endRow = () => {
    endCell();
    // Blank lines carry no data.
    if (row.some((c) => c.trim() !== '')) rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = false;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === delimiter) endCell();
    else if (ch === '\n') endRow();
    else if (ch !== '\r') cell += ch;
  }
  if (cell !== '' || row.length > 0) endRow();
  return rows;
}

/** Stops spreadsheets from running a cell as a formula. A phone number like +84... stays as is. */
export const safeCell = (value: string): string =>
  /^[=@\t\r]/.test(value) || /^[+-][^0-9]/.test(value) ? `'${value}` : value;

export function toCsv(rows: readonly Cells[]): string {
  const quote = (v: string) => (/[",;\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return `${BOM}${rows.map((r) => r.map((v) => quote(safeCell(v))).join(',')).join('\r\n')}\r\n`;
}
