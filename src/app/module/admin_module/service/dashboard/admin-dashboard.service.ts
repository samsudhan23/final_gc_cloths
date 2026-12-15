import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { enviornment } from '../../../../../environment/environment';

export interface DashboardQuery {
  range: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

@Injectable({
  providedIn: 'root'
})
export class AdminDashboardService {
  constructor(private http: HttpClient) {}

  getDashboard(query: DashboardQuery): Observable<any> {
    let params = new HttpParams().set('range', query.range);
    if (query.from) {
      params = params.set('from', query.from);
    }
    if (query.to) {
      params = params.set('to', query.to);
    }
    if (query.page) {
      params = params.set('page', String(query.page));
    }
    if (query.limit) {
      params = params.set('limit', String(query.limit));
    }

    const user = this.currentUser();
    return this.http.get<any>(`${enviornment.url}admin/dashboard`, {
      params,
      headers: user?.id ? { 'x-user-id': user.id } : {}
    });
  }

  private currentUser(): any {
    if (typeof window === 'undefined') {
      return null;
    }
    try {
      return JSON.parse(localStorage.getItem('role') || 'null');
    } catch {
      return null;
    }
  }
}
