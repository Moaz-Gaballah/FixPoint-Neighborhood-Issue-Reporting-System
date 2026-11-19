import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AuthService, UserProfile } from '../../../../core/services/auth';
import { ReportsHeaderComponent } from './reports-header';

describe('ReportsHeaderComponent', () => {
  let fixture: ComponentFixture<ReportsHeaderComponent>;
  let component: ReportsHeaderComponent;
  let compiled: HTMLElement;
  let router: Router;
  const userSignal = signal<UserProfile | null>({
    id: 1,
    email: 'neighbour@example.com',
    fullName: 'Nadia Hassan',
    role: 'USER',
    emailVerified: true
  });
  const logoutSpy = vi.fn();

  beforeEach(async () => {
    logoutSpy.mockClear();
    await TestBed.configureTestingModule({
      imports: [ReportsHeaderComponent],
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
    fixture = TestBed.createComponent(ReportsHeaderComponent);
    component = fixture.componentInstance;
    component.activePage = 'track';
    compiled = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('should create and highlight the active navigation page', () => {
    expect(component).toBeTruthy();
    const trackLink = compiled.querySelector('a[routerLink="/dashboard/reports"]');
    expect(trackLink?.getAttribute('aria-current')).toBe('page');
  });

  it('should compute user initials and toggle account menu', () => {
    expect(component.getUserInitials()).toBe('NH');
    expect(component.userMenuOpen()).toBe(false);

    component.toggleUserMenu();
    fixture.detectChanges();
    expect(component.userMenuOpen()).toBe(true);
    expect(compiled.querySelector('[role="menu"]')).toBeTruthy();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(component.userMenuOpen()).toBe(false);
  });

  it('should call logout and navigate to login', () => {
    const navigateSpy = vi.spyOn(router, 'navigate');
    component.logout();
    expect(logoutSpy).toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });
});
