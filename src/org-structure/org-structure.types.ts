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

export interface EmployeeAssignmentDetail {
  id: number;
  employeeCode: string;
  userId: number | null;
  employeeName: string;
  email: string | null;
  positionId: number;
  positionCode: string;
  positionTitle: string;
  jobLevelCode: string;
  jobLevelName: string;
  rankOrder: number;
  orgUnitId: number;
  orgUnitCode: string;
  orgUnitName: string;
  orgUnitType: OrgUnitType;
  orgUnitTreePath: string;
  reportsToPositionId: number | null;
  financialApprovalLimit: number | null;
  assignmentType: AssignmentType;
  decisionNumber: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  isActive: boolean;
  note: string | null;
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
  step?: number;
  name?: string;
  approver_type:
    | 'REPORTING_LINE'
    | 'REPORTING_CHAIN_UNTIL_RANK'
    | 'ANCESTOR_UNIT_HEAD'
    | 'POSITION_CODE'
    | 'FUNCTIONAL_UNIT_HEAD'
    | 'FINANCIAL_APPROVER'
    | 'DIRECT_MANAGER'
    | 'DEPARTMENT_LEADER'
    | 'FUNCTIONAL_LEADER'
    | 'CEO'
    | 'SPECIFIC_USER'
    | 'ROLE_CODE';
  level?: number;
  target_rank?: number;
  unit_type?: OrgUnitType;
  use_deputy?: boolean;
  position_code?: string;
  functional_tag?: string;
  department?: string;
  user_id?: number;
  role_code?: string;
  conditions?: {
    unit_codes?: string[];
    min_amount?: number;
    max_amount?: number;
    min_leave_days?: number;
  };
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
