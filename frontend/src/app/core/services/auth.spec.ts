import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { AuthService, LoginRequest, AuthResponse, UserProfile } from './auth';
import { firstValueFrom } from 'rxjs';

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
    expiresInSeconds: 3600,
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
    it('should successfully login with valid credentials', async () => {
      const credentials: LoginRequest = {
        email: 'test@example.com',
        password: 'password123',
        rememberMe: false
      };

      const result = await firstValueFrom(service.login(credentials));
      
      expect(result).toBeDefined();
      expect(result.accessToken).toBeDefined();
      expect(result.userResponse.email).toBe(credentials.email);
      expect(service.isAuthenticated()).toBeTruthy();
    });

    it('should store token in sessionStorage when rememberMe is false', async () => {
      const credentials: LoginRequest = {
        email: 'test@example.com',
        password: 'password123',
        rememberMe: false
      };

      await firstValueFrom(service.login(credentials));
      
      expect(sessionStorage.getItem('fixpoint_token')).toBeTruthy();
      expect(sessionStorage.getItem('fixpoint_user')).toBeTruthy();
      expect(localStorage.getItem('fixpoint_token')).toBeNull();
    });

    it('should store token in localStorage when rememberMe is true', async () => {
      const credentials: LoginRequest = {
        email: 'test@example.com',
        password: 'password123',
        rememberMe: true
      };

      await firstValueFrom(service.login(credentials));
      
      expect(localStorage.getItem('fixpoint_token')).toBeTruthy();
      expect(localStorage.getItem('fixpoint_user')).toBeTruthy();
      expect(sessionStorage.getItem('fixpoint_token')).toBeNull();
    });

    it('should update currentUser signal on successful login', async () => {
      const credentials: LoginRequest = {
        email: 'test@example.com',
        password: 'password123',
        rememberMe: false
      };

      expect(service.currentUser()).toBeNull();

      await firstValueFrom(service.login(credentials));
      
      const user = service.currentUser();
      expect(user).toBeDefined();
      expect(user?.email).toBe(credentials.email);
    });
  });

  describe('logout()', () => {
    beforeEach(async () => {
      const credentials: LoginRequest = {
        email: 'test@example.com',
        password: 'password123',
        rememberMe: true
      };
      await firstValueFrom(service.login(credentials));
    });

    it('should clear authentication state', () => {
      expect(service.isAuthenticated()).toBeTruthy();
      expect(service.currentUser()).toBeDefined();

      service.logout();

      expect(service.isAuthenticated()).toBeFalsy();
      expect(service.currentUser()).toBeNull();
    });

    it('should remove tokens from storage', () => {
      expect(localStorage.getItem('fixpoint_token')).toBeTruthy();

      service.logout();

      expect(localStorage.getItem('fixpoint_token')).toBeNull();
      expect(sessionStorage.getItem('fixpoint_token')).toBeNull();
    });
  });

  describe('register()', () => {
    it('should call register endpoint', async () => {
      const payload = {
        fullName: 'New User',
        email: 'newuser@example.com',
        password: 'password123'
      };

      const result = await firstValueFrom(service.register(payload));
      expect(result.success).toBeTruthy();
    });
  });

  describe('requestPasswordReset()', () => {
    it('should call password reset endpoint', async () => {
      const email = 'test@example.com';
      const result = await firstValueFrom(service.requestPasswordReset(email));
      expect(result.success).toBeTruthy();
    });
  });
});
