import { ExcelExportButtonComponent } from '../../shared/excel-export/excel-export-button.component';
import { ExcelColumn } from '../../shared/excel-export/excel-export.types';
import { excelUserStatus } from '../../shared/excel-export/excel-export.helpers';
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
import { ProductService } from '../../../../pages/service/product.service';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { RadioButtonModule } from 'primeng/radiobutton';
import { TextareaModule } from 'primeng/textarea';
import { ToolbarModule } from 'primeng/toolbar';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CheckboxModule } from 'primeng/checkbox';
import { UserService } from '../../service/user/user.service';
import { ToastrService } from 'ngx-toastr';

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
  selector: 'app-user-management',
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
  templateUrl: './user-management.component.html',
  styleUrl: './user-management.component.scss'
})
export class UserManagementComponent {
  @ViewChild('dt') dt!: Table;
  excelColumns: ExcelColumn[] = [
    { header: 'Name', field: 'name' },
    { header: 'Email', field: 'email' },
    { header: 'Phone', field: 'phoneNumber' },
    { header: 'Role', field: 'role' },
    { header: 'Status', value: (user) => excelUserStatus(user?.isBlocked) }
  ];
  userDialog: boolean = false;
  selectedUser!: any | null;
  usersList: any[] = [];
  loading = false;
  exportColumns!: ExportColumn[];
  mode: 'add' | 'edit' | 'view' = 'add';
  currentUserId: string | null = null;
  rolePeremission: any[] = [
    { label: 'Admin', value: 'admin' },
    { label: 'User', value: 'user' },
  ];
  cols: Column[] = [
    { field: 'Name', header: 'name' },
    { field: 'Email', header: 'email' },
    { field: 'Phone', header: 'phoneNumber' },
    { field: 'Role', header: 'role' }
  ];
  userForm: FormGroup;
  constructor(
    private userService: UserService,
    private confirmationService: ConfirmationService,
    private fb: FormBuilder,
    private toast: ToastrService,
  ) {
    this.userForm = this.fb.group({
      name: ['', Validators.required],
      phoneNumber: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
      email: ['', [Validators.required,Validators.pattern(/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,4}$/i)]],
      password: ['', Validators.required],
      dateOfBirth: [null, Validators.required],
      role: ['user', Validators.required],
      isBlocked: [false],
      gender: [''],
      altPhoneNumber: [''],
      avatarUrl: [''],
      addressLine1: [''],
      streetLocality: [''],
      addressLine2: [''],
      city: [''],
      state: [''],
      pincode: [''],
      country: ['India']
    });
  }

  ngOnInit() {
    this.loadUsers()
    this.exportColumns = this.cols.map((col) => ({ title: col.header, dataKey: col.field }));
  }

  // User Module
  loadUsers(): void {
    this.loading = true;
    this.userService.getUsers().subscribe((res: any) => {
      this.usersList = res.result;
      this.loading = false;
    }, (error: any) => {
      this.loading = false;
      this.toast.warning(error.error.message);
    })
  }

  refreshData(): void {
    this.loadUsers();
  }

  onGlobalFilter(table: Table, event: Event) {
    table.filterGlobal((event.target as HTMLInputElement).value, 'contains');
  }
  openNew() {
    this.userDialog = true;
    this.mode = 'add'
    this.userForm.get('role')?.setValue('user')
  }

  deleteSelectedProducts() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to delete the selected User?',
      header: 'Confirm',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        const dele = {
          ids: this.selectedUser.map((ite: { _id: any; }) => ite._id)
        }
        this.userService.deleteUser(dele).subscribe((res: any) => {
          if (res.code === 200 && res.success === true) {
            this.toast.success(res.message);
            this.loadUsers()
          }
        });
      }
    });
  }

  exportCSV() {
    this.dt.exportCSV();
  }

  deleteProduct(user: any) {
    this.confirmationService.confirm({
      message: 'Are you sure you want to delete ' + user.name + '?',
      header: 'Confirm',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        const dele = {
          ids: user._id
        }
        this.userService.deleteUser(dele).subscribe((res: any) => {
          if (res.code === 200 && res.success === true) {
            this.toast.success(res.message);
            this.loadUsers()
          }
        });
      }
    });
  }

  hideDialog() {
    this.userDialog = false;
    this.userForm.reset();
    this.userForm.get('isBlocked')?.setValue(false);
    this.userForm.get('role')?.setValue('user');
    this.userForm.get('country')?.setValue('India');
  }

  onDialogHide() {
    if (this.userForm) {
      this.userForm.reset(); // Reset when dialog is closed using header 'X'
      this.userForm.get('isBlocked')?.setValue(false);
      this.userForm.get('role')?.setValue('user');
      this.userForm.get('country')?.setValue('India');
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
        this.userForm.patchValue({
          dateOfBirth: editTableDatas.dateOfBirth ? new Date(editTableDatas.dateOfBirth) : null
        });
        // this.userForm.get('password')?.setValue('');
        this.userForm.enable();
        break;
      case "View":
        this.mode = 'view';
        this.userForm.patchValue(editTableDatas);
        this.userForm.patchValue({
          dateOfBirth: editTableDatas.dateOfBirth ? new Date(editTableDatas.dateOfBirth) : null
        });
        this.userForm.disable();
        break;
    }

  }
  saveProduct() {
    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      return;
    }

    const user = this.userForm.value;

    if (this.mode === 'add') {
      this.userService.addUser(user).subscribe((res: any) => {
        if (res.code === 200 && res.success === true) {
          this.toast.success(res.message);
          this.loadUsers();
          this.hideDialog();
        } else {
          this.toast.error(res.message || 'Something went wrong');
        }
      },
        (err) => {
          this.toast.error(err?.error?.message || 'Server error occurred');
        }
      );
    } else if (this.mode === 'edit' && this.currentUserId) {
      this.userService.updateUser(this.currentUserId, user).subscribe((res: any) => {
        if (res.code === 200 && res.success === true) {
          this.toast.success(res.message);
          this.loadUsers();
          this.hideDialog();
        } else {
          this.toast.error(res.message || 'Something went wrong');
        }
      },
        (err) => {
          this.toast.error(err?.error?.message || 'Server error occurred');
        }
      );
    }
  }
}
