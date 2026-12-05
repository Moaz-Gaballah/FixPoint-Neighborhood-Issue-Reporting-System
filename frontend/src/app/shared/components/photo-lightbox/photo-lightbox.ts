import { Component, computed, input, output } from '@angular/core';
import { ProtectedPhotoComponent } from '../protected-photo/protected-photo';

@Component({
  selector: 'app-photo-lightbox',
  standalone: true,
  imports: [ProtectedPhotoComponent],
  host: {
    '(document:keydown.escape)': 'close.emit()',
    '(document:keydown.arrowleft)': 'showPrevious()',
    '(document:keydown.arrowright)': 'showNext()'
  },
  template: `
    <div
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="title() || 'Report photo viewer'"
      class="fixed inset-0 z-[100] flex items-center justify-center bg-ink/85 p-4 sm:p-8"
      (click)="onBackdropClick($event)"
    >
      <div class="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl">
        <div class="flex items-center justify-between gap-4 border-b border-border px-5 py-3.5">
          <div class="min-w-0">
            <p class="truncate text-base font-semibold text-ink">{{ title() || 'Report photo' }}</p>
            @if (photos().length > 1) {
              <p class="text-sm text-ink-muted">Photo {{ currentIndex() + 1 }} of {{ photos().length }}</p>
            }
          </div>
          <button
            type="button"
            (click)="close.emit()"
            aria-label="Close photo viewer"
            class="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-surface text-ink transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div class="relative flex flex-1 items-center justify-center overflow-hidden bg-ink/95 p-3 sm:p-6">
          <div class="max-h-[70vh] w-full overflow-hidden rounded-lg">
            <app-protected-photo
              [src]="activePhoto()"
              [alt]="(title() || 'Report') + ' — photo ' + (currentIndex() + 1)"
              [isPrivate]="isPrivate()"
              imgClass="mx-auto max-h-[70vh] w-auto max-w-full rounded-lg object-contain"
              fallbackClass="flex h-72 w-full items-center justify-center rounded-lg bg-surface-muted text-ink-muted"
            />
          </div>
        </div>

        @if (photos().length > 1) {
          <div class="flex items-center justify-between gap-3 border-t border-border bg-surface px-5 py-3">
            <button
              type="button"
              (click)="showPrevious()"
              [disabled]="currentIndex() === 0"
              class="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50"
            >
              <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
              </svg>
              <span>Previous</span>
            </button>

            <span class="text-sm font-medium text-ink-secondary">
              {{ currentIndex() + 1 }} / {{ photos().length }}
            </span>

            <button
              type="button"
              (click)="showNext()"
              [disabled]="currentIndex() >= photos().length - 1"
              class="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>Next</span>
              <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
              </svg>
            </button>
          </div>
        }
      </div>
    </div>
  `
})
export class PhotoLightboxComponent {
  readonly photos = input.required<string[]>();
  readonly currentIndex = input<number>(0);
  readonly title = input<string>('Report photo');
  readonly isPrivate = input<boolean>(false);

  readonly indexChange = output<number>();
  readonly close = output<void>();

  readonly activePhoto = computed(() => {
    const list = this.photos();
    const idx = this.currentIndex();
    return list[idx] ?? list[0] ?? null;
  });

  showPrevious(): void {
    const idx = this.currentIndex();
    if (idx > 0) {
      this.indexChange.emit(idx - 1);
    }
  }

  showNext(): void {
    const idx = this.currentIndex();
    if (idx < this.photos().length - 1) {
      this.indexChange.emit(idx + 1);
    }
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close.emit();
    }
  }
}
