import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { parseCsv } from '../domain/csv.js';
import { xlsxToCsv } from './xlsx.js';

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
});
