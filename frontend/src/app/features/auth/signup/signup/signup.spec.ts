import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Signup } from './signup';
import { AuthService } from '../../../../core/services/auth';
import { vi } from 'vitest';

describe('Signup', () => {
  let component: Signup;
  let fixture: ComponentFixture<Signup>;
  let compiled: HTMLElement;
  let httpMock: HttpTestingController;
  let router: Router;
  let authService: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Signup],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Signup);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement;
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    authService = TestBed.inject(AuthService);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should not put routerlink on Google signup button', () => {
    const googleButton = Array.from(compiled.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Continue with Google')
    );
    expect(googleButton).toBeTruthy();
    expect(googleButton?.hasAttribute('routerlink')).toBe(false);
  });

  it('should delegate Google signup to AuthService', () => {
    const googleSpy = vi.spyOn(authService, 'loginWithGoogle').mockImplementation(() => {});
    const googleButton = Array.from(compiled.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Continue with Google')
    );
    googleButton?.click();
    expect(googleSpy).toHaveBeenCalled();
  });

  it('should navigate to /landing on successful signup', () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const form = (component as unknown as { form: Signup['form'] }).form;
    form.setValue({
      fullName: 'Alex Morgan',
      email: 'alex@example.com',
      phoneNumber: '01012345678',
      governorate: 'Cairo',
      password: 'Password123',
      acceptTerms: true
    });

    (component as unknown as { onSubmit: () => void }).onSubmit();
    const req = httpMock.expectOne('http://localhost:8080/auth/register');
    req.flush({
      accessToken: 'jwt',
      tokenType: 'Bearer',
      expiresInSeconds: 3600,
      userResponse: {
        id: 1,
        email: 'alex@example.com',
        fullName: 'Alex Morgan',
        role: 'RESIDENT',
        emailVerified: true
      }
    });

    expect(navSpy).toHaveBeenCalledWith(['/landing']);
  });

  it('should display backend ProblemDetail error message on failed signup', () => {
    const form = (component as unknown as { form: Signup['form'] }).form;
    form.setValue({
      fullName: 'Alex Morgan',
      email: 'alex@example.com',
      phoneNumber: '01012345678',
      governorate: 'Cairo',
      password: 'Password123',
      acceptTerms: true
    });

    (component as unknown as { onSubmit: () => void }).onSubmit();
    const req = httpMock.expectOne('http://localhost:8080/auth/register');
    req.flush(
      { status: 409, detail: 'An account with this email already exists.' },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();

    const alert = compiled.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('An account with this email already exists.');
  });
});
