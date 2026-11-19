import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { TrackReportsComponent } from './track-reports';

describe('TrackReportsComponent', () => {
  let fixture: ComponentFixture<TrackReportsComponent>;
  let component: TrackReportsComponent;
  let compiled: HTMLElement;
  let queryParams$: BehaviorSubject<Record<string, string>>;

  beforeEach(async () => {
    sessionStorage.clear();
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

    fixture = TestBed.createComponent(TrackReportsComponent);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('should start with zero reports and show empty state with CTA and demo loader', () => {
    expect(compiled.querySelector('a[href="#main-content"]')).toBeTruthy();
    expect(compiled.querySelector('main#main-content[role="main"]')).toBeTruthy();
    expect(component.reports().length).toBe(0);
    expect(compiled.textContent).toContain('Track my reports');
    expect(compiled.textContent).toContain('No reports yet');
    expect(compiled.textContent).toContain('Report your first issue');
    expect(compiled.textContent).toContain('Load demo reports');
  });

  it('should load demo reports and filter by status pill and summary toggle', () => {
    component.loadSampleReports();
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
    component.loadSampleReports();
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

  it('should update detail panel when selecting another report', () => {
    component.loadSampleReports();
    component.selectReport('FP-1026');
    fixture.detectChanges();

    const aside = compiled.querySelector('aside');
    expect(aside?.textContent).toContain('Selected report · FP-1026');
    expect(aside?.textContent).toContain('This issue has been resolved.');
  });

  it('should select report and display confirmation banner from query params', () => {
    component.loadSampleReports();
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
