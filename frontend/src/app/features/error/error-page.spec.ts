import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { vi } from 'vitest';
import { AuthService, UserProfile } from '../../core/services/auth';
import { ErrorPageComponent } from './error-page';

describe('ErrorPageComponent', () => {
  const queryParamMap$ = new BehaviorSubject(convertToParamMap({ code: '401', from: '/reports/new' }));
  const routeData$ = new BehaviorSubject<Record<string, unknown>>({});
  const userSignal = signal<UserProfile | null>(null);
  const isAuthenticatedSignal = signal<boolean>(false);
  const logoutSpy = vi.fn();

  let fixture: ComponentFixture<ErrorPageComponent>;
  let component: ErrorPageComponent;
  let router: Router;

  beforeEach(async () => {
    logoutSpy.mockClear();
    queryParamMap$.next(convertToParamMap({ code: '401', from: '/reports/new' }));
    routeData$.next({});
    userSignal.set(null);
    isAuthenticatedSignal.set(false);

    await TestBed.configureTestingModule({
      imports: [ErrorPageComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: queryParamMap$.asObservable(),
            data: routeData$.asObservable(),
            snapshot: {
              queryParamMap: queryParamMap$.value,
              data: routeData$.value
            }
          }
        },
        {
          provide: AuthService,
          useValue: {
            currentUser: userSignal.asReadonly(),
            isAuthenticated: isAuthenticatedSignal.asReadonly(),
            logout: logoutSpy
          }
        }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(ErrorPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('displays 401 error details from query params and points unauthenticated users to /login', () => {
    expect(fixture.nativeElement.textContent).toContain('Please sign in again');
    expect(component.homeRoute()).toBe('/login');
    expect(component.homeLabel()).toBe('Go to sign in');
    expect(component.fromUrl()).toBe('/reports/new');
  });

  it('uses role-appropriate home route when authenticated', () => {
    isAuthenticatedSignal.set(true);
    userSignal.set({
      id: 12,
      email: 'staff@city.gov.eg',
      fullName: 'City Staff',
      role: 'EMPLOYEE',
      emailVerified: true
    });
    fixture.detectChanges();

    expect(component.homeRoute()).toBe('/employee');
    expect(component.homeLabel()).toBe('Go to employee queue');
  });

  it('navigates back to safe fromUrl on retry and logs out on signIn', () => {
    const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    component.handleRetry();
    expect(navSpy).toHaveBeenCalledWith('/reports/new');

    component.handleSignIn();
    expect(logoutSpy).toHaveBeenCalledTimes(1);
  });
});
