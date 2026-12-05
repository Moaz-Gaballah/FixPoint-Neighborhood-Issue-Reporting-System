import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_ORIGIN } from '../../../core/config/api.config';
import { AuthService, UserProfile } from '../../../core/services/auth';
import { EmployeeMapComponent } from './employee-map';

describe('EmployeeMapComponent', () => {
  let fixture: ComponentFixture<EmployeeMapComponent>;
  let component: EmployeeMapComponent;
  let httpMock: HttpTestingController;
  const userSignal = signal<UserProfile | null>({
    id: 2,
    email: 'staff@city.gov.eg',
    fullName: 'City Staff',
    role: 'EMPLOYEE',
    emailVerified: true
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EmployeeMapComponent],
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

    fixture = TestBed.createComponent(EmployeeMapComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads reports for the map and synchronizes selection with filters', () => {
    httpMock.expectOne(`${API_ORIGIN}/api/problem-types`).flush([
      { id: 1, slug: 'pothole', name: 'Pothole', description: null, icon: 'road', isActive: true, createdAt: '2026-11-01T00:00:00Z' }
    ]);
    httpMock.expectOne(`${API_ORIGIN}/api/reports?mine=false&page=0&size=100`).flush(
      [
        {
          id: '201',
          category: 'pothole',
          title: 'Road crack',
          description: 'Large crack',
          address: 'Heliopolis',
          latitude: 30.089,
          longitude: 31.322,
          visibility: 'public',
          status: 'received',
          createdAt: '2026-11-01T08:00:00Z',
          updatedAt: '2026-11-01T08:00:00Z',
          upvotes: 7,
          photoUrls: []
        }
      ],
      { headers: { 'X-Total-Count': '1' } }
    );
    fixture.detectChanges();

    expect(component.filteredReports().length).toBe(1);
    expect(component.selectedReport()?.id).toBe('201');

    component.statusFilter.set('resolved');
    expect(component.filteredReports().length).toBe(0);

    component.clearFilters();
    expect(component.filteredReports().length).toBe(1);
  });
});
