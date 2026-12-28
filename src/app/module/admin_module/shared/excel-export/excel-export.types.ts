export type ExcelCellValue = string | number | boolean | Date | null | undefined;

export interface ExcelColumn<T = any> {
  header: string;
  field?: string;
  value?: (row: T) => ExcelCellValue;
  type?: 'text' | 'number' | 'date' | 'datetime' | 'boolean';
}

export interface ExcelExportOptions<T = any> {
  fileName: string;
  sheetName?: string;
  columns: ExcelColumn<T>[];
  rows: T[];
}
