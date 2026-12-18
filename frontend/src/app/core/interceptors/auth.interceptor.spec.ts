import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  const originalApiUrl = environment.apiUrl;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    environment.apiUrl = originalApiUrl;

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting()
      ]
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    environment.apiUrl = originalApiUrl;
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should attach Bearer token for backend API requests when token exists', async () => {
    localStorage.setItem('fixpoint_token', 'abc.def.ghi');

    const promise = firstValueFrom(http.get('http://localhost:8080/auth/me'));
    const req = httpMock.expectOne('http://localhost:8080/auth/me');
    expect(req.request.headers.get('Authorization')).toBe('Bearer abc.def.ghi');
    req.flush({});
    await promise;
  });

  it('should not attach Authorization to public authentication requests', async () => {
    localStorage.setItem('fixpoint_token', 'expired.token.value');

    const promise = firstValueFrom(
      http.post('http://localhost:8080/auth/forgot-password', { email: 'alex@example.com' })
    );
    const req = httpMock.expectOne('http://localhost:8080/auth/forgot-password');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
    await promise;
  });

  it('attaches Bearer token to same-origin relative API requests when apiUrl is empty', async () => {
    environment.apiUrl = '';
    localStorage.setItem('fixpoint_token', 'prod.token.value');

    const promise = firstValueFrom(http.get('/api/employee/reports/55'));
    const req = httpMock.expectOne('/api/employee/reports/55');
    expect(req.request.headers.get('Authorization')).toBe('Bearer prod.token.value');
    req.flush({});
    await promise;
  });

  it('does not attach Authorization header for external requests', async () => {
    localStorage.setItem('fixpoint_token', 'abc.def.ghi');

    const promise = firstValueFrom(http.get('https://example.com/public'));
    const req = httpMock.expectOne('https://example.com/public');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
    await promise;
  });
});
