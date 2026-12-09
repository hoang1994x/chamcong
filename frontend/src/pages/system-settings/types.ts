import type { LucideIcon } from 'lucide-react';
import type { DataScope, ModulePermission, RoleDefinition, RoleKey } from '../../types';
import type { ToastType } from '../../hooks/useToast';

export type SettingTabId =
  | 'shifts'
  | 'general'
  | 'assignments'
  | 'holidays'
  | 'locations'
  | 'salary-mode'
  | 'piecework'
  | 'grades'
  | 'positions'
  | 'dictionary'
  | 'tax-policy'
  | 'salaries'
  | 'accounts'
  | 'permissions'
  | 'payslip-access'
  | 'devices'
  | 'period-lock';

export interface SettingItem {
  id: SettingTabId;
  label: string;
  icon: LucideIcon;
  desc: string;
  roles: RoleKey[];
}

export interface SettingGroup {
  id: string;
  title: string;
  items: SettingItem[];
}

export interface PayslipAccessConfig {
  monthPeriod: string;
  isOpen: boolean;
  allowedRoles: string[];
  allowedDepartments: string[];
  noticeMessage: string;
}

export interface PayslipHistoryRow {
  monthPeriod: string;
  isOpen: boolean;
  allowedRoles?: string[];
  allowedDepartments?: string[];
  noticeMessage?: string;
}

export interface AccountRecord {
  id: number | string;
  username: string;
  fullName: string;
  role: RoleKey;
  roleLabel?: string;
  department?: string;
  employeeCode?: string;
  allowedDepartments?: string;
  active: boolean;
  status?: 'active' | 'inactive';
  lastLogin?: string | null;
}

export interface AccountFormState {
  username: string;
  fullName: string;
  role: RoleKey;
  department: string;
  employeeCode: string;
  allowedDepartments: string;
  password: string;
  active: boolean;
}

export interface EmployeeOption {
  employeeCode: string;
  employeeName: string;
  departmentName?: string;
  TenPhongBan?: string;
  status?: string;
}

export interface RoleModalState {
  isNew: boolean;
  roleKey: string;
  label: string;
  description: string;
  dataScope: DataScope;
  color: string;
  bgColor: string;
}

export interface RoleRecord extends RoleDefinition {
  sortOrder?: number;
}

export type PermissionsMap = Record<string, ModulePermission>;

export type ShowToastFn = (message: string, type?: ToastType) => void;

export function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'object' && err !== null && 'message' in err) {
    return String((err as { message?: unknown }).message ?? '');
  }
  return String(err);
}
