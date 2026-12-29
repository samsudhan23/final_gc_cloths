import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { ToastrService } from 'ngx-toastr';
import { AdminMembershipService } from '../../../../shared/service/admin-membership.service';
import { APP_SETTINGS_DEFAULTS, AppSettingsService, AppSettingsState } from '../../../../shared/service/app-settings.service';
import { SETTINGS_CATEGORIES, SETTINGS_CATEGORY_ALIASES, SettingsCategory, SettingsCategoryId } from './setting.categories';

@Component({
  selector: 'app-setting',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterModule,
    ButtonModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    TextareaModule,
    ToggleSwitchModule
  ],
  templateUrl: './setting.component.html',
  styleUrl: './setting.component.scss'
})
export class SettingComponent implements OnInit {
  loading = false;
  saving = false;
  search = '';
  mobileNavOpen = false;
  activeCategory: SettingsCategoryId = 'general';
  private readonly hiddenCategoryIds = new Set<SettingsCategoryId>(['users', 'security', 'seo']);
  categories = SETTINGS_CATEGORIES.filter((item) => !this.hiddenCategoryIds.has(item.id));
  storeForm!: FormGroup;
  membershipForm!: FormGroup;
  integrations = { razorpayConfigured: false, emailConfigured: false, cloudinaryConfigured: false };
  private storeSnapshot: AppSettingsState = { ...APP_SETTINGS_DEFAULTS };
  private membershipSnapshot: Record<string, unknown> = {};

  durationPresets = [
    { label: '7 days', value: '7-days' },
    { label: '15 days', value: '15-days' },
    { label: '30 days', value: '30-days' },
    { label: '1 month', value: '1-months' },
    { label: 'Custom', value: 'custom' }
  ];
  durationUnits = [
    { label: 'Days', value: 'days' },
    { label: 'Months', value: 'months' }
  ];
  timezoneOptions = [
    { label: 'Asia/Kolkata', value: 'Asia/Kolkata' },
    { label: 'Asia/Dubai', value: 'Asia/Dubai' },
    { label: 'Europe/London', value: 'Europe/London' },
    { label: 'America/New_York', value: 'America/New_York' },
    { label: 'UTC', value: 'UTC' }
  ];
  localeOptions = [
    { label: 'English (India)', value: 'en-IN' },
    { label: 'English (US)', value: 'en-US' },
    { label: 'English (UK)', value: 'en-GB' }
  ];

  constructor(
    private membershipApi: AdminMembershipService,
    private appSettings: AppSettingsService,
    private fb: FormBuilder,
    private toast: ToastrService,
    private route: ActivatedRoute,
    private router: Router
  ) {
    this.storeForm = this.fb.group({
      storeName: ['', Validators.required],
      storeTagline: [''],
      supportTitle: ['', Validators.required],
      timezone: ['', Validators.required],
      locale: ['', Validators.required],
      currencyCode: ['', Validators.required],
      currencySymbol: ['', Validators.required],
      contactEmail: [''],
      contactPhone: [''],
      supportHours: [''],
      storeAddress: [''],
      storeCity: [''],
      storeCountry: [''],
      lowStockThreshold: [null, [Validators.required, Validators.min(0)]],
      trendingWishlistThreshold: [null, [Validators.required, Validators.min(1)]],
      minOrderAmount: [null, [Validators.required, Validators.min(0)]],
      allowOrderCancellation: [true],
      enableCod: [true],
      enableOnline: [true],
      deliveryChargePerItem: [null, [Validators.required, Validators.min(0)]],
      estimatedDeliveryDays: [null, [Validators.required, Validators.min(1)]],
      freeShippingMinAmount: [null, [Validators.required, Validators.min(0)]],
      defaultCountry: ['', Validators.required],
      otpEmailEnabled: [true],
      chatSupportEnabled: [true],
      restockNotifyEnabled: [true],
      allowRegistration: [true],
      otpExpiryMinutes: [null, [Validators.required, Validators.min(1)]],
      passwordMinLength: [null, [Validators.required, Validators.min(6), Validators.max(32)]],
      resetTokenExpiryMinutes: [null, [Validators.required, Validators.min(5)]],
      pageTitle: ['', Validators.required],
      metaDescription: [''],
      metaKeywords: ['']
    });
    this.membershipForm = this.fb.group({
      preset: ['custom'],
      trialDurationValue: [null, [Validators.required, Validators.min(1)]],
      trialDurationUnit: ['days', Validators.required],
      expiryWarningDays: [null, [Validators.required, Validators.min(1)]],
      pendingPaymentTimeoutMinutes: [null, [Validators.required, Validators.min(1)]],
      discountPercentage: [null, [Validators.required, Validators.min(0), Validators.max(90)]],
      rewardPoints: [null, [Validators.required, Validators.min(0)]],
      exclusiveOffers: [''],
      freeShipping: [false],
      memberOnlyAccess: [false]
    });
  }

  ngOnInit(): void {
    this.loadAllSettings();
    this.route.queryParamMap.subscribe((params) => {
      const section = params.get('section') || '';
      const mapped = SETTINGS_CATEGORY_ALIASES[section] || (this.categories.some((item) => item.id === section) ? section as SettingsCategoryId : '');
      if (mapped && this.categories.some((item) => item.id === mapped)) {
        this.activeCategory = mapped;
      } else if (!this.categories.some((item) => item.id === this.activeCategory)) {
        this.activeCategory = this.categories[0].id;
      }
    });
  }

  get groupedCategories(): Array<{ group: string; items: SettingsCategory[] }> {
    const query = this.search.trim().toLowerCase();
    const filtered = this.categories.filter((item) =>
      !query || item.label.toLowerCase().includes(query) || item.description.toLowerCase().includes(query) || item.group.toLowerCase().includes(query)
    );
    const groups: Array<{ group: string; items: SettingsCategory[] }> = [];
    filtered.forEach((item) => {
      const existing = groups.find((group) => group.group === item.group);
      if (existing) existing.items.push(item);
      else groups.push({ group: item.group, items: [item] });
    });
    return groups;
  }

  get currentCategory(): SettingsCategory {
    return this.categories.find((item) => item.id === this.activeCategory) || this.categories[0];
  }

  get isDirty(): boolean {
    return this.activeCategory === 'membership' ? this.membershipForm.dirty : this.isCategoryDirty();
  }

  selectCategory(id: SettingsCategoryId): void {
    this.activeCategory = id;
    this.mobileNavOpen = false;
    this.router.navigate([], { relativeTo: this.route, queryParams: { section: id }, queryParamsHandling: 'merge' });
  }

  loadAllSettings(): void {
    this.loading = true;
    this.appSettings.getAdminSettings().subscribe({
      next: (res) => {
        const result = { ...APP_SETTINGS_DEFAULTS, ...(res?.result || {}) };
        this.integrations = res?.result?.integrations || this.integrations;
        this.storeForm.reset(result);
        this.storeSnapshot = { ...result };
        this.loadMembershipSettings();
      },
      error: (error) => {
        this.loading = false;
        this.toast.error(error?.error?.message || 'Unable to load store settings');
      }
    });
  }

  loadMembershipSettings(): void {
    this.membershipApi.getSettings().subscribe({
      next: (res) => {
        const settings = res?.result || {};
        const preset = this.durationPresets.find(
          (item) => item.value === `${settings.trialDurationValue}-${settings.trialDurationUnit}`
        )?.value || 'custom';
        const value = {
          preset,
          trialDurationValue: settings.trialDurationValue,
          trialDurationUnit: settings.trialDurationUnit,
          expiryWarningDays: settings.expiryWarningDays,
          pendingPaymentTimeoutMinutes: settings.pendingPaymentTimeoutMinutes,
          discountPercentage: settings.defaultBenefits?.discountPercentage,
          rewardPoints: settings.defaultBenefits?.rewardPoints,
          exclusiveOffers: settings.defaultBenefits?.exclusiveOffers || '',
          freeShipping: Boolean(settings.defaultBenefits?.freeShipping),
          memberOnlyAccess: settings.defaultBenefits?.memberOnlyAccess !== false
        };
        this.membershipForm.reset(value);
        this.membershipSnapshot = { ...value };
        this.loading = false;
      },
      error: (error) => {
        this.loading = false;
        this.toast.error(error?.error?.message || 'Unable to load membership settings');
      }
    });
  }

  applyPreset(value: string): void {
    if (value === 'custom') return;
    const [amount, unit] = value.split('-');
    this.membershipForm.patchValue({
      trialDurationValue: Number(amount),
      trialDurationUnit: unit
    });
    this.membershipForm.markAsDirty();
  }

  cancelChanges(): void {
    if (this.activeCategory === 'membership') {
      this.membershipForm.reset(this.membershipSnapshot);
    } else {
      this.storeForm.reset(this.storeSnapshot);
    }
    this.toast.info('Changes discarded');
  }

  saveCurrent(): void {
    if (this.activeCategory === 'membership') {
      this.saveMembershipSettings();
      return;
    }
    this.saveStoreCategory();
  }

  private isCategoryDirty(): boolean {
    return this.currentCategory.fields.some((field) => this.storeForm.get(field)?.dirty);
  }

  private saveStoreCategory(): void {
    const category = this.currentCategory;
    const invalid = category.fields.some((field) => this.storeForm.get(field)?.invalid);
    if (invalid) {
      category.fields.forEach((field) => this.storeForm.get(field)?.markAsTouched());
      this.toast.error('Please complete the highlighted fields');
      return;
    }
    if (category.id === 'payment' && !this.storeForm.value.enableCod && !this.storeForm.value.enableOnline) {
      this.toast.error('Enable at least one payment method');
      return;
    }

    const payload: Partial<AppSettingsState> = {};
    category.fields.forEach((field) => {
      (payload as any)[field] = this.storeForm.get(field)?.value;
    });

    this.saving = true;
    this.appSettings.saveAdminSettings(payload).subscribe({
      next: (res) => {
        this.saving = false;
        const result = { ...APP_SETTINGS_DEFAULTS, ...(res?.result || {}) };
        const pending = this.storeForm.getRawValue();
        this.integrations = res?.result?.integrations || this.integrations;
        this.storeForm.reset(result);
        Object.keys(pending).forEach((field) => {
          if (!category.fields.includes(field) && pending[field] !== (result as any)[field]) {
            this.storeForm.get(field)?.setValue(pending[field]);
            this.storeForm.get(field)?.markAsDirty();
          }
        });
        this.storeSnapshot = { ...result };
        this.appSettings.loadPublic().subscribe();
        this.toast.success(`${category.label} saved`);
      },
      error: (error) => {
        this.saving = false;
        this.toast.error(error?.error?.message || `Unable to save ${category.label.toLowerCase()}`);
      }
    });
  }

  private saveMembershipSettings(): void {
    if (this.membershipForm.invalid) {
      this.membershipForm.markAllAsTouched();
      this.toast.error('Please complete the membership settings');
      return;
    }
    const value = this.membershipForm.value;
    this.saving = true;
    this.membershipApi.saveSettings({
      trialDurationValue: value.trialDurationValue,
      trialDurationUnit: value.trialDurationUnit,
      expiryWarningDays: value.expiryWarningDays,
      pendingPaymentTimeoutMinutes: value.pendingPaymentTimeoutMinutes,
      defaultBenefits: {
        discountPercentage: value.discountPercentage,
        freeShipping: value.freeShipping,
        memberOnlyAccess: value.memberOnlyAccess,
        exclusiveOffers: value.exclusiveOffers,
        rewardPoints: value.rewardPoints
      }
    }).subscribe({
      next: () => {
        this.saving = false;
        this.toast.success('Membership settings saved');
        this.loadMembershipSettings();
      },
      error: (error) => {
        this.saving = false;
        this.toast.error(error?.error?.message || 'Unable to save membership settings');
      }
    });
  }
}
