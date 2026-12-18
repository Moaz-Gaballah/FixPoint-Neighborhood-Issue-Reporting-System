import {
  Component,
  DestroyRef,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import * as L from 'leaflet';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/services/auth';
import { normalizeRole } from '../../../core/guards/role.guard';
import {
  EmployeeReportsService,
  ProblemTypeItem,
  STAFF_STATUS_OPTIONS,
  StaffReport,
  StaffReportStatus,
  formatCategorySlug,
  formatReportStatus,
  statusBadgeClasses,
  statusMarkerColor
} from '../../../core/services/employee-reports.service';
import { StaffHeaderComponent } from '../../../shared/components/staff-header/staff-header';
import { ProtectedPhotoComponent } from '../../../shared/components/protected-photo/protected-photo';
import { PhotoLightboxComponent } from '../../../shared/components/photo-lightbox/photo-lightbox';
import { ErrorStateComponent } from '../../../shared/components/error-state/error-state';

@Component({
  selector: 'app-employee-report-detail',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    StaffHeaderComponent,
    ProtectedPhotoComponent,
    PhotoLightboxComponent,
    ErrorStateComponent
  ],
  templateUrl: './employee-report-detail.html'
})
export class EmployeeReportDetailComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly reportsService = inject(EmployeeReportsService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('locationMap')
  set locationMapRef(ref: ElementRef<HTMLDivElement> | undefined) {
    this.mapHost = ref;
    this.syncMap();
  }

  private mapHost?: ElementRef<HTMLDivElement>;
  private map: L.Map | null = null;
  private marker: L.CircleMarker | null = null;
  private mapTimer: ReturnType<typeof setTimeout> | null = null;
  private copyTimer: ReturnType<typeof setTimeout> | null = null;

  readonly statusOptions = STAFF_STATUS_OPTIONS;
  readonly report = signal<StaffReport | null>(null);
  readonly problemTypes = signal<ProblemTypeItem[]>([]);
  readonly loading = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);

  readonly draftStatus = signal<StaffReportStatus>('received');
  readonly staffNote = signal<string>('');
  readonly updatingStatus = signal<boolean>(false);
  readonly assigning = signal<boolean>(false);
  readonly statusFeedback = signal<{ type: 'success' | 'error'; message: string } | null>(null);
  readonly copiedCoordinates = signal<boolean>(false);

  readonly lightboxOpen = signal<boolean>(false);
  readonly lightboxIndex = signal<number>(0);

  readonly isStaff = computed(() => {
    const role = normalizeRole(this.authService.currentUser()?.role);
    return role === 'ADMIN' || role === 'EMPLOYEE';
  });

  readonly isAssignedToMe = computed(() => {
    const current = this.report();
    const userId = this.authService.currentUser()?.id;
    return current !== null && userId !== undefined && current.assignedToId === userId;
  });

  readonly changeHistory = computed(() => {
    const item = this.report();
    if (!item) {
      return [];
    }
    return [...item.timeline].filter((step) => step.state !== 'pending').reverse();
  });

  private reportId = '';

  ngOnInit(): void {
    this.reportsService
      .listActiveProblemTypes()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (types) => this.problemTypes.set(types),
        error: () => {
          // Fallback to formatted slug
        }
      });

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.reportId = params.get('id') ?? '';
      if (this.reportId) {
        this.loadReport(this.reportId);
      } else {
        this.loading.set(false);
        this.errorMessage.set('Report identifier is missing.');
      }
    });
  }

  ngOnDestroy(): void {
    if (this.mapTimer !== null) {
      clearTimeout(this.mapTimer);
      this.mapTimer = null;
    }
    if (this.copyTimer !== null) {
      clearTimeout(this.copyTimer);
      this.copyTimer = null;
    }
    this.destroyMap();
  }

  loadReport(id = this.reportId): void {
    if (!id) {
      return;
    }
    this.loading.set(true);
    this.errorMessage.set(null);
    this.statusFeedback.set(null);

    this.reportsService
      .getReportById(id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (item) => {
          this.report.set(item);
          this.draftStatus.set(item.status);
          if (this.mapTimer !== null) {
            clearTimeout(this.mapTimer);
          }
          this.mapTimer = setTimeout(() => {
            this.mapTimer = null;
            this.syncMap();
          }, 0);
        },
        error: (err: unknown) => {
          this.report.set(null);
          this.errorMessage.set(
            err instanceof Error ? err.message : 'Unable to load this report.'
          );
        }
      });
  }

  cancelStatusEdit(): void {
    const current = this.report();
    if (current) {
      this.draftStatus.set(current.status);
    }
    this.staffNote.set('');
    this.statusFeedback.set(null);
  }

  assignToMe(): void {
    const current = this.report();
    if (!current || !this.isStaff() || this.assigning() || this.isAssignedToMe()) {
      return;
    }

    this.assigning.set(true);
    this.statusFeedback.set(null);

    this.reportsService
      .assignReport(current.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.assigning.set(false))
      )
      .subscribe({
        next: (updated) => {
          this.report.set(updated);
          this.draftStatus.set(updated.status);
          this.syncMap();
          this.statusFeedback.set({
            type: 'success',
            message: updated.assignedToName
              ? `Assigned to ${updated.assignedToName}.`
              : 'Report assigned to you.'
          });
        },
        error: (err: unknown) => {
          this.statusFeedback.set({
            type: 'error',
            message: err instanceof Error ? err.message : 'Could not assign report.'
          });
        }
      });
  }

  saveStatus(): void {
    const current = this.report();
    if (!current || !this.isStaff() || this.updatingStatus()) {
      return;
    }
    const nextStatus = this.draftStatus();
    const note = this.staffNote().trim();
    if (nextStatus === current.status && !note) {
      return;
    }

    this.updatingStatus.set(true);
    this.statusFeedback.set(null);

    this.reportsService
      .updateReportStatus(current.id, nextStatus, note)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.updatingStatus.set(false))
      )
      .subscribe({
        next: (updated) => {
          this.report.set(updated);
          this.draftStatus.set(updated.status);
          this.staffNote.set('');
          this.syncMap();
          this.statusFeedback.set({
            type: 'success',
            message: `Update saved. Status set to ${formatReportStatus(updated.status)}.`
          });
        },
        error: (err: unknown) => {
          this.statusFeedback.set({
            type: 'error',
            message: err instanceof Error ? err.message : 'Could not update report status.'
          });
        }
      });
  }

  async copyCoordinates(): Promise<void> {
    const current = this.report();
    if (!current) {
      return;
    }
    const text = `${current.latitude.toFixed(6)}, ${current.longitude.toFixed(6)}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        this.copiedCoordinates.set(true);
        if (this.copyTimer !== null) {
          clearTimeout(this.copyTimer);
        }
        this.copyTimer = setTimeout(() => {
          this.copyTimer = null;
          this.copiedCoordinates.set(false);
        }, 2500);
      }
    } catch {
      this.copiedCoordinates.set(false);
    }
  }

  openLightbox(index: number): void {
    this.lightboxIndex.set(index);
    this.lightboxOpen.set(true);
  }

  categoryName(slug: string): string {
    const match = this.problemTypes().find((pt) => pt.slug === slug);
    return match ? match.name : formatCategorySlug(slug);
  }

  formatStatus(status: StaffReportStatus): string {
    return formatReportStatus(status);
  }

  badgeClass(status: StaffReportStatus): string {
    return statusBadgeClasses(status);
  }

  formatDateTime(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
      return '—';
    }
    return date.toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  private syncMap(): void {
    const current = this.report();
    const host = this.mapHost?.nativeElement;
    if (!current || !host) {
      return;
    }

    try {
      if (!this.map) {
        this.map = L.map(host, {
          center: [current.latitude, current.longitude],
          zoom: 16,
          zoomControl: true
        });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '© OpenStreetMap contributors'
        }).addTo(this.map);
      } else {
        this.map.setView([current.latitude, current.longitude], 16);
      }

      if (this.marker) {
        this.marker.remove();
      }
      this.marker = L.circleMarker([current.latitude, current.longitude], {
        radius: 10,
        color: '#111d17',
        weight: 2.5,
        fillColor: statusMarkerColor(current.status),
        fillOpacity: 0.95
      }).addTo(this.map);
    } catch {
      this.destroyMap();
    }
  }

  private destroyMap(): void {
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
    this.marker = null;
  }
}
