import { Component, DestroyRef, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { AdminService } from '../../../core/services/admin.service';
import {
  EmployeeReportsService,
  ProblemTypeItem,
  StaffReport,
  StaffReportStatus,
  formatCategorySlug,
  formatReportStatus,
  statusBadgeClasses
} from '../../../core/services/employee-reports.service';
import { StaffHeaderComponent } from '../../../shared/components/staff-header/staff-header';
import { ErrorStateComponent } from '../../../shared/components/error-state/error-state';

export interface CategoryBreakdownRow {
  slug: string;
  name: string;
  count: number;
  percentage: number;
  isActive: boolean;
}

export interface StatusBreakdownRow {
  status: StaffReportStatus;
  label: string;
  count: number;
  percentage: number;
}

@Component({
  selector: 'app-admin-overview',
  standalone: true,
  imports: [RouterLink, StaffHeaderComponent, ErrorStateComponent],
  templateUrl: './admin-overview.html'
})
export class AdminOverviewComponent implements OnInit, OnDestroy {
  private readonly reportsService = inject(EmployeeReportsService);
  private readonly adminService = inject(AdminService);
  private readonly destroyRef = inject(DestroyRef);

  private exportTimer: ReturnType<typeof setTimeout> | null = null;

  readonly reports = signal<StaffReport[]>([]);
  readonly totalReports = signal<number>(0);
  readonly problemTypes = signal<ProblemTypeItem[]>([]);
  readonly openContactsCount = signal<number>(0);

  readonly loading = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);
  readonly exportFeedback = signal<string | null>(null);

  readonly metrics = computed(() => {
    const items = this.reports();
    const total = this.totalReports() || items.length;
    const received = items.filter((r) => r.status === 'received').length;
    const inProgress = items.filter((r) => r.status === 'in_progress').length;
    const resolved = items.filter((r) => r.status === 'resolved').length;
    const rejected = items.filter((r) => r.status === 'rejected').length;
    const openTotal = received + inProgress;
    const resolvedRate = items.length > 0 ? Math.round((resolved / items.length) * 100) : 0;

    return {
      total,
      received,
      inProgress,
      openTotal,
      resolved,
      rejected,
      resolvedRate,
      activeTypes: this.problemTypes().filter((pt) => pt.isActive).length,
      totalTypes: this.problemTypes().length,
      openContacts: this.openContactsCount()
    };
  });

  readonly categoryBreakdown = computed<CategoryBreakdownRow[]>(() => {
    const items = this.reports();
    const types = this.problemTypes();
    const counts = new Map<string, number>();

    for (const report of items) {
      counts.set(report.category, (counts.get(report.category) ?? 0) + 1);
    }

    const slugs = new Set<string>([
      ...types.map((t) => t.slug),
      ...counts.keys()
    ]);

    const total = items.length || 1;
    const rows: CategoryBreakdownRow[] = [];

    for (const slug of slugs) {
      const meta = types.find((t) => t.slug === slug);
      const count = counts.get(slug) ?? 0;
      rows.push({
        slug,
        name: meta?.name ?? formatCategorySlug(slug),
        count,
        percentage: Math.round((count / total) * 100),
        isActive: meta ? meta.isActive : true
      });
    }

    return rows.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  });

  readonly statusBreakdown = computed<StatusBreakdownRow[]>(() => {
    const items = this.reports();
    const total = items.length || 1;
    const statuses: StaffReportStatus[] = ['received', 'in_progress', 'resolved', 'rejected'];

    return statuses.map((status) => {
      const count = items.filter((r) => r.status === status).length;
      return {
        status,
        label: formatReportStatus(status),
        count,
        percentage: Math.round((count / total) * 100)
      };
    });
  });

  readonly topSupportedOpenReports = computed(() =>
    this.reports()
      .filter((r) => r.status === 'received' || r.status === 'in_progress')
      .sort((a, b) => b.upvotes - a.upvotes)
      .slice(0, 6)
  );

  ngOnInit(): void {
    this.loadOverview();
  }

  ngOnDestroy(): void {
    if (this.exportTimer !== null) {
      clearTimeout(this.exportTimer);
      this.exportTimer = null;
    }
  }

  loadOverview(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      reports: this.reportsService.listReports({ page: 0, size: 100 }),
      problemTypes: this.adminService.listAllProblemTypes(),
      openContacts: this.adminService.listContactSubmissions({ handled: false, page: 0, size: 1 })
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: ({ reports, problemTypes, openContacts }) => {
          this.reports.set(reports.items);
          this.totalReports.set(reports.total);
          this.problemTypes.set(problemTypes);
          this.openContactsCount.set(openContacts.totalElements);
        },
        error: (err: unknown) => {
          this.errorMessage.set(
            err instanceof Error ? err.message : 'Unable to load admin overview right now.'
          );
        }
      });
  }

  exportReportsCsv(): void {
    const items = this.reports();
    if (items.length === 0) {
      return;
    }

    const csv = buildReportsCsv(items);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const today = new Date().toISOString().slice(0, 10);

    const link = document.createElement('a');
    link.href = url;
    link.download = `fixpoint-reports-${today}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    this.exportFeedback.set(`Exported ${items.length} report${items.length === 1 ? '' : 's'} to CSV.`);
    if (this.exportTimer !== null) {
      clearTimeout(this.exportTimer);
    }
    this.exportTimer = setTimeout(() => {
      this.exportTimer = null;
      this.exportFeedback.set(null);
    }, 3500);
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
}

export function buildReportsCsv(reports: readonly StaffReport[]): string {
  const headers = [
    'id',
    'title',
    'category',
    'status',
    'visibility',
    'address',
    'latitude',
    'longitude',
    'upvotes',
    'createdAt',
    'updatedAt'
  ];

  const rows = reports.map((r) => [
    r.id,
    r.title,
    r.category,
    r.status,
    r.visibility,
    r.address,
    String(r.latitude),
    String(r.longitude),
    String(r.upvotes),
    r.createdAt,
    r.updatedAt
  ]);

  return [headers, ...rows]
    .map((cells) => cells.map(escapeCsvCell).join(','))
    .join('\r\n');
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
