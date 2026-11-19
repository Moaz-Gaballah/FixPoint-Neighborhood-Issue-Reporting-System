import { Component, Input, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth';

@Component({
  selector: 'app-reports-header',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './reports-header.html',
  host: {
    '(document:keydown.escape)': 'closeUserMenu()'
  }
})
export class ReportsHeaderComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  @Input() activePage: 'new' | 'track' = 'new';

  readonly currentUser = this.authService.currentUser;
  readonly userMenuOpen = signal(false);

  getUserInitials(): string {
    const user = this.currentUser();
    if (!user?.fullName?.trim()) return 'N';

    const names = user.fullName.trim().split(/\s+/);
    if (names.length === 1) return names[0].charAt(0).toUpperCase();

    return (names[0].charAt(0) + names[names.length - 1].charAt(0)).toUpperCase();
  }

  toggleUserMenu(): void {
    this.userMenuOpen.update((open) => !open);
  }

  closeUserMenu(): void {
    this.userMenuOpen.set(false);
  }

  logout(): void {
    this.closeUserMenu();
    this.authService.logout();
    void this.router.navigate(['/login']);
  }
}
