import { environment } from '../../../environments/environment';

/** Single place the browser learns where the API lives. */
export const API_ORIGIN = environment.apiUrl;
export const AUTH_API_URL = `${API_ORIGIN}/auth`;
