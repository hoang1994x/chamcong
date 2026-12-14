import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from '../api';

export type OrgUnitType =
  | 'GROUP'
  | 'COMPANY'
  | 'BRANCH'
  | 'FACTORY'
  | 'DIVISION'
  | 'DEPARTMENT'
  | 'SECTION'
  | 'TEAM';

export type AssignmentType = 'PRIMARY' | 'CONCURRENT' | 'ACTING' | 'SECONDMENT';

export const UNIT_TYPE_LABELS: Record<OrgUnitType, string> = {
  GROUP: 'Tập đoàn / Tổng Cty',
  COMPANY: 'Công ty',
  BRANCH: 'Chi nhánh',
  FACTORY: 'Nhà máy',
  DIVISION: 'Khối',
  DEPARTMENT: 'Phòng / Ban',
  SECTION: 'Mảng / Bộ phận',
  TEAM: 'Tổ / Nhóm',
};

export const ASSIGNMENT_TYPE_LABELS: Record<AssignmentType, string> = {
  PRIMARY: 'Chính thức',
  CONCURRENT: 'Kiêm nhiệm',
  ACTING: 'Quyền / Phụ trách',
  SECONDMENT: 'Biệt phái',
};

export type CareerTrack = 'IC' | 'MANAGEMENT';

export interface OrgJobLevel {
  id: number;
  code: string;
  careerTrack: CareerTrack;
  gradeCode: string | null;
  name: string;
  rankOrder: number;
  salaryP1Min: number | null;
  salaryP1Max: number | null;
  nextLevelId: number | null;
  nextLevelName?: string | null;
  description: string | null;
  promotionCriteria: string | null;
  isActive: boolean;
}

export interface SalaryGradeRecord {
  id: number;
  gradeNumber: number | null;
  code: string;
  name: string;
  salaryP1: number | null;
  salaryMin: number | null;
  salaryMax: number | null;
  workdaySalary: number | null;
  performanceSalary: number | null;
  description: string | null;
  isActive: boolean;
  profileCount?: number;
}

export interface JobProfileCompetency {
  competencyCode: string;
  competencyName: string;
  groupCode: string;
  weight: number;
  targetLevel: number;
  sortOrder: number;
}

export interface JobProfileRecord {
  id: number;
  code: string;
  title: string;
  jobFamily: string;
  orgUnitId: number | null;
  orgUnitCode: string | null;
  orgUnitName: string | null;
  jobLevelId: number;
  jobLevelCode: string;
  jobLevelName: string;
  salaryGradeId: number | null;
  gradeNumber: number | null;
  gradeCode: string | null;
  gradeName: string | null;
  gradeSalaryMin: number | null;
  gradeSalaryMax: number | null;
  gradeWorkdaySalary: number | null;
  gradePerformanceSalary: number | null;
  gradeSalaryP1: number | null;
  careerTrack: CareerTrack;
  rankOrder: number;
  nextProfileId: number | null;
  nextProfileCode: string | null;
  nextProfileTitle: string | null;
  salaryP1Default: number | null;
  summary: string | null;
  responsibilities: string | null;
  requirements: string | null;
  kpis: string | null;
  promotionRequirements: string | null;
  isActive: boolean;
  positionCount: number;
  competencies: JobProfileCompetency[];
}

export interface OrgAssigneeSummary {
  assignmentId: number;
  employeeCode: string;
  userId: number | null;
  employeeName: string;
  email: string | null;
  avatar: string | null;
  assignmentType: AssignmentType;
  decisionNumber: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface OrgPositionRecord {
  id: number;
  code: string;
  title: string;
  orgUnitId: number;
  orgUnitCode: string;
  orgUnitName: string;
  orgUnitType: OrgUnitType;
  jobLevelId: number;
  jobLevelCode: string;
  jobLevelName: string;
  rankOrder: number;
  jobProfileId?: number | null;
  jobProfileCode?: string | null;
  jobProfileTitle?: string | null;
  salaryGradeId?: number | null;
  gradeNumber?: number | null;
  gradeCode?: string | null;
  gradeName?: string | null;
  reportsToPositionId: number | null;
  reportsToPositionCode: string | null;
  reportsToPositionTitle: string | null;
  dottedReportsToPositionId: number | null;
  headcountLimit: number;
  financialApprovalLimit: number | null;
  roleTags: string[];
  isUnitHead: boolean;
  isUnitDeputy: boolean;
  description: string | null;
  isActive: boolean;
  p2CompetencyCount?: number;
  assignees: OrgAssigneeSummary[];
}

export interface OrgUnitNode {
  id: number;
  code: string;
  name: string;
  shortName: string | null;
  unitType: OrgUnitType;
  parentId: number | null;
  treePath: string;
  treeLevel: number;
  headPositionId: number | null;
  headPositionTitle: string | null;
  headAssignees: OrgAssigneeSummary[];
  deputyPositionId: number | null;
  deputyPositionTitle: string | null;
  functionalTag: string | null;
  legacyCompanyCode: string | null;
  legacyDepartmentCode: string | null;
  locationId: number | null;
  costCenterCode: string | null;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  directEmployeeCount: number;
  totalEmployeeCount: number;
  positionCount: number;
  children: OrgUnitNode[];
}

export interface OrgTreeResponse {
  tree: OrgUnitNode[];
  flat: OrgUnitNode[];
  stats: {
    totalUnits: number;
    totalPositions: number;
    activeAssignments: number;
    concurrentAssignments: number;
    vacantHeadUnits: number;
  };
}

export interface OrgDelegationRecord {
  id: number;
  delegatorUserId: number;
  delegatorCode: string | null;
  delegatorName: string;
  delegateUserId: number;
  delegateCode: string | null;
  delegateName: string;
  positionId: number | null;
  positionCode: string | null;
  positionTitle: string | null;
  requestTypeIds: number[] | null;
  startAt: string;
  endAt: string;
  reason: string | null;
  isActive: boolean;
}

export interface ApprovalRuleStep {
  name?: string;
  approver_type:
    | 'REPORTING_LINE'
    | 'REPORTING_CHAIN_UNTIL_RANK'
    | 'ANCESTOR_UNIT_HEAD'
    | 'POSITION_CODE'
    | 'FUNCTIONAL_UNIT_HEAD'
    | 'FINANCIAL_APPROVER'
    | 'CEO';
  level?: number;
  target_rank?: number;
  unit_type?: OrgUnitType;
  use_deputy?: boolean;
  position_code?: string;
  functional_tag?: string;
}

export interface SimulatedApprovalStep {
  stepOrder: number;
  label: string;
  approverType: string;
  userId: number | null;
  employeeCode: string | null;
  employeeName: string | null;
  positionTitles: string[];
  delegatedFromUserId?: number | null;
  delegatedFromName?: string | null;
  mergedRoles?: string[];
  status: 'RESOLVED' | 'SKIPPED_SELF' | 'MERGED_DUPLICATE' | 'SKIPPED_CONDITION' | 'VACANT_POSITION';
  reason: string;
}

export interface ApprovalSimulationResult {
  requester: {
    userId: number;
    employeeCode: string;
    employeeName: string;
    activePositionId: number | null;
    activePositionCode: string | null;
    activePositionTitle: string | null;
    activeOrgUnitName: string | null;
    rankOrder: number | null;
    allActivePositions: Array<{
      positionId: number;
      positionCode: string;
      positionTitle: string;
      orgUnitName: string;
      rankOrder: number;
      assignmentType: AssignmentType;
    }>;
  };
  finalSteps: SimulatedApprovalStep[];
  trace: SimulatedApprovalStep[];
}

export interface EmployeeOption {
  id?: number;
  employeeCode: string;
  employeeName: string;
  departmentName?: string;
  title?: string;
}

export const orgStructureApi = {
  getJobLevels: () => apiGet<OrgJobLevel[]>('/api/v1/org-structure/job-levels'),
  createJobLevel: (body: Record<string, any>) =>
    apiPost('/api/v1/org-structure/job-levels', body),
  updateJobLevel: (id: number, body: Record<string, any>) =>
    apiPatch(`/api/v1/org-structure/job-levels/${id}`, body),
  deleteJobLevel: (id: number) => apiDelete(`/api/v1/org-structure/job-levels/${id}`),
  listSalaryGrades: () => apiGet<SalaryGradeRecord[]>('/api/v1/org-structure/salary-grades'),
  initSalaryGradeRange: (body: { from?: number; to?: number; prefix?: string }) =>
    apiPost<{ ok: boolean; created: number; from: number; to: number }>(
      '/api/v1/org-structure/salary-grades/init-range',
      body,
    ),
  createSalaryGrade: (body: Record<string, any>) =>
    apiPost('/api/v1/org-structure/salary-grades', body),
  updateSalaryGrade: (id: number, body: Record<string, any>) =>
    apiPatch(`/api/v1/org-structure/salary-grades/${id}`, body),
  deleteSalaryGrade: (id: number) => apiDelete(`/api/v1/org-structure/salary-grades/${id}`),
  listJobProfiles: (filters?: { orgUnitId?: number; salaryGradeId?: number }) => {
    const qs = new URLSearchParams();
    if (filters?.orgUnitId != null) qs.set('orgUnitId', String(filters.orgUnitId));
    if (filters?.salaryGradeId != null) qs.set('salaryGradeId', String(filters.salaryGradeId));
    const q = qs.toString();
    return apiGet<JobProfileRecord[]>(`/api/v1/org-structure/job-profiles${q ? `?${q}` : ''}`);
  },
  createJobProfile: (body: Record<string, any>) =>
    apiPost('/api/v1/org-structure/job-profiles', body),
  updateJobProfile: (id: number, body: Record<string, any>) =>
    apiPatch(`/api/v1/org-structure/job-profiles/${id}`, body),
  deleteJobProfile: (id: number) => apiDelete(`/api/v1/org-structure/job-profiles/${id}`),
  getOrgTree: (includeInactive = false) =>
    apiGet<OrgTreeResponse>(`/api/v1/org-structure/tree?includeInactive=${includeInactive}`),
  syncHrmCompanies: () =>
    apiPost<{ ok: boolean; total: number; created: number; updated: number; companies: Array<{ code: string; name: string }> }>(
      '/api/v1/org-structure/sync-hrm-companies',
      {},
    ),
  createUnit: (body: {
    code: string;
    name: string;
    shortName?: string;
    unitType: OrgUnitType;
    parentId?: number | null;
    functionalTag?: string | null;
    description?: string | null;
    autoCreateDefaultPositions?: boolean;
  }) => apiPost('/api/v1/org-structure/units', body),
  updateUnit: (
    id: number,
    body: {
      name?: string;
      shortName?: string | null;
      unitType?: OrgUnitType;
      parentId?: number | null;
      functionalTag?: string | null;
      description?: string | null;
    },
  ) => apiPatch(`/api/v1/org-structure/units/${id}`, body),
  deleteUnit: (id: number) => apiDelete(`/api/v1/org-structure/units/${id}`),

  listPositions: (orgUnitId?: number, includeSubtree = true) => {
    const qs = new URLSearchParams();
    if (orgUnitId != null) qs.set('orgUnitId', String(orgUnitId));
    if (includeSubtree) qs.set('includeSubtree', 'true');
    const q = qs.toString();
    return apiGet<OrgPositionRecord[]>(`/api/v1/org-structure/positions${q ? `?${q}` : ''}`);
  },
  createPosition: (body: {
    code: string;
    title: string;
    orgUnitId: number;
    jobLevelId: number;
    jobProfileId?: number | null;
    salaryGradeId?: number | null;
    reportsToPositionId?: number | null;
    headcountLimit?: number;
    financialApprovalLimit?: number | null;
    isUnitHead?: boolean;
    isUnitDeputy?: boolean;
    description?: string | null;
  }) => apiPost('/api/v1/org-structure/positions', body),
  updatePosition: (
    id: number,
    body: {
      title?: string;
      orgUnitId?: number;
      jobLevelId?: number;
      jobProfileId?: number | null;
      salaryGradeId?: number | null;
      reportsToPositionId?: number | null;
      headcountLimit?: number;
      financialApprovalLimit?: number | null;
      isUnitHead?: boolean;
      isUnitDeputy?: boolean;
      description?: string | null;
    },
  ) => apiPatch(`/api/v1/org-structure/positions/${id}`, body),
  deletePosition: (id: number) => apiDelete(`/api/v1/org-structure/positions/${id}`),
  getPositionP2Framework: (id: number) =>
    apiGet<{
      position: { id: number; code: string; title: string; orgUnitName: string };
      items: Array<{
        competencyCode: string;
        competencyName: string;
        groupCode: string;
        weight: number;
        targetLevel: number;
        sortOrder: number;
      }>;
      dictionary: Array<{
        id: number;
        code: string;
        groupCode: string;
        name: string;
        definition: string;
        levels: Array<{ level: number; title: string; concept: string }>;
      }>;
    }>(`/api/v1/org-structure/positions/${id}/p2-framework`),
  savePositionP2Framework: (
    id: number,
    items: Array<{ competencyCode: string; weight: number; targetLevel: number }>,
  ) => apiPut(`/api/v1/org-structure/positions/${id}/p2-framework`, { items }),

  assignEmployee: (body: {
    employeeCode: string;
    positionId: number;
    assignmentType: AssignmentType;
    decisionNumber?: string | null;
    effectiveFrom?: string;
    effectiveTo?: string | null;
    note?: string | null;
    replaceExistingPrimary?: boolean;
  }) => apiPost('/api/v1/org-structure/assignments', body),
  endAssignment: (id: number, effectiveTo?: string) =>
    apiPatch(`/api/v1/org-structure/assignments/${id}/end`, { effectiveTo }),

  listDelegations: (activeOnly = false) =>
    apiGet<OrgDelegationRecord[]>(`/api/v1/org-structure/delegations?activeOnly=${activeOnly}`),
  createDelegation: (body: {
    delegatorUserId: number;
    delegateUserId: number;
    positionId?: number | null;
    startAt: string;
    endAt: string;
    reason?: string | null;
  }) => apiPost('/api/v1/org-structure/delegations', body),
  revokeDelegation: (id: number) => apiDelete(`/api/v1/org-structure/delegations/${id}`),

  simulateApproval: (body: {
    userIdOrCode: string | number;
    steps: ApprovalRuleStep[];
    amount?: number;
    leaveDays?: number;
  }) => apiPost<ApprovalSimulationResult>('/api/v1/org-structure/simulate-approval', body),

  listEmployees: () => apiGet<EmployeeOption[]>('/api/v1/employees?status=active'),
};
