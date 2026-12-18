import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { readStoredRefreshToken } from '../auth/auth-session';
import { resolveApiOrigin } from '../config/api.config';
import { AuthService } from '../services/auth';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const authService = inject(AuthService);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse && isBackendProtected401(req.url, error.status))) {
        return throwError(() => error);
      }

      if (!readStoredRefreshToken()) {
        endSession(authService, router);
        return throwError(() => error);
      }

      return authService.refreshSession().pipe(
        catchError(() => {
          endSession(authService, router);
          return throwError(() => error);
        }),
        switchMap((response) => {
          const retried = req.clone({
            setHeaders: {
              Authorization: `Bearer ${response.accessToken}`
            }
          });

          return next(retried).pipe(
            catchError((retryError: unknown) => {
              if (
                retryError instanceof HttpErrorResponse &&
                isBackendProtected401(retried.url, retryError.status)
              ) {
                endSession(authService, router);
              }
              return throwError(() => retryError);
            })
          );
        })
      );
    })
  );
};

function endSession(authService: AuthService, router: Router): void {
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
