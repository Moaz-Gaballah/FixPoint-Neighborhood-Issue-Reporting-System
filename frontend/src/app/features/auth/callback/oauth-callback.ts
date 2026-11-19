import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth';

@Component({
  selector: 'app-oauth-callback',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="flex min-h-[300px] flex-col items-center justify-center p-6 text-center">
      @if (errorMessage()) {
        <div role="alert" class="w-full max-w-md rounded-2xl border border-red-200 bg-red-50 p-5 text-red-700">
          <p class="font-semibold">Authentication failed</p>
          <p class="mt-1 text-xs">{{ errorMessage() }}</p>
          <a routerLink="/login" class="mt-4 inline-block font-bold text-[#236650] underline">
            Return to Log in
          </a>
        </div>
      } @else {
        <div class="flex flex-col items-center gap-3">
          <svg class="h-8 w-8 animate-spin text-[#236650]" fill="none" viewBox="0 0 24 24" aria-hidden="true">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
          </svg>
          <p class="text-sm font-semibold text-[#1c352b]">Completing your Google sign in…</p>
        </div>
      }
    </div>
  `
})
export class OAuthCallbackComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);

  readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const token = params.get('token');
    const error = params.get('error');

    if (error) {
      if (error === 'account_disabled') {
        this.errorMessage.set('Your account has been deactivated. Please contact support.');
      } else if (error === 'email_not_verified') {
        this.errorMessage.set('Google could not confirm this email address. Try another account.');
      } else {
        this.errorMessage.set('Google sign-in could not be completed. Please try again.');
      }
      return;
    }

    if (token) {
      try {
        this.authService.handleOAuthToken(token);
      } catch {
        this.errorMessage.set('Invalid authentication token received from provider.');
        return;
      }

      this.authService
        .fetchCurrentUser()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            void this.router.navigate(['/landing']);
          },
          error: () => {
            this.authService.logout();
            this.errorMessage.set('We could not finish signing you in. Please try again.');
          }
        });
    } else {
      this.errorMessage.set('No authentication token received from provider.');
    }
  }
}
