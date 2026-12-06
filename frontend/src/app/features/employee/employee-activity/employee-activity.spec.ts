import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { AuthService } from '../../../core/services/auth';
import { EmployeeReportsService } from '../../../core/services/employee-reports.service';
import { EmployeeActivityComponent } from './employee-activity';

describe('EmployeeActivityComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EmployeeActivityComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({ id: 2, fullName: 'Priya Nair', email: 'priya@fixpoint.gov', role: 'EMPLOYEE' }),
            logout: () => {}
          }
        },
        {
          provide: EmployeeReportsService,
          useValue: {
            listReports: () =>
              of({
                items: [
                  {
                    id: '1042',
                    category: 'streetlight',
                    title: 'Flickering light on Oak St',
                    description: 'Flickering for a week',
                    address: 'Oak Street',
                    latitude: 30.04,
                    longitude: 31.23,
                    visibility: 'public',
                    status: 'in_progress',
                    createdAt: '2026-11-17T14:42:00Z',
                    updatedAt: '2026-11-19T14:20:00Z',
                    upvotes: 12,
                    upvoted: false,
                    ownedByMe: false,
                    imageUrl: null,
                    photoUrls: [],
                    timeline: []
                  }
                ],
                total: 1,
                page: 0,
                pageSize: 50
              })
          }
        }
      ]
    }).compileComponents();
  });

  it('renders team activity summary and recent updates', () => {
    const fixture = TestBed.createComponent(EmployeeActivityComponent);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Team activity');
    expect(text).toContain('Flickering light on Oak St');
    expect(text).toContain('12 neighbours support this');
  });
});
