import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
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
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ReportIssueComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    router = TestBed.inject(Router);
    reportsService = TestBed.inject(ReportsService);
    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ReportIssueComponent);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    httpTesting.match((r) => r.url.includes('/api/problem-types')).forEach((req) => {
      if (!req.cancelled) {
        try {
          req.flush([]);
        } catch {
          // ignore
        }
      }
    });
    httpTesting.match((r) => r.url.includes('/api/reports/nearby')).forEach((req) => {
      if (!req.cancelled) {
        try {
          req.flush([]);
        } catch {
          // ignore
        }
      }
    });
    httpTesting.match((r) => r.url.includes('/upvote')).forEach((req) => {
      if (!req.cancelled) {
        try {
          req.flush(null);
        } catch {
          // ignore
        }
      }
    });
    httpTesting.verify();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('should render accessible skip link, main landmark, and empty duplicates notice initially', () => {
    expect(compiled.querySelector('a[href="#main-content"]')).toBeTruthy();
    expect(compiled.querySelector('main#main-content[role="main"]')).toBeTruthy();
    expect(compiled.textContent).toContain('Report an issue');
    expect(compiled.textContent).toContain('Possible duplicates');
    expect(compiled.textContent).toContain('No similar reports found within 100 m');
  });

  it('should surface real nearby public reports when selecting a matching category', () => {
    reportsService.createReport({
      category: 'pothole',
      title: 'Cracked kerb near crossing',
      description: 'Water pools beside the pavement edge.',
      address: 'Church Road',
      latitude: 30.0445,
      longitude: 31.2358,
      visibility: 'public',
      previewImageUrl: null
    });

    component.selectCategory('pothole');
    fixture.detectChanges();

    expect(component.category()).toBe('pothole');
    expect(component.nearbyDuplicates().length).toBe(1);
    expect(compiled.textContent).toContain('We found 1 similar report within 100 m');
    expect(compiled.textContent).toContain('Cracked kerb near crossing');
    // No photo attached -> renders clean category icon instead of an unrelated fallback <img>
    expect(compiled.querySelectorAll('article img').length).toBe(0);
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

  it('should toggle duplicate upvote on a matching report and allow dismissing and reopening duplicates', () => {
    reportsService.createReport({
      category: 'streetlight',
      title: 'Lamp out near corner store',
      description: 'Completely dark since sunset.',
      address: 'Oak Street',
      latitude: 30.0444,
      longitude: 31.2357,
      visibility: 'public',
      previewImageUrl: null
    });
    fixture.detectChanges();

    const firstDup = component.nearbyDuplicates()[0];
    component.toggleDuplicateUpvote(firstDup.id);
    fixture.detectChanges();
    expect(compiled.textContent).toContain('Upvoted (2)');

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

  it('should submit valid report to backend and navigate to track reports on success', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.selectCategory('water_leak');
    component.title.set('Leaking main pipe');
    component.description.set('Water is pooling along the pavement near building 12.');
    component.address.set('Al-Gezira Street');
    component.setVisibility('public');

    component.onSubmit();

    // Backend responds with created report
    const req = httpTesting.expectOne((r) => r.url.includes('/api/reports') && r.method === 'POST');
    const serverReport = {
      id: 'FP-9001',
      category: 'water_leak',
      title: 'Leaking main pipe',
      description: 'Water is pooling along the pavement near building 12.',
      address: 'Al-Gezira Street',
      latitude: 30.0444,
      longitude: 31.2357,
      visibility: 'public',
      status: 'received',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      upvotes: 1,
      imageUrl: null
    };
    req.flush(serverReport);

    expect(reportsService.reports()[0].title).toBe('Leaking main pipe');
    expect(navigateSpy).toHaveBeenCalledWith(['/dashboard/reports'], {
      queryParams: { selected: 'FP-9001', created: 'FP-9001' }
    });
  });

  it('should fall back to local store and navigate when backend returns an error', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const beforeCount = reportsService.reports().length;

    component.selectCategory('water_leak');
    component.title.set('Leaking main pipe');
    component.description.set('Water is pooling along the pavement near building 12.');
    component.address.set('Al-Gezira Street');

    component.onSubmit();

    const req = httpTesting.expectOne((r) => r.url.includes('/api/reports') && r.method === 'POST');
    req.flush('Server error', { status: 500, statusText: 'Internal Server Error' });

    // Falls back to local store
    expect(reportsService.reports().length).toBe(beforeCount + 1);
    expect(reportsService.reports()[0].title).toBe('Leaking main pipe');
    expect(navigateSpy).toHaveBeenCalledWith(['/dashboard/reports'], expect.any(Object));
  });

  it('should fetch and display nearby public reports from all users via /api/reports/nearby', () => {
    component.selectCategory('pothole');
    fixture.detectChanges();

    const nearbyReqs = httpTesting
      .match((r) => r.url.includes('/api/reports/nearby'))
      .filter((r) => !r.cancelled);
    expect(nearbyReqs.length).toBeGreaterThan(0);
    nearbyReqs[nearbyReqs.length - 1].flush([
      {
        id: '999',
        title: 'Other user public pothole',
        category: 'pothole',
        status: 'received',
        latitude: 30.0444,
        longitude: 31.2357,
        distanceMeters: 15,
        upvotes: 4,
        imageUrl: null
      }
    ]);
    fixture.detectChanges();

    expect(component.nearbyDuplicates().length).toBe(1);
    expect(component.nearbyDuplicates()[0].title).toBe('Other user public pothole');
    expect(compiled.textContent).toContain('Other user public pothole');
  });

  it('should surface duplicates instead of creating a local report when backend returns 409 Conflict', () => {
    const beforeCount = reportsService.reports().length;

    component.selectCategory('water_leak');
    fixture.detectChanges();
    httpTesting.match((r) => r.url.includes('/api/reports/nearby')).forEach((r) => {
      if (!r.cancelled) r.flush([]);
    });

    component.title.set('Leaking main pipe');
    component.description.set('Water is pooling along the pavement.');
    component.address.set('Al-Gezira Street');
    component.dismissDuplicates();

    component.onSubmit();

    const req = httpTesting.expectOne((r) => r.url.includes('/api/reports') && r.method === 'POST');
    expect(req.request.body.force).toBe(true);
    req.flush(
      {
        duplicates: [
          {
            id: '501',
            title: 'Existing water leak',
            category: 'water_leak',
            status: 'received',
            distanceMeters: 20,
            upvotes: 2,
            imageUrl: null
          }
        ]
      },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();

    expect(reportsService.reports().length).toBe(beforeCount);
    expect(component.isSubmitting()).toBe(false);
    expect(component.duplicatesDismissed()).toBe(false);
    expect(component.nearbyDuplicates()[0].title).toBe('Existing water leak');
  });

  it('should load dynamic categories from GET /api/problem-types and render custom admin categories', () => {
    const req = httpTesting.expectOne((r) => r.url.includes('/api/problem-types'));
    expect(req.request.method).toBe('GET');
    req.flush([
      { slug: 'fallen_tree', name: 'Fallen Tree', isActive: true },
      { slug: 'broken_bench', name: 'Broken Bench', isActive: true },
      { slug: 'archived_type', name: 'Archived Type', isActive: false }
    ]);
    fixture.detectChanges();

    expect(component.categories().map((c) => c.id)).toEqual(['fallen_tree', 'broken_bench']);
    expect(component.category()).toBe('fallen_tree');
    expect(compiled.textContent).toContain('Fallen Tree');
    expect(compiled.textContent).toContain('Broken Bench');
    expect(compiled.textContent).not.toContain('Archived Type');
  });
});
