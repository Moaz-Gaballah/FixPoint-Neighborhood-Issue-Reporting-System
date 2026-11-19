import { HttpInterceptorFn } from '@angular/common/http';

const API_ORIGIN = 'http://localhost:8080';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_ORIGIN) || req.headers.has('Authorization')) {
    return next(req);
  }

  const token =
    localStorage.getItem('fixpoint_token') || sessionStorage.getItem('fixpoint_token');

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
