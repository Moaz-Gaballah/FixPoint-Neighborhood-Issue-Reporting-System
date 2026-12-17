import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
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
  statusBadgeClasses
} from '../../../core/services/employee-reports.service';
import { StaffHeaderComponent } from '../../../shared/components/staff-header/staff-header';
import { ProtectedPhotoComponent } from '../../../shared/components/protected-photo/protected-photo';
import { PhotoLightboxComponent } from '../../../shared/components/photo-lightbox/photo-lightbox';
import { ErrorStateComponent } from '../../../shared/components/error-state/error-state';

export type QueueStatusFilter = 'all' | StaffReportStatus;
export type QueueSortOption = 'priority' | 'newest' | 'oldest';

@Component({
  selector: 'app-employee-dashboard',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    StaffHeaderComponent,
    ProtectedPhotoComponent,
    PhotoLightboxComponent,
    ErrorStateComponent
  ],
  templateUrl: './employee-dashboard.html'
})
export class EmployeeDashboardComponent implements OnInit {
  private readonly reportsService = inject(EmployeeReportsService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly statusOptions = STAFF_STATUS_OPTIONS;
  readonly filterChips: readonly { id: QueueStatusFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'received', label: 'Received' },
    { id: 'in_progress', label: 'In progress' },
    { id: 'resolved', label: 'Resolved' },
    { id: 'rejected', label: 'Rejected' }
  ];

  readonly reports = signal<StaffReport[]>([]);
  readonly totalReportsCount = signal<number>(0);
  readonly currentPage = signal<number>(0);
  readonly pageSize = 50;
  readonly problemTypes = signal<ProblemTypeItem[]>([]);

  readonly loading = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);

  readonly searchQuery = signal<string>('');
  readonly statusFilter = signal<QueueStatusFilter>('all');
  readonly categoryFilter = signal<string>('all');
  readonly sortBy = signal<QueueSortOption>('priority');

  readonly selectedReportId = signal<string | null>(null);
  readonly draftStatus = signal<StaffReportStatus>('received');
  readonly updatingStatus = signal<boolean>(false);
  readonly statusFeedback = signal<{ type: 'success' | 'error'; message: string } | null>(null);

  readonly lightboxPhotos = signal<string[]>([]);
  readonly lightboxIndex = signal<number>(0);
  readonly lightboxOpen = signal<boolean>(false);
  readonly lightboxTitle = signal<string>('');
  readonly lightboxPrivate = signal<boolean>(false);

  readonly isAdmin = computed(() => normalizeRole(this.authService.currentUser()?.role) === 'ADMIN');
  readonly isStaff = computed(() => {
    const role = normalizeRole(this.authService.currentUser()?.role);
    return role === 'ADMIN' || role === 'EMPLOYEE';
  });

  readonly kpis = computed(() => {
    const list = this.reports();
    return {
      total: this.totalReportsCount() || list.length,
      received: list.filter((r) => r.status === 'received').length,
      inProgress: list.filter((r) => r.status === 'in_progress').length,
      resolved: list.filter((r) => r.status === 'resolved').length
    };
  });

  readonly filteredReports = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const status = this.statusFilter();
    const category = this.categoryFilter();
    const sort = this.sortBy();

    const matched = this.reports().filter((report) => {
      if (status !== 'all' && report.status !== status) {
        return false;
      }
      if (category !== 'all' && report.category !== category) {
        return false;
      }
      if (query) {
        const haystack = [
          report.id,
          report.title,
          report.description,
          report.address,
          report.category,
          this.categoryName(report.category)
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    });

    return [...matched].sort((a, b) => {
      if (sort === 'priority') {
        if (b.upvotes !== a.upvotes) {
          return b.upvotes - a.upvotes;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sort === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  });

  readonly selectedReport = computed<StaffReport | null>(() => {
    const items = this.filteredReports();
    if (items.length === 0) {
      return null;
    }
    const chosenId = this.selectedReportId();
    return items.find((r) => r.id === chosenId) ?? items[0];
  });

  readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.statusFilter() !== 'all' ||
      this.categoryFilter() !== 'all'
  );

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalReportsCount() / this.pageSize)));

  ngOnInit(): void {
    this.loadProblemTypes();
    this.loadReports(0);
  }

  loadReports(page = this.currentPage()): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.reportsService
      .listReports({ page, size: this.pageSize })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (result) => {
          this.reports.set(result.items);
          this.totalReportsCount.set(result.total);
          this.currentPage.set(result.page);

          const currentSelection = this.selectedReportId();
          const stillPresent = result.items.find((item) => item.id === currentSelection);
          const nextSelected = stillPresent ?? result.items[0] ?? null;
          if (nextSelected) {
            this.selectedReportId.set(nextSelected.id);
            this.draftStatus.set(nextSelected.status);
          } else {
            this.selectedReportId.set(null);
          }
        },
        error: (err: unknown) => {
          this.errorMessage.set(
            err instanceof Error ? err.message : 'Unable to load reports right now.'
          );
        }
      });
  }

  selectReport(report: StaffReport): void {
    this.selectedReportId.set(report.id);
    this.draftStatus.set(report.status);
    this.statusFeedback.set(null);
  }

  setStatusFilter(status: QueueStatusFilter): void {
    this.statusFilter.set(status);
    this.syncSelectedDraft();
  }

  onCategoryChange(category: string): void {
    this.categoryFilter.set(category);
    this.syncSelectedDraft();
  }

  onSearchChange(value: string): void {
    this.searchQuery.set(value);
    this.syncSelectedDraft();
  }

  onSortChange(value: QueueSortOption): void {
    this.sortBy.set(value);
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.statusFilter.set('all');
    this.categoryFilter.set('all');
    this.syncSelectedDraft();
  }

  saveStatusUpdate(): void {
    const report = this.selectedReport();
    if (!report || !this.isStaff() || this.updatingStatus()) {
      return;
    }

    const nextStatus = this.draftStatus();
    if (nextStatus === report.status) {
      return;
    }

    this.updatingStatus.set(true);
    this.statusFeedback.set(null);

    this.reportsService
      .updateReportStatus(report.id, nextStatus)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.updatingStatus.set(false))
      )
      .subscribe({
        next: (updated) => {
          this.reports.update((list) =>
            list.map((item) => (item.id === updated.id ? updated : item))
          );
          this.draftStatus.set(updated.status);
          this.statusFeedback.set({
            type: 'success',
            message: `Report #${updated.id} marked as ${formatReportStatus(updated.status)}.`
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

  openLightbox(report: StaffReport, index = 0): void {
    if (report.photoUrls.length === 0) {
      return;
    }
    this.lightboxPhotos.set(report.photoUrls);
    this.lightboxIndex.set(index);
    this.lightboxTitle.set(report.title);
    this.lightboxPrivate.set(report.visibility === 'private');
    this.lightboxOpen.set(true);
  }

  closeLightbox(): void {
    this.lightboxOpen.set(false);
  }

  goToPage(page: number): void {
    if (page < 0 || page >= this.totalPages() || this.loading()) {
      return;
    }
    this.loadReports(page);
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

  formatDate(iso: string): string {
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

  private loadProblemTypes(): void {
    this.reportsService
      .listActiveProblemTypes()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (types) => this.problemTypes.set(types),
        error: () => {
          // Category filter gracefully falls back to slugs present on loaded reports
        }
      });
  }

  private syncSelectedDraft(): void {
    const selected = this.selectedReport();
    if (selected) {
      this.selectedReportId.set(selected.id);
      this.draftStatus.set(selected.status);
    }
    this.statusFeedback.set(null);
  }
}
