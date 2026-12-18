import { HttpErrorResponse } from '@angular/common/http';
import { API_ORIGIN } from '../config/api.config';

interface ApiErrorPayload {
  detail?: string;
  message?: string;
  errors?: Record<string, string>;
}

export type ApiErrorContext = 'login' | 'register' | 'reset' | 'profile' | 'action' | 'refresh';

export function messageFromHttpError(error: HttpErrorResponse, context: ApiErrorContext): string {
  if (error.status === 0) {
    return `Cannot connect to server. Please ensure the backend is running on ${API_ORIGIN}.`;
  }

  const payload = parseErrorPayload(error.error);
  const serverDetail = payload?.detail?.trim() || payload?.message?.trim() || '';

  if (error.status === 429) {
    if (serverDetail) {
      return serverDetail;
    }
    const retryAfter = error.headers?.get('Retry-After')?.trim();
    if (retryAfter && /^\d+$/.test(retryAfter)) {
      return `Too many attempts. Please wait ${retryAfter} seconds and try again.`;
    }
    return 'Too many attempts. Please wait a moment and try again.';
  }

  if (payload?.errors && typeof payload.errors === 'object') {
    const fieldMessages = Object.values(payload.errors)
      .map((value) => (typeof value === 'string' ? value.trim() : ''))
      .filter(Boolean);
    if (fieldMessages.length > 0) {
      return fieldMessages.join(' ');
    }
  }

  if (serverDetail) {
    return serverDetail;
  }

  if (error.status === 401) {
    if (context === 'login') {
      return 'Incorrect email or password.';
    }
    if (context === 'reset') {
      return 'We couldn’t send the reset link. Please try again.';
    }
    return 'Your session is invalid or has expired. Please log in again.';
  }

  if (error.status === 403) {
    return context === 'login'
      ? 'This account does not have access for the selected role.'
      : 'You do not have permission to perform this action.';
  }

  if (error.status === 409 && context === 'register') {
    return 'An account with this email already exists.';
  }

  if (error.status >= 500) {
    return 'Something went wrong on the server. Please try again in a moment.';
  }

  if (context === 'login') {
    return 'Invalid credentials or server unavailable.';
  }
  if (context === 'register') {
    return 'Registration failed. Please try again.';
  }
  if (context === 'reset') {
    return 'We couldn’t send the reset link. Please try again.';
  }
  if (context === 'action') {
    return 'This link is invalid or has expired.';
  }
  if (context === 'refresh') {
    return 'Your session has expired. Please log in again.';
  }
  return 'Unable to load your account details.';
}

function parseErrorPayload(raw: unknown): ApiErrorPayload | null {
  if (!raw) {
    return null;
  }
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as ApiErrorPayload;
    } catch {
      return { detail: raw };
    }
  }
  if (typeof raw === 'object') {
    return raw as ApiErrorPayload;
  }
  return null;
}
