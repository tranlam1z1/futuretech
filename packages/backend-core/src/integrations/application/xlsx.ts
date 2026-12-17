import { inflateRawSync } from 'node:zlib';
import ExcelJS from 'exceljs';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { DomainError } from '../../identity/domain/errors.js';
import { parseCsv, toCsv } from '../domain/csv.js';

/** Past the importer's own limit of 2000 rows, so it still reports "too many". */
const MAX_ROWS = 2002;
const MAX_COLUMNS = 40;

/** Far above 2000 rows × 40 columns of text, far below what would strain the API. */
export const MAX_XLSX_UNZIPPED_BYTES = 40 * 1024 * 1024;
const MAX_XLSX_ENTRIES = 500;

const invalid = (message: string) => new DomainError('validation', 'VALIDATION', message);
const unreadable = () => invalid('Không đọc được tệp Excel (chỉ nhận .xlsx)');
const tooLarge = () => invalid('Tệp Excel quá lớn khi giải nén');

/**
 * Inflates every entry the way the workbook reader will, stopping as soon as the total passes
 * the limit. Sizes declared in the zip are not trusted: the reader only checks them after it
 * has inflated everything, so a small file could otherwise expand to gigabytes.
 */
export function assertUnzippedSize(bytes: Buffer, limit = MAX_XLSX_UNZIPPED_BYTES): void {
  const end = findEndOfCentralDirectory(bytes);
  if (end < 0) throw unreadable();
  const count = bytes.readUInt16LE(end + 10);
  let offset = bytes.readUInt32LE(end + 16);
  if (count === 0xffff || offset === 0xffffffff) throw unreadable(); // ZIP64: never a real import
  if (count > MAX_XLSX_ENTRIES) throw tooLarge();
  let total = 0;
  for (let index = 0; index < count; index += 1) {
    if (offset + 46 > bytes.length || bytes.readUInt32LE(offset) !== 0x02014b50) throw unreadable();
    const method = bytes.readUInt16LE(offset + 10);
    const compressed = bytes.readUInt32LE(offset + 20);
    const local = bytes.readUInt32LE(offset + 42);
    offset +=
      46 +
      bytes.readUInt16LE(offset + 28) +
      bytes.readUInt16LE(offset + 30) +
      bytes.readUInt16LE(offset + 32);
    if (local + 30 > bytes.length || bytes.readUInt32LE(local) !== 0x04034b50) throw unreadable();
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    if (start + compressed > bytes.length) throw unreadable();
    const data = bytes.subarray(start, start + compressed);
    const budget = limit - total;
    if (method === 0) {
      total += compressed;
    } else if (method === 8) {
      try {
        total += inflateRawSync(data, { maxOutputLength: Math.max(budget, 1) }).length;
      } catch (error) {
        if (error instanceof RangeError) throw tooLarge();
        throw unreadable();
      }
    } else {
      throw unreadable();
    }
    if (total > limit) throw tooLarge();
  }
}

function findEndOfCentralDirectory(bytes: Buffer): number {
  const stop = Math.max(0, bytes.length - 22 - 0xffff);
  for (let index = bytes.length - 22; index >= stop; index -= 1) {
    if (bytes.readUInt32LE(index) === 0x06054b50) return index;
  }
  return -1;
}

/** The first sheet as CSV, so Excel files go through the same checks as CSV ones. */
export async function xlsxToCsv(bytes: Buffer): Promise<string> {
  assertUnzippedSize(bytes);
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
