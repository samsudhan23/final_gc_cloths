import { ExcelExportButtonComponent } from '../../shared/excel-export/excel-export-button.component';
import { ExcelColumn } from '../../shared/excel-export/excel-export.types';
import { Component, ViewChild } from '@angular/core';
import { IconFieldModule } from 'primeng/iconfield';
import { SelectModule } from 'primeng/select';
import { Table, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { InputIconModule } from 'primeng/inputicon';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { RatingModule } from 'primeng/rating';
import { DatePickerModule } from 'primeng/datepicker';
import { RippleModule } from 'primeng/ripple';
import { ToastModule } from 'primeng/toast';
import { CustomerService } from '../../../../pages/service/customer.service';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { RadioButtonModule } from 'primeng/radiobutton';
import { TextareaModule } from 'primeng/textarea';
import { ToolbarModule } from 'primeng/toolbar';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CheckboxModule } from 'primeng/checkbox';
import { ToastrService } from 'ngx-toastr';
import { GenderService } from '../../service/gender/gender.service';
import { apiResponse } from '../../../../shared/interface/response';

interface Column {
  field: string;
  header: string;
  customExportHeader?: string;
}

interface ExportColumn {
  title: string;
  dataKey: string;
}

@Component({
  selector: 'app-gender-management',
  imports: [
    CommonModule,
    TableModule,
    FormsModule,
    ButtonModule,
    RippleModule,
    ToastModule,
    ToolbarModule,
    RatingModule,
    InputTextModule,
    TextareaModule,
    SelectModule,
    RadioButtonModule,
    InputNumberModule,
    DialogModule,
    TagModule,
    InputIconModule,
    IconFieldModule,
    ConfirmDialogModule,
    DatePickerModule,
    CheckboxModule,
    ReactiveFormsModule,
    ExcelExportButtonComponent
  ],
  providers: [CustomerService, ConfirmationService, MessageService],
  templateUrl: './gender-management.component.html',
  styleUrl: './gender-management.component.scss'
})
export class GenderManagementComponent {
  @ViewChild('dt') dt!: Table;
  excelColumns: ExcelColumn[] = [
    { header: 'Name', field: 'genderName' },
    { header: 'Slug', field: 'slug' },
    { header: 'Created Date', field: 'createdAt', type: 'datetime' }
  ];
  userDialog: boolean = false;
  selectedUser!: any | null;
  genderList: any[] = [];
  loading = false;
  exportColumns!: ExportColumn[];
  mode: 'add' | 'edit' | 'view' = 'add';
  currentUserId: string | null = null;
  cols: Column[] = [
    { field: 'Name', header: 'name' },
    { field: 'Slug', header: 'slug' },
    { field: 'Created Date', header: 'createdAt' }
  ];
  userForm: FormGroup;
  constructor(
    private genderService: GenderService,
    private confirmationService: ConfirmationService,
    private fb: FormBuilder,
    private toast: ToastrService,
  ) {
    this.userForm = this.fb.group({
      genderName: ['', Validators.required],
    });
  }

  ngOnInit() {
    this.loadGenders();
    this.exportColumns = this.cols.map((col) => ({ title: col.header, dataKey: col.field }));
  }

  // Gender Module
  loadGenders(): void {
    this.loading = true;
    this.genderService.getGenderList().subscribe((res: any) => {
      this.genderList = res.result;
      this.loading = false;
    }, (error: any) => {
      this.loading = false;
      this.toast.warning(error.error.message);
    })
  }

  refreshData(): void {
    this.loadGenders();
  }

  onGlobalFilter(table: Table, event: Event) {
    table.filterGlobal((event.target as HTMLInputElement).value, 'contains');
  }
  openNew() {
    this.userDialog = true;
    this.mode = 'add';
  }

  deleteSelectedProducts() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to delete the selected Gender?',
      header: 'Confirm',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        const dele = {
          ids: this.selectedUser.map((ite: { _id: any; }) => ite._id)
        }

        this.genderService.deleteGender(dele).subscribe((res: any) => {
          if (res.code === 200 && res.success === true) {
            this.toast.success(res.message);
            this.loadGenders();
          }
        },
          (error: any) => {
            this.toast.warning(error.error.message);
          });
      }
    });
  }

  exportCSV() {
    this.dt.exportCSV();
  }

  deleteProduct(user: any) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to delete ' + user.genderName + '?',
      header: 'Confirm',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        const dele = {
          ids: [user._id]
        }
        this.genderService.deleteGender(dele).subscribe((res: any) => {
          if (res.code === 200 && res.success === true) {
            this.toast.success(res.message);
            this.loadGenders();
          }
        },
          (error: any) => {
            this.toast.warning(error.error.message);
          });
      }
    });
  }

  hideDialog() {
    this.userDialog = false;
    this.userForm.reset();
  }

  onDialogHide() {
    if (this.userForm) {
      this.userForm.reset(); // Reset when dialog is closed using header 'X'
    }
  }
  editUser(event: any, type: string) {
    const editTableDatas = event
    this.userDialog = true;

    switch (type) {
      case "Edit":
        this.mode = 'edit';
        this.currentUserId = editTableDatas._id;
        this.userForm.patchValue(editTableDatas);
        this.userForm.enable();
        break;
      case "View":
        this.mode = 'view';
        this.userForm.patchValue(editTableDatas);
        this.userForm.disable();
        break;
    }

  }
  saveProduct() {
    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      return;
    }
    if (this.userForm.valid) {
      const user = this.userForm.value;

      if (this.mode === 'add') {
        this.genderService.postGender(user).subscribe((res: apiResponse) => {
          if (res.code === 200 && res.success === true) {
            this.toast.success(res.message);
            this.loadGenders();
            this.hideDialog();
          }
        },
          (error: any) => {
            this.toast.warning(error.error.message);
          });
      } else if (this.mode === 'edit' && this.currentUserId) {
        this.genderService.updateGender(this.currentUserId, user).subscribe((res: any) => {
          if (res.code === 200 && res.success === true) {
            this.toast.success(res.message);
            this.loadGenders();
            this.hideDialog();
          }
        },
          (error: any) => {
            this.toast.warning(error.error.message);
          });
      }
    }
  }
}
