import { Routes } from '@angular/router';
import { authGuard, entryRedirectGuard } from './core/guards/auth.guard';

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
    canActivate: [authGuard],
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

  // Wildcard route - redirect to entry handler
  {
    path: '**',
    canActivate: [entryRedirectGuard],
    children: []
  }
];
