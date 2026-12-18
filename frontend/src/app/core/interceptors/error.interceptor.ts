import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { resolveApiOrigin } from '../config/api.config';
import { AuthService } from '../services/auth';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const authService = inject(AuthService);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && isBackendProtected401(req.url, error.status)) {
        authService.logout();

        const currentUrl = router.url || '/';
        if (!currentUrl.startsWith('/login') && !currentUrl.startsWith('/error')) {
          void router.navigate(['/error'], {
            queryParams: {
              code: '401',
              from: currentUrl
            }
          });
        }
      }

      return throwError(() => error);
    })
  );
};

function isBackendProtected401(url: string, status: number): boolean {
  if (status !== 401) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(url, window.location.origin);
  } catch {
    return false;
  }

  if (parsed.origin !== resolveApiOrigin()) {
    return false;
  }

  const isPublicAuthRequest =
    parsed.pathname.startsWith('/auth/') && parsed.pathname !== '/auth/me';

  return !isPublicAuthRequest;
}
