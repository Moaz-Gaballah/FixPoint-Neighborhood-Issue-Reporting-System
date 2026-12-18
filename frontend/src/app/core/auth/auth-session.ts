import { UserProfile } from './auth.models';

const TOKEN_KEY = 'fixpoint_token';
const USER_KEY = 'fixpoint_user';
const REFRESH_TOKEN_KEY = 'fixpoint_refresh_token';

export function readStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

export function readStoredRefreshToken(): string | null {
  return (
    localStorage.getItem(REFRESH_TOKEN_KEY) || sessionStorage.getItem(REFRESH_TOKEN_KEY)
  );
}

export function readStoredUser(): UserProfile | null {
  const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

/** Writes the session to one store and removes it from the other, so an older login cannot win. */
export function writeSession(
  token: string,
  user: UserProfile,
  rememberMe: boolean,
  refreshToken?: string
): void {
  const active = rememberMe ? localStorage : sessionStorage;
  const inactive = rememberMe ? sessionStorage : localStorage;
  inactive.removeItem(TOKEN_KEY);
  inactive.removeItem(USER_KEY);
  inactive.removeItem(REFRESH_TOKEN_KEY);
  active.setItem(TOKEN_KEY, token);
  active.setItem(USER_KEY, JSON.stringify(user));
  if (refreshToken) {
    active.setItem(REFRESH_TOKEN_KEY, refreshToken);
  } else {
    active.removeItem(REFRESH_TOKEN_KEY);
  }
}

/** Replaces the stored access and refresh tokens in whichever store holds the session. */
export function updateStoredTokens(accessToken: string, refreshToken: string): void {
  const active = localStorage.getItem(TOKEN_KEY) ? localStorage : sessionStorage;
  const inactive = active === localStorage ? sessionStorage : localStorage;
  inactive.removeItem(TOKEN_KEY);
  inactive.removeItem(USER_KEY);
  inactive.removeItem(REFRESH_TOKEN_KEY);
  active.setItem(TOKEN_KEY, accessToken);
  active.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function writeStoredUser(user: UserProfile): void {
  const storage = localStorage.getItem(TOKEN_KEY) ? localStorage : sessionStorage;
  storage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(REFRESH_TOKEN_KEY);
  clearCookies();
}

function clearCookies(): void {
  if (typeof document === 'undefined' || !document.cookie) {
    return;
  }
  const cookies = document.cookie.split(';');
  for (const raw of cookies) {
    const eqIndex = raw.indexOf('=');
    const name = (eqIndex >= 0 ? raw.slice(0, eqIndex) : raw).trim();
    if (!name) {
      continue;
    }
    document.cookie = `${name}=; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  }
}
