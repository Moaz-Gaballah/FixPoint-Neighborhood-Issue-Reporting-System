export type ErrorTone = 'danger' | 'warning' | 'info' | 'primary';
export type ErrorPrimaryAction = 'login' | 'home' | 'retry';
export type ErrorIconName = 'lock' | 'shield' | 'map-pin-off' | 'clock' | 'server' | 'wifi-off' | 'alert';

export interface ErrorDescriptor {
  code: string;
  eyebrow: string;
  title: string;
  description: string;
  guidance: string;
  tone: ErrorTone;
  primaryAction: ErrorPrimaryAction;
  icon: ErrorIconName;
}

const ERROR_DESCRIPTORS: Record<string, ErrorDescriptor> = {
  '401': {
    code: '401',
    eyebrow: 'Session expired · HTTP 401',
    title: 'Please sign in again',
    description:
      'Your session has expired or could not be verified. Sign in again to continue reporting or tracking neighborhood issues.',
    guidance: 'For your security, Fixpoint signs you out after a period of inactivity.',
    tone: 'warning',
    primaryAction: 'login',
    icon: 'lock'
  },
  '403': {
    code: '403',
    eyebrow: 'Access restricted · HTTP 403',
    title: 'You do not have permission to view this',
    description:
      'Your current account does not have access to this page or action.',
    guidance: 'If you need staff access, sign in with an authorized city account or contact your administrator.',
    tone: 'warning',
    primaryAction: 'home',
    icon: 'shield'
  },
  '404': {
    code: '404',
    eyebrow: 'Page not found · HTTP 404',
    title: 'We could not find that page',
    description:
      'The link may be outdated, or the report or page you are looking for may have been moved.',
    guidance: 'Check the web address or head back to your Fixpoint home page.',
    tone: 'primary',
    primaryAction: 'home',
    icon: 'map-pin-off'
  },
  '429': {
    code: '429',
    eyebrow: 'Too many requests · HTTP 429',
    title: 'Please wait a moment before trying again',
    description:
      'We received too many requests from your connection in a short time.',
    guidance: 'Pause for a few seconds and retry your request.',
    tone: 'warning',
    primaryAction: 'retry',
    icon: 'clock'
  },
  '500': {
    code: '500',
    eyebrow: 'Server issue · HTTP 500',
    title: 'Something went wrong on our end',
    description:
      'Fixpoint ran into an unexpected server error while handling your request.',
    guidance: 'Your reports are safe. Please try again in a moment, or contact support if this keeps happening.',
    tone: 'danger',
    primaryAction: 'retry',
    icon: 'server'
  },
  '503': {
    code: '503',
    eyebrow: 'Service unavailable · HTTP 503',
    title: 'Fixpoint is temporarily unavailable',
    description:
      'The service is currently undergoing maintenance or experiencing high load.',
    guidance: 'Please wait a moment and try reloading.',
    tone: 'warning',
    primaryAction: 'retry',
    icon: 'server'
  },
  offline: {
    code: 'OFFLINE',
    eyebrow: 'Connection lost',
    title: 'Unable to reach Fixpoint',
    description:
      'We could not connect to the server. Check your internet connection and make sure the service is running.',
    guidance: 'Once your connection is restored, select Try again to reload.',
    tone: 'danger',
    primaryAction: 'retry',
    icon: 'wifi-off'
  }
};

const DEFAULT_DESCRIPTOR: ErrorDescriptor = {
  code: 'ERROR',
  eyebrow: 'Unexpected error',
  title: 'Something went wrong',
  description:
    'We could not complete your request right now. Please try again or return to the home page.',
  guidance: 'If the problem continues, reach out to our team so we can help.',
  tone: 'danger',
  primaryAction: 'retry',
  icon: 'alert'
};

export function resolveErrorDescriptor(statusCode?: number | string | null): ErrorDescriptor {
  if (statusCode === null || statusCode === undefined || statusCode === '') {
    return DEFAULT_DESCRIPTOR;
  }

  const normalized = String(statusCode).trim().toLowerCase();
  if (normalized === '0' || normalized === 'offline' || normalized === 'network') {
    return ERROR_DESCRIPTORS['offline'];
  }

  if (ERROR_DESCRIPTORS[normalized]) {
    return ERROR_DESCRIPTORS[normalized];
  }

  const numeric = Number(normalized);
  if (Number.isFinite(numeric) && numeric >= 500 && numeric < 600) {
    return {
      ...ERROR_DESCRIPTORS['500'],
      code: String(numeric),
      eyebrow: `Server issue · HTTP ${numeric}`
    };
  }

  if (Number.isFinite(numeric) && numeric >= 400 && numeric < 500) {
    return {
      ...DEFAULT_DESCRIPTOR,
      code: String(numeric),
      eyebrow: `Request error · HTTP ${numeric}`,
      title: 'We could not complete that request'
    };
  }

  return DEFAULT_DESCRIPTOR;
}
