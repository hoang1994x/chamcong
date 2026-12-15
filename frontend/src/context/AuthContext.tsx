import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { apiGet, apiPost, getMe, invalidateMeCache } from '../api';
import { unregisterMobileNotifications } from '../services/mobileNotifications';
import { ROLES as DEFAULT_ROLES, ROLE_LIST as DEFAULT_ROLE_LIST } from '../config/roles';
import type { DataScope, PermissionAction, RbacModule, RoleDefinition, User } from '../types';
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

export interface AuthContextValue {
  user: User | null;
  login: (profile: User, accessToken?: string | null) => void;
  logout: () => Promise<void>;
  isTemporaryAuth: boolean;
  rolesMap: Record<string, RoleDefinition>;
  roleList: RoleDefinition[];
  rbacModules: RbacModule[];
  refreshRoles: () => Promise<void>;
  hasPermission: (moduleKey: string, action?: PermissionAction | string) => boolean;
  getDataScope: (moduleKey: string) => DataScope;
  getAllowedDepartments: () => string[];
  getScopedDepartments: (moduleKey: string) => string[] | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readSession(): User | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(readSession);
  const [dynamicRoles, setDynamicRoles] = useState<RoleDefinition[]>([]);
  const [rbacModules, setRbacModules] = useState<RbacModule[]>([]);

  const refreshRoles = useCallback(async () => {
    try {
      const [rolesRes, modulesRes] = await Promise.all([
        apiGet<RoleDefinition[]>('/api/v1/settings/roles'),
        apiGet<RbacModule[]>('/api/v1/settings/rbac-modules'),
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

  // Tải lại danh sách vai trò & ma trận phân quyền ngay khi user đăng nhập hoặc đổi tài khoản
  const userIdentity = user ? `${user.employeeCode || ''}|${user.username || ''}|${user.role || ''}` : '';
  useEffect(() => {
    if (!userIdentity && !getAccessToken()) return;
    void refreshRoles();
  }, [userIdentity, refreshRoles]);

  // Luôn đồng bộ phiên đăng nhập & vai trò mới nhất từ /api/v1/auth/me khi mở app / F5
  useEffect(() => {
    if (isLocallyLoggedOut()) return;

    let active = true;
    const syncMe = async () => {
      try {
        const profile = await getMe(true);
        if (!active || !profile) return;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
        setUser((prev) => {
          const prevStr = prev ? JSON.stringify(prev) : '';
          const nextStr = JSON.stringify(profile);
          return prevStr === nextStr ? prev : profile;
        });
        await refreshRoles();
      } catch {
        // Chưa có phiên cookie/token hợp lệ
      }
    };

    void syncMe();

    // Khi người dùng quay lại tab sau khi Admin vừa cập nhật quyền -> tự động đồng bộ lại (tối đa mỗi 20s)
    let lastFocusSync = Date.now();
    const handleFocus = () => {
      if (isLocallyLoggedOut()) return;
      if (Date.now() - lastFocusSync < 20_000) return;
      lastFocusSync = Date.now();
      void syncMe();
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      active = false;
      window.removeEventListener('focus', handleFocus);
    };
  }, [refreshRoles]);

  const rolesMap = useMemo<Record<string, RoleDefinition>>(() => {
    if (dynamicRoles.length === 0) return DEFAULT_ROLES;
    const map: Record<string, RoleDefinition> = {};
    for (const r of dynamicRoles) {
      const key = r.roleKey || r.key;
      if (key) {
        map[key] = { ...r, key };
      }
    }
    return map;
  }, [dynamicRoles]);

  const roleList = useMemo<RoleDefinition[]>(() => {
    if (dynamicRoles.length === 0) return DEFAULT_ROLE_LIST;
    return dynamicRoles.map((r) => ({ ...r, key: r.roleKey || r.key }));
  }, [dynamicRoles]);

  const hasPermission = useCallback(
    (moduleKey: string, action: PermissionAction | string = 'view'): boolean => {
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
      return Boolean((perm as Record<string, unknown>)[action]);
    },
    [user?.role, rolesMap],
  );

  const getDataScope = useCallback(
    (moduleKey: string): DataScope => {
      const roleKey = user?.role;
      if (!roleKey) return 'self';
      if (roleKey === 'admin') return 'all';
      const roleObj = rolesMap[roleKey];
      return (roleObj?.permissions?.[moduleKey]?.scope || roleObj?.dataScope || 'self') as DataScope;
    },
    [user?.role, rolesMap],
  );

  const getAllowedDepartments = useCallback((): string[] => {
    const set = new Set<string>();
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
    (moduleKey: string): string[] | null => {
      const scope = getDataScope(moduleKey);
      if (scope === 'all') return null;
      if (scope === 'company') {
        if (Array.isArray(user?.companyDepartments) && user.companyDepartments.length > 0) {
          return user.companyDepartments;
        }
        return getAllowedDepartments();
      }
      if (scope === 'org_tree') return getAllowedDepartments();
      if (scope === 'department') {
        return user?.departmentName ? [user.departmentName] : getAllowedDepartments();
      }
      return [];
    },
    [getDataScope, getAllowedDepartments, user?.companyDepartments, user?.departmentName],
  );

  const login = useCallback(
    (profile: User, accessToken: string | null = null) => {
      if (accessToken) {
        saveAuthTokens(accessToken, null, profile?.hrmId);
      }
      setLocallyLoggedOut(false);
      invalidateMeCache();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
      setUser(profile);
      void refreshRoles();
    },
    [refreshRoles],
  );

  const logout = useCallback(async () => {
    void unregisterMobileNotifications();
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

  const value = useMemo<AuthContextValue>(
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

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được dùng bên trong AuthProvider');
  return ctx;
}
