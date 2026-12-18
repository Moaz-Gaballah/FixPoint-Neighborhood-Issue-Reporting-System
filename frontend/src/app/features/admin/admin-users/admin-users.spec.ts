import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_ORIGIN } from '../../../core/config/api.config';
import { AuthService, UserProfile } from '../../../core/services/auth';
import { AdminUsersComponent } from './admin-users';

describe('AdminUsersComponent', () => {
  let fixture: ComponentFixture<AdminUsersComponent>;
  let component: AdminUsersComponent;
  let httpMock: HttpTestingController;
  const userSignal = signal<UserProfile | null>({
    id: 1,
    email: 'admin@city.gov.eg',
    fullName: 'City Admin',
    role: 'ADMIN',
    emailVerified: true
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminUsersComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            currentUser: userSignal.asReadonly(),
            logout: () => {}
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminUsersComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    const initReq = httpMock.expectOne(`${API_ORIGIN}/api/admin/users`);
    expect(initReq.request.method).toBe('GET');
    initReq.flush([]);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('creates a staff account via POST /api/admin/users and lists it in session accounts', () => {
    component.openModal();
    component.form.patchValue({
      fullName: 'Karim Adel',
      email: 'karim@city.gov.eg',
      role: 'EMPLOYEE',
      phone: '+20 10 1234 5678',
      governorate: 'Cairo',
      password: 'SecurePassword123!'
    });

    component.submit();
    const req = httpMock.expectOne(`${API_ORIGIN}/api/admin/users`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      fullName: 'Karim Adel',
      email: 'karim@city.gov.eg',
      password: 'SecurePassword123!',
      phone: '+20 10 1234 5678',
      governorate: 'Cairo',
      role: 'EMPLOYEE'
    });
    req.flush({
      id: 22,
      fullName: 'Karim Adel',
      email: 'karim@city.gov.eg',
      phone: '+20 10 1234 5678',
      governorate: 'Cairo',
      role: 'EMPLOYEE',
      emailVerified: true
    });
    fixture.detectChanges();

    expect(component.createdAccounts().length).toBe(1);
    expect(component.modalOpen()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Karim Adel');
  });

  it('renders the role permissions matrix alongside the user directory', () => {
    expect(fixture.nativeElement.textContent).toContain('What each role can do');
    expect(fixture.nativeElement.textContent).toContain('City employee');
    expect(fixture.nativeElement.textContent).toContain('Government admin');
    expect(fixture.nativeElement.textContent).toContain('User directory');
  });
});
