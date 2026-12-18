import { CommonModule } from '@angular/common';
import {
  effect,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { isStaffRole } from '../../../core/guards/role.guard';
import { AuthService } from '../../../core/services/auth';
import {
  IssueCategory,
  NearbyDuplicate,
  ReportVisibility,
  ReportsService
} from '../../../core/services/reports.service';
import { ReportsFooterComponent } from '../components/reports-footer/reports-footer';
import { ReportsHeaderComponent } from '../components/reports-header/reports-header';
import { LeafletMapComponent } from '../../../shared/components/leaflet-map/leaflet-map.component';

export interface UploadedPhotoItem {
  id: string;
  name: string;
  previewUrl: string;
  progress: number;
  handedOff?: boolean;
  file?: File;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_PHOTOS = 5;
const BASE_LAT = 30.0444;
const BASE_LNG = 31.2357;
const KEY_STEP = 0.0001; // ~11 m per arrow key press

@Component({
  selector: 'app-report-issue',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    ReportsHeaderComponent,
    ReportsFooterComponent,
    LeafletMapComponent
  ],
  templateUrl: './report-issue.html'
})
export class ReportIssueComponent implements OnInit, OnDestroy {
  constructor() {
    if (this.isStaff()) {
      void this.router.navigate(['/employee']);
    }
    effect((onCleanup) => {
      const cat = this.category();
      const lat = this.latitude();
      const lng = this.longitude();
      this.nearbyDuplicates.set(this.reportsService.getNearbyDuplicates(cat, lat, lng));
      const sub = this.reportsService.getNearbyDuplicatesRemote(cat, lat, lng).subscribe((duplicates) => {
        this.nearbyDuplicates.set(duplicates);
      });
      onCleanup(() => sub.unsubscribe());
    });
  }

  readonly reportsService = inject(ReportsService);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  readonly isStaff = computed(() => isStaffRole(this.authService.currentUser()?.role));

  @ViewChild('titleInput') private titleInput?: ElementRef<HTMLInputElement>;
  @ViewChild('descriptionInput') private descriptionInput?: ElementRef<HTMLTextAreaElement>;
  @ViewChild('addressInput') private addressInput?: ElementRef<HTMLInputElement>;

  readonly categories = this.reportsService.categories;

  ngOnInit(): void {
    this.reportsService.loadProblemTypes().subscribe((loaded) => {
      if (loaded.length > 0 && !loaded.some((c) => c.id === this.category())) {
        this.category.set(loaded[0].id);
      }
    });
  }
  readonly maxDescriptionLength = 500;
  readonly maxPhotos = MAX_PHOTOS;

  readonly category = signal<IssueCategory>('streetlight');
  readonly title = signal('');
  readonly description = signal('');
  readonly address = signal('');
  readonly visibility = signal<ReportVisibility>('public');

  readonly latitude = signal(BASE_LAT);
  readonly longitude = signal(BASE_LNG);

  readonly titleTouched = signal(false);
  readonly descriptionTouched = signal(false);
  readonly addressTouched = signal(false);
  readonly submittedOnce = signal(false);

  readonly locating = signal(false);
  readonly locationMessage = signal<string | null>(null);
  readonly locationError = signal(false);
  readonly duplicatesDismissed = signal(false);
  readonly dragActive = signal(false);
  readonly photoError = signal<string | null>(null);
  readonly photos = signal<UploadedPhotoItem[]>([]);
  readonly isSubmitting = signal(false);
  readonly submitError = signal<string | null>(null);
  readonly dupUpvoteError = signal<string | null>(null);

  private readonly timers: ReturnType<typeof setTimeout>[] = [];

  readonly nearbyDuplicates = signal<NearbyDuplicate[]>([]);
  readonly lastUpvotedReport = signal<{ id: string; title: string; upvotes: number; categoryLabel: string } | null>(null);
  readonly selectedPreviewImage = signal<string | null>(null);

  readonly titleError = computed(() => {
    if (!this.titleTouched() && !this.submittedOnce()) return null;
    if (!this.title().trim()) return 'Enter a title before submitting.';
    if (this.title().trim().length < 4) return 'Title should be at least 4 characters.';
    return null;
  });

  readonly descriptionError = computed(() => {
    if (!this.descriptionTouched() && !this.submittedOnce()) return null;
    if (!this.description().trim()) return 'Describe what happened before submitting.';
    return null;
  });

  readonly addressError = computed(() => {
    if (!this.addressTouched() && !this.submittedOnce()) return null;
    if (!this.address().trim()) return 'Enter a street address or landmark.';
    return null;
  });

  readonly currentStep = computed(() => {
    const hasDetails =
      this.title().trim().length >= 4 && this.description().trim().length > 0;
    const hasLocation = this.address().trim().length > 0;
    if (hasDetails && hasLocation) return 3;
    if (hasDetails) return 2;
    return 1;
  });

  readonly currentStepLabel = computed(() => {
    switch (this.currentStep()) {
      case 1: return 'Issue details';
      case 2: return 'Location & nearby';
      case 3: return 'Review & submit';
    }
  });

  formatDistance(distanceMeters: number): string {
    return distanceMeters < 5 ? 'At this location' : `${distanceMeters} m away`;
  }

  selectCategory(cat: IssueCategory): void {
    this.category.set(cat);
    this.duplicatesDismissed.set(false);
  }

  onTitleInput(event: Event): void {
    this.title.set((event.target as HTMLInputElement).value.slice(0, 120));
  }

  onDescriptionInput(event: Event): void {
    this.description.set(
      (event.target as HTMLTextAreaElement).value.slice(0, this.maxDescriptionLength)
    );
  }

  onAddressInput(event: Event): void {
    this.address.set((event.target as HTMLInputElement).value.slice(0, 200));
  }

  setVisibility(mode: ReportVisibility): void {
    this.visibility.set(mode);
  }

  onLocationChange(location: { lat: number; lng: number }): void {
    this.latitude.set(Number(location.lat.toFixed(6)));
    this.longitude.set(Number(location.lng.toFixed(6)));
    this.duplicatesDismissed.set(false);
  }

  /** Keyboard-accessible pin movement (Arrow keys move the pin ~11 m per step). */
  onMapKeyDown(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowUp':
        event.preventDefault();
        this.latitude.update((v) => Number((v + KEY_STEP).toFixed(6)));
        break;
      case 'ArrowDown':
        event.preventDefault();
        this.latitude.update((v) => Number((v - KEY_STEP).toFixed(6)));
        break;
      case 'ArrowLeft':
        event.preventDefault();
        this.longitude.update((v) => Number((v - KEY_STEP).toFixed(6)));
        break;
      case 'ArrowRight':
        event.preventDefault();
        this.longitude.update((v) => Number((v + KEY_STEP).toFixed(6)));
        break;
    }
  }

  useCurrentLocation(): void {
    this.locationMessage.set(null);
    this.locationError.set(false);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.locationMessage.set('Location services are unavailable in this browser.');
      this.locationError.set(true);
      return;
    }

    this.locating.set(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.locating.set(false);
        this.latitude.set(Number(pos.coords.latitude.toFixed(6)));
        this.longitude.set(Number(pos.coords.longitude.toFixed(6)));
        if (!this.address().trim()) {
          this.address.set('Current GPS location');
        }
        this.locationMessage.set('Pin updated to your current location.');
        this.locationError.set(false);
      },
      (error) => {
        this.locating.set(false);
        let message = 'Could not access GPS permission.';
        if (error.code === error.PERMISSION_DENIED) {
          message =
            'Location permission denied. Please enable location access or enter an address manually.';
        } else if (error.code === error.TIMEOUT) {
          message =
            'Location request timed out. Please try again or enter an address manually.';
        }
        this.locationMessage.set(message);
        this.locationError.set(true);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  }

  toggleDuplicateUpvote(duplicateId: string): void {
    this.dupUpvoteError.set(null);
    const target = this.nearbyDuplicates().find((d) => d.id === duplicateId);
    const wasUpvoted = target?.upvoted ?? false;
    const nextUpvoted = !wasUpvoted;

    this.reportsService.toggleDuplicateUpvote(duplicateId);
    this.nearbyDuplicates.update((list) =>
      list.map((dup) => {
        if (dup.id !== duplicateId) return dup;
        return {
          ...dup,
          upvoted: nextUpvoted,
          upvotes: Math.max(0, dup.upvotes + (nextUpvoted ? 1 : -1))
        };
      })
    );

    if (nextUpvoted && target) {
      this.lastUpvotedReport.set({
        id: target.id,
        title: target.title,
        upvotes: target.upvotes + 1,
        categoryLabel: target.categoryLabel || this.reportsService.getCategoryLabel(target.category)
      });
    } else if (!nextUpvoted && this.lastUpvotedReport()?.id === duplicateId) {
      this.lastUpvotedReport.set(null);
    }

    this.reportsService.upvoteReportRemote(duplicateId).subscribe({
      next: (res) => {
        if (res) {
          this.nearbyDuplicates.update((list) =>
            list.map((dup) => (dup.id === duplicateId ? { ...dup, upvotes: res.upvotes, upvoted: true } : dup))
          );
          if (this.lastUpvotedReport()?.id === duplicateId) {
            this.lastUpvotedReport.update((cur) => cur ? { ...cur, upvotes: res.upvotes } : null);
          }
        }
      },
      error: (err: { status?: number }) => {
        // Roll back optimistic update
        this.reportsService.toggleDuplicateUpvote(duplicateId);
        this.nearbyDuplicates.update((list) =>
          list.map((dup) => {
            if (dup.id !== duplicateId) return dup;
            return { ...dup, upvoted: wasUpvoted, upvotes: Math.max(0, dup.upvotes + (wasUpvoted ? 0 : -1)) };
          })
        );
        if (this.lastUpvotedReport()?.id === duplicateId) {
          this.lastUpvotedReport.set(null);
        }
        if (err?.status === 429) {
          this.dupUpvoteError.set('You\'re upvoting too fast. Wait a moment and try again.');
        } else if (err?.status === 403) {
          this.dupUpvoteError.set('You cannot upvote your own report.');
        } else {
          this.dupUpvoteError.set('Could not save your upvote. Please try again.');
        }
      }
    });
  }

  trackReport(reportId: string): void {
    void this.router.navigate(['/dashboard/reports'], {
      queryParams: { selected: reportId }
    });
  }

  openImagePreview(url: string): void {
    this.selectedPreviewImage.set(url);
  }

  closeImagePreview(): void {
    this.selectedPreviewImage.set(null);
  }

  dismissDuplicates(): void {
    this.duplicatesDismissed.set(true);
  }

  reopenDuplicates(): void {
    this.duplicatesDismissed.set(false);
  }

  onPhotoFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.addPhotoFiles(Array.from(input.files));
      input.value = '';
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragActive.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.dragActive.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragActive.set(false);
    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.addPhotoFiles(Array.from(files));
    }
  }

  removePhoto(photoId: string): void {
    const existing = this.photos().find((p) => p.id === photoId);
    if (existing && existing.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(existing.previewUrl);
    }
    this.photos.update((list) => list.filter((p) => p.id !== photoId));
    this.photoError.set(null);
  }

  onSubmit(): void {
    if (this.isStaff() || this.isSubmitting()) {
      if (this.isStaff()) void this.router.navigate(['/employee']);
      return;
    }

    this.submitError.set(null);
    this.submittedOnce.set(true);
    this.titleTouched.set(true);
    this.descriptionTouched.set(true);
    this.addressTouched.set(true);

    if (this.titleError()) {
      this.titleInput?.nativeElement.focus();
      return;
    }
    if (this.descriptionError()) {
      this.descriptionInput?.nativeElement.focus();
      return;
    }
    if (this.addressError()) {
      this.addressInput?.nativeElement.focus();
      return;
    }

    this.isSubmitting.set(true);

    const firstPhoto = this.photos()[0];
    if (firstPhoto) {
      firstPhoto.handedOff = true;
    }

    const files = this.photos()
      .map((p) => p.file)
      .filter((f): f is File => !!f);

    // Submit to backend; fall back to local store if the backend is unreachable
    this.reportsService.createReportRemote({
      category: this.category(),
      title: this.title(),
      description: this.description(),
      address: this.address(),
      latitude: this.latitude(),
      longitude: this.longitude(),
      visibility: this.visibility(),
      previewImageUrl: firstPhoto?.previewUrl ?? null,
      files,
      force: this.duplicatesDismissed()
    }).subscribe({
      next: (created) => {
        this.isSubmitting.set(false);
        void this.router.navigate(['/dashboard/reports'], {
          queryParams: { selected: created.id, created: created.id }
        });
      },
      error: (err: { status?: number; error?: { duplicates?: Array<{
        id: string;
        title: string;
        description?: string;
        address?: string;
        category: string;
        status: string;
        latitude?: number;
        longitude?: number;
        distanceMeters?: number;
        upvotes?: number;
        imageUrl?: string | null;
        images?: string[];
        upvoted?: boolean;
      }> } }) => {
        if (err?.status === 429) {
          this.isSubmitting.set(false);
          this.submitError.set('You\'ve submitted too many reports recently. Please wait a minute and try again.');
          return;
        }
        if (err?.status === 409) {
          this.isSubmitting.set(false);
          this.duplicatesDismissed.set(false);
          const serverDups = err.error?.duplicates;
          if (Array.isArray(serverDups) && serverDups.length > 0) {
            this.nearbyDuplicates.set(
              serverDups.map((d) => {
                const cat = (d.category as IssueCategory) || this.category() || 'other';
                const rawImgs = (d.images && d.images.length > 0) ? d.images : (d.imageUrl ? [d.imageUrl] : []);
                const imgs = rawImgs
                  .map((img) => this.reportsService.resolveImageUrl(img))
                  .filter((img): img is string => !!img);
                const resolvedThumb = this.reportsService.resolveImageUrl(d.imageUrl) || (imgs[0] ?? null);
                return {
                  id: d.id,
                  title: d.title,
                  description: d.description || '',
                  address: d.address || 'Pin location',
                  latitude: d.latitude ?? this.latitude(),
                  longitude: d.longitude ?? this.longitude(),
                  distanceMeters: Math.round(d.distanceMeters ?? 0),
                  status: d.status === 'in_progress' ? 'in_progress' : 'open',
                  category: cat,
                  categoryLabel: this.reportsService.getCategoryLabel(cat),
                  thumbnailUrl: resolvedThumb,
                  thumbnailAlt: `Photo for ${d.title}`,
                  images: imgs,
                  upvotes: d.upvotes ?? 1,
                  upvoted: d.upvoted ?? false
                };
              })
            );
          }
          return;
        }

        // Fallback: create locally so the user isn't left stranded when offline
        const created = this.reportsService.createReport({
          category: this.category(),
          title: this.title(),
          description: this.description(),
          address: this.address(),
          latitude: this.latitude(),
          longitude: this.longitude(),
          visibility: this.visibility(),
          previewImageUrl: firstPhoto?.previewUrl ?? null
        });
        this.isSubmitting.set(false);
        void this.router.navigate(['/dashboard/reports'], {
          queryParams: { selected: created.id, created: created.id }
        });
      }
    });
  }

  ngOnDestroy(): void {
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    for (const photo of this.photos()) {
      if (!photo.handedOff && photo.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(photo.previewUrl);
      }
    }
  }

  private addPhotoFiles(files: File[]): void {
    this.photoError.set(null);
    const current = this.photos();
    const availableSlots = MAX_PHOTOS - current.length;

    if (availableSlots <= 0) {
      this.photoError.set(`You can upload up to ${MAX_PHOTOS} photos.`);
      return;
    }

    const accepted: UploadedPhotoItem[] = [];
    for (const file of files) {
      if (accepted.length >= availableSlots) {
        this.photoError.set(`Only the first ${MAX_PHOTOS} photos were kept.`);
        break;
      }

      if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        this.photoError.set('Only JPG, PNG, and WebP photos are supported.');
        continue;
      }

      if (file.size > MAX_PHOTO_BYTES) {
        this.photoError.set('Each photo must be 5 MB or smaller.');
        continue;
      }

      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const previewUrl =
        typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
          ? URL.createObjectURL(file)
          : '/images/egyptian_street.jpeg';

      accepted.push({ id, name: file.name, previewUrl, progress: 64, file });
    }

    if (accepted.length > 0) {
      this.photos.update((list) => [...list, ...accepted]);
      const t = setTimeout(() => {
        const ids = new Set(accepted.map((a) => a.id));
        this.photos.update((list) =>
          list.map((p) => (ids.has(p.id) ? { ...p, progress: 100 } : p))
        );
      }, 350);
      this.timers.push(t);
    }
  }
}
