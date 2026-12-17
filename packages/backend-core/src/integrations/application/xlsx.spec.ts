import { deflateRawSync } from 'node:zlib';
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { parseCsv } from '../domain/csv.js';
import { assertUnzippedSize, xlsxToCsv } from './xlsx.js';

describe('xlsxToCsv', () => {
  it('keeps text, numbers and dates as the importer reads them', async () => {
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet('a');
    sheet.addRow(['ho_ten', 'ngay_sinh', 'sdt_phu_huynh', 'truong']);
    sheet.addRow(['An, Bé', new Date(Date.UTC(2017, 4, 9)), '0901234567', null]);
    const bytes = Buffer.from(await book.xlsx.writeBuffer());

    expect(parseCsv(await xlsxToCsv(bytes))).toEqual([
      ['ho_ten', 'ngay_sinh', 'sdt_phu_huynh', 'truong'],
      ['An, Bé', '2017-05-09', '0901234567', ''],
    ]);
  });

  it('refuses a file that is not a workbook', async () => {
    await expect(xlsxToCsv(Buffer.from('not a zip'))).rejects.toThrow('Không đọc được tệp Excel');
  });

  it('refuses a small file that inflates past the limit, whatever sizes it declares', () => {
    const bomb = zipOf('xl/sharedStrings.xml', Buffer.alloc(3 * 1024 * 1024, 0x41), 10);
    expect(bomb.length).toBeLessThan(10_000);
    expect(() => assertUnzippedSize(bomb, 2 * 1024 * 1024)).toThrow('quá lớn khi giải nén');
  });

  it('accepts a real workbook under the limit', async () => {
    const book = new ExcelJS.Workbook();
    book.addWorksheet('a').addRow(['x']);
    const bytes = Buffer.from(await book.xlsx.writeBuffer());
    expect(() => assertUnzippedSize(bytes)).not.toThrow();
  });
});

/** One deflated entry whose headers claim `declared` bytes once inflated. */
function zipOf(name: string, content: Buffer, declared: number): Buffer {
  const data = deflateRawSync(content);
  const file = Buffer.from(name);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(data.length, 18);
  local.writeUInt32LE(declared, 22);
  local.writeUInt16LE(file.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt32LE(declared, 24);
  central.writeUInt16LE(file.length, 28);
  central.writeUInt32LE(0, 42);
  const centralAt = local.length + file.length + data.length;
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length + file.length, 12);
  end.writeUInt32LE(centralAt, 16);
  return Buffer.concat([local, file, data, central, file, end]);
}
