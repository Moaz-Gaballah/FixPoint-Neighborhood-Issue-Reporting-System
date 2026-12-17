import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth';
import { getDefaultRouteForRole, normalizeRole } from '../../core/guards/role.guard';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state';

@Component({
  selector: 'app-error-page',
  standalone: true,
  imports: [RouterLink, ErrorStateComponent],
  templateUrl: './error-page.html'
})
export class ErrorPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);

  private readonly queryParams = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap
  });

  private readonly routeData = toSignal(this.route.data, {
    initialValue: this.route.snapshot.data
  });

  readonly currentUser = this.authService.currentUser;
  readonly isAuthenticated = this.authService.isAuthenticated;

  readonly statusCode = computed<string | number | null>(() => {
    const queryCode = this.queryParams()?.get('code')?.trim();
    if (queryCode) {
      return queryCode;
    }
    const dataCode = this.routeData()?.['statusCode'] as string | number | undefined;
    return dataCode ?? null;
  });

  readonly customMessage = computed<string | null>(() => {
    const msg = this.queryParams()?.get('message')?.trim();
    return msg || null;
  });

  readonly fromUrl = computed<string | null>(() => {
    const from = this.queryParams()?.get('from')?.trim();
    if (!from || !from.startsWith('/') || from.startsWith('//') || from.startsWith('/error')) {
      return null;
    }
    return from;
  });

  readonly homeRoute = computed<string>(() => {
    if (!this.isAuthenticated()) {
      return '/login';
    }
    return getDefaultRouteForRole(this.currentUser()?.role);
  });

  readonly homeLabel = computed<string>(() => {
    if (!this.isAuthenticated()) {
      return 'Go to sign in';
    }
    const role = normalizeRole(this.currentUser()?.role);
    if (role === 'ADMIN') {
      return 'Go to admin overview';
    }
    if (role === 'EMPLOYEE') {
      return 'Go to employee queue';
    }
    return 'Back to home';
  });

  handleRetry(): void {
    const target = this.fromUrl();
    if (target) {
      void this.router.navigateByUrl(target);
      return;
    }
    void this.router.navigateByUrl(this.homeRoute());
  }

  handleSignIn(): void {
    this.authService.logout();
  }
}
