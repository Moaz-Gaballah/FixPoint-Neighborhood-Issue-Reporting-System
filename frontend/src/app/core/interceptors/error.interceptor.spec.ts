import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let router: Router;
  const logoutSpy = vi.fn();

  const originalApiUrl = environment.apiUrl;

  beforeEach(() => {
    logoutSpy.mockClear();
    environment.apiUrl = originalApiUrl;

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            logout: logoutSpy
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
  });

  it('logs out and navigates to /error?code=401 on protected backend 401', async () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const promise = firstValueFrom(http.get('http://localhost:8080/api/reports')).catch((err) => err);
    const req = httpMock.expectOne('http://localhost:8080/api/reports');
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
