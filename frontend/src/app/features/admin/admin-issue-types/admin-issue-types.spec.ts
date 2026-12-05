import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_ORIGIN } from '../../../core/config/api.config';
import { AuthService, UserProfile } from '../../../core/services/auth';
import { AdminIssueTypesComponent, toProblemTypeSlug } from './admin-issue-types';

describe('AdminIssueTypesComponent', () => {
  let fixture: ComponentFixture<AdminIssueTypesComponent>;
  let component: AdminIssueTypesComponent;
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
      imports: [AdminIssueTypesComponent],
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

    fixture = TestBed.createComponent(AdminIssueTypesComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  function flushInitial(): void {
    httpMock.expectOne(`${API_ORIGIN}/api/admin/problem-types`).flush([
      {
        id: 1,
        slug: 'pothole',
        name: 'Pothole',
        description: 'Damaged road surface',
        icon: 'road',
        isActive: true,
        createdAt: '2026-11-01T00:00:00Z'
      }
    ]);
    httpMock
      .expectOne(`${API_ORIGIN}/api/reports?mine=false&page=0&size=100`)
      .flush([], { headers: { 'X-Total-Count': '0' } });
    fixture.detectChanges();
  }

  it('auto-generates valid backend slugs from display names', () => {
    flushInitial();
    expect(toProblemTypeSlug('Damaged Road Sign!')).toBe('damaged_road_sign');
  });

  it('creates a new problem type via POST /api/admin/problem-types', () => {
    flushInitial();

    component.openCreateModal();
    component.form.controls.name.setValue('Fallen Tree');
    component.onNameInput('Fallen Tree');
    expect(component.form.controls.slug.value).toBe('fallen_tree');

    component.submitModal();
    const req = httpMock.expectOne(`${API_ORIGIN}/api/admin/problem-types`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.slug).toBe('fallen_tree');
    req.flush({
      id: 9,
      slug: 'fallen_tree',
      name: 'Fallen Tree',
      description: null,
      icon: 'alert-circle',
      isActive: true,
      createdAt: '2026-11-02T00:00:00Z'
    });
    fixture.detectChanges();

    expect(component.problemTypes().length).toBe(2);
    expect(component.modalOpen()).toBe(false);
  });

  it('deactivates an active problem type via PATCH /api/admin/problem-types/{id}/deactivate', () => {
    flushInitial();

    component.toggleActive(component.problemTypes()[0]);
    const req = httpMock.expectOne(`${API_ORIGIN}/api/admin/problem-types/1/deactivate`);
    expect(req.request.method).toBe('PATCH');
    req.flush({ ...component.problemTypes()[0], isActive: false });
    fixture.detectChanges();

    expect(component.problemTypes()[0].isActive).toBe(false);
  });
});
