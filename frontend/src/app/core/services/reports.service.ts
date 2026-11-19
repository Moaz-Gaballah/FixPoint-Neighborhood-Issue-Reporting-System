import { Injectable, computed, signal } from '@angular/core';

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
  thumbnailUrl: string;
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

export const REPORT_CATEGORIES: readonly CategoryOption[] = [
  { id: 'pothole', label: 'Pothole' },
  { id: 'streetlight', label: 'Streetlight' },
  { id: 'garbage', label: 'Garbage' },
  { id: 'water_leak', label: 'Water leak' },
  { id: 'graffiti', label: 'Graffiti' },
  { id: 'other', label: 'Other' }
] as const;

const STORAGE_KEY = 'fixpoint_reports_v2';

const DEMO_REPORTS: IssueReport[] = [
  {
    id: 'FP-1042',
    title: 'Flickering light on Oak St',
    description: 'Lamp post near the corner pedestrian crossing flickers every evening after sunset.',
    category: 'streetlight',
    categoryLabel: 'Streetlight',
    locationLabel: 'Oak Street',
    latitude: 30.0444,
    longitude: 31.2357,
    visibility: 'public',
    status: 'in_progress',
    updatedAtLabel: 'Updated 19 Nov',
    latestUpdateDate: '19 Nov',
    latestUpdateMessage:
      'The street lighting team is investigating the fault. Your next update will appear here.',
    imageUrl: '/images/egyptian_street.jpeg',
    imageAlt: 'Neighbourhood street lamp post area',
    upvotes: 14,
    timeline: [
      {
        status: 'received',
        step: 1,
        label: 'Received',
        dateLabel: '17 Nov',
        description: 'We received your report.',
        state: 'completed'
      },
      {
        status: 'assigned',
        step: 2,
        label: 'Assigned',
        dateLabel: '18 Nov',
        description: 'Sent to the street lighting team.',
        state: 'completed'
      },
      {
        status: 'in_progress',
        step: 3,
        label: 'In progress',
        dateLabel: '19 Nov',
        description: 'A repair crew is checking the light.',
        state: 'current'
      },
      {
        status: 'resolved',
        step: 4,
        label: 'Resolved',
        dateLabel: 'Next',
        description: "We'll let you know when it's fixed.",
        state: 'pending'
      }
    ]
  },
  {
    id: 'FP-1041',
    title: 'Pothole near the crossing',
    description: 'Deep pothole right before the zebra crossing causing bikes and cars to swerve.',
    category: 'pothole',
    categoryLabel: 'Pothole',
    locationLabel: 'Church Road',
    latitude: 30.0462,
    longitude: 31.2339,
    visibility: 'public',
    status: 'received',
    updatedAtLabel: 'Submitted 18 Nov',
    latestUpdateDate: '18 Nov',
    latestUpdateMessage: 'Your report is logged and queued for inspection by the local road crew.',
    imageUrl: '/images/pavements.jpeg',
    imageAlt: 'Street pavement and pedestrian crossing area',
    upvotes: 8,
    timeline: [
      {
        status: 'received',
        step: 1,
        label: 'Received',
        dateLabel: '18 Nov',
        description: 'We received your report.',
        state: 'current'
      },
      {
        status: 'assigned',
        step: 2,
        label: 'Assigned',
        dateLabel: 'Next',
        description: 'Routing to the road maintenance team.',
        state: 'pending'
      },
      {
        status: 'in_progress',
        step: 3,
        label: 'In progress',
        dateLabel: 'Pending',
        description: 'Scheduled repair crew visit.',
        state: 'pending'
      },
      {
        status: 'resolved',
        step: 4,
        label: 'Resolved',
        dateLabel: 'Pending',
        description: "We'll let you know when it's fixed.",
        state: 'pending'
      }
    ]
  },
  {
    id: 'FP-1038',
    title: 'Overflowing bin by the park',
    description: 'Public waste bin next to the east gate has been full since Tuesday morning.',
    category: 'garbage',
    categoryLabel: 'Garbage',
    locationLabel: 'Oak Gardens',
    latitude: 30.0431,
    longitude: 31.2374,
    visibility: 'private',
    status: 'assigned',
    updatedAtLabel: 'Updated 17 Nov',
    latestUpdateDate: '17 Nov',
    latestUpdateMessage: 'Assigned to the district sanitation team for morning collection.',
    imageUrl: '/images/public_sites.jpg',
    imageAlt: 'Local public park and shared neighbourhood site',
    upvotes: 4,
    timeline: [
      {
        status: 'received',
        step: 1,
        label: 'Received',
        dateLabel: '16 Nov',
        description: 'We received your report.',
        state: 'completed'
      },
      {
        status: 'assigned',
        step: 2,
        label: 'Assigned',
        dateLabel: '17 Nov',
        description: 'Sent to the sanitation collection crew.',
        state: 'current'
      },
      {
        status: 'in_progress',
        step: 3,
        label: 'In progress',
        dateLabel: 'Next',
        description: 'Crew dispatch on the next route.',
        state: 'pending'
      },
      {
        status: 'resolved',
        step: 4,
        label: 'Resolved',
        dateLabel: 'Pending',
        description: "We'll let you know when it's cleared.",
        state: 'pending'
      }
    ]
  },
  {
    id: 'FP-1026',
    title: 'Streetlight not working',
    description: 'Two consecutive lamps out near the main corner outside the bakery.',
    category: 'streetlight',
    categoryLabel: 'Streetlight',
    locationLabel: 'Willow Lane',
    latitude: 30.0419,
    longitude: 31.2312,
    visibility: 'public',
    status: 'resolved',
    updatedAtLabel: 'Resolved 16 Nov',
    latestUpdateDate: '16 Nov',
    latestUpdateMessage: 'Replacement bulbs and ballast installed. Lighting verified at dusk.',
    imageUrl: '/images/egyptian_street.jpeg',
    imageAlt: 'Repaired neighbourhood street scene in daylight',
    upvotes: 21,
    timeline: [
      {
        status: 'received',
        step: 1,
        label: 'Received',
        dateLabel: '13 Nov',
        description: 'We received your report.',
        state: 'completed'
      },
      {
        status: 'assigned',
        step: 2,
        label: 'Assigned',
        dateLabel: '14 Nov',
        description: 'Sent to the street lighting team.',
        state: 'completed'
      },
      {
        status: 'in_progress',
        step: 3,
        label: 'In progress',
        dateLabel: '15 Nov',
        description: 'Technician replaced the faulty relay.',
        state: 'completed'
      },
      {
        status: 'resolved',
        step: 4,
        label: 'Resolved',
        dateLabel: '16 Nov',
        description: 'Fixed and verified with residents.',
        state: 'completed'
      }
    ]
  }
];

const INITIAL_DUPLICATES: NearbyDuplicate[] = [
  {
    id: 'FP-1026',
    title: 'Streetlight not working',
    distanceMeters: 42,
    status: 'open',
    category: 'streetlight',
    thumbnailUrl: '/images/egyptian_street.jpeg',
    thumbnailAlt: 'Streetlight along a neighbourhood street',
    upvotes: 12,
    upvoted: false
  },
  {
    id: 'FP-1042',
    title: 'Flickering light on Oak St',
    distanceMeters: 86,
    status: 'in_progress',
    category: 'streetlight',
    thumbnailUrl: '/images/pavements.jpeg',
    thumbnailAlt: 'Neighbourhood street corner near lamp post',
    upvotes: 14,
    upvoted: false
  },
  {
    id: 'FP-1039',
    title: 'Cracked kerb near crossing',
    distanceMeters: 65,
    status: 'open',
    category: 'pothole',
    thumbnailUrl: '/images/pavements.jpeg',
    thumbnailAlt: 'Damaged street pavement near pedestrian crossing',
    upvotes: 7,
    upvoted: false
  },
  {
    id: 'FP-1035',
    title: 'Uncollected bin on corner',
    distanceMeters: 54,
    status: 'open',
    category: 'garbage',
    thumbnailUrl: '/images/public_sites.jpg',
    thumbnailAlt: 'Public square bin area',
    upvotes: 5,
    upvoted: false
  },
  {
    id: 'FP-1031',
    title: 'Leaking pipe by footpath',
    distanceMeters: 78,
    status: 'in_progress',
    category: 'water_leak',
    thumbnailUrl: '/images/egyptian_street.jpeg',
    thumbnailAlt: 'Local street near leaking water line',
    upvotes: 9,
    upvoted: false
  }
];

@Injectable({
  providedIn: 'root'
})
export class ReportsService {
  private readonly reportsSignal = signal<IssueReport[]>(this.loadInitialReports());
  private readonly duplicatesSignal = signal<NearbyDuplicate[]>(
    INITIAL_DUPLICATES.map((d) => ({ ...d }))
  );

  readonly reports = this.reportsSignal.asReadonly();
  readonly nearbyDuplicates = this.duplicatesSignal.asReadonly();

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

  getDuplicatesForCategory(category: IssueCategory): NearbyDuplicate[] {
    const matches = this.duplicatesSignal().filter((d) => d.category === category);
    return matches.length > 0 ? matches : this.duplicatesSignal().slice(0, 2);
  }

  toggleDuplicateUpvote(duplicateId: string): void {
    this.duplicatesSignal.update((list) =>
      list.map((item) => {
        if (item.id !== duplicateId) return item;
        const nextUpvoted = !item.upvoted;
        return {
          ...item,
          upvoted: nextUpvoted,
          upvotes: Math.max(0, item.upvotes + (nextUpvoted ? 1 : -1))
        };
      })
    );
  }

  loadDemoReports(): IssueReport[] {
    const existingIds = new Set(this.reportsSignal().map((r) => r.id));
    const additions = DEMO_REPORTS.filter((d) => !existingIds.has(d.id)).map((d) => ({ ...d }));
    if (additions.length > 0) {
      this.reportsSignal.update((current) => [...current, ...additions]);
      this.persistReports();
    }
    return this.reportsSignal();
  }

  createReport(input: CreateReportInput): IssueReport {
    const idNumber = this.generateNextReportNumber();
    const todayLabel = this.formatShortDate(new Date());
    const categoryLabel = this.getCategoryLabel(input.category);
    const cleanAddress = input.address.trim() || 'Pin location';
    const safeImageUrl = this.isSafeImageUrl(input.previewImageUrl)
      ? input.previewImageUrl!
      : null;

    const created: IssueReport = {
      id: `FP-${idNumber}`,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      categoryLabel,
      locationLabel: cleanAddress,
      latitude: Number(input.latitude.toFixed(4)),
      longitude: Number(input.longitude.toFixed(4)),
      visibility: input.visibility,
      status: 'received',
      updatedAtLabel: `Submitted ${todayLabel}`,
      latestUpdateDate: todayLabel,
      latestUpdateMessage:
        'Thank you for reporting. Your submission has been received and queued for triage.',
      imageUrl: safeImageUrl,
      imageAlt: `Photo for ${input.title.trim()}`,
      upvotes: 1,
      timeline: [
        {
          status: 'received',
          step: 1,
          label: 'Received',
          dateLabel: todayLabel,
          description: 'We received your report.',
          state: 'current'
        },
        {
          status: 'assigned',
          step: 2,
          label: 'Assigned',
          dateLabel: 'Next',
          description: 'Routing to the right local team.',
          state: 'pending'
        },
        {
          status: 'in_progress',
          step: 3,
          label: 'In progress',
          dateLabel: 'Pending',
          description: 'Crew inspection and repair.',
          state: 'pending'
        },
        {
          status: 'resolved',
          step: 4,
          label: 'Resolved',
          dateLabel: 'Pending',
          description: "We'll let you know when it's fixed.",
          state: 'pending'
        }
      ]
    };

    this.reportsSignal.update((current) => [created, ...current]);
    this.persistReports();
    return created;
  }

  private generateNextReportNumber(): number {
    const existing = this.reportsSignal()
      .map((r) => Number(r.id.replace(/^FP-/, '')))
      .filter((n) => Number.isFinite(n));
    const highest = existing.length > 0 ? Math.max(...existing) : 1000;
    return highest + 1;
  }

  private formatShortDate(date: Date): string {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${date.getDate()} ${months[date.getMonth()]}`;
  }

  private isSafeImageUrl(url: string | null | undefined): boolean {
    if (!url) return false;
    return url.startsWith('/images/') || url.startsWith('blob:');
  }

  private loadInitialReports(): IssueReport[] {
    if (typeof window === 'undefined' || typeof sessionStorage === 'undefined') {
      return [];
    }

    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.every((item) => this.isValidStoredReport(item))) {
        return parsed.map((item) => ({
          ...item,
          imageUrl:
            typeof item.imageUrl === 'string' && !item.imageUrl.startsWith('blob:')
              ? item.imageUrl
              : null
        }));
      }
    } catch {
      // Ignore corrupted session data and start clean
    }

    return [];
  }

  private isValidStoredReport(item: unknown): item is IssueReport {
    if (!item || typeof item !== 'object') return false;
    const candidate = item as Record<string, unknown>;
    return (
      typeof candidate['id'] === 'string' &&
      typeof candidate['title'] === 'string' &&
      typeof candidate['status'] === 'string' &&
      typeof candidate['locationLabel'] === 'string' &&
      (typeof candidate['imageUrl'] === 'string' || candidate['imageUrl'] === null) &&
      Array.isArray(candidate['timeline'])
    );
  }

  private persistReports(): void {
    if (typeof window === 'undefined' || typeof sessionStorage === 'undefined') return;
    try {
      const serializable = this.reportsSignal().map((report) => ({
        ...report,
        imageUrl:
          report.imageUrl && !report.imageUrl.startsWith('blob:') ? report.imageUrl : null
      }));
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore quota / private browsing storage restrictions
    }
  }
}
