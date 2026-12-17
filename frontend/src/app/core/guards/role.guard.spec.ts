import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { AuthService, UserProfile } from '../services/auth';
import { getDefaultRouteForRole, normalizeRole, residentGuard, roleGuard } from './role.guard';

describe('roleGuard & role utilities', () => {
  const userSignal = signal<UserProfile | null>(null);
  let tokenValue: string | null = null;
  let router: Router;

  beforeEach(() => {
    userSignal.set(null);
    tokenValue = null;

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: userSignal.asReadonly(),
            getToken: () => tokenValue
          }
        }
      ]
    });

    router = TestBed.inject(Router);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('normalizes backend and UI role aliases cleanly', () => {
    expect(normalizeRole('ADMIN')).toBe('ADMIN');
    expect(normalizeRole('SYSTEM_ADMIN')).toBe('ADMIN');
    expect(normalizeRole('ROLE_ADMIN')).toBe('ADMIN');
    expect(normalizeRole('EMPLOYEE')).toBe('EMPLOYEE');
    expect(normalizeRole('STAFF')).toBe('EMPLOYEE');
    expect(normalizeRole('OPERATOR')).toBe('EMPLOYEE');
    expect(normalizeRole('ROLE_OPERATOR')).toBe('EMPLOYEE');
    expect(normalizeRole('USER')).toBe('RESIDENT');
    expect(normalizeRole('RESIDENT')).toBe('RESIDENT');
    expect(normalizeRole(undefined)).toBe('RESIDENT');
  });

  it('maps each role to its default post-login route', () => {
    expect(getDefaultRouteForRole('ADMIN')).toBe('/admin');
    expect(getDefaultRouteForRole('EMPLOYEE')).toBe('/employee');
    expect(getDefaultRouteForRole('RESIDENT')).toBe('/landing');
  });

  it('redirects unauthenticated visitors to /login with returnUrl', () => {
    const guard = roleGuard(['EMPLOYEE', 'ADMIN']);
    const result = TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, { url: '/employee' } as RouterStateSnapshot)
    );

    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login?returnUrl=%2Femployee');
  });

  it('redirects residents attempting to access staff routes to /unauthorized', () => {
    tokenValue = 'jwt-token';
    userSignal.set({
      id: 10,
      email: 'resident@example.com',
      fullName: 'Resident User',
      role: 'RESIDENT',
      emailVerified: true
    });

    const guard = roleGuard(['EMPLOYEE', 'ADMIN']);
    const result = TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, { url: '/employee' } as RouterStateSnapshot)
    );

    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/unauthorized?from=%2Femployee');
  });

  it('allows employees into /employee but blocks them from /admin', () => {
    tokenValue = 'jwt-token';
    userSignal.set({
      id: 11,
      email: 'staff@city.gov.eg',
      fullName: 'City Staff',
      role: 'EMPLOYEE',
      emailVerified: true
    });

    const employeeAllowed = TestBed.runInInjectionContext(() =>
      roleGuard(['EMPLOYEE', 'ADMIN'])(
        {} as ActivatedRouteSnapshot,
        { url: '/employee' } as RouterStateSnapshot
      )
    );
    expect(employeeAllowed).toBe(true);

    const adminResult = TestBed.runInInjectionContext(() =>
      roleGuard(['ADMIN'])(
        {} as ActivatedRouteSnapshot,
        { url: '/admin' } as RouterStateSnapshot
      )
    );
    expect(adminResult instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(adminResult as UrlTree)).toBe('/unauthorized?from=%2Fadmin');
  });

  it('redirects staff away from resident report submission to their workspace', () => {
    tokenValue = 'jwt-token';
    userSignal.set({
      id: 12,
      email: 'staff@city.gov.eg',
      fullName: 'City Staff',
      role: 'OPERATOR',
      emailVerified: true
    });

    const result = TestBed.runInInjectionContext(() =>
      residentGuard({} as ActivatedRouteSnapshot, { url: '/reports/new' } as RouterStateSnapshot)
    );

    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/employee');
  });

  it('allows admins into both /admin and /employee', () => {
    tokenValue = 'jwt-token';
    userSignal.set({
      id: 1,
      email: 'admin@city.gov.eg',
      fullName: 'City Admin',
      role: 'ADMIN',
      emailVerified: true
    });

    const adminAllowed = TestBed.runInInjectionContext(() =>
      roleGuard(['ADMIN'])(
        {} as ActivatedRouteSnapshot,
        { url: '/admin' } as RouterStateSnapshot
      )
    );
    const employeeAllowed = TestBed.runInInjectionContext(() =>
      roleGuard(['EMPLOYEE', 'ADMIN'])(
        {} as ActivatedRouteSnapshot,
        { url: '/employee' } as RouterStateSnapshot
      )
    );

    expect(adminAllowed).toBe(true);
    expect(employeeAllowed).toBe(true);
  });
});
