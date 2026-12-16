import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, TimeoutError, throwError } from 'rxjs';
import { catchError, timeout } from 'rxjs/operators';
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
  private readonly requestTimeoutMs = 20000;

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

    const userId = this.currentUserId();
    const headers: Record<string, string> = {};
    if (userId) {
      headers['x-user-id'] = userId;
    }

    return this.http.get<any>(`${enviornment.url}admin/dashboard`, {
      params,
      headers
    }).pipe(
      timeout(this.requestTimeoutMs),
      catchError((error) => {
        if (error instanceof TimeoutError) {
          return throwError(() => ({
            error: { message: 'Dashboard request timed out. Please refresh and try again.' }
          }));
        }
        return throwError(() => error);
      })
    );
  }

  private currentUserId(): string | null {
    if (typeof window === 'undefined') {
      return null;
    }
    try {
      const user = JSON.parse(localStorage.getItem('role') || 'null');
      return user?.id || user?._id || null;
    } catch {
      return null;
    }
  }
}
