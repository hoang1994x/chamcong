import { Capacitor } from '@capacitor/core';
import { getAccessToken, saveAuthTokens } from './utils/authStorage';

const DEFAULT_NATIVE_API_HOST = 'https://chamcong.dkpharma.io.vn';
export const API_HOST =
  import.meta.env.VITE_API_HOST ||
  (Capacitor.isNativePlatform() ? DEFAULT_NATIVE_API_HOST : '');

let meCache = null;

export function invalidateMeCache() {
  meCache = null;
}

/** Hàm gọi API dùng chung. Đính kèm JWT Cookie, Bearer Token và ngữ cảnh người dùng. */
function getAuthHeaders() {
  const headers = {};
  const token = getAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  try {
    const raw = localStorage.getItem('dk-cham-cong-session');
    if (!raw) return headers;
    const session = JSON.parse(raw);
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

export async function apiFetch(path, options = {}) {
  const url = path.startsWith('http') ? path : `${API_HOST}${path}`;
  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
      ...(options.headers || {}),
    },
  });
  let data = null;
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
  return data;
}

export const apiGet = (path) => apiFetch(path);
export const apiPost = (path, body) => apiFetch(path, { method: 'POST', body: JSON.stringify(body ?? {}) });
export const apiPut = (path, body) => apiFetch(path, { method: 'PUT', body: JSON.stringify(body ?? {}) });
export const apiPatch = (path, body) => apiFetch(path, { method: 'PATCH', body: JSON.stringify(body ?? {}) });
export const apiDelete = (path) => apiFetch(path, { method: 'DELETE' });

export async function getMe() {
  if (meCache) return meCache;
  const res = await apiGet('/api/v1/auth/me');
  meCache = res?.user || res;
  return meCache;
}

export async function restoreBrowserSession() {
  try {
    const res = await apiPost('/api/v1/auth/refresh', {});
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

export function todayStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function thisMonthStr() {
  return todayStr().slice(0, 7);
}

export function formatDateTime(value) {
  if (!value) return '--';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('vi-VN');
}
