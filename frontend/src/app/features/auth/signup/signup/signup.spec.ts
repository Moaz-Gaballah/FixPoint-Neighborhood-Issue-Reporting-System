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
    localStorage.clear();
    sessionStorage.clear();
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
    localStorage.clear();
    sessionStorage.clear();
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
    const googleSpy = vi.spyOn(authService, 'loginWithGoogle').mockResolvedValue(undefined);
    const googleButton = Array.from(compiled.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Continue with Google')
    );
    googleButton?.click();
    expect(googleSpy).toHaveBeenCalled();
  });

  it('should ask the user to verify their email instead of logging them in', () => {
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
    req.flush({ message: 'Check your email for a link to verify your account.' });

    fixture.detectChanges();
    expect(navSpy).not.toHaveBeenCalled();
    expect(authService.isAuthenticated()).toBe(false);
    expect(compiled.querySelector('[role="status"]')?.textContent).toContain('alex@example.com');
  });

  it('should resend the verification email and confirm the request in the UI', () => {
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
    httpMock.expectOne('http://localhost:8080/auth/register')
      .flush({ message: 'Check your email for a link to verify your account.' });
    fixture.detectChanges();

    const resendButton = Array.from(compiled.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Resend verification email')
    );
    expect(resendButton).toBeTruthy();
    resendButton?.click();

    const request = httpMock.expectOne('http://localhost:8080/auth/resend-verification');
    expect(request.request.body).toEqual({ email: 'alex@example.com' });
    request.flush({ message: 'If an unverified account exists for that email, a verification link is on its way.' });
    fixture.detectChanges();

    expect(compiled.querySelector('[role="status"]')?.textContent)
      .toContain('a new link is on its way');
  });

  it('should block an invalid email before submitting signup', () => {
    const form = (component as unknown as { form: Signup['form'] }).form;
    form.setValue({
      fullName: 'Alex Morgan',
      email: 'not-an-email',
      phoneNumber: '01012345678',
      governorate: 'Cairo',
      password: 'Password123',
      acceptTerms: true
    });

    (component as unknown as { onSubmit: () => void }).onSubmit();
    httpMock.expectNone('http://localhost:8080/auth/register');
    fixture.detectChanges();
    expect(compiled.querySelector('#email-error')?.textContent).toContain('valid email');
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
