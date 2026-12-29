import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { enviornment } from '../../../environment/environment';

export interface AppSettingsState {
  storeName: string;
  storeTagline: string;
  supportTitle: string;
  timezone: string;
  locale: string;
  currencyCode: string;
  currencySymbol: string;
  contactEmail: string;
  contactPhone: string;
  supportHours: string;
  storeAddress: string;
  storeCity: string;
  storeCountry: string;
  lowStockThreshold: number;
  trendingWishlistThreshold: number;
  minOrderAmount: number;
  allowOrderCancellation: boolean;
  enableCod: boolean;
  enableOnline: boolean;
  deliveryChargePerItem: number;
  estimatedDeliveryDays: number;
  freeShippingMinAmount: number;
  defaultCountry: string;
  otpEmailEnabled: boolean;
  chatSupportEnabled: boolean;
  restockNotifyEnabled: boolean;
  allowRegistration: boolean;
  otpExpiryMinutes: number;
  passwordMinLength: number;
  resetTokenExpiryMinutes: number;
  pageTitle: string;
  metaDescription: string;
  metaKeywords: string;
}

export const APP_SETTINGS_DEFAULTS: AppSettingsState = {
  storeName: 'GC Cloths',
  storeTagline: 'Fashion that fits every day',
  supportTitle: 'GC Cloths Support',
  timezone: 'Asia/Kolkata',
  locale: 'en-IN',
  currencyCode: 'INR',
  currencySymbol: '₹',
  contactEmail: '',
  contactPhone: '',
  supportHours: 'Mon–Sat, 10:00 AM – 7:00 PM',
  storeAddress: '',
  storeCity: '',
  storeCountry: 'India',
  lowStockThreshold: 5,
  trendingWishlistThreshold: 2,
  minOrderAmount: 0,
  allowOrderCancellation: true,
  enableCod: true,
  enableOnline: true,
  deliveryChargePerItem: 100,
  estimatedDeliveryDays: 7,
  freeShippingMinAmount: 0,
  defaultCountry: 'India',
  otpEmailEnabled: true,
  chatSupportEnabled: true,
  restockNotifyEnabled: true,
  allowRegistration: true,
  otpExpiryMinutes: 5,
  passwordMinLength: 6,
  resetTokenExpiryMinutes: 60,
  pageTitle: 'GC',
  metaDescription: 'Shop clothing and everyday fashion at GC Cloths.',
  metaKeywords: 'clothing, fashion, GC Cloths'
};

@Injectable({ providedIn: 'root' })
export class AppSettingsService {
  private readonly settingsSubject = new BehaviorSubject<AppSettingsState>({ ...APP_SETTINGS_DEFAULTS });
  readonly settings$ = this.settingsSubject.asObservable();

  constructor(
    private http: HttpClient,
    private title: Title,
    private meta: Meta
  ) {}

  current(): AppSettingsState {
    return this.settingsSubject.value;
  }

  get lowStockThreshold(): number {
    return this.current().lowStockThreshold;
  }

  loadPublic(): Observable<AppSettingsState> {
    return this.http.get<any>(`${enviornment.url}settings`).pipe(
      map((res) => ({ ...APP_SETTINGS_DEFAULTS, ...(res?.result || {}) })),
      tap((settings) => {
        this.settingsSubject.next(settings);
        this.applySeo(settings);
      }),
      catchError(() => of(this.current()))
    );
  }

  getAdminSettings(): Observable<any> {
    return this.http.get(`${enviornment.url}admin/settings`, { headers: this.adminHeaders() });
  }

  saveAdminSettings(payload: Partial<AppSettingsState>): Observable<any> {
    return this.http.put(`${enviornment.url}admin/settings`, payload, { headers: this.adminHeaders() });
  }

  applySeo(settings: AppSettingsState = this.current()): void {
    this.title.setTitle(settings.pageTitle || APP_SETTINGS_DEFAULTS.pageTitle);
    this.meta.updateTag({ name: 'description', content: settings.metaDescription || '' });
    this.meta.updateTag({ name: 'keywords', content: settings.metaKeywords || '' });
  }

  private adminHeaders(): HttpHeaders {
    let userId = '';
    try {
      const user = JSON.parse(localStorage.getItem('role') || '{}');
      userId = user?.id || user?._id || '';
    } catch {
      userId = '';
    }
    return new HttpHeaders({ 'x-user-id': userId });
  }
}
