import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { Table } from 'primeng/table';
import { ExcelExportService } from './excel-export.service';
import { ExcelColumn } from './excel-export.types';

@Component({
  selector: 'app-excel-export-button',
  standalone: true,
  imports: [CommonModule, ButtonModule],
  templateUrl: './excel-export-button.component.html',
  styleUrl: './excel-export-button.component.scss'
})
export class ExcelExportButtonComponent {
  @Input() fileName = 'export';
  @Input() sheetName = '';
  @Input() columns: ExcelColumn[] = [];
  @Input() rows: any[] | null | undefined = [];
  @Input() table?: Table;
  @Input() disabled = false;
  @Input() label = 'Export to Excel';

  constructor(private excelExport: ExcelExportService) {}

  get exportRows(): any[] {
    if (this.table?.filteredValue) {
      return this.table.filteredValue;
    }
    return Array.isArray(this.rows) ? this.rows : [];
  }

  export(): void {
    if (this.disabled) {
      return;
    }
    this.excelExport.export({
      fileName: this.fileName,
      sheetName: this.sheetName || this.fileName,
      columns: this.columns,
      rows: this.exportRows
    });
  }
}
