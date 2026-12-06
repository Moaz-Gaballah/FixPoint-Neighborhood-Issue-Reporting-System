import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth';
import { normalizeRole, roleLabel } from '../../../core/guards/role.guard';

export type StaffHeaderMode = 'employee' | 'admin';
export type EmployeeNavTab = 'queue' | 'map' | 'activity' | 'detail';
export type AdminNavTab = 'overview' | 'issue-types' | 'users' | 'system-rules' | 'contact';

interface NavLinkItem {
  id: string;
  label: string;
  route: string;
}

@Component({
  selector: 'app-staff-header',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './staff-header.html',
  host: {
    '(document:keydown.escape)': 'closeUserMenu()'
  }
})
export class StaffHeaderComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly mode = input<StaffHeaderMode>('employee');
  readonly activeTab = input<EmployeeNavTab | AdminNavTab>('queue');

  readonly currentUser = this.authService.currentUser;
  readonly userMenuOpen = signal(false);

  readonly isAdmin = computed(() => normalizeRole(this.currentUser()?.role) === 'ADMIN');
  readonly badgeLabel = computed(() =>
    this.mode() === 'admin' ? 'Government admin' : roleLabel(this.currentUser()?.role)
  );
  readonly brandRoute = computed(() => (this.mode() === 'admin' ? '/admin' : '/employee'));

  readonly navLinks = computed<NavLinkItem[]>(() => {
    if (this.mode() === 'admin') {
      return [
        { id: 'overview', label: 'Overview', route: '/admin' },
        { id: 'issue-types', label: 'Issue types', route: '/admin/issue-types' },
        { id: 'users', label: 'Staff & roles', route: '/admin/users' },
        { id: 'system-rules', label: 'System rules', route: '/admin/system-rules' },
        { id: 'contact', label: 'Contact inbox', route: '/admin/contact' }
      ];
    }
    return [
      { id: 'queue', label: 'Queue', route: '/employee' },
      { id: 'map', label: 'Map view', route: '/employee/map' },
      { id: 'activity', label: 'Team activity', route: '/employee/activity' }
    ];
  });

  getUserInitials(): string {
    const user = this.currentUser();
    if (!user?.fullName?.trim()) return 'S';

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
