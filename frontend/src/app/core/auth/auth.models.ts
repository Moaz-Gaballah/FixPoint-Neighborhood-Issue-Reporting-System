export type UserRole = 'USER' | 'SYSTEM_ADMIN' | 'OPERATOR';

export interface LoginRequest {
  email: string;
  password: string;
  role: UserRole;
  rememberMe: boolean;
}

export interface RegistrationRequest {
  fullName: string;
  email: string;
  phoneNumber: string;
  governorate: string;
  password: string;
}

export interface UserProfile {
  id: number;
  email: string;
  fullName: string;
  role: string;
  emailVerified: boolean;
  phone?: string | null;
  governorate?: string | null;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  refreshToken: string;
  refreshExpiresInSeconds: number;
  userResponse: UserProfile;
}

export interface MessageResponse {
  message: string;
}
