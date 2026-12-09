export type SalaryGradeTabKey =
  | 'assessments'
  | 'positions'
  | 'dictionary'
  | 'grades'
  | 'piecework'
  | (string & {});

export type CompetencyGroupCode = 'KT' | 'KN' | 'TD' | 'QL';

export type AssessmentStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'DEPT_HEAD_SUBMITTED'
  | 'MANAGER_CONFIRMED'
  | 'HR_APPROVED'
  | (string & {});

export type WorkerFilterType = 'ALL' | 'WORKER' | 'OFFICE';

export const ALL_FILTER_VALUE = '__all__';
export const NONE_SELECT_VALUE = '__none__';

export const COMPETENCY_LEVEL_TITLES: readonly string[] = [
  'Nhận biết',
  'Hiểu có hệ thống',
  'Ứng dụng thực tiễn',
  'Phân tích tổng hợp',
  'Đánh giá sáng tạo',
];

export const COMPETENCY_SAMPLE_CONCEPTS: readonly string[] = [
  'Biết khái niệm cơ bản và nhận thức tầm quan trọng của tiêu chuẩn trong công việc.',
  'Hiểu rõ nguyên tắc, quy trình và áp dụng đúng trong công việc thường xuyên.',
  'Vận dụng linh hoạt kiến thức để giải quyết vấn đề và hướng dẫn người khác.',
  'Phân tích, đánh giá hệ thống và đề xuất cải tiến cho tổ chức/bộ phận.',
  'Định hướng chiến lược, sáng tạo phương pháp mới và dẫn dắt tổ chức.',
];

export const BLOCK_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'SX', label: 'Khối Sản xuất (SX)' },
  { value: 'R&D', label: 'Khối Nghiên cứu & Phát triển (R&D)' },
  { value: 'ĐBCL', label: 'Khối Đảm bảo chất lượng (ĐBCL)' },
  { value: 'KTCL', label: 'Khối Kiểm tra chất lượng (KTCL)' },
  { value: 'KT', label: 'Khối Kỹ thuật - Bảo trì (KT)' },
  { value: 'VP', label: 'Khối Văn phòng - Hành chính (VP)' },
  { value: 'KD', label: 'Khối Kinh doanh - Tiếp thị (KD)' },
];

export const DICT_GROUP_FILTERS: ReadonlyArray<{ key: 'ALL' | CompetencyGroupCode; label: string }> = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'KT', label: 'Kiến thức (KT)' },
  { key: 'KN', label: 'Kỹ năng (KN)' },
  { key: 'TD', label: 'Thái độ (TĐ)' },
  { key: 'QL', label: 'Quản lý (QL)' },
];

export const PRESET_SALARY_AMOUNTS: readonly number[] = [
  8000000,
  10000000,
  12000000,
  15000000,
  18000000,
  20000000,
];

export interface CompetencyLevel {
  level: number;
  title: string;
  concept: string;
  behaviors: string[];
}

export interface Competency {
  code: string;
  groupCode: CompetencyGroupCode | (string & {});
  name: string;
  definition?: string;
  levels?: CompetencyLevel[];
}

export interface CompetencyFormState {
  code: string;
  groupCode: string;
  name: string;
  definition: string;
  levels: CompetencyLevel[];
}

export interface SalaryGrade {
  code: string;
  name: string;
  salaryP1: number;
  description?: string;
  competencyStandards?: string;
  employeeCount?: number;
}

export interface GradeFormState {
  code: string;
  name: string;
  salaryP1: number;
  description: string;
  competencyStandards: string;
}

export interface EmployeeSalary {
  employeeCode: string;
  employeeName: string;
  departmentName?: string;
  positionName?: string;
  gradeCode?: string;
  gradeName?: string;
  salaryP1?: number;
  luongBH?: number;
}

export interface PositionFramework {
  positionCode: string;
  positionName: string;
  competencyCount?: number;
  totalTargetScore?: number;
}

export interface PositionStandardApiItem {
  competencyCode: string;
  competencyName?: string;
  groupCode?: string;
  competencyDefinition?: string;
  weight?: number;
  targetLevel?: number;
  levels?: CompetencyLevel[];
}

export interface PositionStandardSelection {
  selected: boolean;
  weight: number;
  targetLevel: number;
}

export interface PositionModalFormState {
  positionCode: string;
  positionName: string;
}

export interface AssessmentItem {
  competencyCode: string;
  competencyName?: string;
  groupCode?: string;
  competencyDefinition?: string;
  weight: number;
  targetLevel: number;
  previousLevel?: number;
  actualLevel: number;
  achievedBehaviors: string[];
  notes?: string;
  levels?: CompetencyLevel[];
}

export interface IndexedAssessmentItem extends AssessmentItem {
  originalIndex: number;
}

export interface AssessmentRecord {
  id: number | string;
  period: string;
  employeeCode: string;
  employeeName: string;
  departmentName?: string;
  positionName?: string;
  blockName?: string;
  gradeCode?: string;
  gradeName?: string;
  totalTargetScore?: number;
  totalActualScore?: number;
  p2Rate?: number;
  salaryP1?: number;
  luongP2Calc?: number;
  luongP2?: number;
  luongBH?: number;
  status: AssessmentStatus;
  deptHeadNote?: string;
  managerNote?: string;
  hrNote?: string;
}

export interface AssessmentDetail extends AssessmentRecord {
  items?: AssessmentItem[];
}

export interface AssessmentFormState {
  period: string;
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  positionName: string;
  blockName: string;
  gradeCode: string;
  deptHeadNote: string;
  managerNote: string;
  hrNote: string;
  status: AssessmentStatus;
  applyToInsurance: boolean;
}

export interface GroupScore {
  target: number;
  actual: number;
}

export interface LiveCalculation {
  targetTotal: number;
  actualTotal: number;
  rate: number;
  ratePercent: number;
  salaryP1: number;
  luongP2: number;
  groupScores: Record<CompetencyGroupCode, GroupScore>;
}

export interface GroupedAssessmentItems {
  title: string;
  code: CompetencyGroupCode;
  items: IndexedAssessmentItem[];
}

export interface DepartmentPieceworkRate {
  departmentName: string;
  baseHourlyRate: number;
  supportSkillMultiplier?: number;
  description?: string;
}

export interface DeptRateFormState {
  departmentName: string;
  baseHourlyRate: number;
  supportSkillMultiplier: number;
  description: string;
}

export interface SkillGrade {
  code: string;
  name: string;
  multiplier: number;
  description?: string;
}

export interface SkillGradeFormState {
  code: string;
  name: string;
  multiplier: number;
  description: string;
}

export interface PieceworkWorker {
  employeeCode: string;
  employeeName: string;
  departmentName?: string;
  positionName?: string;
  isWorker: boolean;
  skillGradeCode?: string;
  skillGradeName?: string;
  skillMultiplier?: number;
  customPieceworkHourlyRate?: number | null;
  departmentBaseHourlyRate?: number;
}

export interface ImportFormState {
  positionCode: string;
  positionName: string;
  csvContent: string;
}

export interface StatusCounts {
  ALL: number;
  PENDING_REVIEW: number;
  MANAGER_CONFIRMED: number;
  HR_APPROVED: number;
  DRAFT: number;
}

export interface SalaryGradeStats {
  totalEmp: number;
  evaluatedEmp: number;
  qualifiedEmp: number;
  subQualifiedEmp: number;
  pendingReviewEmp: number;
  approvedEmp: number;
}

export function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'object' && err !== null && 'message' in err) {
    return String((err as { message?: unknown }).message ?? '');
  }
  return String(err);
}

export function resolveCompetencyGroup(competencyCode?: string): CompetencyGroupCode {
  if (competencyCode?.startsWith('KN')) return 'KN';
  if (competencyCode?.startsWith('TĐ') || competencyCode?.startsWith('TD')) return 'TD';
  if (competencyCode?.startsWith('QL')) return 'QL';
  return 'KT';
}

export function buildAchievedBehaviorsForLevel(targetLvl: number): string[] {
  const achieved: string[] = [];
  for (let l = 1; l <= targetLvl; l++) {
    for (let b = 1; b <= 5; b++) {
      achieved.push(`${l}.${b}`);
    }
  }
  return achieved;
}

export function buildAchievedBehaviorsFromScore(score: number): string[] {
  const count = Math.round((Number(score) || 0) / 0.2);
  const achieved: string[] = [];
  let c = 0;
  for (let l = 1; l <= 5; l++) {
    for (let b = 1; b <= 5; b++) {
      if (c < count) {
        achieved.push(`${l}.${b}`);
        c++;
      }
    }
  }
  return achieved;
}

export function createEmptyCompetencyForm(): CompetencyFormState {
  return {
    code: '',
    groupCode: 'KT',
    name: '',
    definition: '',
    levels: COMPETENCY_LEVEL_TITLES.map((title, idx) => ({
      level: idx + 1,
      title,
      concept: '',
      behaviors: ['', '', '', '', ''],
    })),
  };
}

export function computeLiveCalculation(
  assessmentItems: AssessmentItem[],
  assessmentForm: Pick<AssessmentFormState, 'employeeCode' | 'gradeCode'>,
  salaries: EmployeeSalary[],
  grades: SalaryGrade[],
): LiveCalculation {
  let targetTotal = 0;
  let actualTotal = 0;
  const groupScores: Record<CompetencyGroupCode, GroupScore> = {
    KT: { target: 0, actual: 0 },
    KN: { target: 0, actual: 0 },
    TD: { target: 0, actual: 0 },
    QL: { target: 0, actual: 0 },
  };

  assessmentItems.forEach((it) => {
    const t = Math.round((Number(it.weight) || 1) * (Number(it.targetLevel) || 3) * 100) / 100;
    const a = Math.round((Number(it.weight) || 1) * (Number(it.actualLevel) || 1) * 100) / 100;
    targetTotal += t;
    actualTotal += a;

    const g = resolveCompetencyGroup(it.competencyCode);
    if (groupScores[g]) {
      groupScores[g].target += t;
      groupScores[g].actual += a;
    }
  });

  targetTotal = Math.round(targetTotal * 100) / 100;
  actualTotal = Math.round(actualTotal * 100) / 100;
  (Object.keys(groupScores) as CompetencyGroupCode[]).forEach((k) => {
    groupScores[k].target = Math.round(groupScores[k].target * 100) / 100;
    groupScores[k].actual = Math.round(groupScores[k].actual * 100) / 100;
  });

  const rate = targetTotal > 0 ? actualTotal / targetTotal : 1.0;
  const ratePercent = Math.round(rate * 10000) / 100;

  const selectedEmp = salaries.find((s) => s.employeeCode === assessmentForm.employeeCode);
  const gradeCode = assessmentForm.gradeCode || selectedEmp?.gradeCode;
  const gradeObj = grades.find((g) => g.code === gradeCode);
  const salaryP1 = Number(gradeObj?.salaryP1) || Number(selectedEmp?.salaryP1) || 0;
  const luongP2 = Math.round(salaryP1 * rate);

  return {
    targetTotal,
    actualTotal,
    rate,
    ratePercent,
    salaryP1,
    luongP2,
    groupScores,
  };
}

export function groupAssessmentItems(assessmentItems: AssessmentItem[]): GroupedAssessmentItems[] {
  const groups: Record<CompetencyGroupCode, GroupedAssessmentItems> = {
    KT: { title: 'Kiến thức chuyên môn & Quy chuẩn GPs', code: 'KT', items: [] },
    KN: { title: 'Kỹ năng nghề nghiệp & Vận hành', code: 'KN', items: [] },
    TD: { title: 'Thái độ & Giá trị cốt lõi Dược Khoa', code: 'TD', items: [] },
    QL: { title: 'Năng lực Lãnh đạo & Quản lý', code: 'QL', items: [] },
  };

  assessmentItems.forEach((it, idx) => {
    const g = resolveCompetencyGroup(it.competencyCode);
    groups[g].items.push({ ...it, originalIndex: idx });
  });

  return Object.values(groups).filter((g) => g.items.length > 0);
}
