import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_ORIGIN } from '../../../core/config/api.config';
import { AuthService, UserProfile } from '../../../core/services/auth';
import { AdminContactComponent } from './admin-contact';

describe('AdminContactComponent', () => {
  let fixture: ComponentFixture<AdminContactComponent>;
  let component: AdminContactComponent;
  let httpMock: HttpTestingController;
  const userSignal = signal<UserProfile | null>({
    id: 1,
    email: 'admin@city.gov.eg',
    fullName: 'City Admin',
    role: 'ADMIN',
    emailVerified: true
  });

  const sampleSubmission = {
    id: 12,
    name: 'Mona Saeed',
    email: 'mona@example.com',
    subject: 'Streetlight repair schedule',
    message: 'When will the crew visit District 5?',
    handled: false,
    handledAt: null,
    handledByUserId: null,
    createdAt: '2026-11-04T11:30:00Z'
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminContactComponent],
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

    fixture = TestBed.createComponent(AdminContactComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads open contact messages and marks a message handled via PATCH', () => {
    const loadReq = httpMock.expectOne(`${API_ORIGIN}/api/admin/contact?page=0&size=20&handled=false`);
    loadReq.flush({
      content: [sampleSubmission],
      totalElements: 1,
      totalPages: 1,
      number: 0,
      size: 20
    });
    fixture.detectChanges();

    expect(component.selectedMessage()?.id).toBe(12);
    expect(component.mailtoHref(sampleSubmission)).toBe(
      'mailto:mona%40example.com?subject=Re%3A%20Streetlight%20repair%20schedule'
    );

    component.markAsHandled(sampleSubmission);
    const patchReq = httpMock.expectOne(`${API_ORIGIN}/api/admin/contact/12/handled`);
    expect(patchReq.request.method).toBe('PATCH');
    patchReq.flush({
      ...sampleSubmission,
      handled: true,
      handledAt: '2026-11-04T12:00:00Z',
      handledByUserId: 1
    });
    fixture.detectChanges();

    expect(component.messages().length).toBe(0);
    expect(component.totalElements()).toBe(0);
    expect(component.actionFeedback()?.type).toBe('success');
  });

  it('switches filter to handled and requests handled=true', () => {
    httpMock
      .expectOne(`${API_ORIGIN}/api/admin/contact?page=0&size=20&handled=false`)
      .flush({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 });

    component.setFilter('handled');
    const handledReq = httpMock.expectOne(`${API_ORIGIN}/api/admin/contact?page=0&size=20&handled=true`);
    handledReq.flush({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 });
    fixture.detectChanges();

    expect(component.filter()).toBe('handled');
  });
});
