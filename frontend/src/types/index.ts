export type BuiltinRoleKey = 'employee' | 'manager' | 'hr' | 'director' | 'admin';
export type RoleKey = BuiltinRoleKey | (string & {});

export type DataScope = 'self' | 'department' | 'org_tree' | 'company' | 'all';

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'export';

export interface ModulePermission {
  view?: boolean;
  create?: boolean;
  edit?: boolean;
  delete?: boolean;
  approve?: boolean;
  export?: boolean;
  scope?: DataScope;
}

export interface RoleAccessEntry {
  key?: string;
  label?: string;
  permissions?: Record<string, ModulePermission>;
}

export interface RoleDefinition extends RoleAccessEntry {
  key: string;
  roleKey?: string;
  label: string;
  description?: string;
  dataScope?: DataScope;
  isSystem?: boolean;
  color?: string;
  bgColor?: string;
}

export interface RbacModule {
  key: string;
  label: string;
  group?: string;
  description?: string;
  parentKey?: string | null;
  actions: string[];
}

export interface User {
  id?: string | number;
  hrmId?: string | number | null;
  username?: string;
  employeeCode?: string;
  employeeName?: string;
  machineUserId?: number | string | null;
  departmentName?: string;
  allowedDepartments?: string[] | string | null;
  companyDepartments?: string[];
  managedOrgUnitIds?: number[];
  managedCompanyCodes?: string[];
  highestRankOrder?: number | null;
  activePositions?: Array<{
    positionId: number;
    positionCode: string;
    positionTitle: string;
    orgUnitId: number;
    orgUnitName: string;
    unitType: string;
    rankOrder: number;
    assignmentType: string;
  }>;
  role: RoleKey;
  title?: string;
  avatar?: string | null;
  [key: string]: any;
}
