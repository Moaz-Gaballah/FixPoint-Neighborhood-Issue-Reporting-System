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
      <h2 class="font-serif text-3xl font-bold text-[#1c352b]">Verify your email</h2>
      @if (isVerifying()) {
        <p role="status" class="mt-4 text-sm text-[#5a6b63]">Verifying your email address...</p>
      } @else if (message()) {
        <p role="status" class="mt-4 text-sm text-[#1c5340]">{{ message() }}</p>
      } @else if (errorMessage()) {
        <p role="alert" class="mt-4 text-sm text-red-700">{{ errorMessage() }}</p>
      }
      <a routerLink="/login" class="mt-6 inline-block font-bold text-[#236650] underline">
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
