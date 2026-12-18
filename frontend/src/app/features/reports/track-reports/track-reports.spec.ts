import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { ReportsService } from '../../../core/services/reports.service';
import { TrackReportsComponent } from './track-reports';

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

  it('should display reports loaded via the service and filter by status pill', () => {
    reportsService.loadDemoReports();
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
    reportsService.loadDemoReports();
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
    reportsService.loadDemoReports();
    component.selectReport('FP-1026');
    fixture.detectChanges();

    const aside = compiled.querySelector('aside');
    expect(aside?.textContent).toContain('Selected report · FP-1026');
    expect(aside?.textContent).toContain('This issue has been resolved.');
  });

  it('should select report and display confirmation banner from query params', () => {
    reportsService.loadDemoReports();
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
