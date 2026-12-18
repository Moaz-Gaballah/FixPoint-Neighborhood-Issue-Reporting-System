import { Injectable, computed, signal, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

export type IssueCategory = string;

export type ReportStatus = 'received' | 'assigned' | 'in_progress' | 'resolved';

export type ReportVisibility = 'public' | 'private';

export interface CategoryOption {
  id: IssueCategory;
  label: string;
}

export interface TimelineStage {
  status: ReportStatus;
  step: number;
  label: string;
  dateLabel: string;
  description: string;
  state: 'completed' | 'current' | 'pending';
}

export interface ReportNote {
  id: number;
  status: string;
  note: string;
  authorName: string | null;
  createdAt: string;
}

export interface IssueReport {
  id: string;
  title: string;
  description: string;
  category: IssueCategory;
  categoryLabel: string;
  locationLabel: string;
  latitude: number;
  longitude: number;
  visibility: ReportVisibility;
  status: ReportStatus;
  updatedAtLabel: string;
  latestUpdateDate: string;
  latestUpdateMessage: string;
  imageUrl: string | null;
  imageAlt: string;
  images: string[];
  upvotes: number;
  upvoted: boolean;
  ownedByMe: boolean;
  notes?: ReportNote[];
  timeline: TimelineStage[];
}

export interface NearbyDuplicate {
  id: string;
  title: string;
  description: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceMeters: number;
  status: 'open' | 'in_progress';
  category: IssueCategory;
  categoryLabel?: string;
  thumbnailUrl: string | null;
  thumbnailAlt: string;
  images: string[];
  upvotes: number;
  upvoted: boolean;
}

export interface CreateReportInput {
  category: IssueCategory;
  title: string;
  description: string;
  address: string;
  latitude: number;
  longitude: number;
  visibility: ReportVisibility;
  previewImageUrl?: string | null;
  files?: File[];
  force?: boolean;
}

// Backend DTOs (matching Spring Boot backend)
export interface CreateReportDTO {
  category: string;
  title: string;
  description: string;
  address: string;
  latitude: number;
  longitude: number;
  visibility: string;
  imageBase64?: string | null;
  force?: boolean;
}

export interface ReportResponseDTO {
  id: string;
  category: string;
  title: string;
  description: string;
  address: string;
  latitude: number;
  longitude: number;
  visibility: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  upvotes: number;
  upvoted?: boolean;
  ownedByMe?: boolean;
  imageUrl?: string | null;
  photoUrls?: string[];
  notes?: ReportNote[];
}

export interface NearbyReportDTO {
  id: string;
  title: string;
  description?: string;
  address?: string;
  category: string;
  status: string;
  latitude: number;
  longitude: number;
  distanceMeters: number;
  upvotes: number;
  imageUrl?: string | null;
  images?: string[];
  upvoted?: boolean;
  ownedByMe?: boolean;
}

export const REPORT_CATEGORIES: readonly CategoryOption[] = [
  { id: 'pothole', label: 'Pothole' },
  { id: 'streetlight', label: 'Streetlight' },
  { id: 'garbage', label: 'Garbage' },
  { id: 'water_leak', label: 'Water leak' },
  { id: 'graffiti', label: 'Graffiti' },
  { id: 'other', label: 'Other' }
] as const;

// API Endpoints
const API_BASE = `${environment.apiUrl}/api`;
const ENDPOINTS = {
  CREATE_REPORT: `${API_BASE}/reports`,
  GET_REPORTS: `${API_BASE}/reports`,
  GET_PROBLEM_TYPES: `${API_BASE}/problem-types`,
  GET_NEARBY_REPORTS: `${API_BASE}/reports/nearby`,
  UPVOTE_REPORT: (id: string) => `${API_BASE}/reports/${id}/upvote`,
};

// Haversine distance in metres between two lat/lng points
function haversineMeters(
  lat1: number, lng1: number,
  lat2: number, lng2: number
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Safe blob-URL guard – reject javascript: and data: schemes
function isSafeBlobUrl(url: string): boolean {
  return url.startsWith('blob:') || url.startsWith('http');
}

const DEMO_REPORTS: IssueReport[] = [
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
    latestUpdateMessage:
      'Thank you for reporting. Your submission has been received and queued for triage.',
    imageUrl: null,
    imageAlt: 'Photo for Broken streetlight on main road',
    images: [],
    upvotes: 3,
    upvoted: false,
    ownedByMe: false,
    timeline: [
      { status: 'received', step: 1, label: 'Received', dateLabel: '1 Nov', description: 'We received your report.', state: 'completed' },
      { status: 'assigned', step: 2, label: 'Assigned', dateLabel: 'Next', description: 'Routing to the right local team.', state: 'pending' },
      { status: 'in_progress', step: 3, label: 'In progress', dateLabel: 'Pending', description: 'Crew inspection and repair.', state: 'pending' },
      { status: 'resolved', step: 4, label: 'Resolved', dateLabel: 'Pending', description: "We'll let you know when it's fixed.", state: 'pending' }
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
      { status: 'received', step: 1, label: 'Received', dateLabel: '31 Oct', description: 'We received your report.', state: 'completed' },
      { status: 'assigned', step: 2, label: 'Assigned', dateLabel: '1 Nov', description: 'Routing to the right local team.', state: 'completed' },
      { status: 'in_progress', step: 3, label: 'In progress', dateLabel: '2 Nov', description: 'Crew inspection and repair.', state: 'current' },
      { status: 'resolved', step: 4, label: 'Resolved', dateLabel: 'Pending', description: "We'll let you know when it's fixed.", state: 'pending' }
    ]
  },
  {
    id: 'FP-1026',
    title: 'Pothole on side street',
    description: 'Large pothole causing vehicle damage.',
    category: 'pothole',
    categoryLabel: 'Pothole',
    locationLabel: 'Side Street',
    latitude: 30.0450,
    longitude: 31.2360,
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
      { status: 'received', step: 1, label: 'Received', dateLabel: '28 Oct', description: 'We received your report.', state: 'completed' },
      { status: 'assigned', step: 2, label: 'Assigned', dateLabel: '29 Oct', description: 'Routing to the right local team.', state: 'completed' },
      { status: 'in_progress', step: 3, label: 'In progress', dateLabel: '1 Nov', description: 'Crew inspection and repair.', state: 'completed' },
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
      { status: 'received', step: 1, label: 'Received', dateLabel: '2 Nov', description: 'We received your report.', state: 'completed' },
      { status: 'assigned', step: 2, label: 'Assigned', dateLabel: '3 Nov', description: 'Routing to the right local team.', state: 'current' },
      { status: 'in_progress', step: 3, label: 'In progress', dateLabel: 'Pending', description: 'Crew inspection and repair.', state: 'pending' },
      { status: 'resolved', step: 4, label: 'Resolved', dateLabel: 'Pending', description: "We'll let you know when it's fixed.", state: 'pending' }
    ]
  }
];

@Injectable({
  providedIn: 'root'
})
export class ReportsService {
  private readonly http = inject(HttpClient);

  private nextId = 1001;
  private readonly reportsSignal = signal<IssueReport[]>([]);
  private readonly upvotedIdsSignal = signal<Set<string>>(new Set());

  readonly reports = this.reportsSignal.asReadonly();
  private readonly categoriesSignal = signal<readonly CategoryOption[]>(REPORT_CATEGORIES);
  readonly categories = this.categoriesSignal.asReadonly();

  loadProblemTypes(): Observable<readonly CategoryOption[]> {
    return this.http
      .get<Array<{ slug: string; name: string; isActive?: boolean }>>(ENDPOINTS.GET_PROBLEM_TYPES)
      .pipe(
        map((items) => {
          const active = (items ?? []).filter((p) => p.isActive !== false && p.slug && p.name);
          if (active.length === 0) {
            return REPORT_CATEGORIES;
          }
          return active.map((p) => ({ id: p.slug, label: p.name }));
        }),
        tap((categories) => this.categoriesSignal.set(categories)),
        catchError(() => {
          this.categoriesSignal.set(REPORT_CATEGORIES);
          return of(REPORT_CATEGORIES);
        })
      );
  }

  readonly statusCounts = computed(() => {
    const items = this.reportsSignal();
    return {
      all: items.length,
      received: items.filter((r) => r.status === 'received').length,
      assigned: items.filter((r) => r.status === 'assigned').length,
      in_progress: items.filter((r) => r.status === 'in_progress').length,
      resolved: items.filter((r) => r.status === 'resolved').length
    };
  });

  getCategoryLabel(category: IssueCategory): string {
    const match =
      this.categoriesSignal().find((c) => c.id === category) ??
      REPORT_CATEGORIES.find((c) => c.id === category);
    if (match) {
      return match.label;
    }
    if (!category) {
      return 'Other';
    }
    return category
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }

  resolveImageUrl(url: string | null | undefined): string | null {
    if (!url) return null;
    if (url.startsWith('/api/')) {
      return `${environment.apiUrl}${url}`;
    }
    return url;
  }

  // ==================== Synchronous local store ====================

  /**
   * Create a report in the local store immediately (synchronous, offline-first).
   * When the backend is available, createReportRemote() sends it to the API.
   */
  createReport(input: CreateReportInput): IssueReport {
    const id = `FP-${this.nextId++}`;
    const now = new Date();
    const dateLabel = this.formatShortDate(now);

    const safeImageUrl =
      input.previewImageUrl && isSafeBlobUrl(input.previewImageUrl)
        ? input.previewImageUrl
        : null;

    const report: IssueReport = {
      id,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      categoryLabel: this.getCategoryLabel(input.category),
      locationLabel: input.address.trim() || 'Pin location',
      latitude: Number(input.latitude.toFixed(6)),
      longitude: Number(input.longitude.toFixed(6)),
      visibility: input.visibility,
      status: 'received',
      updatedAtLabel: `Updated ${dateLabel}`,
      latestUpdateDate: dateLabel,
      latestUpdateMessage:
        'Thank you for reporting. Your submission has been received and queued for triage.',
      imageUrl: safeImageUrl,
      imageAlt: `Photo for ${input.title.trim()}`,
      images: safeImageUrl ? [safeImageUrl] : [],
      upvotes: 1,
      upvoted: false,
      ownedByMe: true,
      timeline: this.buildTimeline('received', now, now)
    };

    this.reportsSignal.update((list) => [report, ...list]);
    return report;
  }

  /**
   * Returns nearby open public reports within maxDistanceMeters for the given category.
   * Synchronous — works against the local in-memory store.
   * Excludes resolved reports and private visibility.
   */
  getNearbyDuplicates(
    category: IssueCategory | null,
    latitude: number,
    longitude: number,
    maxDistanceMeters = 100
  ): NearbyDuplicate[] {
    const upvotedIds = this.upvotedIdsSignal();
    return this.reportsSignal()
      .filter(
        (r) =>
          (!category || r.category === category) &&
          r.visibility === 'public' &&
          r.status !== 'resolved' &&
          haversineMeters(latitude, longitude, r.latitude, r.longitude) <= maxDistanceMeters
      )
      .map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description || '',
        address: r.locationLabel || 'Pin location',
        latitude: r.latitude,
        longitude: r.longitude,
        distanceMeters: Math.round(
          haversineMeters(latitude, longitude, r.latitude, r.longitude)
        ),
        status: r.status === 'in_progress' ? 'in_progress' : 'open',
        category: r.category,
        categoryLabel: this.getCategoryLabel(r.category),
        thumbnailUrl: r.imageUrl,
        thumbnailAlt: r.imageAlt,
        images: r.imageUrl ? [r.imageUrl] : [],
        upvotes: r.upvotes,
        upvoted: upvotedIds.has(r.id)
      } satisfies NearbyDuplicate));
  }

  /**
   * Toggle upvote on a report in the local store.
   */
  toggleDuplicateUpvote(reportId: string): void {
    const currentUpvoted = this.upvotedIdsSignal();
    const isNowUpvoted = !currentUpvoted.has(reportId);
    const updatedSet = new Set(currentUpvoted);

    if (isNowUpvoted) {
      updatedSet.add(reportId);
    } else {
      updatedSet.delete(reportId);
    }

    this.upvotedIdsSignal.set(updatedSet);
    this.reportsSignal.update((list) =>
      list.map((report) => {
        if (report.id !== reportId) return report;
        return {
          ...report,
          upvoted: isNowUpvoted,
          upvotes: Math.max(0, report.upvotes + (isNowUpvoted ? 1 : -1))
        };
      })
    );
  }

  /**
   * Reset all in-memory reports and upvote tracking (e.g. on logout or user switch).
   */
  clearReports(): void {
    this.reportsSignal.set([]);
    this.upvotedIdsSignal.set(new Set());
  }

  /**
   * Load a fixed set of demo reports for development / empty-state testing.
   * Idempotent: calling it twice will not duplicate entries.
   */
  loadDemoReports(): void {
    const existing = new Set(this.reportsSignal().map((r) => r.id));
    const toAdd = DEMO_REPORTS.filter((r) => !existing.has(r.id));
    if (toAdd.length === 0) return;
    this.reportsSignal.update((list) => [...list, ...toAdd]);
  }

  // ==================== HTTP (backend API) ====================

  /**
   * Load user's reports from backend.
   * GET /api/reports
   * Replaces the local store with server data.
   */
  loadUserReports(): Observable<IssueReport[]> {
    return this.http.get<ReportResponseDTO[]>(ENDPOINTS.GET_REPORTS).pipe(
      map((dtos) => {
        const mapped = dtos.map((dto) => this.mapResponseToReport(dto));
        this.reportsSignal.set(mapped);
        return mapped;
      }),
      catchError((error) => {
        console.error('Failed to fetch reports:', error);
        this.reportsSignal.set([]);
        return of([]);
      })
    );
  }

  /**
   * Fetch nearby public open/in-progress reports from ALL users via the backend.
   * GET /api/reports/nearby
   * Falls back to local in-memory reports if the backend is unreachable.
   */
  getNearbyDuplicatesRemote(
    category: IssueCategory | null,
    latitude: number,
    longitude: number,
    maxDistanceMeters = 100
  ): Observable<NearbyDuplicate[]> {
    let params = new HttpParams()
      .set('latitude', latitude.toFixed(6))
      .set('longitude', longitude.toFixed(6))
      .set('radius', String(maxDistanceMeters));

    if (category) {
      params = params.set('category', category);
    }

    return this.http.get<NearbyReportDTO[]>(ENDPOINTS.GET_NEARBY_REPORTS, { params }).pipe(
      map((dtos) => {
        const upvotedIds = this.upvotedIdsSignal();
        const remoteDuplicates: NearbyDuplicate[] = dtos.map((dto) => {
          const categorySlug = (dto.category as IssueCategory) || category || 'other';
          const rawImages = (dto.images && dto.images.length > 0)
            ? dto.images
            : (dto.imageUrl ? [dto.imageUrl] : []);
          const imagesList = rawImages
            .map((img) => this.resolveImageUrl(img))
            .filter((img): img is string => !!img);
          const resolvedThumb = this.resolveImageUrl(dto.imageUrl) || (imagesList[0] ?? null);
          return {
            id: dto.id,
            title: dto.title,
            description: dto.description || '',
            address: dto.address || 'Pin location',
            latitude: dto.latitude,
            longitude: dto.longitude,
            distanceMeters: Math.round(dto.distanceMeters),
            status: dto.status === 'in_progress' ? 'in_progress' : 'open',
            category: categorySlug,
            categoryLabel: this.getCategoryLabel(categorySlug),
            thumbnailUrl: resolvedThumb,
            thumbnailAlt: `Photo for ${dto.title}`,
            images: imagesList,
            upvotes: dto.upvotes,
            upvoted: dto.upvoted === true || upvotedIds.has(dto.id)
          };
        });
        const remoteIds = new Set(remoteDuplicates.map((d) => d.id));
        const localOnly = this.getNearbyDuplicates(category, latitude, longitude, maxDistanceMeters).filter(
          (d) => !remoteIds.has(d.id)
        );
        return [...remoteDuplicates, ...localOnly];
      }),
      catchError(() => of(this.getNearbyDuplicates(category, latitude, longitude, maxDistanceMeters)))
    );
  }

  /**
   * Submit a new report to the backend.
   * POST /api/reports
   * Also updates the local store with the server-assigned ID.
   */
  createReportRemote(input: CreateReportInput): Observable<IssueReport> {
    const trimmedAddress = input.address.trim() || 'Pin location';
    const lat = Number(input.latitude.toFixed(6));
    const lng = Number(input.longitude.toFixed(6));

    let request$: Observable<ReportResponseDTO>;
    if (input.files && input.files.length > 0) {
      const formData = new FormData();
      formData.append('category', input.category);
      formData.append('title', input.title.trim());
      formData.append('description', input.description.trim());
      formData.append('address', trimmedAddress);
      formData.append('latitude', String(lat));
      formData.append('longitude', String(lng));
      formData.append('visibility', input.visibility);
      if (input.force) {
        formData.append('force', 'true');
      }
      for (const file of input.files) {
        formData.append('photos', file, file.name);
      }
      request$ = this.http.post<ReportResponseDTO>(ENDPOINTS.CREATE_REPORT, formData);
    } else {
      const dto: CreateReportDTO = {
        category: input.category,
        title: input.title.trim(),
        description: input.description.trim(),
        address: trimmedAddress,
        latitude: lat,
        longitude: lng,
        visibility: input.visibility,
        imageBase64: null,
        force: input.force ?? false
      };
      request$ = this.http.post<ReportResponseDTO>(ENDPOINTS.CREATE_REPORT, dto);
    }

    return request$.pipe(
      map((response) => {
        const report = this.mapResponseToReport(response);
        this.reportsSignal.update((current) => [report, ...current]);
        return report;
      }),
      catchError((error) => {
        console.error('Failed to create report:', error);
        throw error;
      })
    );
  }

  /**
   * Upvote a report on the backend.
   * POST /api/reports/{id}/upvote
   */
  upvoteReportRemote(reportId: string): Observable<ReportResponseDTO | null> {
    return this.http.post<ReportResponseDTO>(ENDPOINTS.UPVOTE_REPORT(reportId), {}).pipe(
      tap((res) => {
        this.upvotedIdsSignal.update((set) => new Set(set).add(reportId));
        if (res) {
          const mapped = this.mapResponseToReport({ ...res, upvoted: true });
          this.reportsSignal.update((list) => {
            const exists = list.some((r) => r.id === mapped.id);
            return exists
              ? list.map((r) => (r.id === mapped.id ? mapped : r))
              : [mapped, ...list];
          });
        }
      }),
      catchError((error) => {
        // Rethrow so callers can display 403 (own report) and 429 (rate limit) errors
        throw error;
      })
    );
  }

  // ==================== DTO Mapping ====================

  private mapResponseToReport(dto: ReportResponseDTO): IssueReport {
    const categoryLabel = this.getCategoryLabel(dto.category as IssueCategory);
    const createdDate = new Date(dto.createdAt);
    const updatedDate = new Date(dto.updatedAt);
    const rawImages = (dto.photoUrls && dto.photoUrls.length > 0)
      ? dto.photoUrls
      : (dto.imageUrl ? [dto.imageUrl] : []);
    const images = rawImages
      .map((url) => this.resolveImageUrl(url))
      .filter((url): url is string => !!url);
    const imageUrl = this.resolveImageUrl(dto.imageUrl) || (images[0] ?? null);

    const notes = dto.notes ?? [];
    const latestNote = notes.length > 0 ? notes[0] : null;
    const latestUpdateDate = latestNote
      ? this.formatShortDate(new Date(latestNote.createdAt))
      : this.formatShortDate(updatedDate);
    const latestUpdateMessage = latestNote?.note?.trim()
      ? latestNote.note
      : this.getStatusMessage(dto.status as ReportStatus);

    return {
      id: dto.id,
      title: dto.title,
      description: dto.description,
      category: dto.category as IssueCategory,
      categoryLabel,
      locationLabel: dto.address,
      latitude: dto.latitude,
      longitude: dto.longitude,
      visibility: dto.visibility as ReportVisibility,
      status: dto.status as ReportStatus,
      updatedAtLabel: `Updated ${this.formatShortDate(updatedDate)}`,
      latestUpdateDate,
      latestUpdateMessage,
      imageUrl,
      imageAlt: `Photo for ${dto.title}`,
      images,
      upvotes: dto.upvotes,
      upvoted: dto.upvoted === true || this.upvotedIdsSignal().has(dto.id),
      ownedByMe: dto.ownedByMe === true,
      notes,
      timeline: this.buildTimeline(dto.status as ReportStatus, createdDate, updatedDate)
    };
  }

  private buildTimeline(status: ReportStatus, createdAt: Date, updatedAt: Date): TimelineStage[] {
    const createdDate = this.formatShortDate(createdAt);
    const updatedDate = this.formatShortDate(updatedAt);

    return [
      {
        status: 'received',
        step: 1,
        label: 'Received',
        dateLabel: createdDate,
        description: 'We received your report.',
        state: 'completed'
      },
      {
        status: 'assigned',
        step: 2,
        label: 'Assigned',
        dateLabel:
          status === 'assigned' || status === 'in_progress' || status === 'resolved'
            ? updatedDate
            : 'Next',
        description: 'Routing to the right local team.',
        state:
          status === 'assigned'
            ? 'current'
            : status === 'received'
              ? 'pending'
              : 'completed'
      },
      {
        status: 'in_progress',
        step: 3,
        label: 'In progress',
        dateLabel:
          status === 'in_progress' || status === 'resolved' ? updatedDate : 'Pending',
        description: 'Crew inspection and repair.',
        state:
          status === 'in_progress'
            ? 'current'
            : status === 'resolved'
              ? 'completed'
              : 'pending'
      },
      {
        status: 'resolved',
        step: 4,
        label: 'Resolved',
        dateLabel: status === 'resolved' ? updatedDate : 'Pending',
        description:
          status === 'resolved' ? 'Fixed and verified.' : "We'll let you know when it's fixed.",
        state: status === 'resolved' ? 'completed' : 'pending'
      }
    ];
  }

  private getStatusMessage(status: ReportStatus): string {
    switch (status) {
      case 'received':
        return 'Thank you for reporting. Your submission has been received and queued for triage.';
      case 'assigned':
        return 'Your report has been assigned to the appropriate team for review.';
      case 'in_progress':
        return 'A crew is actively working on resolving this issue.';
      case 'resolved':
        return 'This issue has been resolved. Thank you for your patience.';
      default:
        return 'Your report is being processed.';
    }
  }

  private formatShortDate(date: Date): string {
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
    ];
    return `${date.getDate()} ${months[date.getMonth()]}`;
  }
}
