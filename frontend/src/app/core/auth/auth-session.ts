import { UserProfile } from './auth.models';

const TOKEN_KEY = 'fixpoint_token';
const USER_KEY = 'fixpoint_user';

export function readStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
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
export function writeSession(token: string, user: UserProfile, rememberMe: boolean): void {
  const active = rememberMe ? localStorage : sessionStorage;
  const inactive = rememberMe ? sessionStorage : localStorage;
  inactive.removeItem(TOKEN_KEY);
  inactive.removeItem(USER_KEY);
  active.setItem(TOKEN_KEY, token);
  active.setItem(USER_KEY, JSON.stringify(user));
}

export function writeStoredUser(user: UserProfile): void {
  const storage = localStorage.getItem(TOKEN_KEY) ? localStorage : sessionStorage;
  storage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}
