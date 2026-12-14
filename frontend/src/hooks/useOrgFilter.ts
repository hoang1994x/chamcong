import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { orgStructureApi, type OrgUnitNode } from '../services/orgStructureApi';

export interface OrgCompanyOption {
  code: string;
  name: string;
}

let cachedUnits: OrgUnitNode[] | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 60_000;

export function invalidateOrgFilterCache() {
  cachedUnits = null;
  cachedAt = 0;
}

/**
 * Shared hook cho bộ lọc liên hoàn Công ty -> Phòng ban dựa trên cây Cơ cấu Tổ chức VIP (org_units).
 * Tự động ánh xạ từng Công ty (bao gồm Công ty mẹ CT00001 và các Công ty con) tới tập tên phòng ban trực thuộc.
 */
export function useOrgFilter() {
  const { user } = useAuth();
  const [orgUnits, setOrgUnits] = useState<OrgUnitNode[]>(cachedUnits || []);
  const [selectedCompany, setSelectedCompany] = useState<string>('');

  useEffect(() => {
    let active = true;
    if (cachedUnits && Date.now() - cachedAt < CACHE_TTL_MS) {
      setOrgUnits(cachedUnits);
      return;
    }
    orgStructureApi
      .getOrgTree(false)
      .then((res) => {
        cachedUnits = res.flat || [];
        cachedAt = Date.now();
        if (active) setOrgUnits(cachedUnits);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const companies = useMemo<OrgCompanyOption[]>(() => {
    const all = orgUnits
      .filter((u) => u.unitType === 'COMPANY' && u.isActive)
      .map((u) => ({ code: u.code, name: u.name }));
    // Nếu là Quản lý có phạm vi giới hạn theo cơ cấu mới -> chỉ hiện các Công ty thuộc phạm vi quản lý
    if (
      user?.role === 'manager' &&
      Array.isArray(user.managedCompanyCodes) &&
      user.managedCompanyCodes.length > 0
    ) {
      const allowedSet = new Set(user.managedCompanyCodes);
      return all.filter((c) => allowedSet.has(c.code));
    }
    return all;
  }, [orgUnits, user?.role, user?.managedCompanyCodes]);

  const companyDeptSets = useMemo(() => {
    const unitById = new Map(orgUnits.map((u) => [u.id, u]));
    const result = new Map<string, Set<string>>();
    for (const u of orgUnits) {
      if (u.unitType === 'COMPANY') {
        result.set(u.code, new Set<string>());
      }
    }
    for (const u of orgUnits) {
      if (!u.isActive || u.unitType === 'COMPANY' || u.unitType === 'GROUP') continue;
      const pathIds = String(u.treePath || '')
        .split('/')
        .filter(Boolean)
        .map(Number)
        .reverse();
      let ownerCompanyCode: string | null = null;
      for (const pid of pathIds) {
        const ancestor = unitById.get(pid);
        if (ancestor && ancestor.unitType === 'COMPANY') {
          ownerCompanyCode = ancestor.code;
          break;
        }
      }
      if (ownerCompanyCode && result.has(ownerCompanyCode)) {
        result.get(ownerCompanyCode)!.add(u.name.trim().toLowerCase());
      }
    }
    return result;
  }, [orgUnits]);

  const activeDeptSet = useMemo<Set<string> | null>(() => {
    if (!selectedCompany) return null;
    return companyDeptSets.get(selectedCompany) || new Set<string>();
  }, [selectedCompany, companyDeptSets]);

  const matchesCompany = useCallback(
    (deptName?: string | null): boolean => {
      if (!activeDeptSet) return true;
      return activeDeptSet.has(String(deptName || '').trim().toLowerCase());
    },
    [activeDeptSet],
  );

  const filterDepartments = useCallback(
    (depts: string[]): string[] => {
      if (!activeDeptSet) return depts;
      return depts.filter((d) => activeDeptSet.has(String(d || '').trim().toLowerCase()));
    },
    [activeDeptSet],
  );

  const isDeptInCompany = useCallback(
    (companyCode: string, deptName: string): boolean => {
      if (!companyCode) return true;
      const set = companyDeptSets.get(companyCode);
      return !set || set.has(String(deptName || '').trim().toLowerCase());
    },
    [companyDeptSets],
  );

  return {
    orgUnits,
    companies,
    selectedCompany,
    setSelectedCompany,
    matchesCompany,
    filterDepartments,
    isDeptInCompany,
  };
}
