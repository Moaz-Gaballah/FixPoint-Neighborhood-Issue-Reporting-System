import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, throwError } from 'rxjs';
import { API_ORIGIN } from '../config/api.config';
import { messageFromHttpError } from '../auth/api-error';

export type StaffReportStatus = 'received' | 'in_progress' | 'resolved' | 'rejected';

export interface ProblemTypeItem {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface StaffReportTimelineStep {
  key: 'received' | 'assigned' | 'in_progress' | 'resolved';
  label: string;
  dateLabel: string;
  description: string;
  state: 'completed' | 'current' | 'pending';
}

export interface StaffReportNote {
  id: number;
  status: string;
  note: string;
  authorName: string | null;
  createdAt: string;
}

export interface StaffReport {
  id: string;
  category: string;
  title: string;
  description: string;
  address: string;
  latitude: number;
  longitude: number;
  visibility: 'public' | 'private';
  status: StaffReportStatus;
  createdAt: string;
  updatedAt: string;
  upvotes: number;
  upvoted: boolean;
  ownedByMe: boolean;
  imageUrl: string | null;
  photoUrls: string[];
  assignedToId?: number | null;
  assignedToName?: string | null;
  notes?: StaffReportNote[];
  timeline: StaffReportTimelineStep[];
}

export interface StaffReportQuery {
  category?: string | null;
  status?: string | null;
  bbox?: string | null;
  page?: number;
  size?: number;
}

export interface PaginatedStaffReports {
  items: StaffReport[];
  total: number;
  page: number;
  pageSize: number;
}

interface BackendReportResponse {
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
  assignedToId?: number | null;
  assignedToName?: string | null;
  notes?: StaffReportNote[];
}

export const STAFF_STATUS_OPTIONS: readonly { value: StaffReportStatus; label: string }[] = [
  { value: 'received', label: 'Received' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'rejected', label: 'Rejected' }
] as const;

export function formatReportStatus(status: StaffReportStatus | string): string {
  switch (status) {
    case 'received':
    case 'open':
      return 'Received';
    case 'in_progress':
    case 'assigned':
      return 'In progress';
    case 'resolved':
      return 'Resolved';
    case 'rejected':
      return 'Rejected';
    default:
      return status;
  }
}

export function statusBadgeClasses(status: StaffReportStatus | string): string {
  switch (status) {
    case 'received':
    case 'open':
      return 'bg-info-bg text-info border border-info-border';
    case 'in_progress':
    case 'assigned':
      return 'bg-warning-bg text-warning border border-warning-border';
    case 'resolved':
      return 'bg-success-bg text-success border border-success-border';
    case 'rejected':
      return 'bg-danger-bg text-danger border border-danger-border';
    default:
      return 'bg-surface-muted text-ink-secondary border border-border';
  }
}

export function statusMarkerColor(status: StaffReportStatus | string): string {
  switch (status) {
    case 'received':
    case 'open':
      return '#0369a1';
    case 'in_progress':
    case 'assigned':
      return '#b45309';
    case 'resolved':
      return '#15803d';
    case 'rejected':
      return '#b91c1c';
    default:
      return '#16533f';
  }
}

export function formatCategorySlug(slug: string): string {
  if (!slug) {
    return 'Other';
  }
  return slug
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

@Injectable({
  providedIn: 'root'
})
export class EmployeeReportsService {
  private readonly http = inject(HttpClient);
  private readonly reportsUrl = `${API_ORIGIN}/api/reports`;
  private readonly problemTypesUrl = `${API_ORIGIN}/api/problem-types`;

  listReports(query: StaffReportQuery = {}): Observable<PaginatedStaffReports> {
    const page = query.page ?? 0;
    const size = query.size ?? 50;

    let params = new HttpParams()
      .set('mine', 'false')
      .set('page', String(page))
      .set('size', String(size));

    if (query.category && query.category !== 'all') {
      params = params.set('category', query.category);
    }
    if (query.status && query.status !== 'all') {
      params = params.set('status', query.status);
    }
    if (query.bbox) {
      params = params.set('bbox', query.bbox);
    }

    return this.http
      .get<BackendReportResponse[]>(this.reportsUrl, { params, observe: 'response' })
      .pipe(
        map((response) => {
          const body = response.body ?? [];
          const items = body.map((dto) => this.mapReport(dto));
          const totalHeader = Number(response.headers.get('X-Total-Count'));
          const pageHeader = Number(response.headers.get('X-Page'));
          const sizeHeader = Number(response.headers.get('X-Page-Size'));

          return {
            items,
            total: Number.isFinite(totalHeader) && response.headers.has('X-Total-Count')
              ? totalHeader
              : items.length,
            page: Number.isFinite(pageHeader) && response.headers.has('X-Page')
              ? pageHeader
              : page,
            pageSize: Number.isFinite(sizeHeader) && response.headers.has('X-Page-Size')
              ? sizeHeader
              : size
          };
        }),
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(messageFromHttpError(error, 'action')))
        )
      );
  }

  getReportById(id: string): Observable<StaffReport> {
    return this.http
      .get<BackendReportResponse>(`${this.reportsUrl}/${encodeURIComponent(id)}`)
      .pipe(
        map((dto) => this.mapReport(dto)),
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(messageFromHttpError(error, 'action')))
        )
      );
  }

  listActiveProblemTypes(): Observable<ProblemTypeItem[]> {
    return this.http.get<ProblemTypeItem[]>(this.problemTypesUrl).pipe(
      catchError((error: HttpErrorResponse) =>
        throwError(() => new Error(messageFromHttpError(error, 'action')))
      )
    );
  }

  /**
   * Updates report status via the staff endpoint, optionally adding a note visible to the resident and staff.
   * Sends only the fields defined by the backend DTO (unknown properties are rejected).
   */
  updateReportStatus(
    id: string,
    status: StaffReportStatus,
    note?: string
  ): Observable<StaffReport> {
    const trimmedNote = note?.trim();
    const body = trimmedNote ? { status, note: trimmedNote } : { status };
    return this.http
      .patch<BackendReportResponse>(
        `${API_ORIGIN}/api/employee/reports/${encodeURIComponent(id)}/status`,
        body
      )
      .pipe(
        map((dto) => this.mapReport(dto)),
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(messageFromHttpError(error, 'action')))
        )
      );
  }

  /**
   * Assigns a report to a staff member (defaults to the current authenticated staff member).
   */
  assignReport(id: string, assigneeId?: number): Observable<StaffReport> {
    const body = assigneeId !== undefined ? { assigneeId } : {};
    return this.http
      .patch<BackendReportResponse>(
        `${API_ORIGIN}/api/employee/reports/${encodeURIComponent(id)}/assign`,
        body
      )
      .pipe(
        map((dto) => this.mapReport(dto)),
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(messageFromHttpError(error, 'action')))
        )
      );
  }

  resolvePhotoUrl(url: string | null | undefined): string | null {
    if (!url) {
      return null;
    }
    if (url.startsWith('/api/')) {
      return `${API_ORIGIN}${url}`;
    }
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }
    return null;
  }

  private mapReport(dto: BackendReportResponse): StaffReport {
    const rawPhotos = dto.photoUrls && dto.photoUrls.length > 0
      ? dto.photoUrls
      : dto.imageUrl
        ? [dto.imageUrl]
        : [];
    const photoUrls = rawPhotos
      .map((u) => this.resolvePhotoUrl(u))
      .filter((u): u is string => u !== null);
    const imageUrl = this.resolvePhotoUrl(dto.imageUrl) ?? photoUrls[0] ?? null;
    const status = this.normalizeStatus(dto.status);
    const visibility = dto.visibility?.toLowerCase() === 'private' ? 'private' : 'public';

    return {
      id: String(dto.id),
      category: dto.category,
      title: dto.title || formatCategorySlug(dto.category),
      description: dto.description || '',
      address: dto.address || 'Pinned location',
      latitude: dto.latitude,
      longitude: dto.longitude,
      visibility,
      status,
      createdAt: dto.createdAt,
      updatedAt: dto.updatedAt,
      upvotes: dto.upvotes ?? 0,
      upvoted: dto.upvoted === true,
      ownedByMe: dto.ownedByMe === true,
      imageUrl,
      photoUrls,
      assignedToId: dto.assignedToId ?? null,
      assignedToName: dto.assignedToName ?? null,
      notes: dto.notes ?? [],
      timeline: this.buildTimeline(status, dto.createdAt, dto.updatedAt)
    };
  }

  private normalizeStatus(raw: string | null | undefined): StaffReportStatus {
    const value = (raw ?? '').trim().toLowerCase();
    if (value === 'in_progress' || value === 'assigned') {
      return 'in_progress';
    }
    if (value === 'resolved') {
      return 'resolved';
    }
    if (value === 'rejected') {
      return 'rejected';
    }
    return 'received';
  }

  private buildTimeline(
    status: StaffReportStatus,
    createdAt: string,
    updatedAt: string
  ): StaffReportTimelineStep[] {
    const createdLabel = this.formatShortDate(createdAt);
    const updatedLabel = this.formatShortDate(updatedAt);

    if (status === 'rejected') {
      return [
        {
          key: 'received',
          label: 'Received',
          dateLabel: createdLabel,
          description: 'Report submitted and logged in the civic queue.',
          state: 'completed'
        },
        {
          key: 'resolved',
          label: 'Rejected',
          dateLabel: updatedLabel,
          description: 'Reviewed and closed without field dispatch.',
          state: 'current'
        }
      ];
    }

    return [
      {
        key: 'received',
        label: 'Received',
        dateLabel: createdLabel,
        description: 'Submitted by a resident and logged for review.',
        state: status === 'received' ? 'current' : 'completed'
      },
      {
        key: 'assigned',
        label: 'Triaged',
        dateLabel: status === 'in_progress' || status === 'resolved' ? updatedLabel : 'Pending',
        description: 'Routed to the responsible municipal crew.',
        state: status === 'received' ? 'pending' : 'completed'
      },
      {
        key: 'in_progress',
        label: 'In progress',
        dateLabel: status === 'in_progress' || status === 'resolved' ? updatedLabel : 'Pending',
        description: 'Inspection and repair work underway.',
        state:
          status === 'in_progress'
            ? 'current'
            : status === 'resolved'
              ? 'completed'
              : 'pending'
      },
      {
        key: 'resolved',
        label: 'Resolved',
        dateLabel: status === 'resolved' ? updatedLabel : 'Pending',
        description:
          status === 'resolved'
            ? 'Marked resolved and verified.'
            : 'Pending final completion.',
        state: status === 'resolved' ? 'completed' : 'pending'
      }
    ];
  }

  private formatShortDate(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
      return '—';
    }
    return date.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }
}
