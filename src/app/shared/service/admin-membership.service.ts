import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { enviornment } from '../../../environment/environment';

@Injectable({ providedIn: 'root' })
export class AdminMembershipService {
  constructor(private http: HttpClient) {}

  private headers(): HttpHeaders {
    let userId = '';
    try {
      const user = JSON.parse(localStorage.getItem('role') || '{}');
      userId = user?.id || user?._id || '';
    } catch {
      userId = '';
    }
    return new HttpHeaders({ 'x-user-id': userId });
  }

  getStats(): Observable<any> {
    return this.http.get(`${enviornment.url}admin/membership/stats`, { headers: this.headers() });
  }

  getSettings(): Observable<any> {
    return this.http.get(`${enviornment.url}admin/membership/settings`, { headers: this.headers() });
  }

  saveSettings(payload: any): Observable<any> {
    return this.http.put(`${enviornment.url}admin/membership/settings`, payload, { headers: this.headers() });
  }

  getPlans(): Observable<any> {
    return this.http.get(`${enviornment.url}admin/membership/plans`, { headers: this.headers() });
  }

  createPlan(payload: any): Observable<any> {
    return this.http.post(`${enviornment.url}admin/membership/plans`, payload, { headers: this.headers() });
  }

  updatePlan(id: string, payload: any): Observable<any> {
    return this.http.put(`${enviornment.url}admin/membership/plans/${id}`, payload, { headers: this.headers() });
  }

  deletePlan(id: string): Observable<any> {
    return this.http.delete(`${enviornment.url}admin/membership/plans/${id}`, { headers: this.headers() });
  }

  getMembers(search = '', status = ''): Observable<any> {
    let params = new HttpParams();
    if (search) params = params.set('search', search);
    if (status) params = params.set('status', status);
    return this.http.get(`${enviornment.url}admin/membership/members`, { headers: this.headers(), params });
  }

  activateMember(id: string, payload: any): Observable<any> {
    return this.http.post(`${enviornment.url}admin/membership/members/${id}/activate`, payload, { headers: this.headers() });
  }
}
