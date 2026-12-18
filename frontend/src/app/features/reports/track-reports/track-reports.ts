import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  IssueReport,
  ReportStatus,
  ReportsService
} from '../../../core/services/reports.service';
import { ReportsFooterComponent } from '../components/reports-footer/reports-footer';
import { ReportsHeaderComponent } from '../components/reports-header/reports-header';
import { ErrorStateComponent } from '../../../shared/components/error-state/error-state';
import { ProtectedPhotoComponent } from '../../../shared/components/protected-photo/protected-photo';

export type StatusFilter = 'all' | ReportStatus;

@Component({
  selector: 'app-track-reports',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    ReportsHeaderComponent,
    ReportsFooterComponent,
    ErrorStateComponent,
    ProtectedPhotoComponent
  ],
  templateUrl: './track-reports.html'
})
export class TrackReportsComponent implements OnInit {
  private readonly reportsService = inject(ReportsService);
  private readonly route = inject(ActivatedRoute);

  @ViewChild('detailPanel') private detailPanel?: ElementRef<HTMLElement>;

  readonly reports = this.reportsService.reports;
  readonly counts = this.reportsService.statusCounts;
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly searchQuery = signal('');
  readonly statusFilter = signal<StatusFilter>('all');
  readonly selectedReportId = signal<string | null>(null);
  readonly createdBannerId = signal<string | null>(null);
  readonly selectedPreviewImage = signal<string | null>(null);
  readonly upvoteError = signal<string | null>(null);

  readonly filteredReports = computed(() => {
    const filter = this.statusFilter();
    const query = this.searchQuery().trim().toLowerCase();

    return this.reports().filter((report) => {
      const matchesStatus = filter === 'all' || report.status === filter;
      if (!matchesStatus) return false;

      if (!query) return true;
      return (
        report.title.toLowerCase().includes(query) ||
        report.id.toLowerCase().includes(query) ||
        report.locationLabel.toLowerCase().includes(query) ||
        report.categoryLabel.toLowerCase().includes(query)
      );
    });
  });

  readonly selectedReport = computed<IssueReport | null>(() => {
    const id = this.selectedReportId();
    const filtered = this.filteredReports();
    if (id) {
      const inFiltered = filtered.find((r) => r.id === id);
      if (inFiltered) return inFiltered;
    }
    if (filtered.length > 0) return filtered[0];
    if (id) {
      return this.reports().find((r) => r.id === id) ?? null;
    }
    return this.reports()[0] ?? null;
  });

  constructor() {
    this.route.queryParams.pipe(takeUntilDestroyed()).subscribe((params) => {
      const selected = typeof params['selected'] === 'string' ? params['selected'] : null;
      const created = typeof params['created'] === 'string' ? params['created'] : null;

      if (selected) {
        this.selectedReportId.set(selected);
        this.statusFilter.set('all');
        this.searchQuery.set('');
      }
      if (created) {
        this.createdBannerId.set(created);
      }
    });
  }

  ngOnInit(): void {
    this.reportsService.loadProblemTypes().subscribe();
    this.loadUserReports();
  }

  /**
   * Load user's reports from backend API
   */
  loadUserReports(): void {
    this.loading.set(true);
    this.error.set(null);

    this.reportsService.loadUserReports().subscribe({
      next: (reports) => {
        this.loading.set(false);
        if (reports.length > 0) {
          if (!this.selectedReportId() || !reports.some((r) => r.id === this.selectedReportId())) {
            this.selectedReportId.set(reports[0].id);
          }
        } else {
          this.selectedReportId.set(null);
        }
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set('Failed to load reports. Please try again.');
        console.error('Error loading reports:', err);
      }
    });
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value.slice(0, 100));
  }

  clearSearch(): void {
    this.searchQuery.set('');
  }

  setStatusFilter(filter: StatusFilter): void {
    this.statusFilter.set(filter);
  }

  toggleSummaryFilter(status: ReportStatus): void {
    this.statusFilter.update((current) => (current === status ? 'all' : status));
  }

  resetFilters(): void {
    this.statusFilter.set('all');
    this.searchQuery.set('');
  }

  selectReport(reportId: string, scrollOnCompact = false): void {
    this.selectedReportId.set(reportId);
    if (scrollOnCompact && typeof window !== 'undefined' && window.innerWidth < 1024) {
      this.detailPanel?.nativeElement?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
      });
    }
  }

  dismissCreatedBanner(): void {
    this.createdBannerId.set(null);
  }

  openImagePreview(url: string): void {
    this.selectedPreviewImage.set(url);
  }

  closeImagePreview(): void {
    this.selectedPreviewImage.set(null);
  }

  upvoteReport(reportId: string): void {
    this.upvoteError.set(null);
    const target = this.reports().find((r) => r.id === reportId);
    if (!target) return;
    // Backend forbids upvoting your own report — block it immediately in the UI
    if (target.ownedByMe) {
      this.upvoteError.set('You cannot upvote your own report.');
      return;
    }
    if (target.upvoted) return;
    this.reportsService.toggleDuplicateUpvote(reportId);
    this.reportsService.upvoteReportRemote(reportId).subscribe({
      next: () => {},
      error: (err: { status?: number }) => {
        // Roll back the optimistic update on failure
        this.reportsService.toggleDuplicateUpvote(reportId);
        if (err?.status === 429) {
          this.upvoteError.set('You\'re upvoting too fast. Wait a moment and try again.');
        } else if (err?.status === 403) {
          this.upvoteError.set('You cannot upvote your own report.');
        } else {
          this.upvoteError.set('Could not save your upvote. Please try again.');
        }
      }
    });
  }

  getStatusLabel(status: ReportStatus): string {
    switch (status) {
      case 'received':
        return 'Received';
      case 'assigned':
        return 'Assigned';
      case 'in_progress':
        return 'In progress';
      case 'resolved':
        return 'Resolved';
      case 'rejected':
        return 'Rejected';
    }
  }

  getStatusHeadline(status: ReportStatus): string {
    switch (status) {
      case 'received':
        return "We've logged your report.";
      case 'assigned':
        return 'Sent to the right local team.';
      case 'in_progress':
        return 'Your report is moving forward.';
      case 'resolved':
        return 'This issue has been resolved.';
      case 'rejected':
        return 'This report was closed.';
    }
  }

  getStatusBadgeClass(status: ReportStatus): string {
    switch (status) {
      case 'received':
        return 'bg-[#e6f3ec] text-[#1f6a4b]';
      case 'assigned':
        return 'bg-[#e8f0ec] text-[#25493b]';
      case 'in_progress':
        return 'bg-[#fef3c7] text-[#92400e]';
      case 'resolved':
        return 'bg-[#dcfce7] text-[#166534]';
      case 'rejected':
        return 'bg-[#fdecec] text-[#b42318]';
    }
  }
}
