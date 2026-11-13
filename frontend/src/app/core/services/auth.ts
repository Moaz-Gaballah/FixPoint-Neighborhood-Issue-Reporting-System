import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, delay, of, tap, throwError } from 'rxjs';

export interface LoginRequest {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface UserProfile {
  id: number;
  email: string;
  fullName: string;
  role: string;
  emailVerified: boolean;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  userResponse: UserProfile;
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
        accessToken: 'mock-jwt-token-fixpoint-xyz123',
        tokenType: 'Bearer',
        expiresInSeconds: 3600,
        userResponse: {
          id: 1,
          email: credentials.email,
          fullName: 'Community Member',
          role: 'RESIDENT',
          emailVerified: true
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

  /**
   * Handles OAuth2 token from callback URL
   * Used after Google OAuth redirect
   */
  handleOAuthToken(token: string): void {
    // Decode the JWT to extract user info (basic parsing without validation)
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const user: UserProfile = {
        id: payload.userId || 0,
        email: payload.sub || '',
        fullName: payload.fullName || 'User',
        role: payload.role || 'RESIDENT',
        emailVerified: true
      };
      
      // Store with rememberMe=true for OAuth users
      localStorage.setItem('fixpoint_token', token);
      localStorage.setItem('fixpoint_user', JSON.stringify(user));
      this.currentUserSignal.set(user);
      this.isAuthenticated.set(true);
    } catch (error) {
      console.error('Failed to parse OAuth token:', error);
      throw new Error('Invalid authentication token');
    }
  }

  private handleAuthSuccess(response: AuthResponse, rememberMe: boolean): void {
    const storage = rememberMe ? localStorage : sessionStorage;
    storage.setItem('fixpoint_token', response.accessToken);
    storage.setItem('fixpoint_user', JSON.stringify(response.userResponse));
    this.currentUserSignal.set(response.userResponse);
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