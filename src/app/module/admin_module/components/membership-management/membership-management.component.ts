import { CommonModule } from '@angular/common';
import { Component, OnInit, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { Table, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { ToolbarModule } from 'primeng/toolbar';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { ToastrService } from 'ngx-toastr';
import { AdminMembershipService } from '../../../../shared/service/admin-membership.service';
import { ExcelExportButtonComponent } from '../../shared/excel-export/excel-export-button.component';
import { ExcelColumn } from '../../shared/excel-export/excel-export.types';
import { AdminSettingsLinkComponent } from '../../shared/settings-link/admin-settings-link.component';

@Component({
  selector: 'app-membership-management',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    ButtonModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TagModule,
    TextareaModule,
    CheckboxModule,
    ToolbarModule,
    IconFieldModule,
    InputIconModule,
    ExcelExportButtonComponent,
    AdminSettingsLinkComponent
  ],
  templateUrl: './membership-management.component.html',
  styleUrl: './membership-management.component.scss'
})
export class MembershipManagementComponent implements OnInit {
  @ViewChild('dt') dt!: Table;
  stats: any = {};
  plans: any[] = [];
  members: any[] = [];
  loading = false;
  search = '';
  statusFilter = '';
  planDialog = false;
  activateDialog = false;
  editingPlanId: string | null = null;
  selectedMember: any = null;
  planForm!: FormGroup;
  activateForm!: FormGroup;
  statusOptions = [
    { label: 'All statuses', value: '' },
    { label: 'Free Trial', value: 'trial' },
    { label: 'Active', value: 'active' },
    { label: 'Expired', value: 'expired' },
    { label: 'Cancelled', value: 'cancelled' },
    { label: 'Pending Payment', value: 'pending_payment' }
  ];
  excelColumns: ExcelColumn[] = [
    { header: 'Membership ID', field: 'membershipId' },
    { header: 'Customer', value: (row) => row?.user?.name },
    { header: 'Email', value: (row) => row?.user?.email },
    { header: 'Status', field: 'status' },
    { header: 'Plan', value: (row) => row?.plan?.name || (row?.status === 'trial' ? 'Free Trial' : '') },
    { header: 'Start Date', field: 'startDate', type: 'datetime' },
    { header: 'Expiry Date', field: 'expiryDate', type: 'datetime' },
    { header: 'Remaining Days', field: 'remainingDays', type: 'number' }
  ];

  constructor(
    private api: AdminMembershipService,
    private fb: FormBuilder,
    private toast: ToastrService
  ) {
    this.planForm = this.fb.group({
      name: ['', Validators.required],
      price: [0, Validators.required],
      durationValue: [1, Validators.required],
      durationUnit: ['months', Validators.required],
      discountPercentage: [10, Validators.required],
      freeShipping: [true],
      exclusiveOffers: [''],
      memberOnlyAccess: [true],
      rewardPoints: [0],
      description: [''],
      isActive: [true]
    });
    this.activateForm = this.fb.group({
      planId: [''],
      extendDays: [0]
    });
  }

  ngOnInit(): void {
    this.refresh();
  }

  refresh(): void {
    this.loading = true;
    this.api.getStats().subscribe((res) => this.stats = res.result || {});
    this.api.getPlans().subscribe((res) => this.plans = res.result || []);
    this.loadMembers();
  }

  loadMembers(): void {
    this.api.getMembers(this.search, this.statusFilter).subscribe({
      next: (res) => {
        this.members = res.result || [];
        this.loading = false;
      },
      error: () => this.loading = false
    });
  }

  openPlan(plan?: any): void {
    this.editingPlanId = plan?._id || null;
    this.planForm.reset(plan || {
      name: '',
      price: 0,
      durationValue: 1,
      durationUnit: 'months',
      discountPercentage: 10,
      freeShipping: true,
      exclusiveOffers: '',
      memberOnlyAccess: true,
      rewardPoints: 0,
      description: '',
      isActive: true
    });
    this.planDialog = true;
  }

  savePlan(): void {
    if (this.planForm.invalid) {
      this.planForm.markAllAsTouched();
      return;
    }
    const request = this.editingPlanId
      ? this.api.updatePlan(this.editingPlanId, this.planForm.value)
      : this.api.createPlan(this.planForm.value);
    request.subscribe({
      next: () => {
        this.toast.success('Plan saved');
        this.planDialog = false;
        this.refresh();
      },
      error: (error) => this.toast.error(error?.error?.message || 'Unable to save plan')
    });
  }

  togglePlan(plan: any): void {
    this.api.updatePlan(plan._id, { ...plan, isActive: !plan.isActive }).subscribe(() => this.refresh());
  }

  deletePlan(plan: any): void {
    this.api.deletePlan(plan._id).subscribe({
      next: (res) => {
        this.toast.success(res?.message || 'Plan deleted');
        this.refresh();
      },
      error: (error) => this.toast.error(error?.error?.message || 'Unable to delete plan')
    });
  }

  openActivate(member: any): void {
    this.selectedMember = member;
    this.activateForm.reset({ planId: member?.planId || '', extendDays: 0 });
    this.activateDialog = true;
  }

  activateMember(): void {
    if (!this.selectedMember?._id) return;
    this.api.activateMember(this.selectedMember._id, this.activateForm.value).subscribe({
      next: () => {
        this.toast.success('Membership updated');
        this.activateDialog = false;
        this.refresh();
      },
      error: (error) => this.toast.error(error?.error?.message || 'Unable to update membership')
    });
  }

  statusSeverity(status: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    if (status === 'active') return 'success';
    if (status === 'trial') return 'info';
    if (status === 'pending_payment') return 'warn';
    if (status === 'expired' || status === 'cancelled') return 'danger';
    return 'secondary';
  }
}
