import { Routes } from '@angular/router';
import { authGuard, entryRedirectGuard } from './core/guards/auth.guard';
import { residentGuard, roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [entryRedirectGuard],
    children: []
  },

  {
    path: 'landing',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/landing/landing').then((m) => m.LandingComponent),
    title: 'Welcome · Fixpoint'
  },

  // Reports UI - dedicated components
  {
    path: 'reports/new',
    canActivate: [residentGuard],
    loadComponent: () =>
      import('./features/reports/report-issue/report-issue').then((m) => m.ReportIssueComponent),
    title: 'Report an Issue · Fixpoint'
  },

  {
    path: 'dashboard/reports',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/reports/track-reports/track-reports').then((m) => m.TrackReportsComponent),
    title: 'Track My Reports · Fixpoint'
  },

  {
    path: 'reports',
    pathMatch: 'full',
    redirectTo: 'dashboard/reports'
  },

  // Employee / Governor Dashboard (P2)
  {
    path: 'employee',
    canActivate: [roleGuard(['EMPLOYEE', 'ADMIN'])],
    loadComponent: () =>
      import('./features/employee/employee-dashboard/employee-dashboard').then(
        (m) => m.EmployeeDashboardComponent
      ),
    title: 'Issue Queue · Fixpoint Staff'
  },

  {
    path: 'employee/map',
    canActivate: [roleGuard(['EMPLOYEE', 'ADMIN'])],
    loadComponent: () =>
      import('./features/employee/employee-map/employee-map').then(
        (m) => m.EmployeeMapComponent
      ),
    title: 'Staff Map View · Fixpoint Staff'
  },

  {
    path: 'employee/activity',
    canActivate: [roleGuard(['EMPLOYEE', 'ADMIN'])],
    loadComponent: () =>
      import('./features/employee/employee-activity/employee-activity').then(
        (m) => m.EmployeeActivityComponent
      ),
    title: 'Team Activity · Fixpoint Staff'
  },

  {
    path: 'employee/reports/:id',
    canActivate: [roleGuard(['EMPLOYEE', 'ADMIN'])],
    loadComponent: () =>
      import('./features/employee/employee-report-detail/employee-report-detail').then(
        (m) => m.EmployeeReportDetailComponent
      ),
    title: 'Report Details · Fixpoint Staff'
  },

  // Government Admin Dashboard (P3)
  {
    path: 'admin',
    canActivate: [roleGuard(['ADMIN'])],
    loadComponent: () =>
      import('./features/admin/admin-overview/admin-overview').then(
        (m) => m.AdminOverviewComponent
      ),
    title: 'Admin Overview · Fixpoint'
  },

  {
    path: 'admin/issue-types',
    canActivate: [roleGuard(['ADMIN'])],
    loadComponent: () =>
      import('./features/admin/admin-issue-types/admin-issue-types').then(
        (m) => m.AdminIssueTypesComponent
      ),
    title: 'Issue Types · Fixpoint Admin'
  },

  {
    path: 'admin/users',
    canActivate: [roleGuard(['ADMIN'])],
    loadComponent: () =>
      import('./features/admin/admin-users/admin-users').then(
        (m) => m.AdminUsersComponent
      ),
    title: 'Staff & Roles · Fixpoint Admin'
  },

  {
    path: 'admin/system-rules',
    canActivate: [roleGuard(['ADMIN'])],
    loadComponent: () =>
      import('./features/admin/admin-system-rules/admin-system-rules').then(
        (m) => m.AdminSystemRulesComponent
      ),
    title: 'System Rules · Fixpoint Admin'
  },

  {
    path: 'admin/contact',
    canActivate: [roleGuard(['ADMIN'])],
    loadComponent: () =>
      import('./features/admin/admin-contact/admin-contact').then(
        (m) => m.AdminContactComponent
      ),
    title: 'Contact Inbox · Fixpoint Admin'
  },

  // Staff-only access notice
  {
    path: 'unauthorized',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/auth/unauthorized/unauthorized').then((m) => m.UnauthorizedComponent),
    title: 'Staff Only · Fixpoint'
  },

  // Authentication routes
  {
    path: '',
    loadChildren: () => import('./features/auth/auth.routes').then(m => m.AUTH_ROUTES)
  },

  {
    path: 'auth/callback',
    loadComponent: () =>
      import('./features/auth/callback/oauth-callback').then((m) => m.OAuthCallbackComponent),
    title: 'Authenticating · Fixpoint'
  },

  // How It Works page
  {
    path: 'how-it-works',
    loadComponent: () =>
      import('./features/how-it-works/how-it-works').then((m) => m.HowItWorksComponent),
    title: 'How It Works · Fixpoint'
  },

  // Info pages
  {
    path: 'faq',
    loadComponent: () =>
      import('./features/info-pages/faq/faq').then((m) => m.FaqComponent),
    title: 'Help & FAQ · Fixpoint'
  },

  {
    path: 'terms',
    loadComponent: () =>
      import('./features/info-pages/terms/terms').then((m) => m.TermsComponent),
    title: 'Terms of Service · Fixpoint'
  },

  {
    path: 'privacy',
    loadComponent: () =>
      import('./features/info-pages/privacy/privacy').then((m) => m.PrivacyComponent),
    title: 'Privacy Policy · Fixpoint'
  },

  {
    path: 'about',
    loadComponent: () =>
      import('./features/info-pages/about/about').then((m) => m.AboutComponent),
    title: 'About Us · Fixpoint'
  },

  {
    path: 'contact',
    loadComponent: () =>
      import('./features/info-pages/contact/contact').then((m) => m.ContactComponent),
    title: 'Contact Us · Fixpoint'
  },

  // Error & Not-Found routes
  {
    path: 'error',
    loadComponent: () =>
      import('./features/error/error-page').then((m) => m.ErrorPageComponent),
    title: 'Something went wrong · Fixpoint'
  },

  // Wildcard route - render meaningful 404 error page
  {
    path: '**',
    loadComponent: () =>
      import('./features/error/error-page').then((m) => m.ErrorPageComponent),
    data: { statusCode: 404 },
    title: 'Page not found · Fixpoint'
  }
];
