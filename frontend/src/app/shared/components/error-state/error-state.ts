import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { resolveErrorDescriptor } from './error-catalog';

@Component({
  selector: 'app-error-state',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './error-state.html'
})
export class ErrorStateComponent {
  readonly statusCode = input<number | string | null>(null);
  readonly title = input<string | null>(null);
  readonly message = input<string | null>(null);
  readonly guidance = input<string | null>(null);
  readonly returnUrl = input<string | null>(null);
  readonly homeRoute = input<string>('/landing');
  readonly homeLabel = input<string>('Back to home');
  readonly showRetry = input<boolean>(true);
  readonly showHome = input<boolean>(true);
  readonly showContact = input<boolean>(true);
  readonly compact = input<boolean>(false);

  readonly retry = output<void>();
  readonly signIn = output<void>();

  readonly descriptor = computed(() => resolveErrorDescriptor(this.statusCode()));

  readonly resolvedTitle = computed(() => {
    const custom = this.title()?.trim();
    return custom || this.descriptor().title;
  });

  readonly resolvedMessage = computed(() => {
    const custom = this.message()?.trim();
    return custom || this.descriptor().description;
  });

  readonly resolvedGuidance = computed(() => {
    const custom = this.guidance()?.trim();
    return custom || this.descriptor().guidance;
  });

  readonly iconBadgeClass = computed(() => {
    switch (this.descriptor().tone) {
      case 'danger':
        return 'border-danger-border bg-danger-bg text-danger';
      case 'warning':
        return 'border-warning-border bg-warning-bg text-warning';
      case 'info':
        return 'border-info-border bg-info-bg text-info';
      default:
        return 'border-primary-border bg-primary-tint text-primary';
    }
  });

  readonly eyebrowClass = computed(() => {
    switch (this.descriptor().tone) {
      case 'danger':
        return 'text-danger';
      case 'warning':
        return 'text-warning';
      case 'info':
        return 'text-info';
      default:
        return 'text-primary';
    }
  });

  readonly loginQueryParams = computed(() => {
    const from = this.returnUrl()?.trim();
    if (!from || from === '/login' || from.startsWith('/error')) {
      return undefined;
    }
    return { returnUrl: from };
  });

  onRetry(): void {
    this.retry.emit();
  }

  onSignIn(): void {
    this.signIn.emit();
  }
}
