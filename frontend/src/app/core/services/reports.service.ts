import { Injectable, computed, signal, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';
import { environment } from '../../../environments/environment';

export type IssueCategory =
  | 'pothole'
  | 'streetlight'
  | 'garbage'
  | 'water_leak'
  | 'graffiti'
  | 'other';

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
  upvotes: number;
  timeline: TimelineStage[];
}

export interface NearbyDuplicate {
  id: string;
  title: string;
  distanceMeters: number;
  status: 'open' | 'in_progress';
  category: IssueCategory;
  thumbnailUrl: string | null;
  thumbnailAlt: string;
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
  imageUrl?: string | null;
}

export interface NearbyReportDTO {
  id: string;
  title: string;
  category: string;
  status: string;
  latitude: number;
  longitude: number;
  distanceMeters: number;
  upvotes: number;
  imageUrl?: string | null;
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
  GET_REPORT_BY_ID: (id: string) => `${API_BASE}/reports/${id}`,
  GET_NEARBY_REPORTS: `${API_BASE}/reports/nearby`,
  UPVOTE_REPORT: (id: string) => `${API_BASE}/reports/${id}/upvote`,
};

@Injectable({
  providedIn: 'root'
})
export class ReportsService {
  private readonly http = inject(HttpClient);
  
  // Local state for cached reports
  private readonly reportsSignal = signal<IssueReport[]>([]);
  private readonly upvotedIdsSignal = signal<Set<string>>(new Set());

  readonly reports = this.reportsSignal.asReadonly();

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
    return REPORT_CATEGORIES.find((c) => c.id === category)?.label ?? 'Other';
  }

  /**
   * Load user's reports from backend
   * GET /api/reports
   */
  loadUserReports(): Observable<IssueReport[]> {
    return this.http.get<ReportResponseDTO[]>(ENDPOINTS.GET_REPORTS).pipe(
      map(reports => {
        const mapped = reports.map(dto => this.mapResponseToReport(dto));
        this.reportsSignal.set(mapped);
        return mapped;
      }),
      catchError(error => {
        console.error('Failed to fetch reports:', error);
        this.reportsSignal.set([]);
        return of([]);
      })
    );
  }

  /**
   * Get nearby reports that might be duplicates
   * GET /api/reports/nearby?lat={lat}&lng={lng}&category={category}&radius={meters}
   * Uses PostGIS ST_DWithin for spatial query
   */
  getNearbyDuplicates(
    category: IssueCategory,
    latitude: number,
    longitude: number,
    maxDistanceMeters = 100
  ): Observable<NearbyDuplicate[]> {
    const params = new HttpParams()
      .set('lat', latitude.toString())
      .set('lng', longitude.toString())
      .set('category', category)
      .set('radius', maxDistanceMeters.toString());

    return this.http.get<NearbyReportDTO[]>(ENDPOINTS.GET_NEARBY_REPORTS, { params }).pipe(
      map(reports => reports.map(dto => this.mapNearbyDTO(dto))),
      catchError(error => {
        console.error('Failed to fetch nearby reports:', error);
        return of([]);
      })
    );
  }

  /**
   * Toggle upvote on a nearby report (supporting existing report instead of creating duplicate)
   * POST /api/reports/{id}/upvote
   */
  toggleDuplicateUpvote(reportId: string): Observable<void> {
    const currentUpvoted = this.upvotedIdsSignal();
    const nextUpvoted = !currentUpvoted.has(reportId);
    const updatedSet = new Set(currentUpvoted);

    if (nextUpvoted) {
      updatedSet.add(reportId);
    } else {
      updatedSet.delete(reportId);
    }

    this.upvotedIdsSignal.set(updatedSet);

    // Update local cache optimistically
    this.reportsSignal.update((list) =>
      list.map((report) => {
        if (report.id !== reportId) return report;
        return {
          ...report,
          upvotes: Math.max(0, report.upvotes + (nextUpvoted ? 1 : -1))
        };
      })
    );

    return this.http.post<void>(ENDPOINTS.UPVOTE_REPORT(reportId), {}).pipe(
      catchError(error => {
        console.error('Failed to upvote report:', error);
        // Revert optimistic update on error
        this.upvotedIdsSignal.set(currentUpvoted);
        return of(void 0);
      })
    );
  }

  /**
   * Create a new report
   * POST /api/reports
   * Body: { category, title, description, address, latitude, longitude, visibility, imageBase64? }
   * Returns: Observable<ReportResponseDTO>
   */
  createReport(input: CreateReportInput): Observable<IssueReport> {
    const dto: CreateReportDTO = {
      category: input.category,
      title: input.title.trim(),
      description: input.description.trim(),
      address: input.address.trim() || 'Pin location',
      latitude: Number(input.latitude.toFixed(6)),
      longitude: Number(input.longitude.toFixed(6)),
      visibility: input.visibility,
      imageBase64: null // TODO: Convert blob URL to base64 if needed
    };

    return this.http.post<ReportResponseDTO>(ENDPOINTS.CREATE_REPORT, dto).pipe(
      map(response => {
        const report = this.mapResponseToReport(response);
        // Add to local cache
        this.reportsSignal.update((current) => [report, ...current]);
        return report;
      }),
      catchError(error => {
        console.error('Failed to create report:', error);
        throw error;
      })
    );
  }

  // ==================== DTO Mapping ====================

  private mapResponseToReport(dto: ReportResponseDTO): IssueReport {
    const categoryLabel = this.getCategoryLabel(dto.category as IssueCategory);
    const createdDate = new Date(dto.createdAt);
    const updatedDate = new Date(dto.updatedAt);
    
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
      latestUpdateDate: this.formatShortDate(updatedDate),
      latestUpdateMessage: this.getStatusMessage(dto.status as ReportStatus),
      imageUrl: dto.imageUrl || null,
      imageAlt: `Photo for ${dto.title}`,
      upvotes: dto.upvotes,
      timeline: this.buildTimeline(dto.status as ReportStatus, createdDate, updatedDate)
    };
  }

  private mapNearbyDTO(dto: NearbyReportDTO): NearbyDuplicate {
    const upvotedIds = this.upvotedIdsSignal();
    return {
      id: dto.id,
      title: dto.title,
      distanceMeters: dto.distanceMeters,
      status: dto.status === 'in_progress' ? 'in_progress' : 'open',
      category: dto.category as IssueCategory,
      thumbnailUrl: dto.imageUrl || null,
      thumbnailAlt: `Photo for ${dto.title}`,
      upvotes: dto.upvotes,
      upvoted: upvotedIds.has(dto.id)
    };
  }

  private buildTimeline(status: ReportStatus, createdAt: Date, updatedAt: Date): TimelineStage[] {
    const createdDate = this.formatShortDate(createdAt);
    const updatedDate = this.formatShortDate(updatedAt);
    
    const stages: TimelineStage[] = [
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
        dateLabel: status === 'assigned' || status === 'in_progress' || status === 'resolved' ? updatedDate : 'Next',
        description: 'Routing to the right local team.',
        state: status === 'assigned' ? 'current' : status === 'received' ? 'pending' : 'completed'
      },
      {
        status: 'in_progress',
        step: 3,
        label: 'In progress',
        dateLabel: status === 'in_progress' || status === 'resolved' ? updatedDate : 'Pending',
        description: 'Crew inspection and repair.',
        state: status === 'in_progress' ? 'current' : status === 'resolved' ? 'completed' : 'pending'
      },
      {
        status: 'resolved',
        step: 4,
        label: 'Resolved',
        dateLabel: status === 'resolved' ? updatedDate : 'Pending',
        description: status === 'resolved' ? 'Fixed and verified.' : "We'll let you know when it's fixed.",
        state: status === 'resolved' ? 'completed' : 'pending'
      }
    ];

    return stages;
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

  // ==================== Utilities ====================

  private formatShortDate(date: Date): string {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${date.getDate()} ${months[date.getMonth()]}`;
  }
}
