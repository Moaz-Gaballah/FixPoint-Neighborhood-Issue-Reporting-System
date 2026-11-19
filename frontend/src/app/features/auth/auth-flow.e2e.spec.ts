import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { routes } from '../../app.routes';

@Component({
  standalone: true,
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
class AuthenticationE2EHost {}

describe('Authentication route E2E', () => {
  let fixture: ComponentFixture<AuthenticationE2EHost>;
  let router: Router;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [AuthenticationE2EHost],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(AuthenticationE2EHost);
    router = TestBed.inject(Router);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('routes signup through email verification without creating an authenticated session', async () => {
    await router.navigateByUrl('/signup');
    fixture.detectChanges();

    setValue('#fullName', 'Alex Morgan');
    setValue('#email', '  alex@example.com  ');
    setValue('#phoneNumber', '01012345678');
    setValue('#governorate', 'Cairo', 'change');
    setValue('#password', 'Password123');
    setChecked('input[type="checkbox"]', true);
    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );

    const signupRequest = httpMock.expectOne('http://localhost:8080/auth/register');
    expect(signupRequest.request.body.email).toBe('alex@example.com');
    signupRequest.flush({ message: 'Check your email for a link to verify your account.' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Check your inbox to verify your email.');
    expect(localStorage.getItem('fixpoint_token')).toBeNull();
    expect(sessionStorage.getItem('fixpoint_token')).toBeNull();

    await router.navigateByUrl('/verify-email?token=verification-token');
    fixture.detectChanges();
    const verificationRequest = httpMock.expectOne('http://localhost:8080/auth/verify-email');
    expect(verificationRequest.request.body).toEqual({ token: 'verification-token' });
    verificationRequest.flush({ message: 'Your email has been verified. You can now log in.' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Your email has been verified.');
  });

  it('routes forgot-password through reset-password and displays success', async () => {
    await router.navigateByUrl('/forgot-password');
    fixture.detectChanges();

    setValue('#email', 'alex@example.com');
    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    httpMock.expectOne('http://localhost:8080/auth/forgot-password').flush({
      message: 'If an account exists for that email, a password reset link is on its way.',
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('a reset link is on its way');

    await router.navigateByUrl('/reset-password?token=password-reset-token');
    fixture.detectChanges();
    setValue('#password', 'NewPassword456');
    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    const resetRequest = httpMock.expectOne('http://localhost:8080/auth/reset-password');
    expect(resetRequest.request.body).toEqual({
      token: 'password-reset-token',
      password: 'NewPassword456',
    });
    resetRequest.flush({ message: 'Your password has been reset. You can now log in.' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Your password has been reset.');
  });

  it('shows a clear UI error when Google cannot verify the email', async () => {
    await router.navigateByUrl('/auth/callback?error=email_not_verified');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent)
      .toContain('Google could not confirm this email address.');
  });

  function setValue(selector: string, value: string, eventType = 'input'): void {
    const input = fixture.nativeElement.querySelector(selector) as
      | HTMLInputElement
      | HTMLSelectElement
      | null;
    if (!input) {
      throw new Error(`Could not find ${selector} in the active auth route`);
    }
    input.value = value;
    input.dispatchEvent(new Event(eventType, { bubbles: true }));
    fixture.detectChanges();
  }

  function setChecked(selector: string, checked: boolean): void {
    const input = fixture.nativeElement.querySelector(selector) as HTMLInputElement | null;
    if (!input) {
      throw new Error(`Could not find ${selector} in the active auth route`);
    }
    input.checked = checked;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
  }
});
