import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  Edit3,
  FileText,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { Textarea } from '../../components/ui/textarea';
import { apiGet } from '../../api';
import {
  JobProfileRecord,
  OrgJobLevel,
  OrgUnitNode,
  SalaryGradeRecord,
  UNIT_TYPE_LABELS,
  orgStructureApi,
} from '../../services/orgStructureApi';

interface Props {
  flatUnits: OrgUnitNode[];
  jobLevels: OrgJobLevel[];
  salaryGrades: SalaryGradeRecord[];
  jobProfiles: JobProfileRecord[];
  canEdit: boolean;
  canSetSalary: boolean;
  onRefresh: () => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

interface DictCompetency {
  id: number;
  code: string;
  groupCode: string;
  name: string;
  definition?: string;
}

const fmtVnd = (val: number | null | undefined) => {
  if (val == null || Number.isNaN(Number(val))) return null;
  return new Intl.NumberFormat('vi-VN').format(Number(val)) + ' đ';
};

export const CareerLadderTab: React.FC<Props> = ({
  flatUnits,
  jobLevels,
  salaryGrades,
  jobProfiles,
  canEdit,
  canSetSalary,
  onRefresh,
  showToast,
}) => {
  const [subTab, setSubTab] = useState<'matrix' | 'grades' | 'profiles'>('matrix');
  const [dictionary, setDictionary] = useState<DictCompetency[]>([]);
  const [filterUnitId, setFilterUnitId] = useState<string>('ALL');
  const [filterGradeId, setFilterGradeId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick-init grades modal (1..50)
  const [initModalOpen, setInitModalOpen] = useState(false);
  const [initRange, setInitRange] = useState({ from: '1', to: '50', prefix: 'N' });
  const [savingInit, setSavingInit] = useState(false);

  // Salary Grade editor modal
  const [gradeModalOpen, setGradeModalOpen] = useState(false);
  const [editingGrade, setEditingGrade] = useState<SalaryGradeRecord | null>(null);
  const [gradeForm, setGradeForm] = useState({
    gradeNumber: '',
    code: '',
    name: '',
    salaryMin: '',
    salaryMax: '',
    workdaySalary: '',
    performanceSalary: '',
    salaryP1: '',
    description: '',
  });
  const [savingGrade, setSavingGrade] = useState(false);

  // Job Profile (JD + P2) editor modal
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<JobProfileRecord | null>(null);
  const [profileForm, setProfileForm] = useState({
    code: '',
    title: '',
    jobFamily: '',
    orgUnitId: 'NONE',
    jobLevelId: '',
    salaryGradeId: 'NONE',
    nextProfileId: 'NONE',
    summary: '',
    responsibilities: '',
    requirements: '',
    kpis: '',
    promotionRequirements: '',
  });
  const [profileCompetencies, setProfileCompetencies] = useState<
    Array<{ competencyCode: string; competencyName: string; groupCode: string; weight: number; targetLevel: number }>
  >([]);
  const [compSearch, setCompSearch] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    apiGet<DictCompetency[]>('/api/v1/payroll/competency-dictionary')
      .then((list) => setDictionary(Array.isArray(list) ? list : []))
      .catch(() => setDictionary([]));
  }, []);

  const sortedGrades = useMemo(
    () =>
      [...salaryGrades].sort(
        (a, b) => (a.gradeNumber ?? 9999) - (b.gradeNumber ?? 9999) || a.code.localeCompare(b.code),
      ),
    [salaryGrades],
  );

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobProfiles.filter((p) => {
      if (filterUnitId !== 'ALL') {
        if (filterUnitId === 'COMMON' && p.orgUnitId != null) return false;
        if (filterUnitId !== 'COMMON' && String(p.orgUnitId ?? '') !== filterUnitId) return false;
      }
      if (filterGradeId !== 'ALL' && String(p.salaryGradeId ?? '') !== filterGradeId) return false;
      if (q) {
        const hay = `${p.code} ${p.title} ${p.orgUnitName || ''} ${p.gradeName || ''} ${p.gradeCode || ''} ${p.jobLevelName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [jobProfiles, filterUnitId, filterGradeId, searchQuery]);

  // Group profiles by Department (Bộ phận) and sort each department's profiles by Grade Number ASC
  const departmentLadders = useMemo(() => {
    const map = new Map<string, { key: string; label: string; unitId: number | null; items: JobProfileRecord[] }>();
    for (const p of filteredProfiles) {
      const key = p.orgUnitId != null ? `UNIT_${p.orgUnitId}` : 'COMMON';
      const label = p.orgUnitName ? `${p.orgUnitName} (${p.orgUnitCode || ''})` : 'Dùng chung toàn công ty';
      if (!map.has(key)) {
        map.set(key, { key, label, unitId: p.orgUnitId, items: [] });
      }
      map.get(key)!.items.push(p);
    }
    const groups = Array.from(map.values());
    for (const g of groups) {
      g.items.sort(
        (a, b) =>
          (a.gradeNumber ?? 9999) - (b.gradeNumber ?? 9999) ||
          a.rankOrder - b.rankOrder ||
          a.title.localeCompare(b.title),
      );
    }
    return groups.sort((a, b) => {
      if (a.unitId == null && b.unitId != null) return 1;
      if (a.unitId != null && b.unitId == null) return -1;
      return a.label.localeCompare(b.label);
    });
  }, [filteredProfiles]);

  // ---- Salary Grade Actions ----
  const handleInitGradeRange = async () => {
    setSavingInit(true);
    try {
      const res = await orgStructureApi.initSalaryGradeRange({
        from: Number(initRange.from) || 1,
        to: Number(initRange.to) || 50,
        prefix: initRange.prefix.trim() || 'N',
      });
      showToast(
        res.created > 0
          ? `Đã khởi tạo thêm ${res.created} ngạch (${initRange.prefix}${initRange.from} → ${initRange.prefix}${initRange.to}). HR có thể nhập mức lương cho từng ngạch.`
          : 'Các ngạch trong khoảng này đều đã tồn tại.',
        'success',
      );
      setInitModalOpen(false);
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Không thể khởi tạo bảng ngạch.', 'error');
    } finally {
      setSavingInit(false);
    }
  };

  const openCreateGrade = () => {
    const nextNum =
      sortedGrades.length > 0
        ? Math.max(...sortedGrades.map((g) => g.gradeNumber ?? 0)) + 1
        : 1;
    setEditingGrade(null);
    setGradeForm({
      gradeNumber: String(nextNum),
      code: `N${String(nextNum).padStart(2, '0')}`,
      name: `Ngạch ${nextNum}`,
      salaryMin: '',
      salaryMax: '',
      workdaySalary: '',
      performanceSalary: '',
      salaryP1: '',
      description: '',
    });
    setGradeModalOpen(true);
  };

  const openEditGrade = (g: SalaryGradeRecord) => {
    setEditingGrade(g);
    setGradeForm({
      gradeNumber: g.gradeNumber != null ? String(g.gradeNumber) : '',
      code: g.code,
      name: g.name,
      salaryMin: g.salaryMin != null ? String(g.salaryMin) : '',
      salaryMax: g.salaryMax != null ? String(g.salaryMax) : '',
      workdaySalary: g.workdaySalary != null ? String(g.workdaySalary) : '',
      performanceSalary: g.performanceSalary != null ? String(g.performanceSalary) : '',
      salaryP1: g.salaryP1 != null ? String(g.salaryP1) : '',
      description: g.description || '',
    });
    setGradeModalOpen(true);
  };

  const handleSaveGrade = async () => {
    if (!gradeForm.name.trim()) {
      showToast('Vui lòng nhập tên ngạch.', 'error');
      return;
    }
    setSavingGrade(true);
    try {
      const workday = gradeForm.workdaySalary.trim() ? Number(gradeForm.workdaySalary) : null;
      const perf = gradeForm.performanceSalary.trim() ? Number(gradeForm.performanceSalary) : null;
      const total = gradeForm.salaryP1.trim()
        ? Number(gradeForm.salaryP1)
        : workday != null || perf != null
          ? (workday || 0) + (perf || 0)
          : null;

      const payload = {
        gradeNumber: gradeForm.gradeNumber.trim() ? Number(gradeForm.gradeNumber) : null,
        code: gradeForm.code.trim().toUpperCase(),
        name: gradeForm.name.trim(),
        salaryMin: gradeForm.salaryMin.trim() ? Number(gradeForm.salaryMin) : null,
        salaryMax: gradeForm.salaryMax.trim() ? Number(gradeForm.salaryMax) : null,
        workdaySalary: workday,
        performanceSalary: perf,
        salaryP1: total,
        description: gradeForm.description.trim() || null,
      };

      if (editingGrade) {
        await orgStructureApi.updateSalaryGrade(editingGrade.id, payload);
        showToast(`Đã cập nhật ${payload.name}`, 'success');
      } else {
        await orgStructureApi.createSalaryGrade(payload);
        showToast(`Đã thêm ${payload.name}`, 'success');
      }
      setGradeModalOpen(false);
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Lỗi khi lưu ngạch lương.', 'error');
    } finally {
      setSavingGrade(false);
    }
  };

  const handleDeleteGrade = async (g: SalaryGradeRecord) => {
    if (!window.confirm(`Xóa ngạch "${g.name} (${g.code})"?`)) return;
    try {
      await orgStructureApi.deleteSalaryGrade(g.id);
      showToast(`Đã xóa ${g.name}`, 'success');
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Không thể xóa ngạch.', 'error');
    }
  };

  // ---- Job Profile Actions ----
  const openCreateProfile = (presetUnitId?: number | null) => {
    const defaultLevel = jobLevels.find((l) => l.code === 'SPECIALIST') || jobLevels[0];
    setEditingProfile(null);
    setProfileForm({
      code: '',
      title: '',
      jobFamily: '',
      orgUnitId: presetUnitId != null ? String(presetUnitId) : 'NONE',
      jobLevelId: defaultLevel ? String(defaultLevel.id) : '',
      salaryGradeId: sortedGrades[0] ? String(sortedGrades[0].id) : 'NONE',
      nextProfileId: 'NONE',
      summary: '',
      responsibilities: '',
      requirements: '',
      kpis: '',
      promotionRequirements: '',
    });
    setProfileCompetencies([]);
    setCompSearch('');
    setProfileModalOpen(true);
  };

  const openEditProfile = (p: JobProfileRecord) => {
    setEditingProfile(p);
    setProfileForm({
      code: p.code,
      title: p.title,
      jobFamily: p.jobFamily || '',
      orgUnitId: p.orgUnitId != null ? String(p.orgUnitId) : 'NONE',
      jobLevelId: String(p.jobLevelId),
      salaryGradeId: p.salaryGradeId != null ? String(p.salaryGradeId) : 'NONE',
      nextProfileId: p.nextProfileId != null ? String(p.nextProfileId) : 'NONE',
      summary: p.summary || '',
      responsibilities: p.responsibilities || '',
      requirements: p.requirements || '',
      kpis: p.kpis || '',
      promotionRequirements: p.promotionRequirements || '',
    });
    setProfileCompetencies(
      (p.competencies || []).map((c) => ({
        competencyCode: c.competencyCode,
        competencyName: c.competencyName,
        groupCode: c.groupCode,
        weight: c.weight,
        targetLevel: c.targetLevel,
      })),
    );
    setCompSearch('');
    setProfileModalOpen(true);
  };

  const toggleProfileCompetency = (c: DictCompetency) => {
    setProfileCompetencies((prev) => {
      if (prev.some((x) => x.competencyCode === c.code)) {
        return prev.filter((x) => x.competencyCode !== c.code);
      }
      return [
        ...prev,
        {
          competencyCode: c.code,
          competencyName: c.name,
          groupCode: c.groupCode,
          weight: 20,
          targetLevel: 3,
        },
      ];
    });
  };

  const handleSaveProfile = async () => {
    if (!profileForm.title.trim() || !profileForm.jobLevelId) {
      showToast('Vui lòng nhập Tên chức danh và chọn Cấp bậc tổ chức.', 'error');
      return;
    }
    if (!editingProfile && !profileForm.code.trim()) {
      showToast('Vui lòng nhập Mã hồ sơ chức danh (VD: JD_CV_KTD).', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      const selectedUnit = flatUnits.find((u) => String(u.id) === profileForm.orgUnitId);
      const payload = {
        code: profileForm.code.trim().toUpperCase(),
        title: profileForm.title.trim(),
        jobFamily: profileForm.jobFamily.trim() || selectedUnit?.name || 'Chung',
        orgUnitId: profileForm.orgUnitId !== 'NONE' ? Number(profileForm.orgUnitId) : null,
        jobLevelId: Number(profileForm.jobLevelId),
        salaryGradeId: profileForm.salaryGradeId !== 'NONE' ? Number(profileForm.salaryGradeId) : null,
        nextProfileId: profileForm.nextProfileId !== 'NONE' ? Number(profileForm.nextProfileId) : null,
        summary: profileForm.summary.trim() || null,
        responsibilities: profileForm.responsibilities.trim() || null,
        requirements: profileForm.requirements.trim() || null,
        kpis: profileForm.kpis.trim() || null,
        promotionRequirements: profileForm.promotionRequirements.trim() || null,
        competencies: profileCompetencies.map((c) => ({
          competencyCode: c.competencyCode,
          weight: Number(c.weight) || 20,
          targetLevel: Number(c.targetLevel) || 3,
        })),
      };
      if (editingProfile) {
        await orgStructureApi.updateJobProfile(editingProfile.id, payload);
        showToast('Đã cập nhật Hồ sơ Chức danh, Ngạch & Khung P2.', 'success');
      } else {
        await orgStructureApi.createJobProfile(payload);
        showToast('Đã tạo Hồ sơ Chức danh mới.', 'success');
      }
      setProfileModalOpen(false);
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Lỗi khi lưu Hồ sơ Chức danh.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDeleteProfile = async (p: JobProfileRecord) => {
    if (!window.confirm(`Xóa hồ sơ chức danh "${p.title} (${p.code})"?`)) return;
    try {
      await orgStructureApi.deleteJobProfile(p.id);
      showToast('Đã xóa hồ sơ chức danh.', 'success');
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Không thể xóa hồ sơ chức danh.', 'error');
    }
  };

  const totalP2Weight = profileCompetencies.reduce((s, c) => s + Number(c.weight || 0), 0);
  const selectedFormGrade = sortedGrades.find((g) => String(g.id) === profileForm.salaryGradeId) || null;
  const filteredDict = useMemo(() => {
    const q = compSearch.trim().toLowerCase();
    if (!q) return dictionary;
    return dictionary.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        d.groupCode.toLowerCase().includes(q),
    );
  }, [dictionary, compSearch]);

  const previewAutoTotal = useMemo(() => {
    const w = gradeForm.workdaySalary.trim() ? Number(gradeForm.workdaySalary) : 0;
    const p = gradeForm.performanceSalary.trim() ? Number(gradeForm.performanceSalary) : 0;
    return w + p > 0 ? w + p : null;
  }, [gradeForm.workdaySalary, gradeForm.performanceSalary]);

  return (
    <div className="space-y-4">
      <Tabs value={subTab} onValueChange={(v) => setSubTab(v as any)} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="matrix" className="gap-1.5">
              <Layers className="w-4 h-4" /> Sơ đồ Thăng tiến (Bộ phận × Ngạch)
            </TabsTrigger>
            <TabsTrigger value="grades" className="gap-1.5">
              <Award className="w-4 h-4" /> Bảng Ngạch lương ({sortedGrades.length})
            </TabsTrigger>
            <TabsTrigger value="profiles" className="gap-1.5">
              <FileText className="w-4 h-4" /> Thư viện Chức danh & JD ({jobProfiles.length})
            </TabsTrigger>
          </TabsList>

          {canEdit && (
            <div className="flex items-center gap-2">
              {subTab === 'grades' && canSetSalary && (
                <>
                  <Button variant="outline" size="sm" onClick={() => setInitModalOpen(true)}>
                    <Sparkles className="w-4 h-4 mr-1.5" /> Khởi tạo nhanh Ngạch 1 → 50
                  </Button>
                  <Button size="sm" onClick={openCreateGrade}>
                    <Plus className="w-4 h-4 mr-1.5" /> Thêm ngạch
                  </Button>
                </>
              )}
              {subTab !== 'grades' && (
                <Button size="sm" onClick={() => openCreateProfile()}>
                  <Plus className="w-4 h-4 mr-1.5" /> Tạo Chức danh (JD & P2)
                </Button>
              )}
            </div>
          )}
        </div>

        {/* ===================== SUB-TAB 1: SƠ ĐỒ BỘ PHẬN × NGẠCH ===================== */}
        <TabsContent value="matrix" className="space-y-4">
          <Card>
            <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  Sơ đồ Thăng tiến theo Bộ phận & Ngạch lương
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Cùng chức danh (VD: Chuyên viên) nhưng gắn với Bộ phận và Ngạch khác nhau (VD: Chuyên viên Kỹ thuật dược Ngạch 12 vs Chuyên viên Cơ điện Ngạch 11), kèm JD & Khung P2 riêng.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={filterUnitId} onValueChange={setFilterUnitId}>
                  <SelectTrigger className="w-[220px] h-9">
                    <SelectValue placeholder="Lọc theo bộ phận" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Tất cả bộ phận</SelectItem>
                    <SelectItem value="COMMON">Dùng chung toàn công ty</SelectItem>
                    {flatUnits.map((u) => (
                      <SelectItem key={u.id} value={String(u.id)}>
                        {'— '.repeat(Math.max(0, u.treeLevel))}
                        {u.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input
                    className="pl-8 h-9 w-[200px]"
                    placeholder="Tìm chức danh, ngạch..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {departmentLadders.length === 0 ? (
                <div className="text-center py-10 border border-dashed rounded-lg space-y-2">
                  <p className="text-sm font-medium text-muted-foreground">
                    Chưa có Hồ sơ Chức danh nào gắn Bộ phận & Ngạch.
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Bước 1: Sang tab <b>Bảng Ngạch lương</b> bấm &ldquo;Khởi tạo nhanh Ngạch 1 → 50&rdquo; và nhập lương. Bước 2: Tạo Chức danh gắn Bộ phận + Ngạch + JD & P2.
                  </p>
                  {canEdit && (
                    <div className="pt-2 flex justify-center gap-2">
                      {sortedGrades.length === 0 && canSetSalary && (
                        <Button variant="outline" size="sm" onClick={() => setSubTab('grades')}>
                          Mở Bảng Ngạch lương
                        </Button>
                      )}
                      <Button size="sm" onClick={() => openCreateProfile()}>
                        <Plus className="w-4 h-4 mr-1" /> Tạo Chức danh đầu tiên
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                departmentLadders.map((group) => (
                  <div key={group.key} className="rounded-lg border bg-card p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-primary" />
                        <span className="font-semibold text-sm">{group.label}</span>
                        <Badge variant="secondary" className="text-[11px]">
                          {group.items.length} chức danh
                        </Badge>
                      </div>
                      {canEdit && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => openCreateProfile(group.unitId)}
                        >
                          <Plus className="w-3.5 h-3.5 mr-1" /> Thêm chức danh vào bộ phận này
                        </Button>
                      )}
                    </div>

                    <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
                      {group.items.map((p, idx) => (
                        <React.Fragment key={p.id}>
                          <div
                            onClick={() => canEdit && openEditProfile(p)}
                            className={`min-w-[235px] max-w-[260px] flex-1 rounded-lg border p-3 bg-muted/20 flex flex-col justify-between transition ${
                              canEdit ? 'cursor-pointer hover:border-primary/60 hover:bg-muted/40' : ''
                            }`}
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-1.5">
                                {p.gradeName ? (
                                  <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white text-[11px]">
                                    {p.gradeName} {p.gradeCode ? `(${p.gradeCode})` : ''}
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-[11px] text-amber-700 border-amber-300">
                                    Chưa gắn ngạch
                                  </Badge>
                                )}
                                <Badge variant="outline" className="text-[10px]">
                                  {p.jobLevelName}
                                </Badge>
                              </div>
                              <div className="font-semibold text-sm leading-snug">{p.title}</div>
                              <div className="text-[11px] font-mono text-muted-foreground">{p.code}</div>

                              {canSetSalary && (
                                <div className="text-[11px] pt-1 border-t space-y-0.5 text-muted-foreground">
                                  {(p.gradeSalaryMin != null || p.gradeSalaryMax != null) && (
                                    <div>
                                      Min–Max:{' '}
                                      <span className="font-medium text-foreground">
                                        {fmtVnd(p.gradeSalaryMin) || '—'} – {fmtVnd(p.gradeSalaryMax) || '—'}
                                      </span>
                                    </div>
                                  )}
                                  {(p.gradeWorkdaySalary != null || p.gradePerformanceSalary != null) && (
                                    <div className="text-[10px]">
                                      Ngày công: <b>{fmtVnd(p.gradeWorkdaySalary) || '—'}</b> · Hiệu quả:{' '}
                                      <b>{fmtVnd(p.gradePerformanceSalary) || '—'}</b>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center justify-between pt-2 mt-2 border-t text-[11px]">
                              <Badge variant="secondary" className="text-[10px]">
                                {p.competencies.length} năng lực P2
                              </Badge>
                              <span className="text-muted-foreground">{p.positionCount} vị trí</span>
                            </div>
                          </div>
                          {idx < group.items.length - 1 && (
                            <div className="flex items-center shrink-0 text-muted-foreground/60">
                              <ArrowRight className="w-4 h-4" />
                            </div>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ===================== SUB-TAB 2: BẢNG NGẠCH LƯƠNG 1..50 ===================== */}
        <TabsContent value="grades" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Bảng Ngạch lương chuẩn công ty (Đồng bộ trực tiếp với Ngạch lương & P2)
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Mỗi ngạch gồm dải <b>Min – Max</b> và 2 khoản cố định: <b>Lương ngày công</b> + <b>Lương hiệu quả công việc</b>. Hoàn toàn do Nhân sự tự cấu hình.
              </p>
            </CardHeader>
            <CardContent>
              {sortedGrades.length === 0 ? (
                <div className="text-center py-10 border border-dashed rounded-lg space-y-2">
                  <p className="text-sm font-medium text-muted-foreground">
                    Chưa có ngạch lương nào trong hệ thống.
                  </p>
                  {canSetSalary && (
                    <Button size="sm" onClick={() => setInitModalOpen(true)}>
                      <Sparkles className="w-4 h-4 mr-1.5" /> Khởi tạo nhanh Ngạch 1 → 50
                    </Button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-md border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 text-xs text-muted-foreground">
                      <tr>
                        <th className="text-left p-2.5 font-medium">Số ngạch</th>
                        <th className="text-left p-2.5 font-medium">Mã & Tên ngạch</th>
                        {canSetSalary && (
                          <>
                            <th className="text-right p-2.5 font-medium">Min – Max</th>
                            <th className="text-right p-2.5 font-medium">Lương ngày công</th>
                            <th className="text-right p-2.5 font-medium">Lương hiệu quả CV</th>
                            <th className="text-right p-2.5 font-medium">Tổng chuẩn</th>
                          </>
                        )}
                        <th className="text-center p-2.5 font-medium">Chức danh gắn</th>
                        {canSetSalary && <th className="text-right p-2.5 font-medium">Thao tác</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {sortedGrades.map((g) => (
                        <tr key={g.id} className="hover:bg-muted/30">
                          <td className="p-2.5 font-mono text-xs font-semibold">
                            {g.gradeNumber != null ? `#${g.gradeNumber}` : '—'}
                          </td>
                          <td className="p-2.5">
                            <span className="font-medium">{g.name}</span>{' '}
                            <Badge variant="outline" className="text-[10px] font-mono ml-1">
                              {g.code}
                            </Badge>
                            {g.description && (
                              <div className="text-xs text-muted-foreground line-clamp-1">{g.description}</div>
                            )}
                          </td>
                          {canSetSalary && (
                            <>
                              <td className="p-2.5 text-right text-xs">
                                {g.salaryMin != null || g.salaryMax != null ? (
                                  <span>
                                    {fmtVnd(g.salaryMin) || '—'} – {fmtVnd(g.salaryMax) || '—'}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground italic">Chưa nhập</span>
                                )}
                              </td>
                              <td className="p-2.5 text-right text-xs font-medium">
                                {fmtVnd(g.workdaySalary) || <span className="text-muted-foreground">—</span>}
                              </td>
                              <td className="p-2.5 text-right text-xs font-medium">
                                {fmtVnd(g.performanceSalary) || <span className="text-muted-foreground">—</span>}
                              </td>
                              <td className="p-2.5 text-right text-xs font-semibold text-emerald-700">
                                {fmtVnd(g.salaryP1) || <span className="text-muted-foreground">—</span>}
                              </td>
                            </>
                          )}
                          <td className="p-2.5 text-center">
                            <Badge variant="secondary" className="text-[11px]">
                              {g.profileCount || 0} JD
                            </Badge>
                          </td>
                          {canSetSalary && (
                            <td className="p-2.5 text-right whitespace-nowrap">
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditGrade(g)}>
                                <Edit3 className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive"
                                onClick={() => handleDeleteGrade(g)}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ===================== SUB-TAB 3: THƯ VIỆN CHỨC DANH (JD & P2) ===================== */}
        <TabsContent value="profiles" className="space-y-4">
          <Card>
            <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  Thư viện Chức danh chuẩn (Gắn Bộ phận + Ngạch + JD + Khung P2)
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Khi gắn vào Vị trí ở tab <b>Vị trí & Định biên</b>, vị trí sẽ tự kế thừa Ngạch lương, Mô tả công việc và Bảng chấm P2 sang Phỏng vấn trực tiếp.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={filterUnitId} onValueChange={setFilterUnitId}>
                  <SelectTrigger className="w-[200px] h-9">
                    <SelectValue placeholder="Bộ phận" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Tất cả bộ phận</SelectItem>
                    <SelectItem value="COMMON">Dùng chung toàn công ty</SelectItem>
                    {flatUnits.map((u) => (
                      <SelectItem key={u.id} value={String(u.id)}>
                        {u.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={filterGradeId} onValueChange={setFilterGradeId}>
                  <SelectTrigger className="w-[150px] h-9">
                    <SelectValue placeholder="Ngạch" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Tất cả ngạch</SelectItem>
                    {sortedGrades.map((g) => (
                      <SelectItem key={g.id} value={String(g.id)}>
                        {g.name} ({g.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {filteredProfiles.length === 0 ? (
                <div className="text-center py-8 text-sm text-muted-foreground border border-dashed rounded-lg">
                  Chưa có chức danh nào phù hợp bộ lọc.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredProfiles.map((p) => (
                    <div key={p.id} className="rounded-lg border p-3.5 bg-card flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {p.gradeName ? (
                                <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white text-[10px]">
                                  {p.gradeName}
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-[10px]">Chưa gắn ngạch</Badge>
                              )}
                              <Badge variant="outline" className="text-[10px]">{p.jobLevelName}</Badge>
                              <span className="text-[11px] font-mono text-muted-foreground">{p.code}</span>
                            </div>
                            <h4 className="font-semibold text-sm mt-1">{p.title}</h4>
                          </div>
                          {canEdit && (
                            <div className="flex items-center gap-1 shrink-0">
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditProfile(p)}>
                                <Edit3 className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive"
                                onClick={() => handleDeleteProfile(p)}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          )}
                        </div>

                        <div className="text-xs text-muted-foreground flex flex-wrap gap-x-3 gap-y-1">
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="w-3 h-3" />
                            {p.orgUnitName || 'Dùng chung toàn công ty'}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Briefcase className="w-3 h-3" />
                            {p.positionCount} vị trí
                          </span>
                        </div>

                        {p.summary && (
                          <p className="text-xs text-muted-foreground line-clamp-2 pt-1">{p.summary}</p>
                        )}
                      </div>

                      <div className="pt-2 border-t flex items-center justify-between text-xs">
                        <Badge variant="secondary" className="text-[11px]">
                          {p.competencies.length} năng lực P2
                        </Badge>
                        {p.nextProfileTitle ? (
                          <span className="text-muted-foreground truncate max-w-[160px]" title={p.nextProfileTitle}>
                            Lên: <b className="text-foreground">{p.nextProfileTitle}</b>
                          </span>
                        ) : (
                          <span className="text-muted-foreground italic">Chưa gắn bậc kế tiếp</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ===================== MODAL KHỞI TẠO NHANH NGẠCH 1..50 ===================== */}
      <Dialog open={initModalOpen} onOpenChange={setInitModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Khởi tạo nhanh Bảng Ngạch lương</DialogTitle>
            <DialogDescription>
              Sinh tự động khung ngạch (VD: Ngạch 1 → Ngạch 50). Các ngạch đã có sẵn sẽ được giữ nguyên; mức lương để trống để Nhân sự tự nhập.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-3 gap-3 py-2">
            <div>
              <Label>Từ ngạch</Label>
              <Input
                type="number"
                min={1}
                max={200}
                value={initRange.from}
                onChange={(e) => setInitRange((f) => ({ ...f, from: e.target.value }))}
              />
            </div>
            <div>
              <Label>Đến ngạch</Label>
              <Input
                type="number"
                min={1}
                max={200}
                value={initRange.to}
                onChange={(e) => setInitRange((f) => ({ ...f, to: e.target.value }))}
              />
            </div>
            <div>
              <Label>Tiền tố mã</Label>
              <Input
                value={initRange.prefix}
                onChange={(e) => setInitRange((f) => ({ ...f, prefix: e.target.value }))}
                placeholder="N"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInitModalOpen(false)}>Hủy</Button>
            <Button onClick={handleInitGradeRange} disabled={savingInit}>
              {savingInit ? 'Đang khởi tạo...' : 'Khởi tạo bảng ngạch'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ===================== MODAL THÊM / SỬA NGẠCH LƯƠNG ===================== */}
      <Dialog open={gradeModalOpen} onOpenChange={setGradeModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingGrade ? `Cấu hình ${editingGrade.name}` : 'Thêm ngạch lương mới'}</DialogTitle>
            <DialogDescription>
              Thiết lập dải Min–Max và 2 khoản cố định (Lương ngày công + Lương hiệu quả công việc) của ngạch.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Số ngạch</Label>
                <Input
                  type="number"
                  value={gradeForm.gradeNumber}
                  onChange={(e) => setGradeForm((f) => ({ ...f, gradeNumber: e.target.value }))}
                  placeholder="12"
                />
              </div>
              <div>
                <Label>Mã ngạch *</Label>
                <Input
                  value={gradeForm.code}
                  disabled={!!editingGrade}
                  onChange={(e) => setGradeForm((f) => ({ ...f, code: e.target.value }))}
                  placeholder="N12"
                />
              </div>
              <div>
                <Label>Tên ngạch *</Label>
                <Input
                  value={gradeForm.name}
                  onChange={(e) => setGradeForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Ngạch 12"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <Label>Mức Min của ngạch (VNĐ)</Label>
                <Input
                  type="number"
                  value={gradeForm.salaryMin}
                  onChange={(e) => setGradeForm((f) => ({ ...f, salaryMin: e.target.value }))}
                  placeholder="Để trống nếu chưa set"
                />
              </div>
              <div>
                <Label>Mức Max của ngạch (VNĐ)</Label>
                <Input
                  type="number"
                  value={gradeForm.salaryMax}
                  onChange={(e) => setGradeForm((f) => ({ ...f, salaryMax: e.target.value }))}
                  placeholder="Để trống nếu chưa set"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-md border p-3 bg-muted/20">
              <div>
                <Label>Lương ngày công cố định (VNĐ)</Label>
                <Input
                  type="number"
                  value={gradeForm.workdaySalary}
                  onChange={(e) => setGradeForm((f) => ({ ...f, workdaySalary: e.target.value }))}
                  placeholder="VD: 8000000"
                />
              </div>
              <div>
                <Label>Lương hiệu quả công việc cố định (VNĐ)</Label>
                <Input
                  type="number"
                  value={gradeForm.performanceSalary}
                  onChange={(e) => setGradeForm((f) => ({ ...f, performanceSalary: e.target.value }))}
                  placeholder="VD: 4000000"
                />
              </div>
              <div className="col-span-2">
                <Label>
                  Tổng mức chuẩn (VNĐ){' '}
                  {previewAutoTotal != null && !gradeForm.salaryP1 && (
                    <span className="text-xs font-normal text-emerald-700">
                      — Tự tính: {fmtVnd(previewAutoTotal)}
                    </span>
                  )}
                </Label>
                <Input
                  type="number"
                  value={gradeForm.salaryP1}
                  onChange={(e) => setGradeForm((f) => ({ ...f, salaryP1: e.target.value }))}
                  placeholder={previewAutoTotal ? String(previewAutoTotal) : 'Tự cộng Ngày công + Hiệu quả nếu để trống'}
                />
              </div>
            </div>

            <div>
              <Label>Ghi chú</Label>
              <Textarea
                rows={2}
                value={gradeForm.description}
                onChange={(e) => setGradeForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Ghi chú áp dụng cho ngạch này..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGradeModalOpen(false)}>Hủy</Button>
            <Button onClick={handleSaveGrade} disabled={savingGrade}>
              {savingGrade ? 'Đang lưu...' : 'Lưu ngạch lương'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ===================== MODAL TẠO / SỬA CHỨC DANH (BỘ PHẬN + NGẠCH + JD + P2) ===================== */}
      <Dialog open={profileModalOpen} onOpenChange={setProfileModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingProfile ? `Chỉnh sửa Chức danh: ${editingProfile.title}` : 'Tạo Hồ sơ Chức danh (Bộ phận + Ngạch + JD & P2)'}
            </DialogTitle>
            <DialogDescription>
              Ví dụ: Chuyên viên Kỹ thuật dược thuộc Mảng Kỹ thuật dược (Ngạch 12) vs Chuyên viên Cơ điện thuộc Tổ Cơ điện (Ngạch 11).
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="jd" className="space-y-4">
            <TabsList>
              <TabsTrigger value="jd">1. Chức danh, Bộ phận, Ngạch & JD</TabsTrigger>
              <TabsTrigger value="p2">2. Khung năng lực P2 ({profileCompetencies.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="jd" className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <Label>Mã chức danh *</Label>
                  <Input
                    value={profileForm.code}
                    disabled={!!editingProfile}
                    onChange={(e) => setProfileForm((f) => ({ ...f, code: e.target.value }))}
                    placeholder="VD: JD_CV_KTD"
                  />
                </div>
                <div className="md:col-span-2">
                  <Label>Tên chức danh *</Label>
                  <Input
                    value={profileForm.title}
                    onChange={(e) => setProfileForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="VD: Chuyên viên Kỹ thuật dược"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <Label>Bộ phận / Phòng ban gắn liền</Label>
                  <Select
                    value={profileForm.orgUnitId}
                    onValueChange={(v) => setProfileForm((f) => ({ ...f, orgUnitId: v }))}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Chọn bộ phận" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">Dùng chung toàn công ty</SelectItem>
                      {flatUnits.map((u) => (
                        <SelectItem key={u.id} value={String(u.id)}>
                          {'— '.repeat(Math.max(0, u.treeLevel))}
                          {u.name} ({UNIT_TYPE_LABELS[u.unitType]})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Ngạch lương (Bảng Ngạch 1..50)</Label>
                  <Select
                    value={profileForm.salaryGradeId}
                    onValueChange={(v) => setProfileForm((f) => ({ ...f, salaryGradeId: v }))}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Chọn ngạch" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">— Chưa gắn ngạch —</SelectItem>
                      {sortedGrades.map((g) => (
                        <SelectItem key={g.id} value={String(g.id)}>
                          {g.name} ({g.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Cấp bậc tổ chức (phê duyệt) *</Label>
                  <Select
                    value={profileForm.jobLevelId}
                    onValueChange={(v) => setProfileForm((f) => ({ ...f, jobLevelId: v }))}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Chọn cấp bậc" />
                    </SelectTrigger>
                    <SelectContent>
                      {jobLevels.map((l) => (
                        <SelectItem key={l.id} value={String(l.id)}>
                          {l.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {canSetSalary && selectedFormGrade && (
                <div className="rounded-md bg-emerald-50/70 border border-emerald-200 px-3 py-2 text-xs flex flex-wrap gap-x-5 gap-y-1">
                  <span className="font-semibold text-emerald-800">
                    Thông tin {selectedFormGrade.name} ({selectedFormGrade.code}):
                  </span>
                  <span>
                    Min–Max: <b>{fmtVnd(selectedFormGrade.salaryMin) || '—'} – {fmtVnd(selectedFormGrade.salaryMax) || '—'}</b>
                  </span>
                  <span>
                    Ngày công: <b>{fmtVnd(selectedFormGrade.workdaySalary) || '—'}</b>
                  </span>
                  <span>
                    Hiệu quả CV: <b>{fmtVnd(selectedFormGrade.performanceSalary) || '—'}</b>
                  </span>
                </div>
              )}

              <div>
                <Label>Chức danh thăng tiến kế tiếp (tùy chọn)</Label>
                <Select
                  value={profileForm.nextProfileId}
                  onValueChange={(v) => setProfileForm((f) => ({ ...f, nextProfileId: v }))}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Không có" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">— Không có / Bậc cao nhất bộ phận —</SelectItem>
                    {jobProfiles
                      .filter((x) => !editingProfile || x.id !== editingProfile.id)
                      .map((x) => (
                        <SelectItem key={x.id} value={String(x.id)}>
                          {x.gradeName ? `[${x.gradeName}] ` : ''}
                          {x.title} {x.orgUnitName ? `(${x.orgUnitName})` : ''}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Tóm tắt mục tiêu vị trí</Label>
                <Textarea
                  rows={2}
                  value={profileForm.summary}
                  onChange={(e) => setProfileForm((f) => ({ ...f, summary: e.target.value }))}
                  placeholder="Mục tiêu cốt lõi của chức danh này trong bộ phận..."
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <Label>Mô tả nhiệm vụ chính (JD — hiện trên Phỏng vấn)</Label>
                  <Textarea
                    rows={5}
                    value={profileForm.responsibilities}
                    onChange={(e) => setProfileForm((f) => ({ ...f, responsibilities: e.target.value }))}
                    placeholder="- Phân tích, đề xuất cải tiến quy trình...&#10;- Lập định mức và theo dõi hiệu suất..."
                  />
                </div>
                <div>
                  <Label>Yêu cầu năng lực & Kinh nghiệm (hiện trên Phỏng vấn)</Label>
                  <Textarea
                    rows={5}
                    value={profileForm.requirements}
                    onChange={(e) => setProfileForm((f) => ({ ...f, requirements: e.target.value }))}
                    placeholder="- Tốt nghiệp Đại học Dược / Kỹ thuật...&#10;- Tối thiểu 2 năm kinh nghiệm GMP..."
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <Label>Chỉ tiêu KPI chính</Label>
                  <Textarea
                    rows={3}
                    value={profileForm.kpis}
                    onChange={(e) => setProfileForm((f) => ({ ...f, kpis: e.target.value }))}
                  />
                </div>
                <div>
                  <Label>Tiêu chí xét lên ngạch cao hơn</Label>
                  <Textarea
                    rows={3}
                    value={profileForm.promotionRequirements}
                    onChange={(e) => setProfileForm((f) => ({ ...f, promotionRequirements: e.target.value }))}
                  />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="p2" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs text-muted-foreground">
                  Chọn các năng lực P2 bắt buộc theo mô tả công việc này. Tổng trọng số hiện tại:{' '}
                  <Badge variant={totalP2Weight === 100 ? 'default' : 'secondary'}>{totalP2Weight}%</Badge>
                </div>
                <Input
                  className="w-64 h-8 text-xs"
                  placeholder="Tìm trong 34 năng lực P2..."
                  value={compSearch}
                  onChange={(e) => setCompSearch(e.target.value)}
                />
              </div>

              {profileCompetencies.length > 0 && (
                <div className="rounded-md border p-2.5 space-y-2 bg-muted/20">
                  <div className="text-xs font-semibold">Năng lực P2 đã chọn ({profileCompetencies.length})</div>
                  {profileCompetencies.map((c) => (
                    <div key={c.competencyCode} className="flex flex-wrap items-center justify-between gap-2 bg-background rounded border p-2">
                      <div className="text-xs font-medium flex-1 min-w-[200px]">
                        <span className="font-mono text-muted-foreground mr-1.5">{c.competencyCode}</span>
                        {c.competencyName}
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] text-muted-foreground">Bậc YC:</label>
                        <Select
                          value={String(c.targetLevel)}
                          onValueChange={(v) =>
                            setProfileCompetencies((prev) =>
                              prev.map((x) =>
                                x.competencyCode === c.competencyCode ? { ...x, targetLevel: Number(v) } : x,
                              ),
                            )
                          }
                        >
                          <SelectTrigger className="h-7 w-20 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[1, 2, 3, 4, 5].map((lv) => (
                              <SelectItem key={lv} value={String(lv)}>Bậc {lv}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <label className="text-[11px] text-muted-foreground">Trọng số %:</label>
                        <Input
                          type="number"
                          className="h-7 w-16 text-xs"
                          value={c.weight}
                          onChange={(e) =>
                            setProfileCompetencies((prev) =>
                              prev.map((x) =>
                                x.competencyCode === c.competencyCode
                                  ? { ...x, weight: Math.max(1, Number(e.target.value) || 1) }
                                  : x,
                              ),
                            )
                          }
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive"
                          onClick={() =>
                            setProfileCompetencies((prev) =>
                              prev.filter((x) => x.competencyCode !== c.competencyCode),
                            )
                          }
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="max-h-60 overflow-y-auto rounded-md border divide-y">
                {filteredDict.map((d) => {
                  const selected = profileCompetencies.some((x) => x.competencyCode === d.code);
                  return (
                    <div
                      key={d.code}
                      onClick={() => toggleProfileCompetency(d)}
                      className={`p-2 text-xs flex items-center justify-between cursor-pointer hover:bg-muted/40 ${
                        selected ? 'bg-primary/5' : ''
                      }`}
                    >
                      <div>
                        <span className="font-mono text-muted-foreground mr-1.5">{d.code}</span>
                        <span className="font-medium">{d.name}</span>
                        {d.groupCode && (
                          <Badge variant="outline" className="ml-2 text-[10px]">{d.groupCode}</Badge>
                        )}
                      </div>
                      <Badge variant={selected ? 'default' : 'outline'} className="text-[10px]">
                        {selected ? 'Đã chọn' : '+ Chọn'}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </TabsContent>
          </Tabs>

          <DialogFooter>
            <Button variant="outline" onClick={() => setProfileModalOpen(false)}>Hủy</Button>
            <Button onClick={handleSaveProfile} disabled={savingProfile}>
              {savingProfile ? 'Đang lưu...' : 'Lưu Hồ sơ Chức danh'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CareerLadderTab;

