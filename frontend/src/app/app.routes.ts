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

  {
    path: 'reports/new',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/workspace/workspace-page').then((m) => m.WorkspacePage),
    title: 'Report an issue · Fixpoint',
    data: {
      heading: 'Report an issue',
      body: 'A photo, a map pin, and one line of description will be submitted from this screen.'
    }
  },

  {
    path: 'dashboard/reports',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/workspace/workspace-page').then((m) => m.WorkspacePage),
    title: 'Your reports · Fixpoint',
    data: {
      heading: 'Your reports',
      body: 'Reports you send will show up here, from Received through Resolved.'
    }
  },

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

  {
    path: 'how-it-works',
    loadComponent: () =>
      import('./features/how-it-works/how-it-works').then((m) => m.HowItWorksComponent),
    title: 'How It Works · Fixpoint'
  },

  {
    path: '**',
    canActivate: [entryRedirectGuard],
    children: []
  }
];
