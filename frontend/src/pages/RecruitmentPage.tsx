import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Briefcase,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Upload,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { API_HOST } from '../api';
import LiveInterviewModal from '../components/LiveInterviewModal';
import PageHeader from '../components/PageHeader';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { NativeSelect } from '../components/ui/native-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Textarea } from '../components/ui/textarea';
import { useAuth } from '../context/AuthContext';
import useToast from '../hooks/useToast';
import {
  CONTRACT_TYPE_LABELS,
  hrLifecycleApi,
  STAGE_LABELS,
  uploadHrFile,
  type CandidateRecord,
  type CandidateSource,
  type CandidateStage,
  type ContractType,
  type ProbationRecord,
  type ProbationResult,
  type RecruitmentOpening,
} from '../services/hrLifecycleApi';
import {
  orgStructureApi,
  type OrgPositionRecord,
  type OrgUnitNode,
} from '../services/orgStructureApi';

const STAGE_BADGE_CLASS: Record<CandidateStage, string> = {
  NEW: 'bg-slate-100 text-slate-700 border-slate-200',
  SCREENING: 'bg-sky-50 text-sky-800 border-sky-200',
  INTERVIEW: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  OFFER: 'bg-amber-50 text-amber-800 border-amber-300',
  HIRED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  REJECTED: 'bg-red-50 text-red-700 border-red-200',
  TALENT_POOL: 'bg-purple-50 text-purple-800 border-purple-200',
};

const PROBATION_RESULT_LABELS: Record<ProbationResult, string> = {
  IN_PROGRESS: 'Đang thử việc',
  PASS: 'Đạt (Chính thức)',
  EXTEND: 'Gia hạn thử việc',
  FAIL: 'Không đạt',
};

export default function RecruitmentPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canManage = ['admin', 'hr', 'director', 'manager'].includes(String(user?.role || ''));
  const canConvert = ['admin', 'hr', 'director'].includes(String(user?.role || ''));

  const [activeTab, setActiveTab] = useState('candidates');
  const [loading, setLoading] = useState(true);
  const [openings, setOpenings] = useState<RecruitmentOpening[]>([]);
  const [candidates, setCandidates] = useState<CandidateRecord[]>([]);
  const [probations, setProbations] = useState<ProbationRecord[]>([]);
  const [units, setUnits] = useState<OrgUnitNode[]>([]);
  const [positions, setPositions] = useState<OrgPositionRecord[]>([]);

  // Filters
  const [filterOpeningId, setFilterOpeningId] = useState('');
  const [filterStage, setFilterStage] = useState('');
  const [search, setSearch] = useState('');

  // Candidate modal
  const [candDialogOpen, setCandDialogOpen] = useState(false);
  const [uploadingCv, setUploadingCv] = useState(false);
  const [savingCand, setSavingCand] = useState(false);
  const [candForm, setCandForm] = useState({
    id: null as number | null,
    fullName: '',
    recruitmentRequestId: '',
    orgUnitId: '',
    positionId: '',
    appliedPositionTitle: '',
    phone: '',
    email: '',
    gender: 'Nam',
    birthDate: '',
    educationLevel: '',
    major: '',
    experienceYears: '',
    source: 'TOPCV' as CandidateSource,
    stage: 'NEW' as CandidateStage,
    cvFileUrl: '',
    cvFileName: '',
    interviewDate: '',
    interviewScore: '',
    interviewNotes: '',
    expectedSalary: '',
    offeredSalary: '',
  });

  // 1-Click Convert to Employee modal
  const [convertDialogOpen, setConvertDialogOpen] = useState(false);
  const [convertTarget, setConvertTarget] = useState<CandidateRecord | null>(null);
  const [converting, setConverting] = useState(false);
  const [convertForm, setConvertForm] = useState({
    employeeCode: '',
    orgUnitId: '',
    positionId: '',
    onboardDate: new Date().toISOString().slice(0, 10),
    probationDays: '60',
    probationSalary: '',
    officialSalary: '',
    decisionNumber: '',
  });

  // Probation Evaluation modal
  const [probDialogOpen, setProbDialogOpen] = useState(false);
  const [probTarget, setProbTarget] = useState<ProbationRecord | null>(null);
  const [savingProb, setSavingProb] = useState(false);

  // Pass CV -> Schedule Direct Interview modal
  const [passCvDialogOpen, setPassCvDialogOpen] = useState(false);
  const [passCvTarget, setPassCvTarget] = useState<CandidateRecord | null>(null);
  const [savingPassCv, setSavingPassCv] = useState(false);
  const [passCvForm, setPassCvForm] = useState({
    interviewDate: new Date(Date.now() + 86_400_000).toISOString().slice(0, 16),
    interviewLocation: 'Phòng họp Công ty / Nhà máy',
    interviewerUserId: '',
    jobDescription: '',
    interviewNotes: '',
  });

  // Live Paperless Interview + Preliminary P2 Scorecard modal
  const [liveInterviewTarget, setLiveInterviewTarget] = useState<CandidateRecord | null>(null);
  const [probForm, setProbForm] = useState({
    scoreProfessional: '80',
    scoreAttitude: '85',
    scoreTeamwork: '85',
    scorePerformance: '80',
    managerComment: '',
    hrComment: '',
    result: 'PASS' as ProbationResult,
    extendedToDate: '',
    officialContractType: 'FIXED_12M' as ContractType,
    officialSalary: '',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [opRes, candRes, probRes, treeRes, posRes] = await Promise.all([
        hrLifecycleApi.listOpenings(),
        hrLifecycleApi.listCandidates(),
        hrLifecycleApi.listProbations(),
        orgStructureApi.getOrgTree(false),
        orgStructureApi.listPositions(),
      ]);
      setOpenings(opRes);
      setCandidates(candRes);
      setProbations(probRes);
      setUnits(treeRes.flat || []);
      setPositions(posRes);
    } catch (err: any) {
      showToast(err?.message || 'Không thể tải dữ liệu tuyển dụng & thử việc.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const filteredCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((c) => {
      if (filterOpeningId && String(c.recruitmentRequestId || '') !== filterOpeningId) return false;
      if (filterStage && c.stage !== filterStage) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.candidateCode.toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        c.appliedPositionTitle.toLowerCase().includes(q)
      );
    });
  }, [candidates, filterOpeningId, filterStage, search]);

  const openNewCandidate = (opening?: RecruitmentOpening) => {
    setCandForm({
      id: null,
      fullName: '',
      recruitmentRequestId: opening ? String(opening.id) : '',
      orgUnitId: '',
      positionId: '',
      appliedPositionTitle: opening ? opening.position : '',
      phone: '',
      email: '',
      gender: 'Nam',
      birthDate: '',
      educationLevel: '',
      major: '',
      experienceYears: '',
      source: 'TOPCV',
      stage: 'NEW',
      cvFileUrl: '',
      cvFileName: '',
      interviewDate: '',
      interviewScore: '',
      interviewNotes: '',
      expectedSalary: '',
      offeredSalary: opening?.probationSalary ? String(opening.probationSalary) : '',
    });
    setCandDialogOpen(true);
  };

  const openEditCandidate = (c: CandidateRecord) => {
    setCandForm({
      id: c.id,
      fullName: c.fullName,
      recruitmentRequestId: c.recruitmentRequestId != null ? String(c.recruitmentRequestId) : '',
      orgUnitId: c.orgUnitId != null ? String(c.orgUnitId) : '',
      positionId: c.positionId != null ? String(c.positionId) : '',
      appliedPositionTitle: c.appliedPositionTitle || '',
      phone: c.phone || '',
      email: c.email || '',
      gender: c.gender || 'Nam',
      birthDate: c.birthDate || '',
      educationLevel: c.educationLevel || '',
      major: c.major || '',
      experienceYears: c.experienceYears != null ? String(c.experienceYears) : '',
      source: c.source,
      stage: c.stage,
      cvFileUrl: c.cvFileUrl || '',
      cvFileName: c.cvFileName || '',
      interviewDate: c.interviewDate ? c.interviewDate.slice(0, 16) : '',
      interviewScore: c.interviewScore != null ? String(c.interviewScore) : '',
      interviewNotes: c.interviewNotes || '',
      expectedSalary: c.expectedSalary != null ? String(c.expectedSalary) : '',
      offeredSalary: c.offeredSalary != null ? String(c.offeredSalary) : '',
    });
    setCandDialogOpen(true);
  };

  const handleCvUpload = async (file?: File) => {
    if (!file) return;
    setUploadingCv(true);
    try {
      const res = await uploadHrFile(file);
      setCandForm((prev) => ({ ...prev, cvFileUrl: res.fileUrl, cvFileName: res.fileName }));
      showToast(`Đã tải lên CV "${res.fileName}".`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Lỗi tải lên tệp CV.', 'error');
    } finally {
      setUploadingCv(false);
    }
  };

  const handleSaveCandidate = async () => {
    if (!candForm.fullName.trim()) {
      showToast('Vui lòng nhập họ tên ứng viên.', 'error');
      return;
    }
    setSavingCand(true);
    try {
      const payload = {
        fullName: candForm.fullName.trim(),
        recruitmentRequestId: candForm.recruitmentRequestId ? Number(candForm.recruitmentRequestId) : null,
        orgUnitId: candForm.orgUnitId ? Number(candForm.orgUnitId) : null,
        positionId: candForm.positionId ? Number(candForm.positionId) : null,
        appliedPositionTitle: candForm.appliedPositionTitle.trim() || null,
        phone: candForm.phone.trim() || null,
        email: candForm.email.trim() || null,
        gender: candForm.gender || null,
        birthDate: candForm.birthDate || null,
        educationLevel: candForm.educationLevel.trim() || null,
        major: candForm.major.trim() || null,
        experienceYears: candForm.experienceYears ? Number(candForm.experienceYears) : null,
        source: candForm.source,
        stage: candForm.stage,
        cvFileUrl: candForm.cvFileUrl || null,
        cvFileName: candForm.cvFileName || null,
        interviewDate: candForm.interviewDate ? candForm.interviewDate.replace('T', ' ') + ':00' : null,
        interviewScore: candForm.interviewScore ? Number(candForm.interviewScore) : null,
        interviewNotes: candForm.interviewNotes.trim() || null,
        expectedSalary: candForm.expectedSalary ? Number(candForm.expectedSalary) : null,
        offeredSalary: candForm.offeredSalary ? Number(candForm.offeredSalary) : null,
      };
      if (candForm.id) {
        await hrLifecycleApi.updateCandidate(candForm.id, payload);
        showToast('Đã cập nhật hồ sơ ứng viên.', 'success');
      } else {
        await hrLifecycleApi.createCandidate(payload);
        showToast('Đã thêm CV ứng viên mới.', 'success');
      }
      setCandDialogOpen(false);
      await loadAll();
    } catch (err: any) {
      showToast(err?.message || 'Không thể lưu ứng viên.', 'error');
    } finally {
      setSavingCand(false);
    }
  };

  const openConvertDialog = (c: CandidateRecord) => {
    setConvertTarget(c);
    setConvertForm({
      employeeCode: '',
      orgUnitId: c.orgUnitId != null ? String(c.orgUnitId) : '',
      positionId: c.positionId != null ? String(c.positionId) : '',
      onboardDate: c.onboardDate || new Date().toISOString().slice(0, 10),
      probationDays: '60',
      probationSalary: c.offeredSalary != null ? String(c.offeredSalary) : '',
      officialSalary: c.offeredSalary != null ? String(c.offeredSalary) : '',
      decisionNumber: '',
    });
    setConvertDialogOpen(true);
  };

  const handleConvertToEmployee = async () => {
    if (!convertTarget) return;
    setConverting(true);
    try {
      const res = await hrLifecycleApi.convertCandidateToEmployee(convertTarget.id, {
        employeeCode: convertForm.employeeCode.trim() || undefined,
        orgUnitId: convertForm.orgUnitId ? Number(convertForm.orgUnitId) : null,
        positionId: convertForm.positionId ? Number(convertForm.positionId) : null,
        onboardDate: convertForm.onboardDate,
        probationDays: Number(convertForm.probationDays || 60),
        probationSalary: convertForm.probationSalary ? Number(convertForm.probationSalary) : null,
        officialSalary: convertForm.officialSalary ? Number(convertForm.officialSalary) : null,
        decisionNumber: convertForm.decisionNumber.trim() || null,
      });
      showToast(
        `Đã tiếp nhận ${convertTarget.fullName} → Mã NV ${res.employeeCode} (HĐ thử việc ${res.contractNumber})!`,
        'success',
      );
      setConvertDialogOpen(false);
      setActiveTab('probations');
      await loadAll();
    } catch (err: any) {
      showToast(err?.message || 'Không thể chuyển CV thành hồ sơ nhân sự.', 'error');
    } finally {
      setConverting(false);
    }
  };

  const openEvaluateProbation = (p: ProbationRecord) => {
    setProbTarget(p);
    setProbForm({
      scoreProfessional: p.scoreProfessional != null ? String(p.scoreProfessional) : '80',
      scoreAttitude: p.scoreAttitude != null ? String(p.scoreAttitude) : '85',
      scoreTeamwork: p.scoreTeamwork != null ? String(p.scoreTeamwork) : '85',
      scorePerformance: p.scorePerformance != null ? String(p.scorePerformance) : '80',
      managerComment: p.managerComment || '',
      hrComment: p.hrComment || '',
      result: p.result === 'IN_PROGRESS' ? 'PASS' : p.result,
      extendedToDate: p.extendedToDate || '',
      officialContractType: 'FIXED_12M',
      officialSalary: p.proposedOfficialSalary != null ? String(p.proposedOfficialSalary) : '',
    });
    setProbDialogOpen(true);
  };

  const handleEvaluateProbation = async () => {
    if (!probTarget) return;
    setSavingProb(true);
    try {
      await hrLifecycleApi.evaluateProbation(probTarget.id, {
        scoreProfessional: probForm.scoreProfessional ? Number(probForm.scoreProfessional) : null,
        scoreAttitude: probForm.scoreAttitude ? Number(probForm.scoreAttitude) : null,
        scoreTeamwork: probForm.scoreTeamwork ? Number(probForm.scoreTeamwork) : null,
        scorePerformance: probForm.scorePerformance ? Number(probForm.scorePerformance) : null,
        managerComment: probForm.managerComment.trim() || null,
        hrComment: probForm.hrComment.trim() || null,
        result: probForm.result,
        extendedToDate: probForm.result === 'EXTEND' ? probForm.extendedToDate || null : null,
        officialContractType: probForm.officialContractType,
        officialSalary: probForm.officialSalary ? Number(probForm.officialSalary) : null,
      });
      showToast(
        probForm.result === 'PASS'
          ? `Đã chuyển ${probTarget.employeeName} sang Nhân sự Chính thức & ký HĐ lao động!`
          : 'Đã lưu kết quả đánh giá thử việc.',
        'success',
      );
      setProbDialogOpen(false);
      await loadAll();
    } catch (err: any) {
      showToast(err?.message || 'Không thể lưu đánh giá thử việc.', 'error');
    } finally {
      setSavingProb(false);
    }
  };

  const openPassCvDialog = (c: CandidateRecord) => {
    setPassCvTarget(c);
    setPassCvForm({
      interviewDate: c.interviewDate
        ? c.interviewDate.slice(0, 16)
        : new Date(Date.now() + 86_400_000).toISOString().slice(0, 16),
      interviewLocation: c.interviewLocation || 'Phòng họp Công ty / Nhà máy',
      interviewerUserId: c.interviewerUserId != null ? String(c.interviewerUserId) : '',
      jobDescription: c.jobDescription || '',
      interviewNotes: c.interviewNotes || '',
    });
    setPassCvDialogOpen(true);
  };

  const handlePassCvSchedule = async () => {
    if (!passCvTarget || !passCvForm.interviewDate) {
      showToast('Vui lòng chọn ngày giờ hẹn phỏng vấn trực tiếp.', 'error');
      return;
    }
    setSavingPassCv(true);
    try {
      await hrLifecycleApi.passCvAndScheduleInterview(passCvTarget.id, {
        interviewDate: passCvForm.interviewDate.replace('T', ' ') + ':00',
        interviewLocation: passCvForm.interviewLocation.trim() || null,
        interviewerUserId: passCvForm.interviewerUserId ? Number(passCvForm.interviewerUserId) : null,
        jobDescription: passCvForm.jobDescription.trim() || null,
        interviewNotes: passCvForm.interviewNotes.trim() || null,
      });
      showToast(`Đã Pass CV & hẹn phỏng vấn trực tiếp cho ${passCvTarget.fullName}!`, 'success');
      setPassCvDialogOpen(false);
      setActiveTab('interviews');
      await loadAll();
    } catch (err: any) {
      showToast(err?.message || 'Không thể hẹn phỏng vấn.', 'error');
    } finally {
      setSavingPassCv(false);
    }
  };

  // Unique active managers/position holders for Interviewer selector
  const interviewerOptions = useMemo(() => {
    const map = new Map<number, { userId: number; name: string; title: string }>();
    for (const p of positions) {
      for (const a of p.assignees) {
        if (a.userId != null && !map.has(a.userId)) {
          map.set(a.userId, { userId: a.userId, name: a.employeeName, title: p.title });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }, [positions]);

  const interviewCandidates = useMemo(
    () => candidates.filter((c) => c.stage === 'INTERVIEW' || c.stage === 'OFFER'),
    [candidates],
  );

  const inProgressProbations = probations.filter((p) => p.result === 'IN_PROGRESS').length;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Tuyển dụng (ATS), Kho CV & Kết quả Thử việc"
        subtitle="Đồng bộ trực tiếp Đề nghị tuyển dụng từ DK Request → Nộp & đánh giá CV → 1-Click Pass phỏng vấn thành Hồ sơ Nhân sự & Thử việc."
        actions={
          <div className="flex items-center gap-2">
            {canManage && (
              <Button size="sm" onClick={() => openNewCandidate()}>
                <Plus className="size-4 mr-1" />
                Thêm CV ứng viên
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => void loadAll()} disabled={loading}>
              <RefreshCw className={`size-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </Button>
          </div>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Đề nghị tuyển dụng (Request)</div>
            <div className="mt-1 text-2xl font-bold">{openings.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Tổng hồ sơ CV</div>
            <div className="mt-1 text-2xl font-bold text-indigo-700">{candidates.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Đã Pass PV & Tiếp nhận</div>
            <div className="mt-1 text-2xl font-bold text-emerald-700">
              {candidates.filter((c) => c.stage === 'HIRED').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Nhân sự đang thử việc</div>
            <div className="mt-1 text-2xl font-bold text-amber-700">{inProgressProbations}</div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="flex h-auto flex-wrap justify-start gap-1 border border-border bg-card p-1">
          <TabsTrigger value="openings" className="gap-1.5">
            <Briefcase className="size-4" />
            Đề nghị tuyển dụng từ Request ({openings.length})
          </TabsTrigger>
          <TabsTrigger value="candidates" className="gap-1.5">
            <FileText className="size-4" />
            Quản lý CV Ứng viên ({candidates.length})
          </TabsTrigger>
          <TabsTrigger value="interviews" className="gap-1.5">
            <Award className="size-4" />
            Phỏng vấn trực tiếp & Chấm P2 ({interviewCandidates.length})
          </TabsTrigger>
          <TabsTrigger value="probations" className="gap-1.5">
            <ClipboardCheck className="size-4" />
            Quản lý Kết quả Thử việc ({probations.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: Recruitment Openings from DK Request */}
        <TabsContent value="openings">
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vị trí yêu cầu tuyển</TableHead>
                  <TableHead>Phòng / Người đề nghị</TableHead>
                  <TableHead>Chỉ tiêu / Tiến độ</TableHead>
                  <TableHead>Mức lương (TV / CT)</TableHead>
                  <TableHead>Trạng thái Request</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {openings.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                      Chưa có Đề nghị tuyển dụng nào từ hệ thống DK Request. Bạn vẫn có thể thêm CV trực tiếp ở tab Quản lý CV Ứng viên.
                    </TableCell>
                  </TableRow>
                ) : (
                  openings.map((op) => (
                    <TableRow key={op.id}>
                      <TableCell>
                        <div className="font-semibold text-foreground">{op.position}</div>
                        <div className="text-xs text-muted-foreground">
                          Phiếu Request #{op.requestId}
                          {op.educationLevel ? ` • ${op.educationLevel}` : ''}
                          {op.experience ? ` • KN: ${op.experience}` : ''}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm font-medium">{op.requesterDepartment || '—'}</div>
                        <div className="text-xs text-muted-foreground">{op.requesterName}</div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm font-semibold">
                          Đã tuyển {op.hiredCount}/{op.quantity}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {op.totalCandidates} CV • {op.interviewCount} đang PV/Offer
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">
                        <div>TV: {op.probationSalary ? `${op.probationSalary.toLocaleString('vi-VN')}đ` : '—'}</div>
                        <div>CT: {op.officialSalary ? `${op.officialSalary.toLocaleString('vi-VN')}đ` : '—'}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={op.requestStatus === 'approved' ? 'default' : 'secondary'}>
                          {op.requestStatus === 'approved'
                            ? 'Đã duyệt'
                            : op.requestStatus === 'rejected'
                              ? 'Từ chối'
                              : op.requestStatus === 'canceled'
                                ? 'Đã hủy'
                                : 'Đang duyệt'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setFilterOpeningId(String(op.id));
                              setActiveTab('candidates');
                            }}
                          >
                            Xem CV ({op.totalCandidates})
                          </Button>
                          {canManage && (
                            <Button size="sm" onClick={() => openNewCandidate(op)}>
                              <Upload className="size-3.5 mr-1" />
                              Nộp CV
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* TAB 2: Candidates & CV ATS */}
        <TabsContent value="candidates" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên, SĐT, email, vị trí..."
                className="pl-9"
              />
            </div>
            <NativeSelect
              className="w-56"
              value={filterOpeningId}
              onChange={(e) => setFilterOpeningId(e.target.value)}
            >
              <option value="">— Tất cả Đề nghị tuyển dụng —</option>
              {openings.map((op) => (
                <option key={op.id} value={op.id}>
                  #{op.requestId} — {op.position}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              className="w-48"
              value={filterStage}
              onChange={(e) => setFilterStage(e.target.value)}
            >
              <option value="">— Mọi vòng tuyển dụng —</option>
              {(Object.keys(STAGE_LABELS) as CandidateStage[]).map((st) => (
                <option key={st} value={st}>
                  {STAGE_LABELS[st]}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ứng viên</TableHead>
                  <TableHead>Vị trí / Đề nghị tuyển</TableHead>
                  <TableHead>Hồ sơ CV</TableHead>
                  <TableHead>Phỏng vấn</TableHead>
                  <TableHead>Vòng hiện tại</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCandidates.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                      Chưa có CV ứng viên nào. Bấm <strong>"Thêm CV ứng viên"</strong> để bắt đầu.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredCandidates.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <div className="font-semibold text-foreground">{c.fullName}</div>
                        <div className="text-xs text-muted-foreground">
                          <code>{c.candidateCode}</code>
                          {c.phone ? ` • ${c.phone}` : ''}
                          {c.email ? ` • ${c.email}` : ''}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm font-medium">{c.appliedPositionTitle || '—'}</div>
                        <div className="text-xs text-muted-foreground">
                          {c.orgUnitName || 'Chưa gắn phòng'}
                          {c.parentRequestId ? ` • Request #${c.parentRequestId}` : ''}
                        </div>
                      </TableCell>
                      <TableCell>
                        {c.cvFileUrl ? (
                          <a
                            href={`${API_HOST}${c.cvFileUrl}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                          >
                            <ExternalLink className="size-3.5" />
                            {c.cvFileName || 'Xem tệp CV'}
                          </a>
                        ) : (
                          <span className="text-xs text-muted-foreground italic">Chưa tải CV</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        {c.interviewScore != null ? (
                          <Badge variant="outline">Điểm PV: {c.interviewScore}/100</Badge>
                        ) : (
                          <span className="text-muted-foreground">Chưa chấm</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={STAGE_BADGE_CLASS[c.stage]}>
                          {STAGE_LABELS[c.stage]}
                        </Badge>
                        {c.convertedEmployeeCode && (
                          <div className="mt-1 text-[11px] font-medium text-emerald-700">
                            → NV: {c.convertedEmployeeCode}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                          {canManage && (
                            <Button size="sm" variant="outline" onClick={() => openEditCandidate(c)}>
                              Sửa
                            </Button>
                          )}
                          {canManage && (c.stage === 'NEW' || c.stage === 'SCREENING') && (
                            <Button
                              size="sm"
                              className="bg-indigo-600 text-white hover:bg-indigo-700"
                              onClick={() => openPassCvDialog(c)}
                            >
                              <Calendar className="size-3.5 mr-1" />
                              Pass CV & Hẹn PV
                            </Button>
                          )}
                          {canManage && (c.stage === 'INTERVIEW' || c.stage === 'OFFER') && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-primary/40 text-primary hover:bg-primary/10"
                              onClick={() => setLiveInterviewTarget(c)}
                            >
                              <Award className="size-3.5 mr-1" />
                              Chấm P2 PV
                            </Button>
                          )}
                          {canConvert && !c.convertedEmployeeCode && c.stage !== 'REJECTED' && (
                            <Button
                              size="sm"
                              className="bg-emerald-600 text-white hover:bg-emerald-700"
                              onClick={() => openConvertDialog(c)}
                            >
                              <UserPlus className="size-3.5 mr-1" />
                              Pass PV → Hồ sơ
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* TAB 2.5: Direct Interview & Preliminary P2 Scorecard */}
        <TabsContent value="interviews">
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ứng viên & CV</TableHead>
                  <TableHead>Vị trí & Mô tả công việc (JD)</TableHead>
                  <TableHead>Lịch hẹn & Người phỏng vấn</TableHead>
                  <TableHead>Kết quả P2 sơ bộ</TableHead>
                  <TableHead className="text-right">Phỏng vấn trực tiếp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {interviewCandidates.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                      Chưa có ứng viên nào được hẹn phỏng vấn trực tiếp. Hãy bấm <strong>"Pass CV & Hẹn PV"</strong> ở tab Quản lý CV Ứng viên.
                    </TableCell>
                  </TableRow>
                ) : (
                  interviewCandidates.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <div className="font-semibold text-foreground">{c.fullName}</div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                          <code>{c.candidateCode}</code>
                          {c.cvFileUrl && (
                            <a
                              href={`${API_HOST}${c.cvFileUrl}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-primary hover:underline"
                            >
                              <ExternalLink className="size-3" /> CV
                            </a>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <div className="text-sm font-medium">{c.appliedPositionTitle || '—'}</div>
                        <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                          {c.jobDescription || 'Chưa có mô tả công việc chi tiết'}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs space-y-0.5">
                        <div className="flex items-center gap-1 font-medium text-foreground">
                          <Calendar className="size-3.5 text-primary" />
                          {c.interviewDate ? c.interviewDate.slice(0, 16).replace('T', ' ') : 'Chưa đặt giờ'}
                        </div>
                        {c.interviewLocation && (
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <MapPin className="size-3" /> {c.interviewLocation}
                          </div>
                        )}
                        {c.interviewerName && (
                          <div className="text-muted-foreground">Người PV: {c.interviewerName}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        {c.p2PreliminaryScores ? (
                          <div className="space-y-1">
                            <Badge className="bg-primary/10 text-primary hover:bg-primary/10">
                              P2 TB: {c.p2PreliminaryScores.averageLevel}/5.0 ({c.p2PreliminaryScores.totalScore}/100)
                            </Badge>
                            {c.p2PreliminaryScores.recommendedP2Level && (
                              <div className="text-xs text-muted-foreground">
                                Đề xuất: {c.p2PreliminaryScores.recommendedP2Level}
                              </div>
                            )}
                          </div>
                        ) : (
                          <Badge variant="outline" className="text-amber-700 border-amber-300 bg-amber-50">
                            Chưa chấm P2
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            onClick={() => setLiveInterviewTarget(c)}
                          >
                            <Award className="size-3.5 mr-1" />
                            Mở phòng PV & Chấm P2
                          </Button>
                          {canConvert && c.stage === 'OFFER' && !c.convertedEmployeeCode && (
                            <Button
                              size="sm"
                              className="bg-emerald-600 text-white hover:bg-emerald-700"
                              onClick={() => openConvertDialog(c)}
                            >
                              <UserPlus className="size-3.5 mr-1" />
                              Tiếp nhận
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* TAB 3: Probation Evaluations */}
        <TabsContent value="probations">
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nhân sự thử việc</TableHead>
                  <TableHead>Đơn vị / Vị trí</TableHead>
                  <TableHead>Thời gian thử việc</TableHead>
                  <TableHead>Quản lý đánh giá</TableHead>
                  <TableHead>Điểm / Kết quả</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {probations.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                      Chưa có nhân sự nào trong danh sách đánh giá thử việc. Khi ứng viên Pass phỏng vấn, hồ sơ thử việc sẽ tự động xuất hiện tại đây.
                    </TableCell>
                  </TableRow>
                ) : (
                  probations.map((p) => {
                    const isUrgent =
                      p.result === 'IN_PROGRESS' && p.daysRemaining != null && p.daysRemaining <= 15;
                    return (
                      <TableRow key={p.id}>
                        <TableCell>
                          <div className="font-semibold text-foreground">{p.employeeName}</div>
                          <div className="text-xs text-muted-foreground">
                            <code>{p.employeeCode}</code>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm font-medium">{p.positionTitle || '—'}</div>
                          <div className="text-xs text-muted-foreground">{p.orgUnitName || '—'}</div>
                        </TableCell>
                        <TableCell className="text-xs">
                          <div>
                            {p.startDate} → <strong>{p.endDate}</strong>
                          </div>
                          {p.result === 'IN_PROGRESS' && p.daysRemaining != null && (
                            <Badge
                              variant="outline"
                              className={
                                p.daysRemaining < 0
                                  ? 'mt-1 bg-red-50 text-red-700 border-red-200'
                                  : isUrgent
                                    ? 'mt-1 bg-amber-50 text-amber-800 border-amber-300'
                                    : 'mt-1 bg-sky-50 text-sky-800 border-sky-200'
                              }
                            >
                              {p.daysRemaining < 0
                                ? `Quá hạn ${Math.abs(p.daysRemaining)} ngày`
                                : `Còn ${p.daysRemaining} ngày`}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">{p.evaluatorName || 'Chưa gán QL'}</TableCell>
                        <TableCell>
                          <Badge
                            variant={p.result === 'PASS' ? 'default' : 'outline'}
                            className={
                              p.result === 'PASS'
                                ? 'bg-emerald-600 text-white'
                                : p.result === 'FAIL'
                                  ? 'bg-red-50 text-red-700 border-red-200'
                                  : ''
                            }
                          >
                            {PROBATION_RESULT_LABELS[p.result]}
                            {p.totalScore != null ? ` (${p.totalScore}/100)` : ''}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {canManage && p.result !== 'PASS' && p.result !== 'FAIL' && (
                            <Button size="sm" onClick={() => openEvaluateProbation(p)}>
                              <CheckCircle2 className="size-3.5 mr-1" />
                              Đánh giá & Chốt
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      {/* Dialog: Create / Edit Candidate + CV Upload */}
      <Dialog open={candDialogOpen} onOpenChange={setCandDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{candForm.id ? 'Cập nhật hồ sơ ứng viên & Phỏng vấn' : 'Thêm CV Ứng viên mới'}</DialogTitle>
            <DialogDescription>
              Tải lên tệp CV (PDF, DOCX, ảnh) và gắn trực tiếp vào Đề nghị tuyển dụng / Vị trí định biên.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 py-2">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Họ và tên ứng viên *</Label>
                <Input
                  value={candForm.fullName}
                  onChange={(e) => setCandForm({ ...candForm, fullName: e.target.value })}
                  placeholder="VD: Nguyễn Minh Anh"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Vị trí ứng tuyển</Label>
                <Input
                  value={candForm.appliedPositionTitle}
                  onChange={(e) => setCandForm({ ...candForm, appliedPositionTitle: e.target.value })}
                  placeholder="VD: Chuyên viên CNTT, NV Cơ khí..."
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Gắn Đề nghị tuyển dụng</Label>
                <NativeSelect
                  value={candForm.recruitmentRequestId}
                  onChange={(e) => {
                    const id = e.target.value;
                    const op = openings.find((o) => String(o.id) === id);
                    setCandForm((prev) => ({
                      ...prev,
                      recruitmentRequestId: id,
                      appliedPositionTitle: prev.appliedPositionTitle || op?.position || '',
                    }));
                  }}
                >
                  <option value="">— Tuyển dụng trực tiếp —</option>
                  {openings.map((op) => (
                    <option key={op.id} value={op.id}>
                      #{op.requestId} — {op.position}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Đơn vị / Phòng ban</Label>
                <NativeSelect
                  value={candForm.orgUnitId}
                  onChange={(e) => setCandForm({ ...candForm, orgUnitId: e.target.value })}
                >
                  <option value="">— Chọn đơn vị —</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {'— '.repeat(u.treeLevel)}
                      {u.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Vị trí định biên (Sơ đồ)</Label>
                <NativeSelect
                  value={candForm.positionId}
                  onChange={(e) => setCandForm({ ...candForm, positionId: e.target.value })}
                >
                  <option value="">— Chọn vị trí —</option>
                  {positions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.orgUnitName})
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Số điện thoại</Label>
                <Input
                  value={candForm.phone}
                  onChange={(e) => setCandForm({ ...candForm, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={candForm.email}
                  onChange={(e) => setCandForm({ ...candForm, email: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Vòng tuyển dụng</Label>
                <NativeSelect
                  value={candForm.stage}
                  onChange={(e) => setCandForm({ ...candForm, stage: e.target.value as CandidateStage })}
                >
                  {(Object.keys(STAGE_LABELS) as CandidateStage[]).map((st) => (
                    <option key={st} value={st}>
                      {STAGE_LABELS[st]}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            {/* CV File Upload */}
            <div className="rounded-lg border border-dashed border-border bg-muted/40 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Label className="text-sm font-medium">Tệp CV đính kèm (PDF, DOC, DOCX, Ảnh ≤ 10MB)</Label>
                  {candForm.cvFileName && (
                    <div className="mt-0.5 text-xs text-emerald-700 font-medium">
                      ✓ Đã đính kèm: {candForm.cvFileName}
                    </div>
                  )}
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted">
                  <Upload className="size-3.5" />
                  {uploadingCv ? 'Đang tải lên...' : 'Chọn tệp CV'}
                  <input
                    type="file"
                    className="hidden"
                    accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
                    onChange={(e) => void handleCvUpload(e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Điểm phỏng vấn (0–100)</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={candForm.interviewScore}
                  onChange={(e) => setCandForm({ ...candForm, interviewScore: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Lương mong muốn (VNĐ)</Label>
                <Input
                  type="number"
                  value={candForm.expectedSalary}
                  onChange={(e) => setCandForm({ ...candForm, expectedSalary: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Lương đề nghị (Offer)</Label>
                <Input
                  type="number"
                  value={candForm.offeredSalary}
                  onChange={(e) => setCandForm({ ...candForm, offeredSalary: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Nhận xét phỏng vấn</Label>
              <Textarea
                rows={2}
                value={candForm.interviewNotes}
                onChange={(e) => setCandForm({ ...candForm, interviewNotes: e.target.value })}
                placeholder="Đánh giá chuyên môn, thái độ, mức độ phù hợp..."
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCandDialogOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleSaveCandidate} disabled={savingCand || uploadingCv}>
              {savingCand ? 'Đang lưu...' : 'Lưu hồ sơ ứng viên'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: 1-Click Pass PV -> Convert to Employee */}
      <Dialog open={convertDialogOpen} onOpenChange={setConvertDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-700">
              <UserCheck className="size-5" />
              Tiếp nhận từ CV → Tạo Hồ sơ Nhân sự Thử việc
            </DialogTitle>
            <DialogDescription>
              Hệ thống sẽ tự động tạo nhân sự mới từ CV của <strong>{convertTarget?.fullName}</strong>, gắn vị trí, tạo Hợp đồng thử việc, lưu CV gốc vào Kho giấy tờ và mở phiếu Đánh giá thử việc.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Mã nhân viên (để trống để tự sinh)</Label>
                <Input
                  value={convertForm.employeeCode}
                  onChange={(e) => setConvertForm({ ...convertForm, employeeCode: e.target.value.toUpperCase() })}
                  placeholder="VD: NV0520"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Ngày nhận việc *</Label>
                <Input
                  type="date"
                  value={convertForm.onboardDate}
                  onChange={(e) => setConvertForm({ ...convertForm, onboardDate: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Đơn vị tiếp nhận</Label>
                <NativeSelect
                  value={convertForm.orgUnitId}
                  onChange={(e) => setConvertForm({ ...convertForm, orgUnitId: e.target.value })}
                >
                  <option value="">— Chọn đơn vị —</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {'— '.repeat(u.treeLevel)}
                      {u.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Vị trí đảm nhiệm</Label>
                <NativeSelect
                  value={convertForm.positionId}
                  onChange={(e) => setConvertForm({ ...convertForm, positionId: e.target.value })}
                >
                  <option value="">— Chọn vị trí —</option>
                  {positions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.orgUnitName})
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Thử việc (ngày)</Label>
                <Input
                  type="number"
                  min={7}
                  max={180}
                  value={convertForm.probationDays}
                  onChange={(e) => setConvertForm({ ...convertForm, probationDays: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Lương thử việc</Label>
                <Input
                  type="number"
                  value={convertForm.probationSalary}
                  onChange={(e) => setConvertForm({ ...convertForm, probationSalary: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Lương chính thức</Label>
                <Input
                  type="number"
                  value={convertForm.officialSalary}
                  onChange={(e) => setConvertForm({ ...convertForm, officialSalary: e.target.value })}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setConvertDialogOpen(false)}>
              Hủy
            </Button>
            <Button
              className="bg-emerald-600 text-white hover:bg-emerald-700"
              onClick={handleConvertToEmployee}
              disabled={converting}
            >
              {converting ? 'Đang tạo hồ sơ...' : 'Xác nhận tiếp nhận'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Evaluate Probation */}
      <Dialog open={probDialogOpen} onOpenChange={setProbDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Đánh giá Kết quả Thử việc</DialogTitle>
            <DialogDescription>
              Nhân sự: <strong>{probTarget?.employeeName}</strong> ({probTarget?.employeeCode}) • Hạn thử việc:{' '}
              <strong>{probTarget?.endDate}</strong>
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 py-2">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="space-y-1">
                <Label className="text-xs">Chuyên môn</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={probForm.scoreProfessional}
                  onChange={(e) => setProbForm({ ...probForm, scoreProfessional: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Thái độ</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={probForm.scoreAttitude}
                  onChange={(e) => setProbForm({ ...probForm, scoreAttitude: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Phối hợp</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={probForm.scoreTeamwork}
                  onChange={(e) => setProbForm({ ...probForm, scoreTeamwork: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Hiệu suất</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={probForm.scorePerformance}
                  onChange={(e) => setProbForm({ ...probForm, scorePerformance: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Quyết định thử việc *</Label>
              <NativeSelect
                value={probForm.result}
                onChange={(e) => setProbForm({ ...probForm, result: e.target.value as ProbationResult })}
              >
                <option value="PASS">✓ Đạt thử việc → Chuyển Chính thức & Ký HĐ lao động</option>
                <option value="EXTEND">⏱ Gia hạn thời gian thử việc</option>
                <option value="FAIL">✕ Không đạt thử việc</option>
                <option value="IN_PROGRESS">Lưu nháp (Chưa chốt)</option>
              </NativeSelect>
            </div>

            {probForm.result === 'PASS' && (
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                <div className="space-y-1.5">
                  <Label>Loại HĐ chính thức</Label>
                  <NativeSelect
                    value={probForm.officialContractType}
                    onChange={(e) =>
                      setProbForm({ ...probForm, officialContractType: e.target.value as ContractType })
                    }
                  >
                    <option value="FIXED_12M">{CONTRACT_TYPE_LABELS.FIXED_12M}</option>
                    <option value="FIXED_36M">{CONTRACT_TYPE_LABELS.FIXED_36M}</option>
                    <option value="INDEFINITE">{CONTRACT_TYPE_LABELS.INDEFINITE}</option>
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label>Lương chính thức (VNĐ)</Label>
                  <Input
                    type="number"
                    value={probForm.officialSalary}
                    onChange={(e) => setProbForm({ ...probForm, officialSalary: e.target.value })}
                  />
                </div>
              </div>
            )}

            {probForm.result === 'EXTEND' && (
              <div className="space-y-1.5">
                <Label>Gia hạn đến ngày *</Label>
                <Input
                  type="date"
                  value={probForm.extendedToDate}
                  onChange={(e) => setProbForm({ ...probForm, extendedToDate: e.target.value })}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Nhận xét Quản lý trực tiếp</Label>
              <Textarea
                rows={2}
                value={probForm.managerComment}
                onChange={(e) => setProbForm({ ...probForm, managerComment: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Nhận xét Phòng Tổ chức / HR</Label>
              <Textarea
                rows={2}
                value={probForm.hrComment}
                onChange={(e) => setProbForm({ ...probForm, hrComment: e.target.value })}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setProbDialogOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleEvaluateProbation} disabled={savingProb}>
              {savingProb ? 'Đang lưu...' : 'Lưu kết quả đánh giá'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Dialog: Pass CV -> Schedule Direct Interview */}
      <Dialog open={passCvDialogOpen} onOpenChange={setPassCvDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-indigo-700">
              <Calendar className="size-5" />
              Pass CV & Hẹn Phỏng vấn Trực tiếp
            </DialogTitle>
            <DialogDescription>
              Ứng viên: <strong>{passCvTarget?.fullName}</strong> — Vị trí:{' '}
              <strong>{passCvTarget?.appliedPositionTitle || '—'}</strong>
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Ngày giờ phỏng vấn *</Label>
                <Input
                  type="datetime-local"
                  value={passCvForm.interviewDate}
                  onChange={(e) => setPassCvForm({ ...passCvForm, interviewDate: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Quản lý phỏng vấn trực tiếp</Label>
                <NativeSelect
                  value={passCvForm.interviewerUserId}
                  onChange={(e) => setPassCvForm({ ...passCvForm, interviewerUserId: e.target.value })}
                >
                  <option value="">— Chọn người phỏng vấn —</option>
                  {interviewerOptions.map((u) => (
                    <option key={u.userId} value={u.userId}>
                      {u.name} ({u.title})
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Địa điểm / Phòng họp / Link Google Meet</Label>
              <Input
                value={passCvForm.interviewLocation}
                onChange={(e) => setPassCvForm({ ...passCvForm, interviewLocation: e.target.value })}
                placeholder="VD: Phòng họp tầng 2 Nhà máy / Link Meet..."
              />
            </div>

            <div className="space-y-1.5">
              <Label>Mô tả công việc (JD) hiển thị cho Quản lý lúc phỏng vấn</Label>
              <Textarea
                rows={4}
                value={passCvForm.jobDescription}
                onChange={(e) => setPassCvForm({ ...passCvForm, jobDescription: e.target.value })}
                placeholder="Tự động lấy từ Đề nghị tuyển dụng (nếu có). Bạn có thể dán/bổ sung JD tại đây để Quản lý đọc trực tiếp trên app không cần in giấy..."
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPassCvDialogOpen(false)}>
              Hủy
            </Button>
            <Button
              className="bg-indigo-600 text-white hover:bg-indigo-700"
              onClick={handlePassCvSchedule}
              disabled={savingPassCv}
            >
              {savingPassCv ? 'Đang hẹn lịch...' : 'Xác nhận Pass CV & Hẹn PV'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Paperless Live Interview + Preliminary P2 Competency Scorecard */}
      <LiveInterviewModal
        candidate={liveInterviewTarget}
        open={Boolean(liveInterviewTarget)}
        onOpenChange={(open) => {
          if (!open) setLiveInterviewTarget(null);
        }}
        onSaved={loadAll}
      />
    </div>
  );
}
