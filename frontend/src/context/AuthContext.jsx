import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiGet, apiPost, getMe, invalidateMeCache } from '../api';
import { ROLES as DEFAULT_ROLES, ROLE_LIST as DEFAULT_ROLE_LIST } from '../config/roles';
import {
  clearAuthTokens,
  getAccessToken,
  isLocallyLoggedOut,
  saveAuthTokens,
  setLocallyLoggedOut,
} from '../utils/authStorage';

/**
 * Ngữ cảnh đăng nhập JWT Cookie (xác thực qua HRM) & phân quyền động (đọc từ MySQL).
 */
const STORAGE_KEY = 'dk-cham-cong-session';

const AuthContext = createContext(null);

function readSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSession);
  const [dynamicRoles, setDynamicRoles] = useState([]);
  const [rbacModules, setRbacModules] = useState([]);

  const refreshRoles = useCallback(async () => {
    try {
      const [rolesRes, modulesRes] = await Promise.all([
        apiGet('/api/v1/settings/roles'),
        apiGet('/api/v1/settings/rbac-modules'),
      ]);
      if (Array.isArray(rolesRes) && rolesRes.length > 0) {
        setDynamicRoles(rolesRes);
      }
      if (Array.isArray(modulesRes)) {
        setRbacModules(modulesRes);
      }
    } catch {
      // Giữ nguyên fallback nếu API chưa sẵn sàng
    }
  }, []);

  useEffect(() => {
    refreshRoles();
  }, [refreshRoles]);

  // Đồng bộ phiên đăng nhập từ JWT Cookie / Token khi tải ứng dụng
  useEffect(() => {
    if (isLocallyLoggedOut()) return;
    if (user && getAccessToken()) return;

    let active = true;
    getMe()
      .then((profile) => {
        if (!active || !profile) return;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
        setUser(profile);
      })
      .catch(() => {
        // Chưa có phiên cookie hợp lệ
      });

    return () => {
      active = false;
    };
  }, [user]);

  const rolesMap = useMemo(() => {
    if (dynamicRoles.length === 0) return DEFAULT_ROLES;
    const map = {};
    for (const r of dynamicRoles) {
      map[r.roleKey] = { ...r, key: r.roleKey };
    }
    return map;
  }, [dynamicRoles]);

  const roleList = useMemo(() => {
    if (dynamicRoles.length === 0) return DEFAULT_ROLE_LIST;
    return dynamicRoles.map((r) => ({ ...r, key: r.roleKey }));
  }, [dynamicRoles]);

  const hasPermission = useCallback(
    (moduleKey, action = 'view') => {
      const roleKey = user?.role;
      if (!roleKey) return false;
      if (roleKey === 'admin') return true;
      const roleObj = rolesMap[roleKey];
      if (!roleObj || !roleObj.permissions) return false;

      let perm = roleObj.permissions?.[moduleKey];
      if (!perm && moduleKey.includes('.')) {
        const prefix = moduleKey.split('.')[0];
        const parentKey = prefix === 'settings' ? 'system_settings' : prefix;
        perm = roleObj.permissions?.[parentKey];
      }
      if (!perm) return false;
      // Khi không có quyền Xem thì tạm khóa toàn bộ quyền thao tác (dù DB vẫn giữ nguyên)
      if (!perm.view) return false;
      if (action === 'view') return true;
      return Boolean(perm[action]);
    },
    [user?.role, rolesMap],
  );

  const getDataScope = useCallback(
    (moduleKey) => {
      const roleKey = user?.role;
      if (!roleKey) return 'self';
      if (roleKey === 'admin') return 'all';
      const roleObj = rolesMap[roleKey];
      return roleObj?.permissions?.[moduleKey]?.scope || roleObj?.dataScope || 'self';
    },
    [user?.role, rolesMap],
  );

  const getAllowedDepartments = useCallback(() => {
    const set = new Set();
    const mainDept = String(user?.departmentName || '').trim();
    if (mainDept && mainDept !== 'Chưa phân bổ') {
      set.add(mainDept);
    }
    const extra = Array.isArray(user?.allowedDepartments)
      ? user.allowedDepartments
      : String(user?.allowedDepartments || '')
          .split(/[,;]+/)
          .map((s) => s.trim())
          .filter(Boolean);
    for (const d of extra) {
      if (d) set.add(d);
    }
    return Array.from(set);
  }, [user?.departmentName, user?.allowedDepartments]);

  const getScopedDepartments = useCallback(
    (moduleKey) => {
      const scope = getDataScope(moduleKey);
      if (scope === 'all') return null;
      if (scope === 'department') return getAllowedDepartments();
      return [];
    },
    [getDataScope, getAllowedDepartments],
  );

  const login = useCallback((profile, accessToken = null) => {
    if (accessToken) {
      saveAuthTokens(accessToken, null, profile?.hrmId);
    }
    setLocallyLoggedOut(false);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    setUser(profile);
  }, []);

  const logout = useCallback(async () => {
    setLocallyLoggedOut(true);
    clearAuthTokens();
    invalidateMeCache();
    setUser(null);
    try {
      await apiPost('/api/v1/auth/logout', {});
    } catch {
      // Ignore network error on logout
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      login,
      logout,
      isTemporaryAuth: false,
      rolesMap,
      roleList,
      rbacModules,
      refreshRoles,
      hasPermission,
      getDataScope,
      getAllowedDepartments,
      getScopedDepartments,
    }),
    [user, login, logout, rolesMap, roleList, rbacModules, refreshRoles, hasPermission, getDataScope, getAllowedDepartments, getScopedDepartments],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được dùng bên trong AuthProvider');
  return ctx;
}
