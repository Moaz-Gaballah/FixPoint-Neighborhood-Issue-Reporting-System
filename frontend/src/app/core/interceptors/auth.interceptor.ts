import { HttpInterceptorFn } from '@angular/common/http';
import { resolveApiOrigin } from '../config/api.config';
import { readStoredToken } from '../auth/auth-session';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const requestUrl = absoluteUrl(req.url);
  if (!requestUrl) {
    return next(req);
  }

  const isBackendRequest = requestUrl.origin === resolveApiOrigin();
  const isPublicAuthRequest =
    requestUrl.pathname.startsWith('/auth/') && requestUrl.pathname !== '/auth/me';

  if (!isBackendRequest || isPublicAuthRequest || req.headers.has('Authorization')) {
    return next(req);
  }

  const token = readStoredToken();
  if (!token) {
    return next(req);
  }

  return next(
    req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    })
  );
};

function absoluteUrl(url: string): URL | null {
  try {
    return new URL(url, window.location.origin);
  } catch {
    return null;
  }
}
