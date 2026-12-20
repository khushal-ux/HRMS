import { readJSON, writeJSON } from '../../utils/storage';
import type { HrmsUser } from './auth';

const API_AUTH_SESSION_KEY = 'hrms:v2:api-auth-session';

export interface ApiAuthSession {
  token: string;
  user: HrmsUser;
}

export function getApiAuthSession(): ApiAuthSession | null {
  return readJSON<ApiAuthSession | null>(API_AUTH_SESSION_KEY, null);
}

export function getApiAuthToken(): string | null {
  return getApiAuthSession()?.token ?? null;
}

export function saveApiAuthSession(session: ApiAuthSession): void {
  writeJSON(API_AUTH_SESSION_KEY, session);
}

export function clearApiAuthSession(): void {
  try {
    localStorage.removeItem(API_AUTH_SESSION_KEY);
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }
}
