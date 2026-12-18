import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { API_ORIGIN } from '../config/api.config';
import { messageFromHttpError } from '../auth/api-error';
import { ProblemTypeItem } from './employee-reports.service';

export interface ProblemTypePayload {
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  isActive: boolean;
}

export interface ContactSubmission {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  handled: boolean;
  handledAt: string | null;
  handledByUserId: number | null;
  createdAt: string;
}

export interface SpringPage<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first?: boolean;
  last?: boolean;
}

export type StaffRoleOption = 'EMPLOYEE' | 'ADMIN';

export interface CreateStaffPayload {
  fullName: string;
  email: string;
  password: string;
  phone: string | null;
  governorate: string | null;
  role: StaffRoleOption;
}

export interface SystemSettingsPayload {
  duplicateRadiusMeters: number;
  slaHoursDefault: number;
  slaHoursByCategory: Record<string, number>;
}

export interface StaffUserAccount {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  governorate: string | null;
  role: string;
  emailVerified: boolean;
  isActive?: boolean;
  createdAt?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly problemTypesAdminUrl = `${API_ORIGIN}/api/admin/problem-types`;
  private readonly contactAdminUrl = `${API_ORIGIN}/api/admin/contact`;
  private readonly staffUsersUrl = `${API_ORIGIN}/admin/users`;
  private readonly adminUsersApiUrl = `${API_ORIGIN}/api/admin/users`;
  private readonly adminSettingsUrl = `${API_ORIGIN}/api/admin/settings`;

  // ==================== Problem Types CRUD ====================

  listAllProblemTypes(): Observable<ProblemTypeItem[]> {
    return this.http.get<ProblemTypeItem[]>(this.problemTypesAdminUrl).pipe(
      catchError((error: HttpErrorResponse) =>
        throwError(() => new Error(messageFromHttpError(error, 'action')))
      )
    );
  }

  createProblemType(payload: ProblemTypePayload): Observable<ProblemTypeItem> {
    return this.http
      .post<ProblemTypeItem>(this.problemTypesAdminUrl, {
        slug: payload.slug.trim().toLowerCase(),
        name: payload.name.trim(),
        description: payload.description?.trim() || null,
        icon: payload.icon?.trim() || null,
        isActive: payload.isActive
      })
      .pipe(
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(this.formatAdminError(error, 'problemType')))
        )
      );
  }

  updateProblemType(id: number, payload: ProblemTypePayload): Observable<ProblemTypeItem> {
    return this.http
      .put<ProblemTypeItem>(`${this.problemTypesAdminUrl}/${id}`, {
        slug: payload.slug.trim().toLowerCase(),
        name: payload.name.trim(),
        description: payload.description?.trim() || null,
        icon: payload.icon?.trim() || null,
        isActive: payload.isActive
      })
      .pipe(
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(this.formatAdminError(error, 'problemType')))
        )
      );
  }

  deactivateProblemType(id: number): Observable<ProblemTypeItem> {
    return this.http
      .patch<ProblemTypeItem>(`${this.problemTypesAdminUrl}/${id}/deactivate`, {})
      .pipe(
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(messageFromHttpError(error, 'action')))
        )
      );
  }

  // ==================== Contact Inbox ====================

  listContactSubmissions(options: {
    handled?: boolean | null;
    page?: number;
    size?: number;
  } = {}): Observable<SpringPage<ContactSubmission>> {
    let params = new HttpParams()
      .set('page', String(options.page ?? 0))
      .set('size', String(options.size ?? 20));

    if (options.handled === true || options.handled === false) {
      params = params.set('handled', String(options.handled));
    }

    return this.http
      .get<SpringPage<ContactSubmission>>(this.contactAdminUrl, { params })
      .pipe(
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(messageFromHttpError(error, 'action')))
        )
      );
  }

  markContactHandled(id: number): Observable<ContactSubmission> {
    return this.http
      .patch<ContactSubmission>(`${this.contactAdminUrl}/${id}/handled`, {})
      .pipe(
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(messageFromHttpError(error, 'action')))
        )
      );
  }

  // ==================== System Settings ====================

  getSettings(): Observable<SystemSettingsPayload> {
    return this.http.get<SystemSettingsPayload>(this.adminSettingsUrl).pipe(
      catchError((error: HttpErrorResponse) =>
        throwError(() => new Error(messageFromHttpError(error, 'action')))
      )
    );
  }

  updateSettings(payload: SystemSettingsPayload): Observable<SystemSettingsPayload> {
    return this.http.put<SystemSettingsPayload>(this.adminSettingsUrl, payload).pipe(
      catchError((error: HttpErrorResponse) =>
        throwError(() => new Error(messageFromHttpError(error, 'action')))
      )
    );
  }

  // ==================== User Directory & Status ====================

  listUsers(options: {
    role?: string | null;
    active?: boolean | null;
  } = {}): Observable<StaffUserAccount[]> {
    let params = new HttpParams();
    if (options.role) {
      params = params.set('role', options.role);
    }
    if (options.active === true || options.active === false) {
      params = params.set('active', String(options.active));
    }

    return this.http.get<StaffUserAccount[]>(this.adminUsersApiUrl, { params }).pipe(
      catchError((error: HttpErrorResponse) =>
        throwError(() => new Error(messageFromHttpError(error, 'action')))
      )
    );
  }

  updateUserStatus(id: number, active: boolean): Observable<StaffUserAccount> {
    return this.http
      .patch<StaffUserAccount>(`${this.adminUsersApiUrl}/${id}/status`, { active })
      .pipe(
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(messageFromHttpError(error, 'action')))
        )
      );
  }

  // ==================== Staff Account Provisioning ====================

  createStaffAccount(payload: CreateStaffPayload): Observable<StaffUserAccount> {
    const cleanPhone = payload.phone?.trim() || null;
    const cleanGov = payload.governorate?.trim() || null;

    return this.http
      .post<StaffUserAccount>(this.staffUsersUrl, {
        fullName: payload.fullName.trim(),
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
        phone: cleanPhone,
        governorate: cleanGov,
        role: payload.role
      })
      .pipe(
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(this.formatAdminError(error, 'staff')))
        )
      );
  }

  private formatAdminError(
    error: HttpErrorResponse,
    kind: 'problemType' | 'staff'
  ): string {
    if (error.status === 409) {
      const serverMsg = messageFromHttpError(error, 'register');
      if (kind === 'problemType' && serverMsg.includes('email')) {
        return 'An issue type with this slug already exists.';
      }
      return serverMsg;
    }
    return messageFromHttpError(error, kind === 'staff' ? 'register' : 'action');
  }
}
