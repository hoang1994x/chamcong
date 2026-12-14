import { API_HOST, apiDelete, apiGet, apiPatch, apiPost } from '../api';
import { getAccessToken } from '../utils/authStorage';

export type CandidateStage =
  | 'NEW'
  | 'SCREENING'
  | 'INTERVIEW'
  | 'OFFER'
  | 'HIRED'
  | 'REJECTED'
  | 'TALENT_POOL';

export type CandidateSource =
  | 'WEBSITE'
  | 'TOPCV'
  | 'REFERRAL'
  | 'FACEBOOK'
  | 'HEADHUNT'
  | 'OTHER';

export type ProbationResult = 'IN_PROGRESS' | 'PASS' | 'EXTEND' | 'FAIL';

export type ContractType =
  | 'PROBATION'
  | 'FIXED_12M'
  | 'FIXED_36M'
  | 'INDEFINITE'
  | 'SEASONAL';

export type HrDocType =
  | 'CV'
  | 'ID_CARD'
  | 'DEGREE'
  | 'CERTIFICATE'
  | 'HEALTH_CHECK'
  | 'CONTRACT'
  | 'DECISION'
  | 'OTHER';

export const STAGE_LABELS: Record<CandidateStage, string> = {
  NEW: 'Mới nộp CV',
  SCREENING: 'Đang sàng lọc',
  INTERVIEW: 'Phỏng vấn',
  OFFER: 'Đề nghị nhận việc',
  HIRED: 'Đã tiếp nhận',
  REJECTED: 'Không phù hợp',
  TALENT_POOL: 'Kho tiềm năng',
};

export const CONTRACT_TYPE_LABELS: Record<ContractType, string> = {
  PROBATION: 'HĐ Thử việc',
  FIXED_12M: 'HĐ Xác định 12 tháng',
  FIXED_36M: 'HĐ Xác định 36 tháng',
  INDEFINITE: 'HĐ Không xác định thời hạn',
  SEASONAL: 'HĐ Thời vụ / Cộng tác',
};

export const DOC_TYPE_LABELS: Record<HrDocType, string> = {
  CV: 'CV ứng tuyển',
  ID_CARD: 'CCCD / CMND',
  DEGREE: 'Bằng cấp',
  CERTIFICATE: 'Chứng chỉ hành nghề',
  HEALTH_CHECK: 'Giấy khám sức khỏe',
  CONTRACT: 'Hợp đồng lao động',
  DECISION: 'Quyết định bổ nhiệm',
  OTHER: 'Giấy tờ khác',
};

export interface RecruitmentOpening {
  id: number;
  requestId: number;
  position: string;
  quantity: number;
  probationStartDate: string | null;
  probationSalary: number | null;
  officialSalary: number | null;
  recruitmentReason: string | null;
  educationLevel: string | null;
  major: string | null;
  experience: string | null;
  contractType: string | null;
  workLocation: string | null;
  jobDescription: string | null;
  requestStatus: string;
  requesterName: string;
  requesterDepartment: string | null;
  totalCandidates: number;
  interviewCount: number;
  hiredCount: number;
  createdAt: string | null;
}

export interface CandidateRecord {
  id: number;
  candidateCode: string;
  recruitmentRequestId: number | null;
  parentRequestId: number | null;
  orgUnitId: number | null;
  orgUnitName: string | null;
  positionId: number | null;
  positionCode?: string | null;
  positionTitle: string | null;
  appliedPositionTitle: string;
  jobDescription?: string | null;
  requestEducationLevel?: string | null;
  requestExperience?: string | null;
  fullName: string;
  phone: string | null;
  email: string | null;
  gender: string | null;
  birthDate: string | null;
  educationLevel: string | null;
  major: string | null;
  experienceYears: number | null;
  source: CandidateSource;
  cvFileUrl: string | null;
  cvFileName: string | null;
  stage: CandidateStage;
  interviewDate: string | null;
  interviewLocation?: string | null;
  interviewerUserId?: number | null;
  interviewerName?: string | null;
  interviewScore: number | null;
  interviewNotes: string | null;
  p2PreliminaryScores?: {
    items: Array<{
      code: string;
      name: string;
      groupCode?: string;
      targetLevel?: number;
      assessedLevel: number;
      weight?: number;
      note?: string;
    }>;
    averageLevel: number;
    totalScore: number | null;
    recommendedP2Level?: string | null;
    evaluatedAt?: string;
  } | null;
  expectedSalary: number | null;
  offeredSalary: number | null;
  onboardDate: string | null;
  convertedEmployeeCode: string | null;
  convertedUserId: number | null;
  createdAt: string | null;
}

export interface ProbationRecord {
  id: number;
  employeeCode: string;
  userId: number | null;
  employeeName: string;
  employeeEmail: string | null;
  candidateId: number | null;
  orgUnitId: number | null;
  orgUnitName: string | null;
  positionId: number | null;
  positionTitle: string | null;
  evaluatorUserId: number | null;
  evaluatorName: string | null;
  startDate: string | null;
  endDate: string | null;
  daysRemaining: number | null;
  probationSalary: number | null;
  proposedOfficialSalary: number | null;
  scoreProfessional: number | null;
  scoreAttitude: number | null;
  scoreTeamwork: number | null;
  scorePerformance: number | null;
  totalScore: number | null;
  managerComment: string | null;
  hrComment: string | null;
  result: ProbationResult;
  extendedToDate: string | null;
  decidedAt: string | null;
}

export interface Employee360Profile {
  employee: {
    id: number;
    employeeCode: string;
    employeeName: string;
    machineUserId: number | null;
    gender: string;
    hireDate: string | null;
    title: string;
    birthDate: string | null;
    idCard: string | null;
    phone: string | null;
    email: string | null;
    educationLevel: string | null;
    baseSalary: number;
    contractSalary: number;
    contractSignedDate: string | null;
    departmentName: string | null;
    isProbation: boolean;
    isInactive: boolean;
    note: string | null;
    avatar: string | null;
  };
  sourceCandidate: {
    id: number;
    candidateCode: string;
    source: string;
    interviewScore: number | null;
    interviewNotes: string | null;
    cvFileUrl: string | null;
    cvFileName: string | null;
  } | null;
  assignments: Array<{
    id: number;
    positionCode: string;
    positionTitle: string;
    jobLevelName: string;
    rankOrder: number;
    orgUnitName: string;
    unitType: string;
    assignmentType: string;
    decisionNumber: string | null;
    effectiveFrom: string | null;
    effectiveTo: string | null;
    isActive: boolean;
  }>;
  probations: Array<{
    id: number;
    startDate: string | null;
    endDate: string | null;
    daysRemaining: number | null;
    evaluatorName: string | null;
    totalScore: number | null;
    result: string;
    managerComment: string | null;
    hrComment: string | null;
  }>;
  contracts: Array<{
    id: number;
    contractNumber: string;
    contractType: string;
    startDate: string | null;
    endDate: string | null;
    daysRemaining: number | null;
    baseSalary: number | null;
    insuranceSalary: number | null;
    status: string;
    attachmentUrl: string | null;
    signedDate: string | null;
    note: string | null;
  }>;
  events: Array<{
    id: number;
    eventType: string;
    eventDate: string | null;
    title: string;
    description: string | null;
    decisionNumber: string | null;
  }>;
  documents: Array<{
    id: number;
    docType: string;
    title: string;
    fileUrl: string;
    fileName: string | null;
    issuedDate: string | null;
    expiryDate: string | null;
    note: string | null;
  }>;
}

export interface HrDashboardAlerts {
  expiringProbations: Array<{
    id: number;
    employeeCode: string;
    employeeName: string;
    orgUnitName: string | null;
    positionTitle: string | null;
    endDate: string | null;
    daysRemaining: number | null;
  }>;
  expiringContracts: Array<{
    id: number;
    employeeCode: string;
    employeeName: string;
    contractNumber: string;
    contractType: string;
    endDate: string | null;
    daysRemaining: number | null;
  }>;
  counts: {
    expiringProbations: number;
    expiringContracts: number;
    activeCandidates: number;
    interviewCandidates: number;
    offerCandidates: number;
    openRecruitmentRequests: number;
  };
}

export async function uploadHrFile(
  file: File,
): Promise<{ fileUrl: string; fileName: string; size: number }> {
  const formData = new FormData();
  formData.append('file', file);
  const headers: Record<string, string> = {};
  const token = getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_HOST}/api/v1/hr-lifecycle/upload`, {
    method: 'POST',
    credentials: 'include',
    headers,
    body: formData,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.message || `Lỗi upload tệp (${res.status})`);
  }
  return data;
}

export const hrLifecycleApi = {
  getAlerts: () => apiGet<HrDashboardAlerts>('/api/v1/hr-lifecycle/alerts'),
  listP2Competencies: (positionCode?: string) =>
    apiGet<{
      dictionary: Array<{
        id: number;
        code: string;
        groupCode: string;
        name: string;
        definition: string;
        levels: Array<{ level: number; title: string; concept: string; behaviors?: string[] }>;
      }>;
      positionCompetencies: Array<{ competencyCode: string; weight: number; targetLevel: number }>;
    }>(`/api/v1/hr-lifecycle/p2-competencies${positionCode ? `?positionCode=${encodeURIComponent(positionCode)}` : ''}`),
  listOpenings: () => apiGet<RecruitmentOpening[]>('/api/v1/hr-lifecycle/openings'),
  listCandidates: (params?: { recruitmentRequestId?: number; stage?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.recruitmentRequestId) qs.set('recruitmentRequestId', String(params.recruitmentRequestId));
    if (params?.stage) qs.set('stage', params.stage);
    if (params?.search) qs.set('search', params.search);
    const q = qs.toString();
    return apiGet<CandidateRecord[]>(`/api/v1/hr-lifecycle/candidates${q ? `?${q}` : ''}`);
  },
  createCandidate: (body: Record<string, any>) => apiPost('/api/v1/hr-lifecycle/candidates', body),
  updateCandidate: (id: number, body: Record<string, any>) =>
    apiPatch(`/api/v1/hr-lifecycle/candidates/${id}`, body),
  deleteCandidate: (id: number) => apiDelete(`/api/v1/hr-lifecycle/candidates/${id}`),
  passCvAndScheduleInterview: (
    id: number,
    body: {
      interviewDate: string;
      interviewLocation?: string | null;
      interviewerUserId?: number | null;
      jobDescription?: string | null;
      interviewNotes?: string | null;
    },
  ) => apiPatch(`/api/v1/hr-lifecycle/candidates/${id}/pass-cv`, body),
  saveLiveInterviewEvaluation: (
    id: number,
    body: {
      items: Array<{
        code: string;
        name: string;
        groupCode?: string;
        targetLevel?: number;
        assessedLevel: number;
        weight?: number;
        note?: string;
      }>;
      recommendedP2Level?: string | null;
      interviewNotes?: string | null;
      offeredSalary?: number | null;
      nextStage?: CandidateStage;
    },
  ) => apiPatch(`/api/v1/hr-lifecycle/candidates/${id}/interview-evaluation`, body),
  convertCandidateToEmployee: (id: number, body: Record<string, any>) =>
    apiPost(`/api/v1/hr-lifecycle/candidates/${id}/convert-to-employee`, body),

  listProbations: (result?: string) =>
    apiGet<ProbationRecord[]>(`/api/v1/hr-lifecycle/probations${result ? `?result=${result}` : ''}`),
  evaluateProbation: (id: number, body: Record<string, any>) =>
    apiPatch(`/api/v1/hr-lifecycle/probations/${id}/evaluate`, body),

  getEmployee360: (employeeCode: string) =>
    apiGet<Employee360Profile>(`/api/v1/hr-lifecycle/employees/${encodeURIComponent(employeeCode)}/profile-360`),
  createContract: (body: Record<string, any>) => apiPost('/api/v1/hr-lifecycle/contracts', body),
  addDocument: (body: Record<string, any>) => apiPost('/api/v1/hr-lifecycle/documents', body),
  deleteDocument: (id: number) => apiDelete(`/api/v1/hr-lifecycle/documents/${id}`),
};
