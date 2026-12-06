import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth';
import { getDefaultRouteForRole, normalizeRole, roleLabel } from '../../../core/guards/role.guard';

@Component({
  selector: 'app-unauthorized',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './unauthorized.html'
})
export class UnauthorizedComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly currentUser = this.authService.currentUser;

  readonly userRole = computed(() => normalizeRole(this.currentUser()?.role));
  readonly userRoleLabel = computed(() => roleLabel(this.currentUser()?.role));

  readonly primaryRoute = computed(() => {
    const role = this.userRole();
    if (role === 'EMPLOYEE') {
      return '/employee';
    }
    if (role === 'ADMIN') {
      return '/admin';
    }
    return '/dashboard/reports';
  });

  readonly primaryLabel = computed(() => {
    const role = this.userRole();
    if (role === 'EMPLOYEE') {
      return 'Go to employee queue';
    }
    if (role === 'ADMIN') {
      return 'Go to admin overview';
    }
    return 'Go to my reports';
  });

  readonly homeRoute = computed(() => getDefaultRouteForRole(this.currentUser()?.role));

  signInAsDifferentUser(): void {
    this.authService.logout();
    void this.router.navigate(['/login']);
  }
}
