import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  computed,
  inject,
  signal
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  IssueCategory,
  REPORT_CATEGORIES,
  ReportVisibility,
  ReportsService
} from '../../../core/services/reports.service';
import { AnimateOnScrollDirective } from '../../../shared/directives/animate-on-scroll.directive';
import { ReportsFooterComponent } from '../components/reports-footer/reports-footer';
import { ReportsHeaderComponent } from '../components/reports-header/reports-header';

export interface UploadedPhotoItem {
  id: string;
  name: string;
  previewUrl: string;
  progress: number;
  handedOff?: boolean;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_PHOTOS = 5;
const BASE_LAT = 30.0444;
const BASE_LNG = 31.2357;

@Component({
  selector: 'app-report-issue',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    ReportsHeaderComponent,
    ReportsFooterComponent,
    AnimateOnScrollDirective
  ],
  templateUrl: './report-issue.html'
})
export class ReportIssueComponent implements OnDestroy {
  private readonly reportsService = inject(ReportsService);
  private readonly router = inject(Router);

  @ViewChild('titleInput') private titleInput?: ElementRef<HTMLInputElement>;
  @ViewChild('descriptionInput') private descriptionInput?: ElementRef<HTMLTextAreaElement>;
  @ViewChild('addressInput') private addressInput?: ElementRef<HTMLInputElement>;

  readonly categories = REPORT_CATEGORIES;
  readonly maxDescriptionLength = 500;
  readonly maxPhotos = MAX_PHOTOS;

  readonly category = signal<IssueCategory>('streetlight');
  readonly title = signal('');
  readonly description = signal('');
  readonly address = signal('');
  readonly visibility = signal<ReportVisibility>('public');

  readonly pinX = signal(54);
  readonly pinY = signal(46);
  readonly latitude = signal(BASE_LAT);
  readonly longitude = signal(BASE_LNG);

  readonly titleTouched = signal(false);
  readonly descriptionTouched = signal(false);
  readonly addressTouched = signal(false);
  readonly submittedOnce = signal(false);

  readonly locating = signal(false);
  readonly locationMessage = signal<string | null>(null);
  readonly duplicatesDismissed = signal(false);
  readonly dragActive = signal(false);
  readonly photoError = signal<string | null>(null);
  readonly photos = signal<UploadedPhotoItem[]>([]);
  readonly isSubmitting = signal(false);

  private readonly timers: ReturnType<typeof setTimeout>[] = [];

  readonly nearbyDuplicates = computed(() =>
    this.reportsService.getNearbyDuplicates(this.category(), this.latitude(), this.longitude())
  );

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
    const hasDetails = this.title().trim().length >= 4 && this.description().trim().length > 0;
    const hasLocation = this.address().trim().length > 0;
    if (hasDetails && hasLocation) return 3;
    if (hasDetails) return 2;
    return 1;
  });

  readonly currentStepLabel = computed(() => {
    switch (this.currentStep()) {
      case 1:
        return 'Issue details';
      case 2:
        return 'Location & nearby';
      case 3:
        return 'Review & submit';
    }
  });

  readonly formattedCoordinates = computed(() => {
    const lat = this.latitude();
    const lng = this.longitude();
    const latHem = lat >= 0 ? 'N' : 'S';
    const lngHem = lng >= 0 ? 'E' : 'W';
    return `${Math.abs(lat).toFixed(4)}° ${latHem}, ${Math.abs(lng).toFixed(4)}° ${lngHem}`;
  });

  formatDistance(distanceMeters: number): string {
    return distanceMeters < 5 ? 'At this location' : `${distanceMeters} m away`;
  }

  selectCategory(cat: IssueCategory): void {
    this.category.set(cat);
    this.duplicatesDismissed.set(false);
  }

  onTitleInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.title.set(value.slice(0, 120));
  }

  onDescriptionInput(event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.description.set(value.slice(0, this.maxDescriptionLength));
  }

  onAddressInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.address.set(value.slice(0, 200));
  }

  setVisibility(mode: ReportVisibility): void {
    this.visibility.set(mode);
  }

  onMapClick(event: MouseEvent): void {
    const target = event.currentTarget as HTMLElement | null;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const xPercent = this.clamp(((event.clientX - rect.left) / rect.width) * 100, 10, 90);
    const yPercent = this.clamp(((event.clientY - rect.top) / rect.height) * 100, 14, 84);
    this.updatePinCoordinates(xPercent, yPercent);
  }

  onMapKeyDown(event: KeyboardEvent): void {
    const step = 4;
    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault();
        this.updatePinCoordinates(this.clamp(this.pinX() - step, 10, 90), this.pinY());
        break;
      case 'ArrowRight':
        event.preventDefault();
        this.updatePinCoordinates(this.clamp(this.pinX() + step, 10, 90), this.pinY());
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.updatePinCoordinates(this.pinX(), this.clamp(this.pinY() - step, 14, 84));
        break;
      case 'ArrowDown':
        event.preventDefault();
        this.updatePinCoordinates(this.pinX(), this.clamp(this.pinY() + step, 14, 84));
        break;
    }
  }

  useCurrentLocation(): void {
    this.locationMessage.set(null);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.locationMessage.set('Location services are unavailable in this browser.');
      return;
    }

    this.locating.set(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.locating.set(false);
        this.latitude.set(Number(pos.coords.latitude.toFixed(4)));
        this.longitude.set(Number(pos.coords.longitude.toFixed(4)));
        this.pinX.set(50);
        this.pinY.set(48);
        if (!this.address().trim()) {
          this.address.set('Current GPS location');
        }
        this.locationMessage.set('Pin updated to your current location.');
      },
      () => {
        this.locating.set(false);
        this.locationMessage.set(
          'Could not access GPS permission. You can search an address or click the map instead.'
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  toggleDuplicateUpvote(duplicateId: string): void {
    this.reportsService.toggleDuplicateUpvote(duplicateId);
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
    if (this.isSubmitting()) return;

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

  private updatePinCoordinates(xPercent: number, yPercent: number): void {
    this.pinX.set(xPercent);
    this.pinY.set(yPercent);
    const latOffset = ((50 - yPercent) / 100) * 0.015;
    const lngOffset = ((xPercent - 50) / 100) * 0.015;
    this.latitude.set(Number((BASE_LAT + latOffset).toFixed(4)));
    this.longitude.set(Number((BASE_LNG + lngOffset).toFixed(4)));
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

      accepted.push({
        id,
        name: file.name,
        previewUrl,
        progress: 64
      });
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

  private clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }
}
