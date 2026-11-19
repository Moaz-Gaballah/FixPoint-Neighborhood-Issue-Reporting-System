import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { ReportsService } from '../../../core/services/reports.service';
import { ReportIssueComponent } from './report-issue';

describe('ReportIssueComponent', () => {
  let fixture: ComponentFixture<ReportIssueComponent>;
  let component: ReportIssueComponent;
  let compiled: HTMLElement;
  let router: Router;
  let reportsService: ReportsService;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ReportIssueComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    router = TestBed.inject(Router);
    reportsService = TestBed.inject(ReportsService);
    fixture = TestBed.createComponent(ReportIssueComponent);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('should render accessible skip link, main landmark, and form controls', () => {
    expect(compiled.querySelector('a[href="#main-content"]')).toBeTruthy();
    expect(compiled.querySelector('main#main-content[role="main"]')).toBeTruthy();
    expect(compiled.textContent).toContain('Report an issue');
    expect(compiled.textContent).toContain('Possible duplicates');
  });

  it('should select category and update nearby duplicates', () => {
    component.selectCategory('pothole');
    fixture.detectChanges();

    expect(component.category()).toBe('pothole');
    expect(component.nearbyDuplicates().length).toBe(1);
    expect(compiled.textContent).toContain('Cracked kerb near crossing');
  });

  it('should show inline validation errors when submitting empty form', () => {
    component.onSubmit();
    fixture.detectChanges();

    expect(component.titleError()).toBe('Enter a title before submitting.');
    expect(component.descriptionError()).toBe('Describe what happened before submitting.');
    expect(component.addressError()).toBe('Enter a street address or landmark.');
    expect(compiled.textContent).toContain('Enter a title before submitting.');
  });

  it('should advance progress step as fields are filled', () => {
    expect(component.currentStep()).toBe(1);

    component.title.set('Broken lamp post');
    component.description.set('Light stays off all night.');
    expect(component.currentStep()).toBe(2);

    component.address.set('Oak Street');
    expect(component.currentStep()).toBe(3);
  });

  it('should update coordinates when adjusting pin with keyboard arrows', () => {
    const initialLat = component.latitude();
    const initialLng = component.longitude();

    component.onMapKeyDown(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    expect(component.latitude()).toBeGreaterThan(initialLat);

    component.onMapKeyDown(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(component.longitude()).toBeGreaterThan(initialLng);
  });

  it('should toggle duplicate upvote and allow dismissing and reopening duplicates', () => {
    const firstDup = component.nearbyDuplicates()[0];
    component.toggleDuplicateUpvote(firstDup.id);
    fixture.detectChanges();
    expect(compiled.textContent).toContain('Upvoted (');

    component.dismissDuplicates();
    fixture.detectChanges();
    expect(component.duplicatesDismissed()).toBe(true);
    expect(compiled.textContent).toContain('Marked as a new issue');

    component.reopenDuplicates();
    fixture.detectChanges();
    expect(component.duplicatesDismissed()).toBe(false);
  });

  it('should reject disallowed SVG image types and oversized files safely', () => {
    const svgFile = new File(['<svg></svg>'], 'bad.svg', { type: 'image/svg+xml' });
    const dt = { files: [svgFile] } as unknown as HTMLInputElement;
    component.onPhotoFileSelected({ target: dt } as unknown as Event);
    expect(component.photos().length).toBe(0);
    expect(component.photoError()).toContain('Only JPG, PNG, and WebP');

    const bigBuffer = new Uint8Array(5 * 1024 * 1024 + 10);
    const bigFile = new File([bigBuffer], 'huge.png', { type: 'image/png' });
    const dtBig = { files: [bigFile] } as unknown as HTMLInputElement;
    component.onPhotoFileSelected({ target: dtBig } as unknown as Event);
    expect(component.photos().length).toBe(0);
    expect(component.photoError()).toContain('5 MB or smaller');
  });

  it('should accept valid PNG image, allow removal, and switch visibility helper text', () => {
    const validFile = new File(['abc'], 'street.png', { type: 'image/png' });
    const dt = { files: [validFile] } as unknown as HTMLInputElement;
    component.onPhotoFileSelected({ target: dt } as unknown as Event);
    fixture.detectChanges();

    expect(component.photos().length).toBe(1);
    const photoId = component.photos()[0].id;
    component.removePhoto(photoId);
    expect(component.photos().length).toBe(0);

    component.setVisibility('private');
    fixture.detectChanges();
    expect(compiled.textContent).toContain('Only you and city staff can see this.');
  });

  it('should submit valid report to ReportsService and navigate to track reports', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const beforeCount = reportsService.reports().length;

    component.selectCategory('water_leak');
    component.title.set('Leaking main pipe');
    component.description.set('Water is pooling along the pavement near building 12.');
    component.address.set('Al-Gezira Street');
    component.setVisibility('public');

    component.onSubmit();

    expect(reportsService.reports().length).toBe(beforeCount + 1);
    const newest = reportsService.reports()[0];
    expect(newest.title).toBe('Leaking main pipe');
    expect(navigateSpy).toHaveBeenCalledWith(['/dashboard/reports'], {
      queryParams: { selected: newest.id, created: newest.id }
    });
  });
});
