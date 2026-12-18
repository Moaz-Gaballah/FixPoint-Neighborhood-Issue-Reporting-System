import { environment } from '../../../environments/environment';

/** Single place the browser learns where the API lives. */
export const API_ORIGIN = environment.apiUrl;
export const AUTH_API_URL = `${API_ORIGIN}/auth`;

/**
 * Origin used to decide whether a request targets the backend.
 * An empty configured API URL means same-origin (served behind the Nginx proxy).
 */
export function resolveApiOrigin(): string {
  const configured = environment.apiUrl.trim();
  return new URL(configured || window.location.origin, window.location.origin).origin;
}
