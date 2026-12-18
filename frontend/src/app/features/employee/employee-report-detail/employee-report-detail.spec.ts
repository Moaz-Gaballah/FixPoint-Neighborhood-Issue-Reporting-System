import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { API_ORIGIN } from '../../../core/config/api.config';
import { AuthService, UserProfile } from '../../../core/services/auth';
import { EmployeeReportDetailComponent } from './employee-report-detail';

describe('EmployeeReportDetailComponent', () => {
  let fixture: ComponentFixture<EmployeeReportDetailComponent>;
  let component: EmployeeReportDetailComponent;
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
      imports: [EmployeeReportDetailComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: '55' }))
          }
        },
        {
          provide: AuthService,
          useValue: {
            currentUser: userSignal.asReadonly(),
            logout: () => {}
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(EmployeeReportDetailComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads report details, opens photo lightbox, and updates status', () => {
    httpMock.expectOne(`${API_ORIGIN}/api/problem-types`).flush([
      { id: 1, slug: 'water_leak', name: 'Water leak', description: null, icon: 'droplet', isActive: true, createdAt: '2026-11-01T00:00:00Z' }
    ]);
    httpMock.expectOne(`${API_ORIGIN}/api/reports/55`).flush({
      id: '55',
      category: 'water_leak',
      title: 'Burst main pipe',
      description: 'Water running down the road',
      address: 'Zamalek Bridge',
      latitude: 30.0609,
      longitude: 31.2197,
      visibility: 'public',
      status: 'received',
      createdAt: '2026-11-01T10:00:00Z',
      updatedAt: '2026-11-01T10:00:00Z',
      upvotes: 9,
      photoUrls: ['/api/reports/photos/p1.jpg']
    });
    fixture.detectChanges();

    expect(component.report()?.title).toBe('Burst main pipe');
    expect(fixture.nativeElement.textContent).toContain('Water leak');

    component.openLightbox(0);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeTruthy();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(component.lightboxOpen()).toBe(false);

    component.draftStatus.set('in_progress');
    component.saveStatus();

    const patchReq = httpMock.expectOne(`${API_ORIGIN}/api/employee/reports/55/status`);
    expect(patchReq.request.body).toEqual({ status: 'in_progress' });
    patchReq.flush({
      id: '55',
      category: 'water_leak',
      title: 'Burst main pipe',
      description: 'Water running down the road',
      address: 'Zamalek Bridge',
      latitude: 30.0609,
      longitude: 31.2197,
      visibility: 'public',
      status: 'in_progress',
      createdAt: '2026-11-01T10:00:00Z',
      updatedAt: '2026-11-02T10:00:00Z',
      upvotes: 9,
      photoUrls: ['/api/reports/photos/p1.jpg']
    });
    fixture.detectChanges();

    expect(component.report()?.status).toBe('in_progress');
  });

  it('saves an internal staff note without changing status', () => {
    httpMock.expectOne(`${API_ORIGIN}/api/problem-types`).flush([]);
    httpMock.expectOne(`${API_ORIGIN}/api/reports/55`).flush({
      id: '55',
      category: 'water_leak',
      title: 'Burst main pipe',
      description: 'Water running down the road',
      address: 'Zamalek Bridge',
      latitude: 30.0609,
      longitude: 31.2197,
      visibility: 'public',
      status: 'received',
      createdAt: '2026-11-01T10:00:00Z',
      updatedAt: '2026-11-01T10:00:00Z',
      upvotes: 9,
      photoUrls: []
    });
    fixture.detectChanges();

    component.staffNote.set('  Crew dispatched for inspection.  ');
    component.saveStatus();

    const patchReq = httpMock.expectOne(`${API_ORIGIN}/api/employee/reports/55/status`);
    expect(patchReq.request.body).toEqual({
      status: 'received',
      note: 'Crew dispatched for inspection.'
    });
    patchReq.flush({
      id: '55',
      category: 'water_leak',
      title: 'Burst main pipe',
      description: 'Water running down the road',
      address: 'Zamalek Bridge',
      latitude: 30.0609,
      longitude: 31.2197,
      visibility: 'public',
      status: 'received',
      createdAt: '2026-11-01T10:00:00Z',
      updatedAt: '2026-11-02T10:00:00Z',
      upvotes: 9,
      photoUrls: []
    });
    fixture.detectChanges();

    expect(component.staffNote()).toBe('');
    expect(component.statusFeedback()?.type).toBe('success');
  });

  it('does nothing when status is unchanged and the note is empty', () => {
    httpMock.expectOne(`${API_ORIGIN}/api/problem-types`).flush([]);
    httpMock.expectOne(`${API_ORIGIN}/api/reports/55`).flush({
      id: '55',
      category: 'water_leak',
      title: 'Burst main pipe',
      description: 'Water running down the road',
      address: 'Zamalek Bridge',
      latitude: 30.0609,
      longitude: 31.2197,
      visibility: 'public',
      status: 'received',
      createdAt: '2026-11-01T10:00:00Z',
      updatedAt: '2026-11-01T10:00:00Z',
      upvotes: 9,
      photoUrls: []
    });
    fixture.detectChanges();

    component.staffNote.set('   ');
    component.saveStatus();

    httpMock.expectNone(`${API_ORIGIN}/api/employee/reports/55/status`);
  });

  it('assigns the report to the current staff member via PATCH /api/employee/reports/{id}/assign and renders saved notes', () => {
    httpMock.expectOne(`${API_ORIGIN}/api/problem-types`).flush([]);
    httpMock.expectOne(`${API_ORIGIN}/api/reports/55`).flush({
      id: '55',
      category: 'water_leak',
      title: 'Burst main pipe',
      description: 'Water running down the road',
      address: 'Zamalek Bridge',
      latitude: 30.0609,
      longitude: 31.2197,
      visibility: 'public',
      status: 'received',
      createdAt: '2026-11-01T10:00:00Z',
      updatedAt: '2026-11-01T10:00:00Z',
      upvotes: 9,
      photoUrls: [],
      assignedToId: null,
      assignedToName: null,
      notes: [
        {
          id: 1,
          status: 'received',
          note: 'Initial triage note.',
          authorName: 'City Admin',
          createdAt: '2026-11-01T11:00:00Z'
        }
      ]
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Initial triage note.');
    expect(fixture.nativeElement.textContent).toContain('Visible to the resident and staff');

    component.assignToMe();
    const assignReq = httpMock.expectOne(`${API_ORIGIN}/api/employee/reports/55/assign`);
    expect(assignReq.request.method).toBe('PATCH');
    assignReq.flush({
      id: '55',
      category: 'water_leak',
      title: 'Burst main pipe',
      description: 'Water running down the road',
      address: 'Zamalek Bridge',
      latitude: 30.0609,
      longitude: 31.2197,
      visibility: 'public',
      status: 'in_progress',
      createdAt: '2026-11-01T10:00:00Z',
      updatedAt: '2026-11-01T12:00:00Z',
      upvotes: 9,
      photoUrls: [],
      assignedToId: 1,
      assignedToName: 'City Admin',
      notes: []
    });
    fixture.detectChanges();

    expect(component.report()?.assignedToName).toBe('City Admin');
    expect(component.isAssignedToMe()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Assigned to City Admin');
  });
});
