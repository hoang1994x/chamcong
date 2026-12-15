import { Capacitor } from '@capacitor/core';
import type { User } from './types';
import { getAccessToken, saveAuthTokens } from './utils/authStorage';

const DEFAULT_NATIVE_API_HOST = 'https://chamcong.dkpharma.io.vn';
export const API_HOST: string =
  import.meta.env.VITE_API_HOST ||
  (Capacitor.isNativePlatform() ? DEFAULT_NATIVE_API_HOST : '');

let meCache: User | null = null;

export function invalidateMeCache(): void {
  meCache = null;
}

/** Hàm gọi API dùng chung. Đính kèm JWT Cookie, Bearer Token và ngữ cảnh người dùng. */
function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  const token = getAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  try {
    const raw = localStorage.getItem('dk-cham-cong-session');
    if (!raw) return headers;
    const session = JSON.parse(raw) as Partial<User> | null;
    if (session?.role) headers['x-user-role'] = String(session.role);
    if (session?.departmentName) {
      headers['x-user-department'] = encodeURIComponent(String(session.departmentName));
    }
    if (session?.employeeCode) headers['x-user-code'] = String(session.employeeCode);
  } catch {
    // Ignore storage parse errors
  }
  return headers;
}

function normalizeHeaders(headers?: HeadersInit): Record<string, string> {
  if (!headers) return {};
  if (headers instanceof Headers) return Object.fromEntries(headers.entries());
  if (Array.isArray(headers)) return Object.fromEntries(headers);
  return headers;
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const url = path.startsWith('http') ? path : `${API_HOST}${path}`;
  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
      ...normalizeHeaders(options.headers),
    },
  });
  let data: any = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!res.ok) {
    const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message;
    throw new Error(message || `Lỗi ${res.status}`);
  }
  return data as T;
}

export const apiGet = <T = any>(path: string): Promise<T> => apiFetch<T>(path);
export const apiPost = <T = any>(path: string, body?: unknown): Promise<T> =>
  apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body ?? {}) });
export const apiPut = <T = any>(path: string, body?: unknown): Promise<T> =>
  apiFetch<T>(path, { method: 'PUT', body: JSON.stringify(body ?? {}) });
export const apiPatch = <T = any>(path: string, body?: unknown): Promise<T> =>
  apiFetch<T>(path, { method: 'PATCH', body: JSON.stringify(body ?? {}) });
export const apiDelete = <T = any>(path: string): Promise<T> =>
  apiFetch<T>(path, { method: 'DELETE' });

export async function getMe(forceRefresh = false): Promise<User | null> {
  if (!forceRefresh && meCache) return meCache;
  const res = await apiGet<({ user?: User } & Partial<User>) | null>('/api/v1/auth/me');
  meCache = res?.user || (res as User | null) || null;
  return meCache;
}

export async function restoreBrowserSession(): Promise<string | null> {
  try {
    const res = await apiPost<{ accessToken?: string; user?: User }>('/api/v1/auth/refresh', {});
    if (res?.accessToken) {
      saveAuthTokens(res.accessToken, null, res.user?.hrmId);
      if (res.user) {
        meCache = res.user;
        localStorage.setItem('dk-cham-cong-session', JSON.stringify(res.user));
      }
      return res.accessToken;
    }
  } catch {
    // No active cookie session
  }
  return null;
}

export function todayStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function thisMonthStr(): string {
  return todayStr().slice(0, 7);
}

export function formatDateTime(value: string | number | Date | null | undefined): string {
  if (!value) return '--';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('vi-VN');
}
