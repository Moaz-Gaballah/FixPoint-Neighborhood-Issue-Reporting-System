import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_ORIGIN } from '../../../core/config/api.config';
import { AuthService, UserProfile } from '../../../core/services/auth';
import { EmployeeDashboardComponent } from './employee-dashboard';

describe('EmployeeDashboardComponent', () => {
  let fixture: ComponentFixture<EmployeeDashboardComponent>;
  let component: EmployeeDashboardComponent;
  let httpMock: HttpTestingController;
  const userSignal = signal<UserProfile | null>({
    id: 1,
    email: 'admin@city.gov.eg',
    fullName: 'City Admin',
    role: 'ADMIN',
    emailVerified: true
  });

  const sampleReports = [
    {
      id: '101',
      category: 'pothole',
      title: 'Deep pothole near clinic',
      description: 'Unsafe for ambulances',
      address: '14 Nile Street',
      latitude: 30.0444,
      longitude: 31.2357,
      visibility: 'public',
      status: 'received',
      createdAt: '2026-11-01T08:00:00Z',
      updatedAt: '2026-11-01T08:00:00Z',
      upvotes: 12,
      photoUrls: []
    },
    {
      id: '102',
      category: 'streetlight',
      title: 'Dark pedestrian crossing',
      description: 'Lamp out all week',
      address: '8 Corniche Rd',
      latitude: 30.0501,
      longitude: 31.2401,
      visibility: 'private',
      status: 'in_progress',
      createdAt: '2026-11-02T09:00:00Z',
      updatedAt: '2026-11-03T12:00:00Z',
      upvotes: 4,
      photoUrls: []
    }
  ];

  beforeEach(async () => {
    userSignal.set({
      id: 1,
      email: 'admin@city.gov.eg',
      fullName: 'City Admin',
      role: 'ADMIN',
      emailVerified: true
    });

    await TestBed.configureTestingModule({
      imports: [EmployeeDashboardComponent],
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

    fixture = TestBed.createComponent(EmployeeDashboardComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  function flushInitialLoad(reports = sampleReports): void {
    httpMock.expectOne(`${API_ORIGIN}/api/problem-types`).flush([
      { id: 1, slug: 'pothole', name: 'Pothole', description: null, icon: 'road', isActive: true, createdAt: '2026-11-01T00:00:00Z' },
      { id: 2, slug: 'streetlight', name: 'Streetlight', description: null, icon: 'lightbulb', isActive: true, createdAt: '2026-11-01T00:00:00Z' }
    ]);
    httpMock
      .expectOne(`${API_ORIGIN}/api/reports?mine=false&page=0&size=50`)
      .flush(reports, { headers: { 'X-Total-Count': String(reports.length) } });
    fixture.detectChanges();
  }

  it('loads reports, computes live KPIs, and sorts by upvotes priority by default', () => {
    flushInitialLoad();

    expect(component.kpis().total).toBe(2);
    expect(component.kpis().received).toBe(1);
    expect(component.kpis().inProgress).toBe(1);
    expect(component.filteredReports()[0].id).toBe('101');
  });

  it('filters by status and search text and clears filters back to full list', () => {
    flushInitialLoad();

    component.setStatusFilter('in_progress');
    expect(component.filteredReports().length).toBe(1);
    expect(component.filteredReports()[0].id).toBe('102');

    component.onSearchChange('nonexistent');
    expect(component.filteredReports().length).toBe(0);

    component.clearFilters();
    expect(component.filteredReports().length).toBe(2);
  });

  it('allows admins to update report status via PATCH /api/admin/reports/{id}/status', () => {
    flushInitialLoad();

    component.draftStatus.set('resolved');
    component.saveStatusUpdate();

    const patchReq = httpMock.expectOne(`${API_ORIGIN}/api/employee/reports/101/status`);
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual({ status: 'resolved' });
    patchReq.flush({ ...sampleReports[0], status: 'resolved' });
    fixture.detectChanges();

    expect(component.reports().find((r) => r.id === '101')?.status).toBe('resolved');
    expect(component.statusFeedback()?.type).toBe('success');
  });

  it('allows EMPLOYEE accounts to update report status', () => {
    userSignal.set({
      id: 2,
      email: 'staff@city.gov.eg',
      fullName: 'Field Staff',
      role: 'EMPLOYEE',
      emailVerified: true
    });
    flushInitialLoad();

    expect(component.isAdmin()).toBe(false);
    expect(component.isStaff()).toBe(true);

    component.draftStatus.set('resolved');
    component.saveStatusUpdate();
    const patchReq = httpMock.expectOne(`${API_ORIGIN}/api/employee/reports/101/status`);
    expect(patchReq.request.method).toBe('PATCH');
    patchReq.flush({ ...sampleReports[0], status: 'resolved' });
    fixture.detectChanges();
    expect(component.reports().find((r) => r.id === '101')?.status).toBe('resolved');
  });

  it('displays an accessible error alert when loading fails', () => {
    httpMock.expectOne(`${API_ORIGIN}/api/problem-types`).flush([]);
    httpMock
      .expectOne(`${API_ORIGIN}/api/reports?mine=false&page=0&size=50`)
      .flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain("We couldn't load the queue");
  });
});
