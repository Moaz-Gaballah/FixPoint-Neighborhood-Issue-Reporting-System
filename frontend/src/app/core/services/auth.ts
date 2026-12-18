import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, of, shareReplay, tap, throwError } from 'rxjs';

import { messageFromHttpError } from '../auth/api-error';
import {
  clearSession,
  readStoredRefreshToken,
  readStoredToken,
  readStoredUser,
  updateStoredTokens,
  writeSession,
  writeStoredUser
} from '../auth/auth-session';
import { API_ORIGIN, AUTH_API_URL } from '../config/api.config';

export type {
  AuthResponse,
  LoginRequest,
  MessageResponse,
  RegistrationRequest,
  UserProfile,
  UserRole
} from '../auth/auth.models';

import { AuthResponse, LoginRequest, MessageResponse, RegistrationRequest, UserProfile } from '../auth/auth.models';
import { ReportsService } from './reports.service';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly reportsService = inject(ReportsService);

  private readonly currentUserSignal = signal<UserProfile | null>(readStoredUser());
  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly isAuthenticated = signal<boolean>(!!readStoredToken());
  private refreshInFlight: Observable<AuthResponse> | null = null;
  private sessionVersion = 0;

  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${AUTH_API_URL}/login`, {
        email: credentials.email,
        password: credentials.password,
        role: credentials.role
      })
      .pipe(
        tap((response) => this.remember(response, credentials.rememberMe)),
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(messageFromHttpError(error, 'login')))
        )
      );
  }

  register(payload: RegistrationRequest): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${AUTH_API_URL}/register`, payload).pipe(
      catchError((error: HttpErrorResponse) =>
        throwError(() => new Error(messageFromHttpError(error, 'register')))
      )
    );
  }

  verifyEmail(token: string): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${AUTH_API_URL}/verify-email`, { token }).pipe(
      catchError((error: HttpErrorResponse) =>
        throwError(() => new Error(messageFromHttpError(error, 'action')))
      )
    );
  }

  resendVerification(email: string): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${AUTH_API_URL}/resend-verification`, { email }).pipe(
      catchError((error: HttpErrorResponse) =>
        throwError(() => new Error(messageFromHttpError(error, 'action')))
      )
    );
  }

  requestPasswordReset(email: string): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${AUTH_API_URL}/forgot-password`, { email }).pipe(
      catchError((error: HttpErrorResponse) =>
        throwError(() => new Error(messageFromHttpError(error, 'reset')))
      )
    );
  }

  resetPassword(token: string, password: string): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${AUTH_API_URL}/reset-password`, { token, password }).pipe(
      catchError((error: HttpErrorResponse) =>
        throwError(() => new Error(messageFromHttpError(error, 'action')))
      )
    );
  }

  fetchCurrentUser(): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${AUTH_API_URL}/me`).pipe(
      tap((user) => {
        writeStoredUser(user);
        this.currentUserSignal.set(user);
        this.isAuthenticated.set(true);
      }),
      catchError((error: HttpErrorResponse) =>
        throwError(() => new Error(messageFromHttpError(error, 'profile')))
      )
    );
  }

  async loginWithGoogle(): Promise<void> {
    const reachable = await this.isBackendReachable();
    if (!reachable) {
      const currentUrl = this.router.url;
      const from = currentUrl && !currentUrl.startsWith('/error') ? currentUrl : '/login';
      await this.router.navigate(['/error'], {
        queryParams: {
          code: 'offline',
          from,
          message:
            'Unable to reach Fixpoint to start Google sign-in. Check that the server is running and try again.'
        }
      });
      return;
    }

    this.redirectTo(`${API_ORIGIN}/oauth2/authorization/google`);
  }

  protected async isBackendReachable(): Promise<boolean> {
    if (typeof fetch !== 'function') {
      return true;
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 3000) : null;

    try {
      await fetch(`${API_ORIGIN}/auth/me`, {
        method: 'HEAD',
        mode: 'no-cors',
        cache: 'no-store',
        signal: controller?.signal
      });
      return true;
    } catch {
      return false;
    } finally {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
    }
  }

  getToken(): string | null {
    return readStoredToken();
  }

  /**
   * Exchanges the stored refresh token for a new access token and rotated refresh token.
   * Concurrent callers share a single in-flight refresh request.
   */
  refreshSession(): Observable<AuthResponse> {
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }

    const refreshToken = readStoredRefreshToken();
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token is stored for this session.'));
    }

    const requestVersion = this.sessionVersion;

    this.refreshInFlight = this.http
      .post<AuthResponse>(`${AUTH_API_URL}/refresh`, { refreshToken })
      .pipe(
        tap((response) => this.applyRefreshedSession(response, requestVersion)),
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(messageFromHttpError(error, 'refresh')))
        ),
        finalize(() => {
          this.refreshInFlight = null;
        }),
        shareReplay({ bufferSize: 1, refCount: false })
      );

    return this.refreshInFlight;
  }

  logout(): void {
    this.sessionVersion++;
    this.refreshInFlight = null;
    const refreshToken = readStoredRefreshToken();
    clearSession();
    this.currentUserSignal.set(null);
    this.isAuthenticated.set(false);
    this.reportsService.clearReports();

    if (refreshToken) {
      this.http
        .post<MessageResponse>(`${AUTH_API_URL}/logout`, { refreshToken }, { withCredentials: true })
        .pipe(catchError(() => of(null)))
        .subscribe();
    }
  }

  handleOAuthToken(token: string, refreshToken?: string): void {
    this.sessionVersion++;
    const user = profileFromToken(token);
    writeSession(token, user, true, refreshToken);
    this.currentUserSignal.set(user);
    this.isAuthenticated.set(true);
    this.reportsService.clearReports();
  }

  protected redirectTo(url: string): void {
    window.location.assign(url);
  }

  private remember(response: AuthResponse, rememberMe: boolean): void {
    this.sessionVersion++;
    writeSession(
      response.accessToken,
      response.userResponse,
      rememberMe,
      response.refreshToken
    );
    this.currentUserSignal.set(response.userResponse);
    this.isAuthenticated.set(true);
    this.reportsService.clearReports();
  }

  private applyRefreshedSession(response: AuthResponse, requestVersion: number): void {
    if (requestVersion !== this.sessionVersion) {
      return;
    }
    if (response.refreshToken) {
      updateStoredTokens(response.accessToken, response.refreshToken);
    }
    if (response.userResponse) {
      writeStoredUser(response.userResponse);
      this.currentUserSignal.set(response.userResponse);
    }
    this.isAuthenticated.set(true);
  }
}

function profileFromToken(token: string): UserProfile {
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
    return {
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
  } catch (error) {
    console.error('Failed to parse OAuth token:', error);
    throw new Error('Invalid authentication token');
  }
}
