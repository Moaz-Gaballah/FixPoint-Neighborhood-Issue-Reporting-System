import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AuthService, UserProfile } from '../../../core/services/auth';
import { UnauthorizedComponent } from './unauthorized';

describe('UnauthorizedComponent', () => {
  const userSignal = signal<UserProfile | null>({
    id: 5,
    email: 'resident@example.com',
    fullName: 'Sara Nabil',
    role: 'RESIDENT',
    emailVerified: true
  });
  const logoutSpy = vi.fn();
  let fixture: ComponentFixture<UnauthorizedComponent>;
  let component: UnauthorizedComponent;
  let router: Router;

  beforeEach(async () => {
    logoutSpy.mockClear();
    userSignal.set({
      id: 5,
      email: 'resident@example.com',
      fullName: 'Sara Nabil',
      role: 'RESIDENT',
      emailVerified: true
    });

    await TestBed.configureTestingModule({
      imports: [UnauthorizedComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: userSignal.asReadonly(),
            logout: logoutSpy
          }
        }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(UnauthorizedComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows staff-only heading and resident action link for residents', () => {
    expect(fixture.nativeElement.textContent).toContain('This area is for city staff');
    expect(component.primaryRoute()).toBe('/dashboard/reports');
    expect(component.primaryLabel()).toBe('Go to my reports');
  });

  it('points employees back to /employee when blocked from /admin', () => {
    userSignal.set({
      id: 6,
      email: 'staff@city.gov.eg',
      fullName: 'Staff Member',
      role: 'EMPLOYEE',
      emailVerified: true
    });
    fixture.detectChanges();

    expect(component.primaryRoute()).toBe('/employee');
    expect(component.primaryLabel()).toBe('Go to employee queue');
  });

  it('logs out and navigates to /login when switching accounts', () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    component.signInAsDifferentUser();

    expect(logoutSpy).toHaveBeenCalled();
    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });
});
