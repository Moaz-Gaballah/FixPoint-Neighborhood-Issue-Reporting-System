import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import * as L from 'leaflet';
import { finalize } from 'rxjs';
import {
  EmployeeReportsService,
  ProblemTypeItem,
  StaffReport,
  StaffReportStatus,
  formatCategorySlug,
  formatReportStatus,
  statusBadgeClasses,
  statusMarkerColor
} from '../../../core/services/employee-reports.service';
import { StaffHeaderComponent } from '../../../shared/components/staff-header/staff-header';
import { ErrorStateComponent } from '../../../shared/components/error-state/error-state';

type MapStatusFilter = 'all' | StaffReportStatus;

@Component({
  selector: 'app-employee-map',
  standalone: true,
  imports: [FormsModule, RouterLink, StaffHeaderComponent, ErrorStateComponent],
  templateUrl: './employee-map.html'
})
export class EmployeeMapComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly reportsService = inject(EmployeeReportsService);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('mapContainer') mapContainer?: ElementRef<HTMLDivElement>;

  readonly filterChips: readonly { id: MapStatusFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'received', label: 'Received' },
    { id: 'in_progress', label: 'In progress' },
    { id: 'resolved', label: 'Resolved' },
    { id: 'rejected', label: 'Rejected' }
  ];

  readonly legendItems: readonly { status: StaffReportStatus; label: string; color: string }[] = [
    { status: 'received', label: 'Received', color: statusMarkerColor('received') },
    { status: 'in_progress', label: 'In progress', color: statusMarkerColor('in_progress') },
    { status: 'resolved', label: 'Resolved', color: statusMarkerColor('resolved') },
    { status: 'rejected', label: 'Rejected', color: statusMarkerColor('rejected') }
  ];

  readonly reports = signal<StaffReport[]>([]);
  readonly problemTypes = signal<ProblemTypeItem[]>([]);
  readonly loading = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);

  readonly searchQuery = signal<string>('');
  readonly statusFilter = signal<MapStatusFilter>('all');
  readonly categoryFilter = signal<string>('all');
  readonly selectedReportId = signal<string | null>(null);
  readonly showAllListReports = signal<boolean>(false);

  readonly markerColor = statusMarkerColor;

  readonly statusCounts = computed(() => {
    const all = this.reports();
    return {
      all: all.length,
      received: all.filter((r) => r.status === 'received').length,
      in_progress: all.filter((r) => r.status === 'in_progress').length,
      resolved: all.filter((r) => r.status === 'resolved').length,
      rejected: all.filter((r) => r.status === 'rejected').length
    };
  });

  private map: L.Map | null = null;
  private markerLayer: L.LayerGroup | null = null;
  private markersById = new Map<string, L.CircleMarker>();

  readonly filteredReports = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const status = this.statusFilter();
    const category = this.categoryFilter();

    return this.reports()
      .filter((report) => {
        if (status !== 'all' && report.status !== status) {
          return false;
        }
        if (category !== 'all' && report.category !== category) {
          return false;
        }
        if (query) {
          const text = `${report.id} ${report.title} ${report.address} ${report.category}`.toLowerCase();
          if (!text.includes(query)) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => b.upvotes - a.upvotes);
  });

  readonly selectedReport = computed<StaffReport | null>(() => {
    const items = this.filteredReports();
    if (items.length === 0) {
      return null;
    }
    const id = this.selectedReportId();
    return items.find((r) => r.id === id) ?? items[0];
  });

  readonly visibleReports = computed(() => {
    const items = this.filteredReports();
    return this.showAllListReports() || items.length <= 4 ? items : items.slice(0, 4);
  });

  readonly hiddenReportsCount = computed(() => {
    const items = this.filteredReports();
    return this.showAllListReports() ? 0 : Math.max(0, items.length - 4);
  });

  toggleShowAllReports(): void {
    this.showAllListReports.update((show) => !show);
  }

  countForStatus(status: MapStatusFilter): number {
    return this.statusCounts()[status] ?? 0;
  }

  constructor() {
    effect(() => {
      const items = this.filteredReports();
      const activeId = this.selectedReport()?.id ?? null;
      this.renderMarkers(items, activeId);
    });
  }

  ngOnInit(): void {
    this.reportsService
      .listActiveProblemTypes()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (types) => this.problemTypes.set(types),
        error: () => {
          // Graceful fallback to category slugs
        }
      });

    this.loadReports();
  }

  ngAfterViewInit(): void {
    this.initMap();
    this.renderMarkers(this.filteredReports(), this.selectedReport()?.id ?? null, true);
  }

  ngOnDestroy(): void {
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
    this.markerLayer = null;
    this.markersById.clear();
  }

  loadReports(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.reportsService
      .listReports({ page: 0, size: 100 })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (result) => {
          this.reports.set(result.items);
          if (result.items.length > 0 && !this.selectedReportId()) {
            this.selectedReportId.set(result.items[0].id);
          }
          this.renderMarkers(this.filteredReports(), this.selectedReport()?.id ?? null, true);
        },
        error: (err: unknown) => {
          this.errorMessage.set(
            err instanceof Error ? err.message : 'Unable to load map reports right now.'
          );
        }
      });
  }

  selectReport(report: StaffReport, panMap = true): void {
    this.selectedReportId.set(report.id);
    if (panMap && this.map) {
      this.map.setView([report.latitude, report.longitude], Math.max(this.map.getZoom(), 15), {
        animate: true
      });
    }
  }

  fitAllPins(): void {
    if (!this.map) {
      return;
    }
    const items = this.filteredReports();
    if (items.length === 0) {
      return;
    }
    if (items.length === 1) {
      this.map.setView([items[0].latitude, items[0].longitude], 15);
      return;
    }
    const bounds = L.latLngBounds(items.map((r) => [r.latitude, r.longitude] as [number, number]));
    this.map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.statusFilter.set('all');
    this.categoryFilter.set('all');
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

  private initMap(): void {
    const host = this.mapContainer?.nativeElement;
    if (!host || this.map) {
      return;
    }
    try {
      this.map = L.map(host, {
        center: [30.0444, 31.2357],
        zoom: 12,
        zoomControl: true
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap contributors'
      }).addTo(this.map);

      this.markerLayer = L.layerGroup().addTo(this.map);
    } catch {
      this.map = null;
    }
  }

  private renderMarkers(
    items: StaffReport[],
    activeId: string | null,
    autoFit = false
  ): void {
    if (!this.map || !this.markerLayer) {
      return;
    }
    this.markerLayer.clearLayers();
    this.markersById.clear();

    for (const report of items) {
      const isSelected = report.id === activeId;
      const radius = Math.min(15, 8 + Math.floor(report.upvotes / 3)) + (isSelected ? 3 : 0);
      const color = statusMarkerColor(report.status);

      const marker = L.circleMarker([report.latitude, report.longitude], {
        radius,
        color: isSelected ? '#111d17' : '#ffffff',
        weight: isSelected ? 3 : 2,
        fillColor: color,
        fillOpacity: isSelected ? 0.98 : 0.85
      });

      marker.bindTooltip(`#${report.id} · ${report.title} (+${report.upvotes})`, {
        direction: 'top',
        offset: [0, -8]
      });

      marker.on('click', () => {
        this.selectReport(report, false);
      });

      marker.addTo(this.markerLayer);
      this.markersById.set(report.id, marker);
    }

    if (autoFit && items.length > 0) {
      this.fitAllPins();
    }
  }
}
