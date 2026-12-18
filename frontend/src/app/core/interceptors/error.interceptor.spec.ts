import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { AuthResponse, AuthService } from '../services/auth';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let router: Router;
  const logoutSpy = vi.fn();
  const refreshSpy = vi.fn();

  const originalApiUrl = environment.apiUrl;

  const refreshedResponse: AuthResponse = {
    accessToken: 'fresh-access-token',
    tokenType: 'Bearer',
    expiresInSeconds: 900,
    refreshToken: 'fresh-refresh-token',
    refreshExpiresInSeconds: 2592000,
    userResponse: {
      id: 1,
      email: 'test@example.com',
      fullName: 'Test User',
      role: 'RESIDENT',
      emailVerified: true
    }
  };

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    logoutSpy.mockClear();
    refreshSpy.mockReset();
    refreshSpy.mockReturnValue(throwError(() => new Error('Unexpected refresh')));
    environment.apiUrl = originalApiUrl;

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            logout: logoutSpy,
            refreshSession: refreshSpy
          }
        }
      ]
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    environment.apiUrl = originalApiUrl;
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('logs out and navigates to /error?code=401 on protected backend 401', async () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const promise = firstValueFrom(http.get('http://localhost:8080/api/reports')).catch((err) => err);
    const req = httpMock.expectOne('http://localhost:8080/api/reports');
    req.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    const error = await promise;
    expect(error.status).toBe(401);
    expect(logoutSpy).toHaveBeenCalledTimes(1);
    expect(refreshSpy).not.toHaveBeenCalled();
    expect(navSpy).toHaveBeenCalledWith(['/error'], {
      queryParams: {
        code: '401',
        from: '/'
      }
    });
  });

  it('refreshes the access token and retries the original request once', async () => {
    sessionStorage.setItem('fixpoint_refresh_token', 'old-refresh-token');
    refreshSpy.mockReturnValue(of(refreshedResponse));
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const promise = firstValueFrom(http.get('http://localhost:8080/api/reports'));
    const first = httpMock.expectOne('http://localhost:8080/api/reports');
    first.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    const retry = httpMock.expectOne('http://localhost:8080/api/reports');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer fresh-access-token');
    retry.flush([{ id: 1 }]);

    await expect(promise).resolves.toEqual([{ id: 1 }]);
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(logoutSpy).not.toHaveBeenCalled();
    expect(navSpy).not.toHaveBeenCalled();
  });

  it('logs out and navigates when refreshing the token fails', async () => {
    sessionStorage.setItem('fixpoint_refresh_token', 'expired-refresh-token');
    refreshSpy.mockReturnValue(throwError(() => new Error('Your session has expired.')));
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const promise = firstValueFrom(http.get('http://localhost:8080/api/reports')).catch((err) => err);
    const req = httpMock.expectOne('http://localhost:8080/api/reports');
    req.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    const error = await promise;
    expect(error.status).toBe(401);
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(logoutSpy).toHaveBeenCalledTimes(1);
    expect(navSpy).toHaveBeenCalledWith(['/error'], {
      queryParams: {
        code: '401',
        from: '/'
      }
    });
  });

  it('retries refresh with a newer stored token when another tab rotated it', async () => {
    sessionStorage.setItem('fixpoint_refresh_token', 'old-refresh-token');
    refreshSpy
      .mockImplementationOnce(() => {
        sessionStorage.setItem('fixpoint_refresh_token', 'newer-refresh-token');
        return throwError(() => new Error('Your session has expired.'));
      })
      .mockReturnValueOnce(of(refreshedResponse));
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const promise = firstValueFrom(http.get('http://localhost:8080/api/reports'));
    const first = httpMock.expectOne('http://localhost:8080/api/reports');
    first.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    const retry = httpMock.expectOne('http://localhost:8080/api/reports');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer fresh-access-token');
    retry.flush([{ id: 1 }]);

    await expect(promise).resolves.toEqual([{ id: 1 }]);
    expect(refreshSpy).toHaveBeenCalledTimes(2);
    expect(logoutSpy).not.toHaveBeenCalled();
    expect(navSpy).not.toHaveBeenCalled();
  });

  it('logs out without retrying again when the refreshed request still returns 401', async () => {
    sessionStorage.setItem('fixpoint_refresh_token', 'old-refresh-token');
    refreshSpy.mockReturnValue(of(refreshedResponse));
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const promise = firstValueFrom(http.get('http://localhost:8080/api/reports')).catch((err) => err);
    const first = httpMock.expectOne('http://localhost:8080/api/reports');
    first.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    const retry = httpMock.expectOne('http://localhost:8080/api/reports');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer fresh-access-token');
    retry.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    const error = await promise;
    expect(error.status).toBe(401);
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(logoutSpy).toHaveBeenCalledTimes(1);
    expect(navSpy).toHaveBeenCalledTimes(1);
  });

  it('logs out and redirects on relative protected 401 when apiUrl is empty', async () => {
    environment.apiUrl = '';
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const promise = firstValueFrom(
      http.patch('/api/employee/reports/55/status', { status: 'resolved' })
    ).catch((err) => err);
    const req = httpMock.expectOne('/api/employee/reports/55/status');
    req.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    const error = await promise;
    expect(error.status).toBe(401);
    expect(logoutSpy).toHaveBeenCalledTimes(1);
    expect(navSpy).toHaveBeenCalledWith(['/error'], {
      queryParams: {
        code: '401',
        from: '/'
      }
    });
  });

  it('does not redirect on public relative /auth/login 401 when apiUrl is empty', async () => {
    environment.apiUrl = '';
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const promise = firstValueFrom(
      http.post('/auth/login', { email: 'a@b.com', password: 'wrong' })
    ).catch((err) => err);
    const req = httpMock.expectOne('/auth/login');
    req.flush({ message: 'Bad credentials' }, { status: 401, statusText: 'Unauthorized' });

    const error = await promise;
    expect(error.status).toBe(401);
    expect(logoutSpy).not.toHaveBeenCalled();
    expect(navSpy).not.toHaveBeenCalled();
  });

  it('retries directly with a newer stored access token before refreshing on 401', async () => {
    sessionStorage.setItem('fixpoint_token', 'newer-access-token');
    sessionStorage.setItem('fixpoint_refresh_token', 'refresh-token');
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const promise = firstValueFrom(
      http.get('http://localhost:8080/api/admin/problem-types', {
        headers: { Authorization: 'Bearer stale-access-token' }
      })
    );
    const first = httpMock.expectOne('http://localhost:8080/api/admin/problem-types');
    first.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    const retry = httpMock.expectOne('http://localhost:8080/api/admin/problem-types');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer newer-access-token');
    retry.flush([{ id: 1 }]);

    await expect(promise).resolves.toEqual([{ id: 1 }]);
    expect(refreshSpy).not.toHaveBeenCalled();
    expect(logoutSpy).not.toHaveBeenCalled();
    expect(navSpy).not.toHaveBeenCalled();
  });

  it('does not redirect on public /auth/login 401', async () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const promise = firstValueFrom(
      http.post('http://localhost:8080/auth/login', { email: 'a@b.com', password: 'wrong' })
    ).catch((err) => err);
    const req = httpMock.expectOne('http://localhost:8080/auth/login');
    req.flush({ message: 'Bad credentials' }, { status: 401, statusText: 'Unauthorized' });

    const error = await promise;
    expect(error.status).toBe(401);
    expect(logoutSpy).not.toHaveBeenCalled();
    expect(navSpy).not.toHaveBeenCalled();
  });
});
