const ACCESS_TOKEN_KEY = 'dk_access_token';
const REFRESH_TOKEN_KEY = 'dk_refresh_token';
const HRM_ID_KEY = 'dk_hrm_id';
const COOKIE_SESSION_KEY = 'dk_cookie_session';
const LOCALLY_LOGGED_OUT_KEY = 'dk_locally_logged_out';
const SESSION_ERROR_KEY = 'dk_session_error';

export function getAccessToken(): string | null {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

export function saveAuthTokens(
  accessToken?: string | null,
  refreshToken: string | null = null,
  hrmId: string | number | null = null,
): void {
  try {
    if (accessToken) localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    if (hrmId !== null && hrmId !== undefined) localStorage.setItem(HRM_ID_KEY, String(hrmId));
    localStorage.removeItem(LOCALLY_LOGGED_OUT_KEY);
    localStorage.removeItem(SESSION_ERROR_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function clearAuthTokens(): void {
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(HRM_ID_KEY);
    localStorage.removeItem(COOKIE_SESSION_KEY);
    localStorage.removeItem('dk-cham-cong-session');
  } catch {
    // Ignore storage errors
  }
}

export function markCookieSession(hrmId: string | number | null = null): void {
  try {
    localStorage.setItem(COOKIE_SESSION_KEY, '1');
    if (hrmId !== null && hrmId !== undefined) localStorage.setItem(HRM_ID_KEY, String(hrmId));
    localStorage.removeItem(LOCALLY_LOGGED_OUT_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function setLocallyLoggedOut(flag: boolean): void {
  try {
    if (flag) localStorage.setItem(LOCALLY_LOGGED_OUT_KEY, '1');
    else localStorage.removeItem(LOCALLY_LOGGED_OUT_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isLocallyLoggedOut(): boolean {
  try {
    return localStorage.getItem(LOCALLY_LOGGED_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

export function getSessionError(): string | null {
  try {
    return localStorage.getItem(SESSION_ERROR_KEY) || null;
  } catch {
    return null;
  }
}

export function setSessionError(msg?: string | null): void {
  try {
    if (msg) localStorage.setItem(SESSION_ERROR_KEY, msg);
    else localStorage.removeItem(SESSION_ERROR_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function extractAndSaveTokensFromUrl(): string | null {
  try {
    const url = new URL(window.location.href);
    const token =
      url.searchParams.get('token') ||
      url.searchParams.get('accessToken') ||
      url.searchParams.get('access_token');
    const refresh =
      url.searchParams.get('refreshToken') ||
      url.searchParams.get('refresh_token');
    const hrmId = url.searchParams.get('hrmId');

    if (token) {
      saveAuthTokens(token, refresh, hrmId);
      markCookieSession(hrmId);
      url.searchParams.delete('token');
      url.searchParams.delete('accessToken');
      url.searchParams.delete('access_token');
      url.searchParams.delete('refreshToken');
      url.searchParams.delete('refresh_token');
      url.searchParams.delete('hrmId');
      window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
      return token;
    }
  } catch {
    // Ignore URL parse errors
  }
  return null;
}
