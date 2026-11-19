import { Routes } from '@angular/router';

export const AUTH_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./layout/auth-layout/auth-layout').then((m) => m.AuthLayoutComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'login'
      },
      {
        path: 'login',
        loadComponent: () =>
          import('./login/login/login').then((m) => m.LoginComponent),
        title: 'Log In · Fixpoint'
      },
      {
        path: 'signup',
        loadComponent: () =>
          import('./signup/signup/signup').then((m) => m.Signup),
        title: 'Sign Up · Fixpoint'
      },
      {
        path: 'forgot-password',
        loadComponent: () =>
          import('./forgot-password/forgot-password/forgot-password').then((m) => m.ForgotPassword),
        title: 'Forgot Password · Fixpoint'
      },
      {
        path: 'reset-password',
        loadComponent: () =>
          import('./reset-password/reset-password').then((m) => m.ResetPassword),
        title: 'Reset Password · Fixpoint'
      },
      {
        path: 'verify-email',
        loadComponent: () =>
          import('./verify-email/verify-email').then((m) => m.VerifyEmail),
        title: 'Verify Email · Fixpoint'
      }
    ]
  }
];