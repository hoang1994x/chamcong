import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Briefcase,
  Edit3,
  FileText,
  Layers,
  Plus,
  Save,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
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
import { NativeSelect } from '../../components/ui/native-select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { Textarea } from '../../components/ui/textarea';
import { hrLifecycleApi } from '../../services/hrLifecycleApi';
import {
  orgStructureApi,
  type CareerTrack,
  type JobProfileRecord,
  type OrgJobLevel,
} from '../../services/orgStructureApi';

interface P2DictItem {
  id: number;
  code: string;
  groupCode: string;
  name: string;
  definition: string;
  levels: Array<{ level: number; title: string; concept: string }>;
}

interface CompRow {
  competencyCode: string;
  competencyName: string;
  weight: number;
  targetLevel: number;
}

interface Props {
  jobLevels: OrgJobLevel[];
  jobProfiles: JobProfileRecord[];
  canEdit: boolean;
  canSetSalary: boolean;
  onRefresh: () => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export default function CareerLadderTab({
  jobLevels,
  jobProfiles,
  canEdit,
  canSetSalary,
  onRefresh,
  showToast,
}: Props) {
  const [dictionary, setDictionary] = useState<P2DictItem[]>([]);
  const [filterFamily, setFilterFamily] = useState('');

  // Edit Job Level (including HR-only P1 salary range & promotion criteria)
  const [levelModal, setLevelModal] = useState<OrgJobLevel | null>(null);
  const [levelForm, setLevelForm] = useState({
    name: '',
    gradeCode: '',
    careerTrack: 'IC' as CareerTrack,
    rankOrder: '10',
    salaryP1Min: '',
    salaryP1Max: '',
    nextLevelId: '',
    promotionCriteria: '',
  });
  const [savingLevel, setSavingLevel] = useState(false);

  // Create / Edit JD + P2 Profile Modal
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [selectedCompCode, setSelectedCompCode] = useState('');
  const [profileForm, setProfileForm] = useState({
    id: null as number | null,
    code: '',
    title: '',
    jobFamily: 'Kỹ thuật Dược',
    jobLevelId: '',
    nextProfileId: '',
    salaryP1Default: '',
    summary: '',
    responsibilities: '',
    requirements: '',
    kpis: '',
    promotionRequirements: '',
    competencies: [] as CompRow[],
  });

  useEffect(() => {
    hrLifecycleApi
      .listP2Competencies()
      .then((res) => setDictionary(res.dictionary || []))
      .catch(() => {});
  }, []);

  const dictByCode = useMemo(() => new Map(dictionary.map((d) => [d.code, d])), [dictionary]);

  const icLevels = useMemo(
    () => jobLevels.filter((l) => l.careerTrack === 'IC').sort((a, b) => a.rankOrder - b.rankOrder),
    [jobLevels],
  );
  const mgmtLevels = useMemo(
    () =>
      jobLevels
        .filter((l) => l.careerTrack === 'MANAGEMENT')
        .sort((a, b) => a.rankOrder - b.rankOrder),
    [jobLevels],
  );

  const families = useMemo(() => {
    const set = new Set<string>(jobProfiles.map((p) => p.jobFamily));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [jobProfiles]);

  const filteredProfiles = useMemo(() => {
    if (!filterFamily) return jobProfiles;
    return jobProfiles.filter((p) => p.jobFamily === filterFamily);
  }, [jobProfiles, filterFamily]);

  const openEditLevel = (lvl: OrgJobLevel) => {
    setLevelModal(lvl);
    setLevelForm({
      name: lvl.name,
      gradeCode: lvl.gradeCode || '',
      careerTrack: lvl.careerTrack,
      rankOrder: String(lvl.rankOrder),
      salaryP1Min: lvl.salaryP1Min != null ? String(lvl.salaryP1Min) : '',
      salaryP1Max: lvl.salaryP1Max != null ? String(lvl.salaryP1Max) : '',
      nextLevelId: lvl.nextLevelId != null ? String(lvl.nextLevelId) : '',
      promotionCriteria: lvl.promotionCriteria || '',
    });
  };

  const handleSaveLevel = async () => {
    if (!levelModal) return;
    setSavingLevel(true);
    try {
      await orgStructureApi.updateJobLevel(levelModal.id, {
        name: levelForm.name.trim(),
        gradeCode: levelForm.gradeCode.trim() || null,
        careerTrack: levelForm.careerTrack,
        rankOrder: Number(levelForm.rankOrder || 10),
        ...(canSetSalary
          ? {
              salaryP1Min: levelForm.salaryP1Min ? Number(levelForm.salaryP1Min) : null,
              salaryP1Max: levelForm.salaryP1Max ? Number(levelForm.salaryP1Max) : null,
            }
          : {}),
        nextLevelId: levelForm.nextLevelId ? Number(levelForm.nextLevelId) : null,
        promotionCriteria: levelForm.promotionCriteria.trim() || null,
      });
      showToast(`Đã cập nhật ngạch "${levelForm.name}".`, 'success');
      setLevelModal(null);
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Không thể lưu ngạch bậc.', 'error');
    } finally {
      setSavingLevel(false);
    }
  };

  const openNewProfile = (presetLevelId?: number) => {
    const defaultLevel = presetLevelId
      ? jobLevels.find((l) => l.id === presetLevelId)
      : jobLevels.find((l) => l.code === 'STAFF') || jobLevels[0];
    setProfileForm({
      id: null,
      code: '',
      title: '',
      jobFamily: filterFamily || 'Kỹ thuật Dược',
      jobLevelId: defaultLevel ? String(defaultLevel.id) : '',
      nextProfileId: '',
      salaryP1Default: '',
      summary: '',
      responsibilities: '',
      requirements: '',
      kpis: '',
      promotionRequirements: '',
      competencies: [],
    });
    setSelectedCompCode('');
    setProfileDialogOpen(true);
  };

  const openEditProfile = (p: JobProfileRecord) => {
    setProfileForm({
      id: p.id,
      code: p.code,
      title: p.title,
      jobFamily: p.jobFamily,
      jobLevelId: String(p.jobLevelId),
      nextProfileId: p.nextProfileId != null ? String(p.nextProfileId) : '',
      salaryP1Default: p.salaryP1Default != null ? String(p.salaryP1Default) : '',
      summary: p.summary || '',
      responsibilities: p.responsibilities || '',
      requirements: p.requirements || '',
      kpis: p.kpis || '',
      promotionRequirements: p.promotionRequirements || '',
      competencies: p.competencies.map((c) => ({
        competencyCode: c.competencyCode,
        competencyName: c.competencyName,
        weight: c.weight,
        targetLevel: c.targetLevel,
      })),
    });
    setSelectedCompCode('');
    setProfileDialogOpen(true);
  };

  const addCompToProfile = () => {
    if (!selectedCompCode) return;
    if (profileForm.competencies.some((c) => c.competencyCode === selectedCompCode)) {
      showToast('Năng lực P2 này đã có trong JD.', 'error');
      return;
    }
    const meta = dictByCode.get(selectedCompCode);
    if (!meta) return;
    setProfileForm((prev) => ({
      ...prev,
      competencies: [
        ...prev.competencies,
        {
          competencyCode: meta.code,
          competencyName: meta.name,
          weight: 20,
          targetLevel: 3,
        },
      ],
    }));
    setSelectedCompCode('');
  };

  const handleSaveProfile = async () => {
    if (!profileForm.title.trim() || (!profileForm.id && !profileForm.code.trim()) || !profileForm.jobLevelId) {
      showToast('Vui lòng nhập đầy đủ mã JD, tên chức danh và ngạch bậc.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      const payload = {
        code: profileForm.code.trim().toUpperCase(),
        title: profileForm.title.trim(),
        jobFamily: profileForm.jobFamily.trim() || 'Chung',
        jobLevelId: Number(profileForm.jobLevelId),
        nextProfileId: profileForm.nextProfileId ? Number(profileForm.nextProfileId) : null,
        ...(canSetSalary
          ? {
              salaryP1Default: profileForm.salaryP1Default ? Number(profileForm.salaryP1Default) : null,
            }
          : {}),
        summary: profileForm.summary.trim() || null,
        responsibilities: profileForm.responsibilities.trim() || null,
        requirements: profileForm.requirements.trim() || null,
        kpis: profileForm.kpis.trim() || null,
        promotionRequirements: profileForm.promotionRequirements.trim() || null,
        competencies: profileForm.competencies.map((c) => ({
          competencyCode: c.competencyCode,
          weight: Number(c.weight || 20),
          targetLevel: Number(c.targetLevel || 3),
        })),
      };
      if (profileForm.id) {
        await orgStructureApi.updateJobProfile(profileForm.id, payload);
        showToast('Đã cập nhật Bản Mô tả Công việc (JD) & Khung P2.', 'success');
      } else {
        await orgStructureApi.createJobProfile(payload);
        showToast('Đã tạo Hồ sơ Chức danh (JD) & Khung P2 mới.', 'success');
      }
      setProfileDialogOpen(false);
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Không thể lưu hồ sơ chức danh.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDeleteProfile = async (p: JobProfileRecord) => {
    if (!window.confirm(`Xóa hồ sơ chức danh "${p.title}" (${p.code})?`)) return;
    try {
      await orgStructureApi.deleteJobProfile(p.id);
      showToast('Đã xóa hồ sơ chức danh.', 'success');
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Không thể xóa hồ sơ chức danh.', 'error');
    }
  };

  const totalCompWeight = profileForm.competencies.reduce((s, c) => s + Number(c.weight || 0), 0);

  const renderTrackRow = (title: string, badgeClass: string, levels: OrgJobLevel[]) => (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <TrendingUp className="size-4 text-primary" />
          {title}
        </CardTitle>
        <CardDescription>
          Bấm vào từng ngạch để điều chỉnh điều kiện lên bậc{canSetSalary ? ' hoặc set khung lương P1' : ''}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap items-stretch gap-2">
          {levels.map((lvl, idx) => {
            const countJds = jobProfiles.filter((p) => p.jobLevelId === lvl.id).length;
            return (
              <div key={lvl.id} className="flex items-center gap-2">
                <div className="flex min-w-[175px] flex-col justify-between rounded-xl border border-border bg-card p-3 shadow-xs hover:border-primary/40">
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <Badge variant="outline" className={`font-bold text-[11px] ${badgeClass}`}>
                        {lvl.gradeCode || lvl.code}
                      </Badge>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEditLevel(lvl)}
                          className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                          title="Chỉnh sửa ngạch / lương P1"
                        >
                          <Edit3 className="size-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="mt-1.5 font-semibold text-sm text-foreground">{lvl.name}</div>
                    {canSetSalary && (
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        P1:{' '}
                        {lvl.salaryP1Min != null || lvl.salaryP1Max != null ? (
                          <strong className="text-emerald-700">
                            {lvl.salaryP1Min ? `${(lvl.salaryP1Min / 1_000_000).toFixed(1)}tr` : '—'} –{' '}
                            {lvl.salaryP1Max ? `${(lvl.salaryP1Max / 1_000_000).toFixed(1)}tr` : '—'}
                          </strong>
                        ) : (
                          <span className="italic">HR chưa set</span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-1.5 text-[11px] text-muted-foreground">
                    <span>{countJds} bản JD</span>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => openNewProfile(lvl.id)}
                        className="font-medium text-primary hover:underline"
                      >
                        + Tạo JD
                      </button>
                    )}
                  </div>
                </div>
                {idx < levels.length - 1 && (
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-5">
      {/* 1. 2-Track Career Ladder */}
      {renderTrackRow(
        'Nhánh Chuyên môn (G1 → G5: Học việc → Nhân viên → Chuyên viên → Chuyên viên chính → Chuyên gia)',
        'border-sky-200 bg-sky-50 text-sky-800',
        icLevels,
      )}
      {renderTrackRow(
        'Nhánh Quản lý (M1 → M7: Tổ trưởng → Phó phòng → Trưởng phòng → Phó GĐ → Giám đốc → TGĐ)',
        'border-amber-200 bg-amber-50 text-amber-800',
        mgmtLevels,
      )}

      {/* 2. Job Profiles (JD + P2 Framework Library) */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="size-4 text-primary" />
              Thư viện Hồ sơ Chức danh, Mô tả Công việc (JD) & Khung P2 yêu cầu ({filteredProfiles.length})
            </CardTitle>
            <CardDescription>
              Mỗi chức danh theo từng ngạch (VD: Nhân viên vs Chuyên viên) có 1 bản JD và bảng P2 yêu cầu riêng. Khi gắn vào Vị trí trên Sơ đồ Tổ chức, JD & P2 tự động đồng bộ sang Phỏng vấn & Đánh giá BM01_P2.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <NativeSelect
              className="w-48"
              value={filterFamily}
              onChange={(e) => setFilterFamily(e.target.value)}
            >
              <option value="">— Tất cả nhóm nghề —</option>
              {families.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </NativeSelect>
            {canEdit && (
              <Button size="sm" onClick={() => openNewProfile()}>
                <Plus className="size-4 mr-1" />
                Tạo JD & Khung P2
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {filteredProfiles.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
              Chưa có Hồ sơ Chức danh (JD) nào. Bấm <strong>"Tạo JD & Khung P2"</strong> để tạo bản Mô tả công việc đầu tiên (VD: <em>Nhân viên Kỹ thuật Dược — G2</em> và <em>Chuyên viên Kỹ thuật Dược — G3</em>).
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredProfiles.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-xs hover:border-primary/40"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className={
                              p.careerTrack === 'MANAGEMENT'
                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                : 'border-sky-200 bg-sky-50 text-sky-800'
                            }
                          >
                            {p.gradeCode || p.jobLevelCode} • {p.jobLevelName}
                          </Badge>
                          <Badge variant="secondary" className="text-[11px]">
                            {p.jobFamily}
                          </Badge>
                        </div>
                        <h4 className="mt-1.5 font-semibold text-foreground">
                          {p.title} <code className="text-xs text-muted-foreground">({p.code})</code>
                        </h4>
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1">
                          <Button size="icon-sm" variant="ghost" onClick={() => openEditProfile(p)}>
                            <Edit3 className="size-3.5" />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            className="text-destructive hover:text-destructive"
                            onClick={() => handleDeleteProfile(p)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      )}
                    </div>

                    {p.responsibilities && (
                      <p className="line-clamp-3 whitespace-pre-line text-xs text-muted-foreground">
                        {p.responsibilities}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                      <Badge variant="outline" className="border-indigo-200 bg-indigo-50 text-indigo-800">
                        <Award className="size-3 mr-1" />
                        P2 yêu cầu: {p.competencies.length} năng lực
                      </Badge>
                      <Badge variant="outline">
                        <Briefcase className="size-3 mr-1" />
                        Đang gắn {p.positionCount} vị trí
                      </Badge>
                      {p.nextProfileTitle && (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <ArrowRight className="size-3" /> Lên bậc: {p.nextProfileTitle}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog: Edit Job Level (HR sets P1 Salary Range & Promotion Criteria) */}
      <Dialog open={Boolean(levelModal)} onOpenChange={(o) => !o && setLevelModal(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Chỉnh sửa Ngạch bậc ({levelModal?.code})</DialogTitle>
            <DialogDescription>
              Thiết lập nhánh lộ trình, thứ tự cấp bậc{canSetSalary ? ' và khung lương ngạch P1 (HR tự set)' : ''}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Mã ngạch (VD: G2, G3, M1)</Label>
                <Input
                  value={levelForm.gradeCode}
                  onChange={(e) => setLevelForm({ ...levelForm, gradeCode: e.target.value.toUpperCase() })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Nhánh lộ trình</Label>
                <NativeSelect
                  value={levelForm.careerTrack}
                  onChange={(e) => setLevelForm({ ...levelForm, careerTrack: e.target.value as CareerTrack })}
                >
                  <option value="IC">Chuyên môn (IC)</option>
                  <option value="MANAGEMENT">Quản lý (MANAGEMENT)</option>
                </NativeSelect>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Tên ngạch bậc *</Label>
              <Input
                value={levelForm.name}
                onChange={(e) => setLevelForm({ ...levelForm, name: e.target.value })}
              />
            </div>
            {canSetSalary && (
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-2.5">
                <div className="space-y-1">
                  <Label className="text-xs">Lương P1 tối thiểu (HR set)</Label>
                  <Input
                    type="number"
                    value={levelForm.salaryP1Min}
                    onChange={(e) => setLevelForm({ ...levelForm, salaryP1Min: e.target.value })}
                    placeholder="Để trống nếu chưa set"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Lương P1 tối đa (HR set)</Label>
                  <Input
                    type="number"
                    value={levelForm.salaryP1Max}
                    onChange={(e) => setLevelForm({ ...levelForm, salaryP1Max: e.target.value })}
                    placeholder="Để trống nếu chưa set"
                  />
                </div>
              </div>
            )}
            <div className="space-y-1">
              <Label className="text-xs">Điều kiện xét lên ngạch kế tiếp</Label>
              <Textarea
                rows={2}
                value={levelForm.promotionCriteria}
                onChange={(e) => setLevelForm({ ...levelForm, promotionCriteria: e.target.value })}
                placeholder="VD: Thâm niên >= 12 tháng, điểm P2 >= 80%..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLevelModal(null)}>
              Hủy
            </Button>
            <Button onClick={handleSaveLevel} disabled={savingLevel}>
              {savingLevel ? 'Đang lưu...' : 'Lưu ngạch bậc'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Create / Edit JD Profile + P2 Competency Framework */}
      <Dialog open={profileDialogOpen} onOpenChange={setProfileDialogOpen}>
        <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Layers className="size-5 text-primary" />
              {profileForm.id ? 'Chỉnh sửa Hồ sơ Chức danh (JD) & Khung P2' : 'Tạo Hồ sơ Chức danh (JD) & Khung P2 mới'}
            </DialogTitle>
            <DialogDescription>
              Soạn Mô tả Công việc chuẩn theo từng ngạch và gắn Bảng Năng lực P2 yêu cầu tương ứng ngay trên 1 màn hình.
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="jd" className="flex min-h-0 flex-1 flex-col">
            <TabsList className="w-fit">
              <TabsTrigger value="jd">1. Mô tả Công việc (JD)</TabsTrigger>
              <TabsTrigger value="p2">
                2. Bảng P2 yêu cầu ({profileForm.competencies.length} năng lực)
              </TabsTrigger>
            </TabsList>

            <div className="mt-3 min-h-0 flex-1 overflow-y-auto pr-1">
              <TabsContent value="jd" className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Mã chức danh / JD *</Label>
                    <Input
                      value={profileForm.code}
                      disabled={Boolean(profileForm.id)}
                      onChange={(e) => setProfileForm({ ...profileForm, code: e.target.value.toUpperCase() })}
                      placeholder="VD: JD_CV_KTD"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-xs">Tên chức danh chuẩn *</Label>
                    <Input
                      value={profileForm.title}
                      onChange={(e) => setProfileForm({ ...profileForm, title: e.target.value })}
                      placeholder="VD: Chuyên viên Kỹ thuật Dược"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Nhóm nghề *</Label>
                    <Input
                      value={profileForm.jobFamily}
                      onChange={(e) => setProfileForm({ ...profileForm, jobFamily: e.target.value })}
                      placeholder="VD: Kỹ thuật Dược, CNTT, Cơ điện..."
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Ngạch bậc *</Label>
                    <NativeSelect
                      value={profileForm.jobLevelId}
                      onChange={(e) => setProfileForm({ ...profileForm, jobLevelId: e.target.value })}
                    >
                      {jobLevels.map((l) => (
                        <option key={l.id} value={l.id}>
                          [{l.gradeCode || l.code}] {l.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Lộ trình lên chức danh kế tiếp</Label>
                    <NativeSelect
                      value={profileForm.nextProfileId}
                      onChange={(e) => setProfileForm({ ...profileForm, nextProfileId: e.target.value })}
                    >
                      <option value="">— Chưa chọn bậc kế tiếp —</option>
                      {jobProfiles
                        .filter((p) => p.id !== profileForm.id)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            [{p.gradeCode || p.jobLevelCode}] {p.title}
                          </option>
                        ))}
                    </NativeSelect>
                  </div>
                </div>

                {canSetSalary && (
                  <div className="space-y-1">
                    <Label className="text-xs">Lương Ngạch P1 tham chiếu (tùy chọn — HR tự set)</Label>
                    <Input
                      type="number"
                      value={profileForm.salaryP1Default}
                      onChange={(e) => setProfileForm({ ...profileForm, salaryP1Default: e.target.value })}
                      placeholder="Để trống nếu HR quản lý riêng ở bảng lương"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <Label className="text-xs">Nhiệm vụ & Trách nhiệm chính (Mô tả công việc)</Label>
                  <Textarea
                    rows={4}
                    value={profileForm.responsibilities}
                    onChange={(e) => setProfileForm({ ...profileForm, responsibilities: e.target.value })}
                    placeholder="- Phân tích, đề xuất và triển khai kỹ thuật công nghệ...&#10;- Xây dựng quy trình, định mức và tối ưu hiệu suất..."
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Yêu cầu năng lực / Bằng cấp / Kinh nghiệm</Label>
                    <Textarea
                      rows={3}
                      value={profileForm.requirements}
                      onChange={(e) => setProfileForm({ ...profileForm, requirements: e.target.value })}
                      placeholder="VD: Đại học Dược chính quy, >= 2 năm kinh nghiệm nhà máy GMP..."
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">KPI đầu ra & Tiêu chuẩn lên bậc</Label>
                    <Textarea
                      rows={3}
                      value={profileForm.kpis}
                      onChange={(e) => setProfileForm({ ...profileForm, kpis: e.target.value })}
                      placeholder="VD: Tỷ lệ giảm hao hụt, hoàn thành kế hoạch cải tiến..."
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="p2" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 p-3">
                  <div className="flex flex-1 items-center gap-2">
                    <NativeSelect
                      className="min-w-[240px] flex-1 bg-card text-xs"
                      value={selectedCompCode}
                      onChange={(e) => setSelectedCompCode(e.target.value)}
                    >
                      <option value="">— Chọn năng lực từ Từ điển 34 năng lực P2 —</option>
                      {dictionary.map((d) => (
                        <option key={d.code} value={d.code}>
                          [{d.code}] {d.name}
                        </option>
                      ))}
                    </NativeSelect>
                    <Button size="sm" onClick={addCompToProfile} disabled={!selectedCompCode}>
                      <Plus className="size-4 mr-1" /> Thêm
                    </Button>
                  </div>
                  <Badge
                    variant="outline"
                    className={
                      totalCompWeight === 100
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-amber-300 bg-amber-50 text-amber-800'
                    }
                  >
                    Tổng trọng số: {totalCompWeight}%
                  </Badge>
                </div>

                {profileForm.competencies.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
                    Chưa gắn tiêu chí P2 nào cho bản Mô tả công việc này.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {profileForm.competencies.map((c, idx) => {
                      const meta = dictByCode.get(c.competencyCode);
                      const lvlMeta = meta?.levels?.find((l) => l.level === c.targetLevel);
                      return (
                        <div key={c.competencyCode} className="rounded-lg border border-border bg-card p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-sm font-semibold">
                              <Badge variant="secondary" className="text-[11px]">
                                {c.competencyCode}
                              </Badge>
                              <span>{c.competencyName}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <NativeSelect
                                className="h-7 w-24 text-xs"
                                value={c.targetLevel}
                                onChange={(e) =>
                                  setProfileForm((prev) => ({
                                    ...prev,
                                    competencies: prev.competencies.map((item, i) =>
                                      i === idx ? { ...item, targetLevel: Number(e.target.value) } : item,
                                    ),
                                  }))
                                }
                              >
                                {[1, 2, 3, 4, 5].map((l) => (
                                  <option key={l} value={l}>
                                    Mức L{l}
                                  </option>
                                ))}
                              </NativeSelect>
                              <Input
                                type="number"
                                min={1}
                                max={100}
                                value={c.weight}
                                onChange={(e) =>
                                  setProfileForm((prev) => ({
                                    ...prev,
                                    competencies: prev.competencies.map((item, i) =>
                                      i === idx ? { ...item, weight: Number(e.target.value) || 0 } : item,
                                    ),
                                  }))
                                }
                                className="h-7 w-16 text-xs"
                              />
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                className="size-7 text-destructive hover:text-destructive"
                                onClick={() =>
                                  setProfileForm((prev) => ({
                                    ...prev,
                                    competencies: prev.competencies.filter((_, i) => i !== idx),
                                  }))
                                }
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </div>
                          {lvlMeta && (
                            <div className="mt-1 text-[11px] text-muted-foreground">
                              <strong>
                                L{lvlMeta.level} ({lvlMeta.title}):
                              </strong>{' '}
                              {lvlMeta.concept}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </TabsContent>
            </div>
          </Tabs>

          <DialogFooter>
            <Button variant="outline" onClick={() => setProfileDialogOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleSaveProfile} disabled={savingProfile}>
              <Save className="size-4 mr-1.5" />
              {savingProfile ? 'Đang lưu...' : 'Lưu Hồ sơ JD & P2'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
