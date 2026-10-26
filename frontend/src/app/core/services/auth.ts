import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, delay, of, tap, throwError } from 'rxjs';

export interface LoginRequest {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
}

export interface AuthResponse {
  token: string;
  refreshToken?: string;
  user: UserProfile;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:8080/api/auth';

  // Reactive state management using Angular signals
  private readonly currentUserSignal = signal<UserProfile | null>(this.getStoredUser());
  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly isAuthenticated = signal<boolean>(!!this.getStoredToken());

  /**
   * Performs login request against the Spring Boot backend.
   * Includes fallback mock handling for seamless local development.
   */
  login(credentials: LoginRequest): Observable<AuthResponse> {
    const isMockMode = true; // Set to false to strictly call the live Spring Boot endpoint

    if (isMockMode) {
      const mockResponse: AuthResponse = {
        token: 'mock-jwt-token-fixpoint-xyz123',
        refreshToken: 'mock-refresh-token-456',
        user: {
          id: 'usr_01h8q01293',
          email: credentials.email,
          fullName: 'Community Member'
        }
      };

      return of(mockResponse).pipe(
        delay(600),
        tap((res) => this.handleAuthSuccess(res, credentials.rememberMe))
      );
    }

    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, credentials).pipe(
      tap((res) => this.handleAuthSuccess(res, credentials.rememberMe)),
      catchError((error: HttpErrorResponse) => {
        let errorMsg = 'Invalid credentials or server unavailable.';
        if (error.status === 401) {
          errorMsg = 'Incorrect email or password.';
        } else if (error.error?.message) {
          errorMsg = error.error.message;
        }
        return throwError(() => new Error(errorMsg));
      })
    );
  }

  register(payload: { fullName: string; email: string; password: string }): Observable<any> {
    // Simulating a POST request to http://localhost:8080/api/auth/register
    console.log('Mocking registration for:', payload.email);
    return of({ success: true }).pipe(delay(1000));
  }

  requestPasswordReset(email: string): Observable<any> {
    // Simulating a POST request to http://localhost:8080/api/auth/reset-password
    console.log('Mocking password reset request for:', email);
    return of({ success: true }).pipe(delay(1000));
  }

  loginWithGoogle(): void {
    // Simulating a redirect to your backend's OAuth2 endpoint
    console.log('Redirecting to Google OAuth...');
    // e.g., window.location.href = 'http://localhost:8080/oauth2/authorization/google';
  }

  logout(): void {
    localStorage.removeItem('fixpoint_token');
    localStorage.removeItem('fixpoint_user');
    sessionStorage.removeItem('fixpoint_token');
    sessionStorage.removeItem('fixpoint_user');
    this.currentUserSignal.set(null);
    this.isAuthenticated.set(false);
  }

  private handleAuthSuccess(response: AuthResponse, rememberMe: boolean): void {
    const storage = rememberMe ? localStorage : sessionStorage;
    storage.setItem('fixpoint_token', response.token);
    storage.setItem('fixpoint_user', JSON.stringify(response.user));
    this.currentUserSignal.set(response.user);
    this.isAuthenticated.set(true);
  }

  private getStoredUser(): UserProfile | null {
    const raw = localStorage.getItem('fixpoint_user') || sessionStorage.getItem('fixpoint_user');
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