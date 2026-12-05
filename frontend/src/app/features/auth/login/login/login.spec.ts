import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { LoginComponent } from './login';
import { AuthService } from '../../../../core/services/auth';
import { vi } from 'vitest';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let compiled: HTMLElement;
  let httpMock: HttpTestingController;
  let authService: AuthService;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement;
    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  describe('Component Initialization', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize with valid form', () => {
      expect(component.loginForm).toBeDefined();
      expect(component.loginForm.valid).toBeFalsy();
    });

    it('should have role, email, password, and rememberMe controls', () => {
      expect(component.loginForm.controls.role).toBeDefined();
      expect(component.loginForm.controls.email).toBeDefined();
      expect(component.loginForm.controls.password).toBeDefined();
      expect(component.loginForm.controls.rememberMe).toBeDefined();
    });

    it('should initialize signals with correct default values', () => {
      expect(component.showPassword()).toBeFalsy();
      expect(component.isSubmitting()).toBeFalsy();
      expect(component.errorMessage()).toBeNull();
    });
  });

  describe('Template Rendering', () => {
    it('should display the header text', () => {
      const header = compiled.querySelector('h2');
      expect(header?.textContent).toContain('Welcome back');
    });

    it('should display the tagline', () => {
      expect(compiled.textContent).toContain('Your street. Your say.');
    });

    it('should render Google login button', () => {
      const buttons = Array.from(compiled.querySelectorAll('button'));
      const googleBtn = buttons.find(btn => btn.textContent?.includes('Continue with Google'));
      expect(googleBtn).toBeTruthy();
    });

    it('should render email input field', () => {
      const emailInput = compiled.querySelector('input[type="email"]');
      expect(emailInput).toBeTruthy();
      expect(emailInput?.getAttribute('placeholder')).toBe('you@example.com');
    });

    it('should render all sign-in roles', () => {
      const options = Array.from(compiled.querySelectorAll('input[type="radio"][formControlName="role"]'));
      expect(options.length).toBe(3);
      expect(options.map((option) => option.parentElement?.textContent?.trim())).toEqual([
        'User',
        'System Admin',
        'Operator'
      ]);
    });

    it('should render password input field', () => {
      const passwordInput = compiled.querySelector('input[id="password"]');
      expect(passwordInput).toBeTruthy();
    });

    it('should render remember me checkbox', () => {
      const checkbox = compiled.querySelector('input[type="checkbox"]');
      expect(checkbox).toBeTruthy();
    });

    it('should render forgot password link', () => {
      const forgotLink = compiled.querySelector('a[routerLink="/forgot-password"]');
      expect(forgotLink).toBeTruthy();
    });

    it('should render sign up link', () => {
      const signupLink = compiled.querySelector('a[routerLink="/signup"]');
      expect(signupLink).toBeTruthy();
    });

    it('should render submit button', () => {
      const submitBtn = Array.from(compiled.querySelectorAll('button[type="submit"]'));
      expect(submitBtn.length).toBeGreaterThan(0);
    });
  });

  describe('Form Validation', () => {
    it('should mark email as invalid when empty', () => {
      const email = component.loginForm.controls.email;
      expect(email.valid).toBeFalsy();
      expect(email.hasError('required')).toBeTruthy();
    });

    it('should mark email as invalid with incorrect format', () => {
      const email = component.loginForm.controls.email;
      email.setValue('invalid-email');
      expect(email.valid).toBeFalsy();
      expect(email.hasError('email')).toBeTruthy();
    });

    it('should mark email as valid with correct format', () => {
      const email = component.loginForm.controls.email;
      email.setValue('test@example.com');
      expect(email.valid).toBeTruthy();
    });

    it('should mark password as invalid when empty', () => {
      const password = component.loginForm.controls.password;
      expect(password.valid).toBeFalsy();
      expect(password.hasError('required')).toBeTruthy();
    });

    it('should mark password as invalid when too short', () => {
      const password = component.loginForm.controls.password;
      password.setValue('12345');
      expect(password.valid).toBeFalsy();
      expect(password.hasError('minlength')).toBeTruthy();
    });

    it('should mark password as valid with correct length', () => {
      const password = component.loginForm.controls.password;
      password.setValue('password123');
      expect(password.valid).toBeTruthy();
    });

    it('should mark form as valid when all fields are correct', () => {
      component.loginForm.patchValue({
        role: 'USER',
        email: 'test@example.com',
        password: 'password123',
        rememberMe: false
      });
      expect(component.loginForm.valid).toBeTruthy();
    });
  });

  describe('Password Visibility Toggle', () => {
    it('should toggle password visibility', () => {
      expect(component.showPassword()).toBeFalsy();

      component.togglePasswordVisibility();
      expect(component.showPassword()).toBeTruthy();

      component.togglePasswordVisibility();
      expect(component.showPassword()).toBeFalsy();
    });

    it('should change input type when toggling visibility', () => {
      const passwordInput = compiled.querySelector('#password') as HTMLInputElement;
      expect(passwordInput.type).toBe('password');

      component.togglePasswordVisibility();
      fixture.detectChanges();
      expect(passwordInput.type).toBe('text');

      component.togglePasswordVisibility();
      fixture.detectChanges();
      expect(passwordInput.type).toBe('password');
    });
  });

  describe('Form State Management', () => {
    it('should have rememberMe unchecked by default', () => {
      expect(component.loginForm.controls.rememberMe.value).toBeFalsy();
    });

    it('should not submit when form is invalid', () => {
      component.loginForm.patchValue({ email: '' });
      component.onSubmit();

      expect(component.loginForm.controls.email.touched).toBeTruthy();
    });

    it('should navigate to /landing on successful login', () => {
      const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
      component.loginForm.patchValue({
        role: 'USER',
        email: 'alex@example.com',
        password: 'password123',
        rememberMe: false
      });

      component.onSubmit();
      const req = httpMock.expectOne('http://localhost:8080/auth/login');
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

      expect(navSpy).toHaveBeenCalledWith('/landing');
      expect(component.isSubmitting()).toBe(false);
    });

    it('should navigate to /employee when an EMPLOYEE logs in', () => {
      const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
      component.loginForm.patchValue({
        role: 'OPERATOR',
        email: 'staff@city.gov.eg',
        password: 'password123',
        rememberMe: false
      });

      component.onSubmit();
      const req = httpMock.expectOne('http://localhost:8080/auth/login');
      req.flush({
        accessToken: 'jwt',
        tokenType: 'Bearer',
        expiresInSeconds: 3600,
        userResponse: {
          id: 2,
          email: 'staff@city.gov.eg',
          fullName: 'City Staff',
          role: 'EMPLOYEE',
          emailVerified: true
        }
      });

      expect(navSpy).toHaveBeenCalledWith('/employee');
    });

    it('should navigate to /admin when an ADMIN logs in', () => {
      const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
      component.loginForm.patchValue({
        role: 'SYSTEM_ADMIN',
        email: 'admin@city.gov.eg',
        password: 'password123',
        rememberMe: false
      });

      component.onSubmit();
      const req = httpMock.expectOne('http://localhost:8080/auth/login');
      req.flush({
        accessToken: 'jwt',
        tokenType: 'Bearer',
        expiresInSeconds: 3600,
        userResponse: {
          id: 3,
          email: 'admin@city.gov.eg',
          fullName: 'City Admin',
          role: 'ADMIN',
          emailVerified: true
        }
      });

      expect(navSpy).toHaveBeenCalledWith('/admin');
    });

    it('should delegate Google login to AuthService', () => {
      const googleSpy = vi.spyOn(authService, 'loginWithGoogle').mockImplementation(() => {});
      component.onGoogleLogin();
      expect(googleSpy).toHaveBeenCalled();
    });
  });

  describe('Error Display', () => {
    it('should not show email error initially', () => {
      const errorMsg = compiled.querySelector('#email-error');
      expect(errorMsg).toBeNull();
    });

    it('should show email required error when touched', () => {
      const email = component.loginForm.controls.email;
      email.markAsTouched();
      fixture.detectChanges();

      const errorMsg = compiled.querySelector('#email-error');
      expect(errorMsg?.textContent).toContain('Email is required');
    });

    it('should display authentication error message', () => {
      component.errorMessage.set('Invalid credentials');
      fixture.detectChanges();

      const errorAlert = compiled.querySelector('[role="alert"]');
      expect(errorAlert).toBeTruthy();
      expect(errorAlert?.textContent).toContain('Invalid credentials');
    });

    it('should show rate limit error alert on HTTP 429', () => {
      component.loginForm.patchValue({
        role: 'USER',
        email: 'alex@example.com',
        password: 'password123',
        rememberMe: false
      });

      component.onSubmit();
      const req = httpMock.expectOne('http://localhost:8080/auth/login');
      req.flush({}, { status: 429, statusText: 'Too Many Requests' });
      fixture.detectChanges();

      const errorAlert = compiled.querySelector('[role="alert"]');
      expect(errorAlert?.textContent).toContain('Too many attempts');
    });
  });
});
