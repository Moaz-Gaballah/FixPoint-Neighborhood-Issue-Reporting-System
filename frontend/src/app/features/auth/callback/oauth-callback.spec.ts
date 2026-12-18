import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { OAuthCallbackComponent } from './oauth-callback';
import { vi } from 'vitest';

describe('OAuthCallbackComponent', () => {
  let component: OAuthCallbackComponent;
  let fixture: ComponentFixture<OAuthCallbackComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();

    await TestBed.configureTestingModule({
      imports: [OAuthCallbackComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(OAuthCallbackComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should create and report missing token', () => {
    expect(component).toBeTruthy();
    expect(component.errorMessage()).toContain('No authentication token');
  });

  it('should explain when Google does not verify the email address', async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [OAuthCallbackComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({ error: 'email_not_verified' }) } }
        }
      ]
    }).compileComponents();

    const scopedFixture = TestBed.createComponent(OAuthCallbackComponent);
    scopedFixture.detectChanges();
    expect(scopedFixture.nativeElement.querySelector('[role="alert"]')?.textContent)
      .toContain('Google could not confirm this email address.');
  });

  it('should hydrate current user from /auth/me and redirect to /landing when token is provided', async () => {
    TestBed.resetTestingModule();
    const header = btoa(JSON.stringify({ alg: 'HS256' }));
    const payload = btoa(JSON.stringify({ sub: '7', role: 'RESIDENT' }));
    const token = `${header}.${payload}.sig`;

    await TestBed.configureTestingModule({
      imports: [OAuthCallbackComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: convertToParamMap({ token, refreshToken: 'oauth-refresh-token' })
            }
          }
        }
      ]
    }).compileComponents();

    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const scopedMock = TestBed.inject(HttpTestingController);

    const scopedFixture = TestBed.createComponent(OAuthCallbackComponent);
    scopedFixture.detectChanges();

    const req = scopedMock.expectOne('http://localhost:8080/auth/me');
    req.flush({
      id: 7,
      email: 'oauth@example.com',
      fullName: 'OAuth Neighbour',
      role: 'RESIDENT',
      emailVerified: true
    });

    await scopedFixture.whenStable();
    scopedMock.verify();
    expect(navSpy).toHaveBeenCalledWith(['/landing']);
    expect(localStorage.getItem('fixpoint_refresh_token')).toBe('oauth-refresh-token');
  });
});
