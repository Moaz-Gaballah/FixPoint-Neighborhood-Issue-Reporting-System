import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { AuthService, LoginRequest, AuthResponse, UserProfile } from './auth';
import { ReportsService } from './reports.service';
import { firstValueFrom } from 'rxjs';
import { vi } from 'vitest';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  const mockUser: UserProfile = {
    id: 123,
    email: 'test@example.com',
    fullName: 'Test User',
    role: 'RESIDENT',
    emailVerified: true
  };

  const mockAuthResponse: AuthResponse = {
    accessToken: 'mock-jwt-token',
    tokenType: 'Bearer',
    expiresInSeconds: 900,
    refreshToken: 'mock-refresh-token',
    refreshExpiresInSeconds: 2592000,
    userResponse: mockUser
  };

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  function loginWithResponse(credentials: LoginRequest): Promise<AuthResponse> {
    const result = firstValueFrom(service.login(credentials));
    const request = httpMock.expectOne('http://localhost:8080/auth/login');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      email: credentials.email,
      password: credentials.password,
      role: credentials.role
    });
    request.flush(mockAuthResponse);
    return result;
  }

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('Initial State', () => {
    it('should have null currentUser initially', () => {
      expect(service.currentUser()).toBeNull();
    });

    it('should not be authenticated initially', () => {
      expect(service.isAuthenticated()).toBeFalsy();
    });
  });

  describe('login()', () => {
    const credentials: LoginRequest = {
      email: 'test@example.com',
      password: 'password123',
      role: 'USER',
      rememberMe: false
    };

    it('should successfully login with valid credentials', async () => {
      const result = await loginWithResponse(credentials);

      expect(result).toBeDefined();
      expect(result.accessToken).toBeDefined();
      expect(result.userResponse.email).toBe(credentials.email);
      expect(service.isAuthenticated()).toBeTruthy();
    });

    it('should store token in sessionStorage when rememberMe is false', async () => {
      await loginWithResponse(credentials);

      expect(sessionStorage.getItem('fixpoint_token')).toBeTruthy();
      expect(sessionStorage.getItem('fixpoint_user')).toBeTruthy();
      expect(sessionStorage.getItem('fixpoint_refresh_token')).toBe('mock-refresh-token');
      expect(localStorage.getItem('fixpoint_token')).toBeNull();
      expect(localStorage.getItem('fixpoint_refresh_token')).toBeNull();
    });

    it('should store token in localStorage when rememberMe is true', async () => {
      await loginWithResponse({ ...credentials, rememberMe: true });

      expect(localStorage.getItem('fixpoint_token')).toBeTruthy();
      expect(localStorage.getItem('fixpoint_user')).toBeTruthy();
      expect(localStorage.getItem('fixpoint_refresh_token')).toBe('mock-refresh-token');
      expect(sessionStorage.getItem('fixpoint_token')).toBeNull();
      expect(sessionStorage.getItem('fixpoint_refresh_token')).toBeNull();
    });

    it('should update currentUser signal on successful login', async () => {
      expect(service.currentUser()).toBeNull();

      await loginWithResponse(credentials);

      const user = service.currentUser();
      expect(user).toBeDefined();
      expect(user?.email).toBe(credentials.email);
    });

    it('should surface Spring ProblemDetail detail on 401 login error', async () => {
      const promise = firstValueFrom(service.login(credentials));
      const request = httpMock.expectOne('http://localhost:8080/auth/login');
      request.flush(
        { status: 401, detail: 'Incorrect email or password.' },
        { status: 401, statusText: 'Unauthorized' }
      );

      await expect(promise).rejects.toThrow('Incorrect email or password.');
    });

    it('should surface role mismatch message on 403 login error', async () => {
      const promise = firstValueFrom(service.login({ ...credentials, role: 'SYSTEM_ADMIN' }));
      const request = httpMock.expectOne('http://localhost:8080/auth/login');
      request.flush(
        { status: 403, detail: 'This account does not have access for role: SYSTEM_ADMIN' },
        { status: 403, statusText: 'Forbidden' }
      );

      await expect(promise).rejects.toThrow(
        'This account does not have access for role: SYSTEM_ADMIN'
      );
    });

    it('should surface rate limit message with Retry-After on 429', async () => {
      const promise = firstValueFrom(service.login(credentials));
      const request = httpMock.expectOne('http://localhost:8080/auth/login');
      request.flush(
        {},
        {
          status: 429,
          statusText: 'Too Many Requests',
          headers: new HttpHeaders({ 'Retry-After': '45' })
        }
      );

      await expect(promise).rejects.toThrow(
        'Too many attempts. Please wait 45 seconds and try again.'
      );
    });

    it('should surface ProblemDetail detail on 429 rate limit', async () => {
      const promise = firstValueFrom(service.login(credentials));
      const request = httpMock.expectOne('http://localhost:8080/auth/login');
      request.flush(
        { status: 429, detail: 'Too many login attempts. Try again in 1 minute.' },
        { status: 429, statusText: 'Too Many Requests' }
      );

      await expect(promise).rejects.toThrow('Too many login attempts. Try again in 1 minute.');
    });

    it('should surface offline server message on status 0', async () => {
      const promise = firstValueFrom(service.login(credentials));
      const request = httpMock.expectOne('http://localhost:8080/auth/login');
      request.error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });

      await expect(promise).rejects.toThrow('Cannot connect to server');
    });
  });

  describe('requestPasswordReset()', () => {
    it('should not report an expired session when the public reset request returns 401', async () => {
      const promise = firstValueFrom(service.requestPasswordReset('test@example.com'));
      const request = httpMock.expectOne('http://localhost:8080/auth/forgot-password');
      request.flush({}, { status: 401, statusText: 'Unauthorized' });

      await expect(promise).rejects.toThrow('We couldn’t send the reset link. Please try again.');
    });
  });

  describe('logout()', () => {
    beforeEach(async () => {
      await loginWithResponse({
        email: 'test@example.com',
        password: 'password123',
        role: 'USER',
        rememberMe: true
      });
    });

    function expectLogoutRequest(): void {
      const request = httpMock.expectOne('http://localhost:8080/auth/logout');
      expect(request.request.method).toBe('POST');
      expect(request.request.withCredentials).toBe(true);
      expect(request.request.body).toEqual({ refreshToken: 'mock-refresh-token' });
      request.flush({ message: 'Signed out.' });
    }

    it('should clear accessible cookies on logout', () => {
      document.cookie = 'fixpoint_test_cookie=abc; path=/';
      expect(document.cookie).toContain('fixpoint_test_cookie=abc');

      service.logout();
      expectLogoutRequest();

      expect(document.cookie).not.toContain('fixpoint_test_cookie');
    });

    it('should clear authentication state and revoke the refresh token', () => {
      expect(service.isAuthenticated()).toBeTruthy();
      expect(service.currentUser()).toBeDefined();

      service.logout();
      expectLogoutRequest();

      expect(service.isAuthenticated()).toBeFalsy();
      expect(service.currentUser()).toBeNull();
      expect(localStorage.getItem('fixpoint_refresh_token')).toBeNull();
      expect(sessionStorage.getItem('fixpoint_refresh_token')).toBeNull();
    });

    it('should remove tokens from storage and clear reports', () => {
      const reportsService = TestBed.inject(ReportsService);
      reportsService.createReport({
        category: 'pothole',
        title: 'Road issue',
        description: 'Deep pothole',
        address: 'Main St',
        latitude: 30.0,
        longitude: 31.0,
        visibility: 'public'
      });
      expect(reportsService.reports().length).toBe(1);

      expect(localStorage.getItem('fixpoint_token')).toBeTruthy();
      expect(localStorage.getItem('fixpoint_refresh_token')).toBe('mock-refresh-token');

      service.logout();
      expectLogoutRequest();

      expect(localStorage.getItem('fixpoint_token')).toBeNull();
      expect(sessionStorage.getItem('fixpoint_token')).toBeNull();
      expect(localStorage.getItem('fixpoint_refresh_token')).toBeNull();
      expect(sessionStorage.getItem('fixpoint_refresh_token')).toBeNull();
      expect(reportsService.reports().length).toBe(0);
    });
  });

  describe('refreshSession()', () => {
    const refreshedResponse: AuthResponse = {
      accessToken: 'fresh-access-token',
      tokenType: 'Bearer',
      expiresInSeconds: 900,
      refreshToken: 'fresh-refresh-token',
      refreshExpiresInSeconds: 2592000,
      userResponse: mockUser
    };

    it('should fail without making a request when no refresh token is stored', async () => {
      await expect(firstValueFrom(service.refreshSession())).rejects.toThrow(
        'No refresh token is stored for this session.'
      );
    });

    it('should rotate tokens and update the active storage', async () => {
      sessionStorage.setItem('fixpoint_token', 'old-access-token');
      sessionStorage.setItem('fixpoint_refresh_token', 'old-refresh-token');

      const promise = firstValueFrom(service.refreshSession());
      const request = httpMock.expectOne('http://localhost:8080/auth/refresh');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual({ refreshToken: 'old-refresh-token' });
      request.flush(refreshedResponse);

      const response = await promise;
      expect(response.accessToken).toBe('fresh-access-token');
      expect(response.refreshToken).toBe('fresh-refresh-token');
      expect(sessionStorage.getItem('fixpoint_token')).toBe('fresh-access-token');
      expect(sessionStorage.getItem('fixpoint_refresh_token')).toBe('fresh-refresh-token');
      expect(localStorage.getItem('fixpoint_token')).toBeNull();
      expect(service.isAuthenticated()).toBe(true);
    });

    it('should share a single refresh request between concurrent callers', async () => {
      sessionStorage.setItem('fixpoint_token', 'old-access-token');
      sessionStorage.setItem('fixpoint_refresh_token', 'old-refresh-token');

      const first = firstValueFrom(service.refreshSession());
      const second = firstValueFrom(service.refreshSession());
      const request = httpMock.expectOne('http://localhost:8080/auth/refresh');
      request.flush(refreshedResponse);

      const [firstResponse, secondResponse] = await Promise.all([first, second]);
      expect(firstResponse.accessToken).toBe('fresh-access-token');
      expect(secondResponse.accessToken).toBe('fresh-access-token');
    });

    it('should surface the server message when refresh is rejected', async () => {
      sessionStorage.setItem('fixpoint_refresh_token', 'expired-refresh-token');

      const promise = firstValueFrom(service.refreshSession());
      const request = httpMock.expectOne('http://localhost:8080/auth/refresh');
      request.flush(
        { status: 401, detail: 'Your session has expired. Please log in again.' },
        { status: 401, statusText: 'Unauthorized' }
      );

      await expect(promise).rejects.toThrow('Your session has expired. Please log in again.');
    });
  });

  describe('register()', () => {
    const payload = {
      fullName: 'New User',
      email: 'newuser@example.com',
      phoneNumber: '01012345678',
      governorate: 'Cairo',
      password: 'password123'
    };

    it('should call register endpoint', async () => {
      const result = firstValueFrom(service.register(payload));
      const request = httpMock.expectOne('http://localhost:8080/auth/register');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual(payload);
      request.flush({ message: 'Check your email for a link to verify your account.' });

      expect(await result).toEqual({ message: 'Check your email for a link to verify your account.' });
      expect(service.isAuthenticated()).toBeFalsy();
    });

    it('should extract ProblemDetail field validation errors on 400', async () => {
      const promise = firstValueFrom(service.register(payload));
      const request = httpMock.expectOne('http://localhost:8080/auth/register');
      request.flush(
        {
          status: 400,
          detail: 'Please check the highlighted fields',
          errors: {
            password: 'Use 8 to 72 characters.',
            phone: 'Enter a valid phone number.'
          }
        },
        { status: 400, statusText: 'Bad Request' }
      );

      await expect(promise).rejects.toThrow('Use 8 to 72 characters. Enter a valid phone number.');
    });

    it('should extract duplicate email detail on 409', async () => {
      const promise = firstValueFrom(service.register(payload));
      const request = httpMock.expectOne('http://localhost:8080/auth/register');
      request.flush(
        { status: 409, detail: 'An account with this email already exists.' },
        { status: 409, statusText: 'Conflict' }
      );

      await expect(promise).rejects.toThrow('An account with this email already exists.');
    });
  });

  describe('requestPasswordReset()', () => {
    it('should call password reset endpoint', async () => {
      const email = 'test@example.com';
      const promise = firstValueFrom(service.requestPasswordReset(email));

      const request = httpMock.expectOne('http://localhost:8080/auth/forgot-password');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual({ email });
      request.flush({ message: 'If an account exists for that email, a password reset link is on its way.' });

      const result = await promise;
      expect(result.message).toContain('If an account exists');
    });

    it('should surface API errors from password reset requests', async () => {
      const promise = firstValueFrom(service.requestPasswordReset('test@example.com'));

      const request = httpMock.expectOne('http://localhost:8080/auth/forgot-password');
      request.flush({}, { status: 404, statusText: 'Not Found' });

      await expect(promise).rejects.toThrow('We couldn’t send the reset link. Please try again.');
    });
  });

  describe('email account actions', () => {
    it('should resend an email verification link', async () => {
      const promise = firstValueFrom(service.resendVerification('test@example.com'));
      const request = httpMock.expectOne('http://localhost:8080/auth/resend-verification');
      expect(request.request.body).toEqual({ email: 'test@example.com' });
      request.flush({ message: 'If an unverified account exists for that email, a verification link is on its way.' });

      expect((await promise).message).toContain('verification link');
    });

    it('should submit a verification token', async () => {
      const promise = firstValueFrom(service.verifyEmail('verify-token'));
      const request = httpMock.expectOne('http://localhost:8080/auth/verify-email');
      expect(request.request.body).toEqual({ token: 'verify-token' });
      request.flush({ message: 'Your email has been verified. You can now log in.' });

      expect((await promise).message).toContain('verified');
    });

    it('should submit a password reset token and new password', async () => {
      const promise = firstValueFrom(service.resetPassword('reset-token', 'new-password'));
      const request = httpMock.expectOne('http://localhost:8080/auth/reset-password');
      expect(request.request.body).toEqual({ token: 'reset-token', password: 'new-password' });
      request.flush({ message: 'Your password has been reset. You can now log in.' });

      expect((await promise).message).toContain('reset');
    });
  });

  describe('OAuth & Profile', () => {
    it('should decode base64url JWT tokens matching backend format', () => {
      const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
      const payload = btoa(JSON.stringify({ sub: '42', role: 'RESIDENT' }))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
      const token = `${header}.${payload}.sig`;

      service.handleOAuthToken(token, 'oauth-refresh-token');

      expect(service.isAuthenticated()).toBe(true);
      expect(service.currentUser()?.id).toBe(42);
      expect(service.currentUser()?.role).toBe('RESIDENT');
      expect(localStorage.getItem('fixpoint_token')).toBe(token);
      expect(localStorage.getItem('fixpoint_refresh_token')).toBe('oauth-refresh-token');
    });

    it('should fetch current user profile from /auth/me', async () => {
      localStorage.setItem('fixpoint_token', 'jwt-abc');

      const promise = firstValueFrom(service.fetchCurrentUser());
      const request = httpMock.expectOne('http://localhost:8080/auth/me');
      expect(request.request.method).toBe('GET');
      request.flush(mockUser);

      const user = await promise;
      expect(user).toEqual(mockUser);
      expect(service.currentUser()).toEqual(mockUser);
    });

    it('should redirect to Google OAuth authorization endpoint when backend is reachable', async () => {
      vi.spyOn(
        service as unknown as { isBackendReachable: () => Promise<boolean> },
        'isBackendReachable'
      ).mockResolvedValue(true);
      const redirectSpy = vi
        .spyOn(service as unknown as { redirectTo: (url: string) => void }, 'redirectTo')
        .mockImplementation(() => {});

      await service.loginWithGoogle();

      expect(redirectSpy).toHaveBeenCalledWith(
        'http://localhost:8080/oauth2/authorization/google'
      );
    });

    it('should navigate to /error?code=offline when backend is unreachable during Google OAuth', async () => {
      vi.spyOn(
        service as unknown as { isBackendReachable: () => Promise<boolean> },
        'isBackendReachable'
      ).mockResolvedValue(false);
      const redirectSpy = vi
        .spyOn(service as unknown as { redirectTo: (url: string) => void }, 'redirectTo')
        .mockImplementation(() => {});
      const router = TestBed.inject(Router);
      const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

      await service.loginWithGoogle();

      expect(redirectSpy).not.toHaveBeenCalled();
      expect(navSpy).toHaveBeenCalledWith(['/error'], {
        queryParams: expect.objectContaining({
          code: 'offline'
        })
      });
    });
  });
});
