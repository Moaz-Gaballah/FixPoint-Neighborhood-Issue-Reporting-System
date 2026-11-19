import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ForgotPassword } from './forgot-password';

describe('ForgotPassword', () => {
  let component: ForgotPassword;
  let fixture: ComponentFixture<ForgotPassword>;
  let compiled: HTMLElement;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ForgotPassword],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ForgotPassword);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show confirmation banner when reset request succeeds', () => {
    const form = (component as unknown as { form: ForgotPassword['form'] }).form;
    form.setValue({ email: '  alex@example.com  ' });

    (component as unknown as { onSubmit: () => void }).onSubmit();
    const req = httpMock.expectOne('http://localhost:8080/auth/forgot-password');
    expect(req.request.body).toEqual({ email: 'alex@example.com' });
    req.flush({ message: 'If an account exists for that email, a password reset link is on its way.' });
    fixture.detectChanges();

    const statusBanner = compiled.querySelector('[role="status"]');
    expect(statusBanner?.textContent).toContain('alex@example.com');
  });

  it('should prevent an invalid email from submitting a reset request', () => {
    const form = (component as unknown as { form: ForgotPassword['form'] }).form;
    form.setValue({ email: 'not-an-email' });

    (component as unknown as { onSubmit: () => void }).onSubmit();

    httpMock.expectNone('http://localhost:8080/auth/forgot-password');
    fixture.detectChanges();
    expect(compiled.querySelector('#email-error')?.textContent).toContain('valid email');
  });

  it('should display rate-limit error message on 429', () => {
    const form = (component as unknown as { form: ForgotPassword['form'] }).form;
    form.setValue({ email: 'alex@example.com' });

    (component as unknown as { onSubmit: () => void }).onSubmit();
    const req = httpMock.expectOne('http://localhost:8080/auth/forgot-password');
    req.flush({}, { status: 429, statusText: 'Too Many Requests' });
    fixture.detectChanges();

    const alert = compiled.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Too many attempts');
  });
});
