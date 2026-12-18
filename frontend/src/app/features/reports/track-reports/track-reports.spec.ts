import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { IssueReport, ReportsService } from '../../../core/services/reports.service';
import { TrackReportsComponent } from './track-reports';

const SAMPLE_REPORTS: IssueReport[] = [
  {
    id: 'FP-1041',
    title: 'Broken streetlight on main road',
    description: 'The streetlight outside no. 42 has been off for two weeks.',
    category: 'streetlight',
    categoryLabel: 'Streetlight',
    locationLabel: 'Main Road, near no. 42',
    latitude: 30.0444,
    longitude: 31.2357,
    visibility: 'public',
    status: 'received',
    updatedAtLabel: 'Updated 1 Nov',
    latestUpdateDate: '1 Nov',
    latestUpdateMessage: 'Your submission has been received and queued for triage.',
    imageUrl: null,
    imageAlt: 'Photo for Broken streetlight on main road',
    images: [],
    upvotes: 3,
    upvoted: false,
    ownedByMe: false,
    timeline: [
      { status: 'received', step: 1, label: 'Received', dateLabel: '1 Nov', description: 'We received your report.', state: 'completed' }
    ]
  },
  {
    id: 'FP-1042',
    title: 'Street lamp flickering near school',
    description: 'Lamp post outside primary school keeps flickering at night.',
    category: 'streetlight',
    categoryLabel: 'Streetlight',
    locationLabel: 'School Street',
    latitude: 30.0446,
    longitude: 31.2358,
    visibility: 'public',
    status: 'in_progress',
    updatedAtLabel: 'Updated 2 Nov',
    latestUpdateDate: '2 Nov',
    latestUpdateMessage: 'A crew is actively working on resolving this issue.',
    imageUrl: null,
    imageAlt: 'Photo for Street lamp flickering near school',
    images: [],
    upvotes: 5,
    upvoted: false,
    ownedByMe: false,
    timeline: [
      { status: 'in_progress', step: 3, label: 'In progress', dateLabel: '2 Nov', description: 'Crew inspection and repair.', state: 'current' }
    ]
  },
  {
    id: 'FP-1026',
    title: 'Pothole on side street',
    description: 'Large pothole causing vehicle damage.',
    category: 'pothole',
    categoryLabel: 'Pothole',
    locationLabel: 'Side Street',
    latitude: 30.045,
    longitude: 31.236,
    visibility: 'public',
    status: 'resolved',
    updatedAtLabel: 'Updated 5 Nov',
    latestUpdateDate: '5 Nov',
    latestUpdateMessage: 'This issue has been resolved. Thank you for your patience.',
    imageUrl: null,
    imageAlt: 'Photo for Pothole on side street',
    images: [],
    upvotes: 8,
    upvoted: false,
    ownedByMe: false,
    timeline: [
      { status: 'resolved', step: 4, label: 'Resolved', dateLabel: '5 Nov', description: 'Fixed and verified.', state: 'completed' }
    ]
  },
  {
    id: 'FP-1038',
    title: 'Overflowing bin by the park',
    description: 'Bin has not been emptied in 5 days.',
    category: 'garbage',
    categoryLabel: 'Garbage',
    locationLabel: 'Park Entrance',
    latitude: 30.0444,
    longitude: 31.2357,
    visibility: 'private',
    status: 'assigned',
    updatedAtLabel: 'Updated 3 Nov',
    latestUpdateDate: '3 Nov',
    latestUpdateMessage: 'Your report has been assigned to the appropriate team for review.',
    imageUrl: null,
    imageAlt: 'Photo for Overflowing bin by the park',
    images: [],
    upvotes: 2,
    upvoted: false,
    ownedByMe: false,
    timeline: [
      { status: 'assigned', step: 2, label: 'Assigned', dateLabel: '3 Nov', description: 'Routing to the right local team.', state: 'current' }
    ]
  }
];

describe('TrackReportsComponent', () => {
  let fixture: ComponentFixture<TrackReportsComponent>;
  let component: TrackReportsComponent;
  let compiled: HTMLElement;
  let queryParams$: BehaviorSubject<Record<string, string>>;
  let reportsService: ReportsService;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    queryParams$ = new BehaviorSubject<Record<string, string>>({});

    await TestBed.configureTestingModule({
      imports: [TrackReportsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { queryParams: queryParams$.asObservable() }
        }
      ]
    }).compileComponents();

    reportsService = TestBed.inject(ReportsService);
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TrackReportsComponent);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.match((r) => r.url.includes('/api/problem-types')).forEach((req) => {
      if (!req.cancelled) {
        req.flush([]);
      }
    });
    httpMock.match((r) => r.url.includes('/api/reports')).forEach((req) => {
      if (!req.cancelled) {
        req.flush([]);
      }
    });
    httpMock.verify();
  });

  it('should start with zero reports and show empty state with CTA', () => {
    expect(compiled.querySelector('a[href="#main-content"]')).toBeTruthy();
    expect(compiled.querySelector('main#main-content[role="main"]')).toBeTruthy();
    expect(component.reports().length).toBe(0);
    expect(compiled.textContent).toContain('Track my reports');
    expect(compiled.textContent).toContain('No reports yet');
    expect(compiled.textContent).toContain('Report your first issue');
  });

  function seedReports(): void {
    (reportsService as unknown as { reportsSignal: { set: (items: IssueReport[]) => void } }).reportsSignal.set(
      SAMPLE_REPORTS.map((r) => ({ ...r }))
    );
  }

  it('should display reports loaded via the service and filter by status pill', () => {
    seedReports();
    fixture.detectChanges();
    expect(component.reports().length).toBe(4);

    component.setStatusFilter('resolved');
    fixture.detectChanges();

    expect(component.filteredReports().length).toBe(1);
    expect(component.filteredReports()[0].id).toBe('FP-1026');

    component.toggleSummaryFilter('received');
    fixture.detectChanges();
    expect(component.filteredReports().length).toBe(1);
    expect(component.filteredReports()[0].id).toBe('FP-1041');

    component.toggleSummaryFilter('received');
    fixture.detectChanges();
    expect(component.statusFilter()).toBe('all');
    expect(component.filteredReports().length).toBe(4);
  });

  it('should search reports by title or ID and allow resetting empty state', () => {
    seedReports();
    component.searchQuery.set('FP-1038');
    fixture.detectChanges();
    expect(component.filteredReports().length).toBe(1);
    expect(component.filteredReports()[0].title).toBe('Overflowing bin by the park');

    component.searchQuery.set('nonexistent issue');
    fixture.detectChanges();
    expect(component.filteredReports().length).toBe(0);
    expect(compiled.textContent).toContain('No reports match your search.');

    component.resetFilters();
    fixture.detectChanges();
    expect(component.filteredReports().length).toBe(4);
  });

  it('should update detail panel when selecting a report', () => {
    seedReports();
    component.selectReport('FP-1026');
    fixture.detectChanges();

    const aside = compiled.querySelector('aside');
    expect(aside?.textContent).toContain('Selected report · FP-1026');
    expect(aside?.textContent).toContain('This issue has been resolved.');
  });

  it('should select report and display confirmation banner from query params', () => {
    seedReports();
    queryParams$.next({ selected: 'FP-1041', created: 'FP-1041' });
    fixture.detectChanges();

    expect(component.selectedReport()?.id).toBe('FP-1041');
    expect(component.createdBannerId()).toBe('FP-1041');
    expect(compiled.textContent).toContain('has been submitted and added to your reports.');

    component.dismissCreatedBanner();
    fixture.detectChanges();
    expect(component.createdBannerId()).toBeNull();
  });
});
