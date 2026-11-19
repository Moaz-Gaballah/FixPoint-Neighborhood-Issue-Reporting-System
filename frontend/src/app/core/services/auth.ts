import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, tap, throwError } from 'rxjs';

export type UserRole = 'USER' | 'SYSTEM_ADMIN' | 'OPERATOR';

export interface LoginRequest {
  email: string;
  password: string;
  role: UserRole;
  rememberMe: boolean;
}

export interface RegistrationRequest {
  fullName: string;
  email: string;
  phoneNumber: string;
  governorate: string;
  password: string;
}

export interface UserProfile {
  id: number;
  email: string;
  fullName: string;
  role: string;
  emailVerified: boolean;
  phone?: string | null;
  governorate?: string | null;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  userResponse: UserProfile;
}

export interface PasswordResetResponse {
  message?: string;
  success?: boolean;
}

interface ApiErrorPayload {
  detail?: string;
  message?: string;
  errors?: Record<string, string>;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly backendOrigin = 'http://localhost:8080';
  private readonly apiUrl = `${this.backendOrigin}/auth`;

  private readonly currentUserSignal = signal<UserProfile | null>(this.getStoredUser());
  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly isAuthenticated = signal<boolean>(!!this.getStoredToken());

  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/login`, {
        email: credentials.email,
        password: credentials.password,
        role: credentials.role
      })
      .pipe(
        tap((res) => this.handleAuthSuccess(res, credentials.rememberMe)),
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(this.extractErrorMessage(error, 'login')))
        )
      );
  }

  register(payload: RegistrationRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/register`, payload).pipe(
      tap((res) => this.handleAuthSuccess(res, true)),
      catchError((error: HttpErrorResponse) =>
        throwError(() => new Error(this.extractErrorMessage(error, 'register')))
      )
    );
  }

  requestPasswordReset(email: string): Observable<PasswordResetResponse> {
    return this.http
      .post<PasswordResetResponse>(`${this.apiUrl}/forgot-password`, { email })
      .pipe(
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(this.extractErrorMessage(error, 'reset')))
        )
      );
  }

  fetchCurrentUser(): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${this.apiUrl}/me`).pipe(
      tap((user) => {
        const storage = localStorage.getItem('fixpoint_token')
          ? localStorage
          : sessionStorage;
        storage.setItem('fixpoint_user', JSON.stringify(user));
        this.currentUserSignal.set(user);
        this.isAuthenticated.set(true);
      }),
      catchError((error: HttpErrorResponse) =>
        throwError(() => new Error(this.extractErrorMessage(error, 'profile')))
      )
    );
  }

  loginWithGoogle(): void {
    this.redirectTo(`${this.backendOrigin}/oauth2/authorization/google`);
  }

  getToken(): string | null {
    return this.getStoredToken();
  }

  logout(): void {
    localStorage.removeItem('fixpoint_token');
    localStorage.removeItem('fixpoint_user');
    sessionStorage.removeItem('fixpoint_token');
    sessionStorage.removeItem('fixpoint_user');
    this.currentUserSignal.set(null);
    this.isAuthenticated.set(false);
  }

  handleOAuthToken(token: string): void {
    try {
      const segment = token.split('.')[1];
      if (!segment) {
        throw new Error('Malformed token');
      }
      const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
      const payload = JSON.parse(atob(padded)) as Record<string, unknown>;
      const sub = typeof payload['sub'] === 'string' ? payload['sub'] : '';
      const parsedId = Number(payload['userId'] ?? sub);
      const user: UserProfile = {
        id: Number.isFinite(parsedId) ? parsedId : 0,
        email:
          typeof payload['email'] === 'string'
            ? payload['email']
            : sub.includes('@')
              ? sub
              : '',
        fullName:
          typeof payload['fullName'] === 'string' && payload['fullName'].trim()
            ? payload['fullName']
            : 'Neighbour',
        role: typeof payload['role'] === 'string' ? payload['role'] : 'RESIDENT',
        emailVerified: true
      };

      localStorage.setItem('fixpoint_token', token);
      localStorage.setItem('fixpoint_user', JSON.stringify(user));
      this.currentUserSignal.set(user);
      this.isAuthenticated.set(true);
    } catch (error) {
      console.error('Failed to parse OAuth token:', error);
      throw new Error('Invalid authentication token');
    }
  }

  protected redirectTo(url: string): void {
    window.location.assign(url);
  }

  private extractErrorMessage(
    error: HttpErrorResponse,
    context: 'login' | 'register' | 'reset' | 'profile'
  ): string {
    if (error.status === 0) {
      return `Cannot connect to server. Please ensure the backend is running on ${this.backendOrigin}.`;
    }

    const payload = this.parseErrorPayload(error.error);
    const serverDetail = payload?.detail?.trim() || payload?.message?.trim() || '';

    if (error.status === 429) {
      const retryAfter = error.headers?.get('Retry-After')?.trim();
      if (serverDetail) {
        return serverDetail;
      }
      if (retryAfter && /^\d+$/.test(retryAfter)) {
        return `Too many attempts. Please wait ${retryAfter} seconds and try again.`;
      }
      return 'Too many attempts. Please wait a moment and try again.';
    }

    if (payload?.errors && typeof payload.errors === 'object') {
      const fieldMessages = Object.values(payload.errors)
        .map((value) => (typeof value === 'string' ? value.trim() : ''))
        .filter(Boolean);
      if (fieldMessages.length > 0) {
        return fieldMessages.join(' ');
      }
    }

    if (serverDetail) {
      return serverDetail;
    }

    if (error.status === 401) {
      return context === 'login'
        ? 'Incorrect email or password.'
        : 'Your session is invalid or has expired. Please log in again.';
    }

    if (error.status === 403) {
      return context === 'login'
        ? 'This account does not have access for the selected role.'
        : 'You do not have permission to perform this action.';
    }

    if (error.status === 409 && context === 'register') {
      return 'An account with this email already exists.';
    }

    if (context === 'reset' && (error.status === 404 || error.status === 405 || error.status === 501)) {
      return 'Password reset via email is not enabled on the server yet. Please contact Fixpoint support.';
    }

    if (error.status >= 500) {
      return 'Something went wrong on the server. Please try again in a moment.';
    }

    if (context === 'login') {
      return 'Invalid credentials or server unavailable.';
    }
    if (context === 'register') {
      return 'Registration failed. Please try again.';
    }
    if (context === 'reset') {
      return 'We couldn’t send the reset link. Please try again.';
    }
    return 'Unable to load your account details.';
  }

  private parseErrorPayload(raw: unknown): ApiErrorPayload | null {
    if (!raw) {
      return null;
    }
    if (typeof raw === 'string') {
      try {
        return JSON.parse(raw) as ApiErrorPayload;
      } catch {
        return { detail: raw };
      }
    }
    if (typeof raw === 'object') {
      return raw as ApiErrorPayload;
    }
    return null;
  }

  private handleAuthSuccess(response: AuthResponse, rememberMe: boolean): void {
    const storage = rememberMe ? localStorage : sessionStorage;
    storage.setItem('fixpoint_token', response.accessToken);
    storage.setItem('fixpoint_user', JSON.stringify(response.userResponse));
    this.currentUserSignal.set(response.userResponse);
    this.isAuthenticated.set(true);
  }

  private getStoredUser(): UserProfile | null {
    const raw =
      localStorage.getItem('fixpoint_user') || sessionStorage.getItem('fixpoint_user');
    try {
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  private getStoredToken(): string | null {
    return localStorage.getItem('fixpoint_token') || sessionStorage.getItem('fixpoint_token');
  }
}
