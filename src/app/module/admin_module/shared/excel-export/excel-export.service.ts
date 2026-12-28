import { Injectable } from '@angular/core';
import { ExcelCellValue, ExcelColumn, ExcelExportOptions } from './excel-export.types';

@Injectable({ providedIn: 'root' })
export class ExcelExportService {
  export<T>(options: ExcelExportOptions<T>): void {
    const rows = Array.isArray(options.rows) ? options.rows : [];
    const columns = options.columns ?? [];
    const sheetName = this.sanitizeSheetName(options.sheetName || options.fileName || 'Sheet1');
    const matrix = [
      columns.map((column) => column.header),
      ...rows.map((row) => columns.map((column) => this.resolveCell(row, column)))
    ];
    const blob = this.buildXlsx(sheetName, matrix);
    this.download(blob, this.buildFileName(options.fileName));
  }

  private resolveCell<T>(row: T, column: ExcelColumn<T>): string | number {
    const raw = column.value ? column.value(row) : this.readField(row, column.field);
    return this.formatValue(raw, column.type);
  }

  private readField(row: any, field?: string): ExcelCellValue {
    if (!row || !field) {
      return '';
    }
    return field.split('.').reduce((current, key) => (current == null ? current : current[key]), row);
  }

  private formatValue(value: ExcelCellValue, type?: ExcelColumn['type']): string | number {
    if (value == null || value === '') {
      return '';
    }
    if (type === 'number' || typeof value === 'number') {
      const numeric = typeof value === 'number' ? value : Number(value);
      return Number.isFinite(numeric) ? numeric : this.stringify(value);
    }
    if (type === 'boolean' || typeof value === 'boolean') {
      return value ? 'Yes' : 'No';
    }
    if (type === 'date' || type === 'datetime' || value instanceof Date) {
      return this.formatDate(value, type === 'date' ? 'date' : 'datetime');
    }
    return this.stringify(value);
  }

  private stringify(value: ExcelCellValue): string {
    if (Array.isArray(value)) {
      return value
        .map((item) => (item == null ? '' : typeof item === 'object' ? JSON.stringify(item) : String(item)))
        .filter(Boolean)
        .join(', ');
    }
    if (typeof value === 'object') {
      return JSON.stringify(value);
    }
    return String(value);
  }

  private formatDate(value: ExcelCellValue, mode: 'date' | 'datetime'): string {
    const date = value instanceof Date ? value : new Date(String(value));
    if (Number.isNaN(date.getTime())) {
      return this.stringify(value);
    }
    const pad = (part: number) => String(part).padStart(2, '0');
    const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    if (mode === 'date') {
      return day;
    }
    return `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  private buildFileName(fileName: string): string {
    const safe = (fileName || 'export').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'export';
    const stamp = this.formatDate(new Date(), 'date');
    return `${safe}-${stamp}.xlsx`;
  }

  private sanitizeSheetName(name: string): string {
    const cleaned = name.replace(/[:\\/?*[\]]+/g, ' ').trim() || 'Sheet1';
    return cleaned.slice(0, 31);
  }

  private download(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  private buildXlsx(sheetName: string, matrix: Array<Array<string | number>>): Blob {
    const files: Array<{ name: string; data: Uint8Array }> = [
      { name: '[Content_Types].xml', data: this.encode(this.contentTypesXml()) },
      { name: '_rels/.rels', data: this.encode(this.relsXml()) },
      { name: 'xl/workbook.xml', data: this.encode(this.workbookXml(sheetName)) },
      { name: 'xl/_rels/workbook.xml.rels', data: this.encode(this.workbookRelsXml()) },
      { name: 'xl/worksheets/sheet1.xml', data: this.encode(this.sheetXml(matrix)) }
    ];
    return new Blob([this.zip(files)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
  }

  private contentTypesXml(): string {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;
  }

  private relsXml(): string {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;
  }

  private workbookXml(sheetName: string): string {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${this.xmlEscape(sheetName)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;
  }

  private workbookRelsXml(): string {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`;
  }

  private sheetXml(matrix: Array<Array<string | number>>): string {
    const rows = matrix
      .map((cells, rowIndex) => {
        const rowNumber = rowIndex + 1;
        const xmlCells = cells
          .map((cell, columnIndex) => this.cellXml(this.columnLetter(columnIndex), rowNumber, cell))
          .join('');
        return `<row r="${rowNumber}">${xmlCells}</row>`;
      })
      .join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rows}</sheetData>
</worksheet>`;
  }

  private cellXml(column: string, row: number, value: string | number): string {
    const ref = `${column}${row}`;
    if (typeof value === 'number') {
      return `<c r="${ref}" t="n"><v>${value}</v></c>`;
    }
    const text = this.xmlEscape(value ?? '');
    return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${text}</t></is></c>`;
  }

  private columnLetter(index: number): string {
    let letter = '';
    let current = index + 1;
    while (current > 0) {
      const remainder = (current - 1) % 26;
      letter = String.fromCharCode(65 + remainder) + letter;
      current = Math.floor((current - 1) / 26);
    }
    return letter;
  }

  private xmlEscape(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  private encode(value: string): Uint8Array {
    return new TextEncoder().encode(value);
  }

  private zip(files: Array<{ name: string; data: Uint8Array }>): Uint8Array {
    const locals: Uint8Array[] = [];
    const centrals: Uint8Array[] = [];
    let offset = 0;

    for (const file of files) {
      const nameBytes = this.encode(file.name);
      const crc = this.crc32(file.data);
      const local = new Uint8Array(30 + nameBytes.length + file.data.length);
      const localView = new DataView(local.buffer);
      localView.setUint32(0, 0x04034b50, true);
      localView.setUint16(4, 20, true);
      localView.setUint16(6, 0, true);
      localView.setUint16(8, 0, true);
      localView.setUint16(10, 0, true);
      localView.setUint16(12, 0, true);
      localView.setUint32(14, crc, true);
      localView.setUint32(18, file.data.length, true);
      localView.setUint32(22, file.data.length, true);
      localView.setUint16(26, nameBytes.length, true);
      localView.setUint16(28, 0, true);
      local.set(nameBytes, 30);
      local.set(file.data, 30 + nameBytes.length);
      locals.push(local);

      const central = new Uint8Array(46 + nameBytes.length);
      const centralView = new DataView(central.buffer);
      centralView.setUint32(0, 0x02014b50, true);
      centralView.setUint16(4, 20, true);
      centralView.setUint16(6, 20, true);
      centralView.setUint16(8, 0, true);
      centralView.setUint16(10, 0, true);
      centralView.setUint16(12, 0, true);
      centralView.setUint16(14, 0, true);
      centralView.setUint32(16, crc, true);
      centralView.setUint32(20, file.data.length, true);
      centralView.setUint32(24, file.data.length, true);
      centralView.setUint16(28, nameBytes.length, true);
      centralView.setUint16(30, 0, true);
      centralView.setUint16(32, 0, true);
      centralView.setUint16(34, 0, true);
      centralView.setUint16(36, 0, true);
      centralView.setUint32(38, 0, true);
      centralView.setUint32(42, offset, true);
      central.set(nameBytes, 46);
      centrals.push(central);

      offset += local.length;
    }

    const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
    const end = new Uint8Array(22);
    const endView = new DataView(end.buffer);
    endView.setUint32(0, 0x06054b50, true);
    endView.setUint16(4, 0, true);
    endView.setUint16(6, 0, true);
    endView.setUint16(8, files.length, true);
    endView.setUint16(10, files.length, true);
    endView.setUint32(12, centralSize, true);
    endView.setUint32(16, offset, true);
    endView.setUint16(20, 0, true);

    const output = new Uint8Array(offset + centralSize + end.length);
    let cursor = 0;
    for (const part of locals) {
      output.set(part, cursor);
      cursor += part.length;
    }
    for (const part of centrals) {
      output.set(part, cursor);
      cursor += part.length;
    }
    output.set(end, cursor);
    return output;
  }

  private crc32(data: Uint8Array): number {
    let crc = 0xffffffff;
    for (let i = 0; i < data.length; i++) {
      crc ^= data[i];
      for (let bit = 0; bit < 8; bit++) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }
}
