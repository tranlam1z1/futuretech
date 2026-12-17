import ExcelJS from 'exceljs';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { DomainError } from '../../identity/domain/errors.js';
import { parseCsv, toCsv } from '../domain/csv.js';

/** Past the importer's own limit of 2000 rows, so it still reports "too many". */
const MAX_ROWS = 2002;
const MAX_COLUMNS = 40;

const invalid = (message: string) => new DomainError('validation', 'VALIDATION', message);

/** The first sheet as CSV, so Excel files go through the same checks as CSV ones. */
export async function xlsxToCsv(bytes: Buffer): Promise<string> {
  const book = new ExcelJS.Workbook();
  try {
    await book.xlsx.load(bytes as unknown as Parameters<typeof book.xlsx.load>[0]);
  } catch {
    throw invalid('Không đọc được tệp Excel (chỉ nhận .xlsx)');
  }
  const sheet = book.worksheets[0];
  if (!sheet) throw invalid('Tệp Excel không có trang tính');
  const columns = Math.min(sheet.columnCount, MAX_COLUMNS);
  const rows: string[][] = [];
  sheet.eachRow((row) => {
    if (rows.length >= MAX_ROWS) return;
    rows.push(
      Array.from({ length: columns }, (_, index) => {
        const cell = row.getCell(index + 1);
        // Excel keeps a date as midnight UTC.
        return cell.value instanceof Date ? cell.value.toISOString().slice(0, 10) : cell.text;
      }),
    );
  });
  return toCsv(rows);
}

export async function readWorkbook(actor: Actor, base64: string) {
  requireScope(actor, 'integrations:manage');
  return { text: await xlsxToCsv(Buffer.from(base64, 'base64')) };
}

/** Whole numbers become numbers; a leading zero or `+` is a phone number and stays text. */
const cellOf = (value: string) => (/^(0|-?[1-9]\d{0,14})$/.test(value) ? Number(value) : value);

/** The same rows as the CSV export, as a real Excel file. */
export async function csvToXlsx(csv: string): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('Dữ liệu');
  for (const row of parseCsv(csv)) sheet.addRow(row.map(cellOf));
  sheet.getRow(1).font = { bold: true };
  sheet.columns.forEach((column) => (column.width = 20));
  return Buffer.from(await book.xlsx.writeBuffer());
}
