import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './landing.html'
})
export class LandingComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly currentUser = this.authService.currentUser;
  readonly currentYear = new Date().getFullYear();

  getUserInitials(): string {
    const user = this.currentUser();
    if (!user?.fullName) return 'N';
    
    const names = user.fullName.trim().split(' ');
    if (names.length === 1) return names[0].charAt(0).toUpperCase();
    
    return (names[0].charAt(0) + names[names.length - 1].charAt(0)).toUpperCase();
  }

  onReportIssue(): void {
    // Navigate to report creation page
    this.router.navigate(['/reports/new']);
  }

  onTrackReports(): void {
    // Navigate to user's reports dashboard
    this.router.navigate(['/dashboard/reports']);
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
