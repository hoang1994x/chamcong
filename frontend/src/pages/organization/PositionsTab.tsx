import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  Crown,
  Edit3,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import JobLevelsDialog from './JobLevelsDialog';
import PositionP2Modal from './PositionP2Modal';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Checkbox } from '../../components/ui/checkbox';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui/table';
import {
  ASSIGNMENT_TYPE_LABELS,
  orgStructureApi,
  UNIT_TYPE_LABELS,
  type AssignmentType,
  type EmployeeOption,
  type JobProfileRecord,
  type OrgJobLevel,
  type OrgPositionRecord,
  type OrgUnitNode,
} from '../../services/orgStructureApi';

interface Props {
  units: OrgUnitNode[];
  positions: OrgPositionRecord[];
  jobLevels: OrgJobLevel[];
  jobProfiles?: JobProfileRecord[];
  employees: EmployeeOption[];
  selectedUnitId: number | null;
  onSelectUnitId: (id: number | null) => void;
  canEdit: boolean;
  onRefresh: () => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

const ASSIGNMENT_BADGE_STYLE: Record<AssignmentType, string> = {
  PRIMARY: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  CONCURRENT: 'bg-amber-50 text-amber-800 border-amber-300',
  ACTING: 'bg-purple-50 text-purple-800 border-purple-200',
  SECONDMENT: 'bg-sky-50 text-sky-800 border-sky-200',
};

export default function PositionsTab({
  units,
  positions,
  jobLevels,
  jobProfiles = [],
  employees,
  selectedUnitId,
  onSelectUnitId,
  canEdit,
  onRefresh,
  showToast,
}: Props) {
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [jobLevelsOpen, setJobLevelsOpen] = useState(false);
  const [p2PositionId, setP2PositionId] = useState<number | null>(null);

  // Position form dialog
  const [posDialogOpen, setPosDialogOpen] = useState(false);
  const [posForm, setPosForm] = useState({
    id: null as number | null,
    code: '',
    title: '',
    orgUnitId: '',
    jobLevelId: '',
    jobProfileId: '',
    reportsToPositionId: '',
    headcountLimit: '1',
    financialApprovalLimit: '',
    isUnitHead: false,
    isUnitDeputy: false,
  });

  // Assign employee dialog
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [assignTargetPos, setAssignTargetPos] = useState<OrgPositionRecord | null>(null);
  const [empSearch, setEmpSearch] = useState('');
  const [assignForm, setAssignForm] = useState({
    employeeCode: '',
    assignmentType: 'PRIMARY' as AssignmentType,
    decisionNumber: '',
    effectiveFrom: new Date().toISOString().slice(0, 10),
    note: '',
    replaceExistingPrimary: true,
  });

  const filteredPositions = useMemo(() => {
    const selectedUnit = selectedUnitId ? units.find((u) => u.id === selectedUnitId) : null;
    const q = search.trim().toLowerCase();

    return positions.filter((p) => {
      if (selectedUnit) {
        const unitObj = units.find((u) => u.id === p.orgUnitId);
        if (!unitObj || !unitObj.treePath.startsWith(selectedUnit.treePath)) {
          return false;
        }
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.orgUnitName.toLowerCase().includes(q) ||
        (p.reportsToPositionTitle || '').toLowerCase().includes(q) ||
        p.assignees.some(
          (a) =>
            a.employeeName.toLowerCase().includes(q) ||
            a.employeeCode.toLowerCase().includes(q),
        )
      );
    });
  }, [positions, units, selectedUnitId, search]);

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return employees.slice(0, 80);
    return employees
      .filter(
        (e) =>
          e.employeeName.toLowerCase().includes(q) ||
          e.employeeCode.toLowerCase().includes(q) ||
          (e.departmentName || '').toLowerCase().includes(q),
      )
      .slice(0, 80);
  }, [employees, empSearch]);

  const openCreatePos = () => {
    const defaultLevel = jobLevels.find((l) => l.code === 'STAFF') || jobLevels[0];
    setPosForm({
      id: null,
      code: '',
      title: '',
      orgUnitId: selectedUnitId ? String(selectedUnitId) : String(units[0]?.id || ''),
      jobLevelId: defaultLevel ? String(defaultLevel.id) : '',
      jobProfileId: '',
      reportsToPositionId: '',
      headcountLimit: '1',
      financialApprovalLimit: '',
      isUnitHead: false,
      isUnitDeputy: false,
    });
    setPosDialogOpen(true);
  };

  const openEditPos = (p: OrgPositionRecord) => {
    setPosForm({
      id: p.id,
      code: p.code,
      title: p.title,
      orgUnitId: String(p.orgUnitId),
      jobLevelId: String(p.jobLevelId),
      jobProfileId: p.jobProfileId != null ? String(p.jobProfileId) : '',
      reportsToPositionId: p.reportsToPositionId != null ? String(p.reportsToPositionId) : '',
      headcountLimit: String(p.headcountLimit || 1),
      financialApprovalLimit: p.financialApprovalLimit != null ? String(p.financialApprovalLimit) : '',
      isUnitHead: p.isUnitHead,
      isUnitDeputy: p.isUnitDeputy,
    });
    setPosDialogOpen(true);
  };

  const handleSavePos = async () => {
    if (!posForm.title.trim() || (!posForm.id && !posForm.code.trim()) || !posForm.orgUnitId || !posForm.jobLevelId) {
      showToast('Vui lòng nhập đầy đủ mã, tên chức danh, đơn vị và cấp bậc.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: posForm.title.trim(),
        orgUnitId: Number(posForm.orgUnitId),
        jobLevelId: Number(posForm.jobLevelId),
        jobProfileId: posForm.jobProfileId ? Number(posForm.jobProfileId) : null,
        reportsToPositionId: posForm.reportsToPositionId ? Number(posForm.reportsToPositionId) : null,
        headcountLimit: Number(posForm.headcountLimit || 1),
        financialApprovalLimit: posForm.financialApprovalLimit ? Number(posForm.financialApprovalLimit) : null,
        isUnitHead: posForm.isUnitHead,
        isUnitDeputy: posForm.isUnitDeputy,
      };
      if (posForm.id) {
        await orgStructureApi.updatePosition(posForm.id, payload);
        showToast('Đã cập nhật vị trí & tuyến báo cáo.', 'success');
      } else {
        await orgStructureApi.createPosition({
          code: posForm.code.trim().toUpperCase(),
          ...payload,
        });
        showToast('Đã tạo vị trí định biên mới.', 'success');
      }
      setPosDialogOpen(false);
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Không thể lưu vị trí.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePos = async (p: OrgPositionRecord) => {
    if (!window.confirm(`Vô hiệu hóa vị trí "${p.title}" (${p.code})?`)) return;
    try {
      await orgStructureApi.deletePosition(p.id);
      showToast(`Đã vô hiệu hóa vị trí ${p.title}.`, 'success');
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Không thể xóa vị trí.', 'error');
    }
  };

  const openAssignDialog = (pos: OrgPositionRecord) => {
    setAssignTargetPos(pos);
    setEmpSearch('');
    setAssignForm({
      employeeCode: '',
      assignmentType: pos.isUnitHead ? 'PRIMARY' : 'PRIMARY',
      decisionNumber: '',
      effectiveFrom: new Date().toISOString().slice(0, 10),
      note: '',
      replaceExistingPrimary: true,
    });
    setAssignDialogOpen(true);
  };

  const handleAssign = async () => {
    if (!assignTargetPos || !assignForm.employeeCode) {
      showToast('Vui lòng chọn nhân sự cần bổ nhiệm.', 'error');
      return;
    }
    setSaving(true);
    try {
      await orgStructureApi.assignEmployee({
        employeeCode: assignForm.employeeCode,
        positionId: assignTargetPos.id,
        assignmentType: assignForm.assignmentType,
        decisionNumber: assignForm.decisionNumber.trim() || null,
        effectiveFrom: assignForm.effectiveFrom,
        note: assignForm.note.trim() || null,
        replaceExistingPrimary: assignForm.assignmentType === 'PRIMARY' && assignForm.replaceExistingPrimary,
      });
      showToast('Đã bổ nhiệm nhân sự vào vị trí.', 'success');
      setAssignDialogOpen(false);
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Không thể bổ nhiệm nhân sự.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEndAssignment = async (assignmentId: number, empName: string, posTitle: string) => {
    if (!window.confirm(`Kết thúc phân công của ${empName} tại vị trí "${posTitle}"?`)) return;
    try {
      await orgStructureApi.endAssignment(assignmentId);
      showToast('Đã kết thúc phân công (lịch sử vẫn được lưu).', 'success');
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Không thể kết thúc phân công.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm chức danh, mã vị trí, nhân sự..."
              className="pl-9"
            />
          </div>
          <NativeSelect
            className="w-64"
            value={selectedUnitId ?? ''}
            onChange={(e) => onSelectUnitId(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">— Tất cả đơn vị (toàn công ty) —</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {'— '.repeat(u.treeLevel)}
                {u.name} ({UNIT_TYPE_LABELS[u.unitType]})
              </option>
            ))}
          </NativeSelect>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setJobLevelsOpen(true)}>
              <Award className="size-4 mr-1" />
              Quản lý Cấp bậc chức vụ ({jobLevels.length})
            </Button>
            <Button size="sm" onClick={openCreatePos}>
              <Plus className="size-4 mr-1" />
              Thêm vị trí định biên
            </Button>
          </div>
        )}
      </div>

      {/* Positions table */}
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="min-w-[210px]">Vị trí / Chức danh</TableHead>
              <TableHead className="min-w-[160px]">Đơn vị</TableHead>
              <TableHead className="min-w-[130px]">Cấp bậc</TableHead>
              <TableHead className="min-w-[190px]">Báo cáo trực tiếp cho</TableHead>
              <TableHead className="min-w-[240px]">Nhân sự đảm nhiệm (Chính / Kiêm nhiệm)</TableHead>
              {canEdit && <TableHead className="w-[120px] text-right">Thao tác</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredPositions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canEdit ? 6 : 5} className="py-10 text-center text-muted-foreground">
                  Chưa có vị trí nào khớp bộ lọc.
                </TableCell>
              </TableRow>
            ) : (
              filteredPositions.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="flex items-center gap-1.5 font-medium text-foreground">
                      {p.isUnitHead && (
                        <Crown className="size-3.5 shrink-0 text-amber-500" aria-label="Đứng đầu đơn vị" />
                      )}
                      <span>{p.title}</span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <code>{p.code}</code>
                      {p.jobProfileCode && (
                        <>
                          <span>•</span>
                          <span className="font-medium text-sky-700" title={`Kế thừa JD & P2 từ ${p.jobProfileTitle}`}>
                            JD: {p.jobProfileCode}
                          </span>
                        </>
                      )}
                      <span>•</span>
                      <span>
                        Định biên: {p.assignees.length}/{p.headcountLimit}
                      </span>
                      <span>•</span>
                      <span
                        className={
                          (p.p2CompetencyCount || 0) > 0
                            ? 'font-medium text-indigo-700'
                            : 'text-amber-700'
                        }
                      >
                        P2: {p.p2CompetencyCount || 0} tiêu chí
                      </span>
                      {p.financialApprovalLimit != null && (
                        <>
                          <span>•</span>
                          <span className="text-emerald-700">
                            Duyệt ≤ {p.financialApprovalLimit.toLocaleString('vi-VN')}đ
                          </span>
                        </>
                      )}
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="text-sm font-medium">{p.orgUnitName}</div>
                    <div className="text-xs text-muted-foreground">
                      {UNIT_TYPE_LABELS[p.orgUnitType]}
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="flex flex-col items-start gap-1">
                      <Badge variant="outline" className="text-xs">
                        {p.jobLevelName} ({p.rankOrder})
                      </Badge>
                      {p.gradeName && (
                        <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white text-[10px]">
                          {p.gradeName} {p.gradeCode ? `(${p.gradeCode})` : ''}
                        </Badge>
                      )}
                    </div>
                  </TableCell>

                  <TableCell>
                    {p.reportsToPositionTitle ? (
                      <div className="inline-flex items-center gap-1 text-sm text-primary font-medium">
                        <ArrowUpRight className="size-3.5 shrink-0" />
                        <span>{p.reportsToPositionTitle}</span>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground italic">Cấp cao nhất</span>
                    )}
                  </TableCell>

                  <TableCell>
                    {p.assignees.length === 0 ? (
                      <span className="text-xs text-amber-700 italic">Đang trống ghế</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {p.assignees.map((a) => (
                          <span
                            key={a.assignmentId}
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${
                              ASSIGNMENT_BADGE_STYLE[a.assignmentType]
                            }`}
                          >
                            <strong>{a.employeeName}</strong>
                            <span className="opacity-75">({a.employeeCode})</span>
                            {a.assignmentType !== 'PRIMARY' && (
                              <span className="font-semibold">
                                [{ASSIGNMENT_TYPE_LABELS[a.assignmentType]}]
                              </span>
                            )}
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => handleEndAssignment(a.assignmentId, a.employeeName, p.title)}
                                className="ml-0.5 rounded-full p-0.5 hover:bg-black/10"
                                title="Kết thúc phân công này"
                              >
                                <X className="size-3" />
                              </button>
                            )}
                          </span>
                        ))}
                      </div>
                    )}
                  </TableCell>

                  {canEdit && (
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs text-indigo-700 border-indigo-200 hover:bg-indigo-50"
                          onClick={() => setP2PositionId(p.id)}
                          title="Cấu hình Khung Năng lực P2 cho vị trí này"
                        >
                          <Award className="size-3.5 mr-1" />
                          P2
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="outline"
                          onClick={() => openAssignDialog(p)}
                          title="Bổ nhiệm / Gắn kiêm nhiệm nhân sự"
                        >
                          <UserPlus className="size-3.5" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => openEditPos(p)}
                          title="Sửa vị trí & tuyến báo cáo"
                        >
                          <Edit3 className="size-3.5" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDeletePos(p)}
                          title="Vô hiệu hóa vị trí"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Create / Edit Position Dialog */}
      <Dialog open={posDialogOpen} onOpenChange={setPosDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{posForm.id ? 'Chỉnh sửa vị trí & Tuyến báo cáo' : 'Thêm vị trí định biên mới'}</DialogTitle>
            <DialogDescription>
              Thiết lập tuyến báo cáo trực tiếp (VD: Nhóm CNTT trỏ thẳng lên Trưởng phòng Kỹ thuật, bỏ qua Phó phòng).
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Mã vị trí *</Label>
                <Input
                  value={posForm.code}
                  disabled={Boolean(posForm.id)}
                  onChange={(e) => setPosForm({ ...posForm, code: e.target.value.toUpperCase() })}
                  placeholder="VD: POS_PGD_NM, POS_NV_CNTT"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Cấp bậc chức vụ *</Label>
                <NativeSelect
                  value={posForm.jobLevelId}
                  onChange={(e) => setPosForm({ ...posForm, jobLevelId: e.target.value })}
                >
                  {jobLevels.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} (rank {l.rankOrder})
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Tên chức danh / vị trí *</Label>
              <Input
                value={posForm.title}
                onChange={(e) => setPosForm({ ...posForm, title: e.target.value })}
                placeholder="VD: Phó Giám đốc Nhà máy, Tổ trưởng Tổ Cơ điện..."
              />
            </div>

            <div className="space-y-1.5">
              <Label>Gắn Hồ sơ Chức danh chuẩn (JD & Khung P2 yêu cầu)</Label>
              <NativeSelect
                value={posForm.jobProfileId}
                onChange={(e) => {
                  const id = e.target.value;
                  const jp = jobProfiles.find((x) => String(x.id) === id);
                  setPosForm((prev) => ({
                    ...prev,
                    jobProfileId: id,
                    jobLevelId: jp ? String(jp.jobLevelId) : prev.jobLevelId,
                    title: prev.title || jp?.title || '',
                  }));
                }}
              >
                <option value="">— Không gắn JD chuẩn (cấu hình riêng) —</option>
                {jobProfiles.map((jp) => (
                  <option key={jp.id} value={jp.id}>
                    [{jp.gradeName || jp.jobLevelName}] {jp.title}
                    {jp.orgUnitName ? ` — ${jp.orgUnitName}` : ''} ({jp.competencies.length} P2)
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label>Thuộc đơn vị *</Label>
              <NativeSelect
                value={posForm.orgUnitId}
                onChange={(e) => setPosForm({ ...posForm, orgUnitId: e.target.value })}
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {'— '.repeat(u.treeLevel)}
                    {u.name}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label>Báo cáo trực tiếp cho (Tuyến phê duyệt cấp trên)</Label>
              <NativeSelect
                value={posForm.reportsToPositionId}
                onChange={(e) => setPosForm({ ...posForm, reportsToPositionId: e.target.value })}
              >
                <option value="">— Không (Cấp cao nhất) —</option>
                {positions
                  .filter((p) => p.id !== posForm.id)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} — {p.orgUnitName} (rank {p.rankOrder})
                    </option>
                  ))}
              </NativeSelect>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Định biên nhân sự</Label>
                <Input
                  type="number"
                  min={1}
                  value={posForm.headcountLimit}
                  onChange={(e) => setPosForm({ ...posForm, headcountLimit: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Hạn mức duyệt tài chính (VNĐ)</Label>
                <Input
                  type="number"
                  min={0}
                  value={posForm.financialApprovalLimit}
                  onChange={(e) => setPosForm({ ...posForm, financialApprovalLimit: e.target.value })}
                  placeholder="Bỏ trống nếu không giới hạn"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox
                  checked={posForm.isUnitHead}
                  onCheckedChange={(v) => setPosForm({ ...posForm, isUnitHead: Boolean(v) })}
                />
                <span>Là vị trí Đứng đầu đơn vị (Trưởng phòng / GĐ)</span>
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox
                  checked={posForm.isUnitDeputy}
                  onCheckedChange={(v) => setPosForm({ ...posForm, isUnitDeputy: Boolean(v) })}
                />
                <span>Là vị trí Cấp phó đơn vị</span>
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPosDialogOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleSavePos} disabled={saving}>
              {saving ? 'Đang lưu...' : posForm.id ? 'Lưu thay đổi' : 'Tạo vị trí'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Employee (Primary / Concurrent) Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Bổ nhiệm / Gắn kiêm nhiệm nhân sự</DialogTitle>
            <DialogDescription>
              Vị trí: <strong>{assignTargetPos?.title}</strong> ({assignTargetPos?.orgUnitName})
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 py-2">
            <div className="space-y-1.5">
              <Label>Tìm & chọn nhân sự *</Label>
              <Input
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder="Gõ mã NV hoặc tên nhân sự để lọc nhanh..."
              />
              <NativeSelect
                value={assignForm.employeeCode}
                onChange={(e) => setAssignForm({ ...assignForm, employeeCode: e.target.value })}
              >
                <option value="">— Chọn nhân sự —</option>
                {filteredEmployees.map((e) => (
                  <option key={e.employeeCode} value={e.employeeCode}>
                    {e.employeeCode} — {e.employeeName} ({e.departmentName || 'Chưa phân bổ'})
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Hình thức bổ nhiệm *</Label>
                <NativeSelect
                  value={assignForm.assignmentType}
                  onChange={(e) =>
                    setAssignForm({ ...assignForm, assignmentType: e.target.value as AssignmentType })
                  }
                >
                  <option value="PRIMARY">Chính thức (PRIMARY)</option>
                  <option value="CONCURRENT">Kiêm nhiệm (CONCURRENT)</option>
                  <option value="ACTING">Quyền / Phụ trách (ACTING)</option>
                  <option value="SECONDMENT">Biệt phái (SECONDMENT)</option>
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Ngày hiệu lực *</Label>
                <Input
                  type="date"
                  value={assignForm.effectiveFrom}
                  onChange={(e) => setAssignForm({ ...assignForm, effectiveFrom: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Số quyết định bổ nhiệm</Label>
              <Input
                value={assignForm.decisionNumber}
                onChange={(e) => setAssignForm({ ...assignForm, decisionNumber: e.target.value })}
                placeholder="VD: 104-26/QĐ-DK"
              />
            </div>

            {assignForm.assignmentType === 'PRIMARY' && (
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox
                  checked={assignForm.replaceExistingPrimary}
                  onCheckedChange={(v) =>
                    setAssignForm({ ...assignForm, replaceExistingPrimary: Boolean(v) })
                  }
                />
                <span>Tự động kết thúc vị trí chính thức cũ của nhân sự này (lưu lịch sử)</span>
              </label>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignDialogOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleAssign} disabled={saving}>
              {saving ? 'Đang lưu...' : 'Xác nhận bổ nhiệm'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Job Levels (Chức vụ / Rank) CRUD Dialog */}
      <JobLevelsDialog
        open={jobLevelsOpen}
        onOpenChange={setJobLevelsOpen}
        jobLevels={jobLevels}
        onSaved={onRefresh}
        showToast={showToast}
      />

      {/* Position P2 Competency Framework Modal */}
      <PositionP2Modal
        positionId={p2PositionId}
        open={Boolean(p2PositionId)}
        onOpenChange={(open) => {
          if (!open) setP2PositionId(null);
        }}
        onSaved={onRefresh}
        showToast={showToast}
      />
    </div>
  );
}
