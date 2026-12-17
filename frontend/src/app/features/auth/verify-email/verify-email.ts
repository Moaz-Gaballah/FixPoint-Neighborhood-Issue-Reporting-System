import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { AuthService } from '../../../core/services/auth';

@Component({
  selector: 'app-verify-email',
  imports: [RouterLink],
  template: `
    <section class="text-center">
      <h2 class="text-2xl font-bold text-ink">Verify your email</h2>
      @if (isVerifying()) {
        <div role="status" class="mt-4 flex flex-col items-center gap-3 text-sm text-ink-secondary">
          <svg class="h-6 w-6 animate-spin text-primary" fill="none" viewBox="0 0 24 24" aria-hidden="true">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
          </svg>
          <span>Verifying your email address...</span>
        </div>
      } @else if (message()) {
        <p role="status" class="mt-4 rounded-xl border border-primary-border bg-primary-tint px-4 py-3 text-sm font-medium text-primary">{{ message() }}</p>
      } @else if (errorMessage()) {
        <p role="alert" class="mt-4 rounded-xl border border-danger-border bg-danger-bg px-4 py-3 text-sm font-medium text-danger">{{ errorMessage() }}</p>
      }
      <a
        routerLink="/login"
        class="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-primary-hover active:scale-[0.98]"
      >
        Continue to log in
      </a>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VerifyEmail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isVerifying = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token');
    if (!token) {
      this.errorMessage.set('This verification link is missing its token.');
      return;
    }

    this.isVerifying.set(true);
    this.auth
      .verifyEmail(token)
      .pipe(
        finalize(() => this.isVerifying.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (response) => this.message.set(response.message),
        error: (error: unknown) => this.errorMessage.set(this.toMessage(error)),
      });
  }

  private toMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const detail = error.error?.detail;
      if (typeof detail === 'string' && detail.trim()) {
        return detail;
      }
    }
    return 'This link is invalid or has expired.';
  }
}
