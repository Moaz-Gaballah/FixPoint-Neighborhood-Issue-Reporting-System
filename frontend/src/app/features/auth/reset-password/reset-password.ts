import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, PASSWORD_PATTERN } from '../../../core/auth/password-policy';
import { AuthService } from '../../../core/services/auth';

interface ResetPasswordForm {
  password: FormControl<string>;
}

@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section>
      <h2 class="text-2xl font-bold text-ink">Choose a new password</h2>
      @if (isComplete()) {
        <p role="status" class="mt-4 text-sm text-primary">Your password has been reset. You can now log in.</p>
        <a routerLink="/login" class="mt-6 inline-block font-semibold text-primary underline underline-offset-2">Continue to log in</a>
      } @else if (!token) {
        <p role="alert" class="mt-4 text-sm text-danger">This reset link is missing its token. Request a new link.</p>
        <a routerLink="/forgot-password" class="mt-6 inline-block font-semibold text-primary underline underline-offset-2">Request a reset link</a>
      } @else {
        @if (errorMessage(); as message) {
          <p role="alert" class="mt-4 text-sm text-danger">{{ message }}</p>
        }
        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="mt-5 space-y-4">
          <div>
            <label for="password" class="mb-1.5 block text-sm font-semibold text-ink">New password</label>
            <input id="password" type="password" formControlName="password" autocomplete="new-password"
              class="block w-full rounded-lg border border-border-strong bg-surface px-3.5 py-3 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
            @if (form.controls.password.invalid && form.controls.password.touched) {
              <p class="mt-1 text-xs text-danger">
                @if (form.controls.password.hasError('minlength') || form.controls.password.hasError('maxlength') || form.controls.password.hasError('required')) {
                  Use 8 to 72 characters.
                } @else {
                  Include a letter and a number.
                }
              </p>
            }
          </div>
          <button type="submit" [disabled]="isSubmitting()"
            class="min-h-[44px] w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white transition-colors duration-150 hover:bg-primary-hover disabled:opacity-60">
            {{ isSubmitting() ? 'Saving…' : 'Reset password' }}
          </button>
        </form>
      }
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPassword {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly token = this.route.snapshot.queryParamMap.get('token');
  protected readonly isSubmitting = signal(false);
  protected readonly isComplete = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly form = new FormGroup<ResetPasswordForm>({
    password: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(PASSWORD_MIN_LENGTH),
        Validators.maxLength(PASSWORD_MAX_LENGTH),
        Validators.pattern(PASSWORD_PATTERN),
      ],
    }),
  });

  protected onSubmit(): void {
    if (!this.token || this.isSubmitting()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.errorMessage.set(null);
    this.isSubmitting.set(true);
    this.auth
      .resetPassword(this.token, this.form.controls.password.value)
      .pipe(
        finalize(() => this.isSubmitting.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.isComplete.set(true),
        error: (error: unknown) => this.errorMessage.set(this.toMessage(error)),
      });
  }

  private toMessage(error: unknown): string {
    if (error instanceof Error && error.message) {
      return error.message;
    }
    if (error instanceof HttpErrorResponse) {
      const detail = error.error?.detail;
      if (typeof detail === 'string' && detail.trim()) {
        return detail;
      }
    }
    return 'This link is invalid or has expired. Request a new password reset link.';
  }
}
