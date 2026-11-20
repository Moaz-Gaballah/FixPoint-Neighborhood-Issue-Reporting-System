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

  // Wildcard route - redirect to entry handler
  {
    path: '**',
    canActivate: [entryRedirectGuard],
    children: []
  }
];
