import { HttpClient } from '@angular/common/http';
import { Component, OnDestroy, effect, inject, input, signal } from '@angular/core';
import { Subscription } from 'rxjs';

/**
 * Displays a report photo safely.
 * Public photos load directly via `<img>`; private report photos are fetched through
 * `HttpClient` so `authInterceptor` attaches the staff Bearer JWT automatically.
 */
@Component({
  selector: 'app-protected-photo',
  standalone: true,
  template: `
    @if (resolvedSrc(); as imgSrc) {
      <img
        [src]="imgSrc"
        [alt]="alt()"
        [class]="imgClass()"
        (error)="onImageError()"
      />
    } @else {
      <div
        [class]="fallbackClass()"
        role="img"
        [attr.aria-label]="loading() ? 'Loading photo' : 'Photo unavailable'"
      >
        @if (loading()) {
          <span class="text-sm font-medium text-ink-muted">Loading photo…</span>
        } @else {
          <svg class="h-7 w-7 text-ink-muted" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909M3.75 19.5h16.5A1.5 1.5 0 0 0 21.75 18V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Z" />
          </svg>
        }
      </div>
    }
  `
})
export class ProtectedPhotoComponent implements OnDestroy {
  private readonly http = inject(HttpClient);

  readonly src = input<string | null>(null);
  readonly alt = input<string>('Report photo');
  readonly isPrivate = input<boolean>(false);
  readonly imgClass = input<string>('h-full w-full object-cover');
  readonly fallbackClass = input<string>(
    'flex h-full w-full items-center justify-center bg-surface-muted text-ink-muted'
  );

  readonly resolvedSrc = signal<string | null>(null);
  readonly loading = signal<boolean>(false);

  private activeBlobUrl: string | null = null;
  private activeSub: Subscription | null = null;

  constructor() {
    effect(() => {
      const url = this.src();
      const priv = this.isPrivate();
      this.cleanup();

      if (!url) {
        this.resolvedSrc.set(null);
        this.loading.set(false);
        return;
      }

      if (!priv || url.startsWith('blob:')) {
        this.resolvedSrc.set(url);
        this.loading.set(false);
        return;
      }

      this.loading.set(true);
      this.resolvedSrc.set(null);
      this.activeSub = this.http.get(url, { responseType: 'blob' }).subscribe({
        next: (blob) => {
          this.activeBlobUrl = URL.createObjectURL(blob);
          this.resolvedSrc.set(this.activeBlobUrl);
          this.loading.set(false);
        },
        error: () => {
          this.resolvedSrc.set(null);
          this.loading.set(false);
        }
      });
    });
  }

  onImageError(): void {
    this.resolvedSrc.set(null);
  }

  ngOnDestroy(): void {
    this.cleanup();
  }

  private cleanup(): void {
    this.activeSub?.unsubscribe();
    this.activeSub = null;
    if (this.activeBlobUrl) {
      URL.revokeObjectURL(this.activeBlobUrl);
      this.activeBlobUrl = null;
    }
  }
}
