import { Routes } from '@angular/router';

export const routes: Routes = [
  // Default route redirects to login
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'login'
  },

  // Landing/Home page (protected - requires authentication)
  {
    path: 'landing',
    loadComponent: () =>
      import('./features/landing/landing').then((m) => m.LandingComponent),
    title: 'Welcome · Fixpoint'
  },

  // Authentication routes (login, signup, forgot-password)
  {
    path: '',
    loadChildren: () => import('./features/auth/auth.routes').then(m => m.AUTH_ROUTES)
  },

  // OAuth callback route (outside auth layout)
  {
    path: 'auth/callback',
    loadComponent: () =>
      import('./features/auth/callback/oauth-callback').then((m) => m.OAuthCallbackComponent),
    title: 'Authenticating · Fixpoint'
  },

  // Wildcard route - redirect to login
  {
    path: '**',
    redirectTo: 'login'
  }
];