import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { enviornment } from '../../../environment/environment';

export interface MembershipBenefits {
  discountPercentage: number;
  freeShipping: boolean;
  exclusiveOffers: string;
  memberOnlyAccess: boolean;
  rewardPoints: number;
}

export interface MembershipState {
  membershipId: string;
  status: string;
  membershipType: string;
  remainingDays: number;
  eligible: boolean;
  expiryWarning: boolean;
  startDate?: string;
  expiryDate?: string;
  trialStartDate?: string;
  trialExpiryDate?: string;
  paidStartDate?: string;
  paidExpiryDate?: string;
  rewardPoints: number;
  benefits: MembershipBenefits;
  plan?: any;
  history?: any[];
}

@Injectable({ providedIn: 'root' })
export class MembershipService {
  private readonly membershipSubject = new BehaviorSubject<MembershipState | null>(null);
  readonly membership$ = this.membershipSubject.asObservable();

  constructor(private http: HttpClient) {}

  current(): MembershipState | null {
    return this.membershipSubject.value;
  }

  refresh(): Observable<MembershipState | null> {
    const headers = this.authHeaders();
    if (!headers) {
      this.membershipSubject.next(null);
      return of(null);
    }
    return this.http.get<any>(`${enviornment.url}membership/me`, { headers }).pipe(
      map((res) => res?.result || null),
      tap((membership) => this.membershipSubject.next(membership)),
      catchError(() => {
        this.membershipSubject.next(null);
        return of(null);
      })
    );
  }

  getPlans(): Observable<any[]> {
    return this.http.get<any>(`${enviornment.url}membership/plans`).pipe(map((res) => res?.result || []));
  }

  quote(items: any[]): Observable<any> {
    return this.http.post<any>(`${enviornment.url}membership/quote`, { items }, { headers: this.authHeaders() || undefined });
  }

  createPayment(planId: string): Observable<any> {
    return this.http.post<any>(`${enviornment.url}membership/payments/create`, { planId }, { headers: this.authHeaders() || undefined });
  }

  verifyPayment(payload: any): Observable<any> {
    return this.http.post<any>(`${enviornment.url}membership/payments/verify`, payload, { headers: this.authHeaders() || undefined });
  }

  cancelPayment(paymentId: string, failed = false, reason = ''): Observable<any> {
    return this.http.post<any>(
      `${enviornment.url}membership/payments/cancel`,
      { paymentId, failed, reason },
      { headers: this.authHeaders() || undefined }
    );
  }

  cancelMembership(): Observable<any> {
    return this.http.post<any>(`${enviornment.url}membership/cancel`, {}, { headers: this.authHeaders() || undefined });
  }

  sellingPrice(product: any): number {
    const discount = product?.discountPrice;
    if (discount !== null && discount !== undefined && discount !== '') {
      return Number(discount) || 0;
    }
    return Number(product?.price) || 0;
  }

  memberPrice(product: any): number {
    const selling = this.sellingPrice(product);
    const membership = this.current();
    if (!membership?.eligible) {
      return selling;
    }
    let price = selling;
    if (product?.memberPrice !== null && product?.memberPrice !== undefined && product?.memberPrice !== '') {
      price = Math.min(selling, Number(product.memberPrice) || selling);
    }
    const discount = Number(membership.benefits?.discountPercentage || 0);
    if (discount > 0) {
      price = Math.min(price, selling * (1 - discount / 100));
    }
    return this.roundMoney(Math.max(0, price));
  }

  memberSavings(product: any): number {
    const selling = this.sellingPrice(product);
    return this.roundMoney(Math.max(0, selling - this.memberPrice(product)));
  }

  roundMoney(value: number): number {
    return Math.round((Number(value) || 0) * 100) / 100;
  }

  isLocked(product: any): boolean {
    return Boolean(product?.memberOnly) && !this.current()?.eligible;
  }

  authHeaders(): HttpHeaders | null {
    const userId = this.currentUserId();
    if (!userId) return null;
    return new HttpHeaders({ 'x-user-id': userId });
  }

  currentUserId(): string | null {
    if (typeof window === 'undefined') return null;
    try {
      const user = JSON.parse(localStorage.getItem('role') || '{}');
      return user?.id || user?._id || null;
    } catch {
      return null;
    }
  }
}
