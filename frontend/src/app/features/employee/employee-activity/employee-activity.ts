import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import {
  EmployeeReportsService,
  StaffReport,
  formatCategorySlug,
  formatReportStatus,
  statusBadgeClasses,
  statusMarkerColor
} from '../../../core/services/employee-reports.service';
import { StaffHeaderComponent } from '../../../shared/components/staff-header/staff-header';
import { ErrorStateComponent } from '../../../shared/components/error-state/error-state';

@Component({
  selector: 'app-employee-activity',
  standalone: true,
  imports: [RouterLink, StaffHeaderComponent, ErrorStateComponent],
  templateUrl: './employee-activity.html'
})
export class EmployeeActivityComponent implements OnInit {
  private readonly reportsService = inject(EmployeeReportsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly reports = signal<StaffReport[]>([]);
  readonly loading = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);

  readonly recentActivity = computed(() =>
    [...this.reports()]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 20)
  );

  readonly summary = computed(() => {
    const items = this.reports();
    return {
      total: items.length,
      inProgress: items.filter((r) => r.status === 'in_progress').length,
      resolved: items.filter((r) => r.status === 'resolved').length,
      received: items.filter((r) => r.status === 'received').length
    };
  });

  ngOnInit(): void {
    this.loadActivity();
  }

  loadActivity(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.reportsService
      .listReports({ page: 0, size: 50 })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (res) => this.reports.set(res.items),
        error: (err: Error) => this.errorMessage.set(err.message || 'Could not load team activity.')
      });
  }

  formatStatus = formatReportStatus;
  badgeClass = statusBadgeClasses;
  markerColor = statusMarkerColor;
  categoryName = formatCategorySlug;

  formatRelativeDate(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
      return iso;
    }
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}
