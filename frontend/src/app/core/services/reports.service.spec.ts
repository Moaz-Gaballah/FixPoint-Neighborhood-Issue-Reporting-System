import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ReportsService } from './reports.service';

describe('ReportsService', () => {
  let service: ReportsService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(ReportsService);
  });

  it('should start with zero reports, zero status counts, and empty nearby duplicates', () => {
    expect(service.reports().length).toBe(0);
    expect(service.statusCounts()).toEqual({
      all: 0,
      received: 0,
      assigned: 0,
      in_progress: 0,
      resolved: 0
    });
    expect(service.getNearbyDuplicates('streetlight', 30.0444, 31.2357)).toEqual([]);
  });

  it('should match only nearby open public reports in the same category', () => {
    const publicNearby = service.createReport({
      category: 'streetlight',
      title: 'Dark lamp outside pharmacy',
      description: 'Flickering pole at the corner.',
      address: 'Oak Street',
      latitude: 30.0447,
      longitude: 31.2355,
      visibility: 'public',
      previewImageUrl: null
    });

    service.createReport({
      category: 'streetlight',
      title: 'Private backyard light note',
      description: 'Internal note.',
      address: 'Oak Street',
      latitude: 30.0444,
      longitude: 31.2357,
      visibility: 'private',
      previewImageUrl: null
    });

    service.createReport({
      category: 'streetlight',
      title: 'Far away lamp across town',
      description: 'More than 100 m away.',
      address: 'Giza Square',
      latitude: 30.06,
      longitude: 31.25,
      visibility: 'public',
      previewImageUrl: null
    });

    const streetlightDups = service.getNearbyDuplicates('streetlight', 30.0444, 31.2357);
    expect(streetlightDups.length).toBe(1);
    expect(streetlightDups[0].id).toBe(publicNearby.id);
    expect(streetlightDups[0].thumbnailUrl).toBeNull();
    expect(streetlightDups[0].distanceMeters).toBeLessThanOrEqual(100);

    expect(service.getNearbyDuplicates('pothole', 30.0444, 31.2357)).toEqual([]);
  });

  it('should toggle upvote directly on a real report and persist the updated count', () => {
    const created = service.createReport({
      category: 'pothole',
      title: 'Cracked asphalt near crosswalk',
      description: 'Deep kerb crack.',
      address: 'Church Road',
      latitude: 30.0445,
      longitude: 31.2358,
      visibility: 'public',
      previewImageUrl: null
    });

    const initialCount = created.upvotes;

    service.toggleDuplicateUpvote(created.id);
    const upvotedDup = service
      .getNearbyDuplicates('pothole', 30.0444, 31.2357)
      .find((d) => d.id === created.id);
    expect(upvotedDup?.upvoted).toBe(true);
    expect(upvotedDup?.upvotes).toBe(initialCount + 1);
    expect(service.reports().find((r) => r.id === created.id)?.upvotes).toBe(initialCount + 1);

    service.toggleDuplicateUpvote(created.id);
    const undoneDup = service
      .getNearbyDuplicates('pothole', 30.0444, 31.2357)
      .find((d) => d.id === created.id);
    expect(undoneDup?.upvoted).toBe(false);
    expect(undoneDup?.upvotes).toBe(initialCount);
    expect(service.reports().find((r) => r.id === created.id)?.upvotes).toBe(initialCount);
  });

  it('should create a report starting at FP-1001 and strip unsafe image URLs', () => {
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

  it('should exclude resolved and private reports from nearby duplicate matches', () => {
    const active = service.createReport({
      category: 'streetlight',
      title: 'Street lamp flickering near school',
      description: 'Lamp post outside primary school keeps flickering at night.',
      address: 'School Street',
      latitude: 30.0446,
      longitude: 31.2358,
      visibility: 'public',
      previewImageUrl: null
    });

    const resolved = service.createReport({
      category: 'streetlight',
      title: 'Fixed lamp on side street',
      description: 'Already repaired.',
      address: 'Side Street',
      latitude: 30.0445,
      longitude: 31.2357,
      visibility: 'public',
      previewImageUrl: null
    });

    service.createReport({
      category: 'garbage',
      title: 'Overflowing bin by the park',
      description: 'Bin has not been emptied in 5 days.',
      address: 'Park Entrance',
      latitude: 30.0444,
      longitude: 31.2357,
      visibility: 'private',
      previewImageUrl: null
    });

    // Mark the second streetlight report as resolved by simulating server sync
    const internal = (service as unknown as { reportsSignal: { update: (fn: (list: typeof active[]) => typeof active[]) => void } }).reportsSignal;
    internal.update((list) =>
      list.map((r) => (r.id === resolved.id ? { ...r, status: 'resolved' } : r))
    );

    const streetlightDups = service.getNearbyDuplicates('streetlight', 30.0444, 31.2357);
    expect(streetlightDups.map((d) => d.id)).toContain(active.id);
    expect(streetlightDups.map((d) => d.id)).not.toContain(resolved.id);

    // Private garbage report is excluded
    expect(service.getNearbyDuplicates('garbage', 30.0444, 31.2357)).toEqual([]);
  });

  it('should start fresh with no persisted state between test runs', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    const fresh = TestBed.inject(ReportsService);
    expect(fresh.reports().length).toBe(0);
  });

  it('should resolve relative /api/ image URLs against environment.apiUrl', () => {
    expect(service.resolveImageUrl('/api/reports/photos/abc.jpg')).toBe('http://localhost:8080/api/reports/photos/abc.jpg');
    expect(service.resolveImageUrl('blob:http://localhost:4200/123')).toBe('blob:http://localhost:4200/123');
    expect(service.resolveImageUrl(null)).toBeNull();
  });
});
