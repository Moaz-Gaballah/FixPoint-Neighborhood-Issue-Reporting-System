import { TestBed } from '@angular/core/testing';
import { ReportsService } from './reports.service';

describe('ReportsService', () => {
  let service: ReportsService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(ReportsService);
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('should start with zero reports and zero status counts', () => {
    expect(service.reports().length).toBe(0);
    expect(service.statusCounts()).toEqual({
      all: 0,
      received: 0,
      assigned: 0,
      in_progress: 0,
      resolved: 0
    });
  });

  it('should filter nearby duplicates by category', () => {
    const streetlightDups = service.getDuplicatesForCategory('streetlight');
    expect(streetlightDups.length).toBe(2);
    expect(streetlightDups.every((d) => d.category === 'streetlight')).toBe(true);

    const potholeDups = service.getDuplicatesForCategory('pothole');
    expect(potholeDups.length).toBe(1);
    expect(potholeDups[0].id).toBe('FP-1039');
  });

  it('should toggle upvote state and update count on a nearby duplicate', () => {
    const target = service.getDuplicatesForCategory('streetlight')[0];
    const initialCount = target.upvotes;

    service.toggleDuplicateUpvote(target.id);
    const afterUpvote = service.getDuplicatesForCategory('streetlight').find((d) => d.id === target.id);
    expect(afterUpvote?.upvoted).toBe(true);
    expect(afterUpvote?.upvotes).toBe(initialCount + 1);

    service.toggleDuplicateUpvote(target.id);
    const afterUndo = service.getDuplicatesForCategory('streetlight').find((d) => d.id === target.id);
    expect(afterUndo?.upvoted).toBe(false);
    expect(afterUndo?.upvotes).toBe(initialCount);
  });

  it('should create a report starting at FP-1001 and omit photo when none uploaded', () => {
    const created = service.createReport({
      category: 'pothole',
      title: '  Deep pothole by bus stop  ',
      description: '  Water pools here every morning  ',
      address: '  Tahrir Street  ',
      latitude: 30.045123,
      longitude: 31.236789,
      visibility: 'private',
      previewImageUrl: 'javascript:alert(1)'
    });

    expect(created.id).toBe('FP-1001');
    expect(created.title).toBe('Deep pothole by bus stop');
    expect(created.description).toBe('Water pools here every morning');
    expect(created.locationLabel).toBe('Tahrir Street');
    expect(created.categoryLabel).toBe('Pothole');
    expect(created.visibility).toBe('private');
    expect(created.status).toBe('received');
    expect(created.imageUrl).toBeNull();
    expect(service.reports()[0].id).toBe('FP-1001');
    expect(service.statusCounts().received).toBe(1);
    expect(service.statusCounts().all).toBe(1);
  });

  it('should allow loading demo reports for preview without duplicating IDs', () => {
    service.loadDemoReports();
    expect(service.reports().length).toBe(4);
    service.loadDemoReports();
    expect(service.reports().length).toBe(4);
  });

  it('should recover gracefully if sessionStorage contains invalid JSON', () => {
    sessionStorage.setItem('fixpoint_reports_v2', '{invalid-json');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const fresh = TestBed.inject(ReportsService);
    expect(fresh.reports().length).toBe(0);
  });
});
