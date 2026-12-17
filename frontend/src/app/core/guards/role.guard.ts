import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth';

export type CanonicalRole = 'RESIDENT' | 'EMPLOYEE' | 'ADMIN';

/** Normalizes backend and UI role aliases into the canonical backend role set. */
export function normalizeRole(raw: string | null | undefined): CanonicalRole {
  const value = (raw ?? '').trim().toUpperCase();
  if (value === 'ADMIN' || value === 'SYSTEM_ADMIN' || value === 'ROLE_ADMIN') {
    return 'ADMIN';
  }
  if (value === 'EMPLOYEE' || value === 'STAFF' || value === 'OPERATOR' || value === 'ROLE_EMPLOYEE' || value === 'ROLE_OPERATOR') {
    return 'EMPLOYEE';
  }
  return 'RESIDENT';
}

export function isStaffRole(raw: string | null | undefined): boolean {
  const role = normalizeRole(raw);
  return role === 'EMPLOYEE' || role === 'ADMIN';
}

export function getDefaultRouteForRole(raw: string | null | undefined): string {
  const role = normalizeRole(raw);
  if (role === 'ADMIN') {
    return '/admin';
  }
  if (role === 'EMPLOYEE') {
    return '/employee';
  }
  return '/landing';
}

export function roleLabel(raw: string | null | undefined): string {
  const role = normalizeRole(raw);
  if (role === 'ADMIN') {
    return 'Government admin';
  }
  if (role === 'EMPLOYEE') {
    return 'City employee';
  }
  return 'Resident';
}

/**
 * Route guard enforcing authentication and role-based access.
 * Unauthenticated visitors are sent to /login with a returnUrl.
 * Authenticated users without a permitted role are sent to /unauthorized.
 */
export function roleGuard(allowedRoles: readonly CanonicalRole[]): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (!auth.getToken()) {
      return router.createUrlTree(['/login'], {
        queryParams: { returnUrl: state.url }
      });
    }

    const userRole = normalizeRole(auth.currentUser()?.role);
    if (allowedRoles.includes(userRole)) {
      return true;
    }

    return router.createUrlTree(['/unauthorized'], {
      queryParams: { from: state.url }
    });
  };
}

/** Keeps resident-only actions out of staff areas while returning staff to their workspace. */
export const residentGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.getToken()) {
    return router.createUrlTree(['/login'], {
      queryParams: { returnUrl: state.url }
    });
  }

  const role = normalizeRole(auth.currentUser()?.role);
  return role === 'RESIDENT'
    ? true
    : router.createUrlTree([getDefaultRouteForRole(role)]);
};
