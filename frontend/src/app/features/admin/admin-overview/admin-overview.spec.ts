import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_ORIGIN } from '../../../core/config/api.config';
import { AuthService, UserProfile } from '../../../core/services/auth';
import { AdminOverviewComponent, buildReportsCsv } from './admin-overview';

describe('AdminOverviewComponent', () => {
  let fixture: ComponentFixture<AdminOverviewComponent>;
  let component: AdminOverviewComponent;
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
      imports: [AdminOverviewComponent],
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

    fixture = TestBed.createComponent(AdminOverviewComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('aggregates live metrics from real reports, problem types, and open contact inbox', () => {
    httpMock
      .expectOne(`${API_ORIGIN}/api/reports?mine=false&page=0&size=100`)
      .flush(
        [
          {
            id: '1',
            category: 'pothole',
            title: 'Main road pothole',
            description: 'Deep hole',
            address: 'Road 9',
            latitude: 30.04,
            longitude: 31.23,
            visibility: 'public',
            status: 'received',
            createdAt: '2026-11-01T10:00:00Z',
            updatedAt: '2026-11-01T10:00:00Z',
            upvotes: 15,
            photoUrls: []
          },
          {
            id: '2',
            category: 'pothole',
            title: 'Side alley crack',
            description: 'Repaired',
            address: 'Road 10',
            latitude: 30.05,
            longitude: 31.24,
            visibility: 'public',
            status: 'resolved',
            createdAt: '2026-11-01T10:00:00Z',
            updatedAt: '2026-11-03T10:00:00Z',
            upvotes: 3,
            photoUrls: []
          }
        ],
        { headers: { 'X-Total-Count': '2' } }
      );

    httpMock.expectOne(`${API_ORIGIN}/api/admin/problem-types`).flush([
      { id: 1, slug: 'pothole', name: 'Pothole', description: null, icon: 'road', isActive: true, createdAt: '2026-11-01T00:00:00Z' }
    ]);

    httpMock.expectOne(`${API_ORIGIN}/api/admin/contact?page=0&size=1&handled=false`).flush({
      content: [],
      totalElements: 4,
      totalPages: 4,
      number: 0,
      size: 1
    });

    fixture.detectChanges();

    expect(component.metrics().total).toBe(2);
    expect(component.metrics().resolved).toBe(1);
    expect(component.metrics().resolvedRate).toBe(50);
    expect(component.metrics().openContacts).toBe(4);
    expect(component.topSupportedOpenReports().length).toBe(1);
    expect(component.topSupportedOpenReports()[0].id).toBe('1');
  });
});

describe('buildReportsCsv', () => {
  it('builds safe RFC-4180 CSV with formula-injection neutralization', () => {
    const csv = buildReportsCsv([
      {
        id: '7',
        category: 'pothole',
        title: '=HYPERLINK("bad"), "quoted"',
        description: 'Desc',
        address: 'Maadi, Cairo',
        latitude: 29.96,
        longitude: 31.25,
        visibility: 'public',
        status: 'received',
        createdAt: '2026-11-01T10:00:00Z',
        updatedAt: '2026-11-01T10:00:00Z',
        upvotes: 6,
        upvoted: false,
        ownedByMe: false,
        imageUrl: null,
        photoUrls: [],
        timeline: []
      }
    ]);

    expect(csv).toContain('id,title,category,status');
    expect(csv).toContain('"\'=HYPERLINK(""bad""), ""quoted"""');
    expect(csv).toContain('"Maadi, Cairo"');
  });
});
