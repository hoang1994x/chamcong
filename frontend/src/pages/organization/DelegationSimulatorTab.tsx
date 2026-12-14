import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  Play,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui/table';
import {
  orgStructureApi,
  type ApprovalRuleStep,
  type ApprovalSimulationResult,
  type EmployeeOption,
  type OrgDelegationRecord,
  type OrgPositionRecord,
} from '../../services/orgStructureApi';

const SIMULATION_PRESETS: Array<{
  key: string;
  label: string;
  description: string;
  steps: ApprovalRuleStep[];
}> = [
  {
    key: 'reporting_to_dept_head',
    label: 'Nghỉ phép / Tăng ca — Leo tuyến báo cáo đến Trưởng phòng (rank ≥ 40)',
    description:
      'NV CNTT nhảy thẳng lên Trưởng phòng KT; NV Cơ điện đi Tổ trưởng → Phó phòng → Trưởng phòng.',
    steps: [
      {
        name: 'Quản lý theo tuyến báo cáo',
        approver_type: 'REPORTING_CHAIN_UNTIL_RANK',
        target_rank: 40,
      },
      { name: 'Phòng Tổ chức / Nhân sự', approver_type: 'FUNCTIONAL_UNIT_HEAD', functional_tag: 'TO_CHUC' },
    ],
  },
  {
    key: 'factory_production',
    label: 'Đề xuất Khối Sản xuất / Nhà máy — Qua Tuyến báo cáo + Lãnh đạo Nhà máy + TGĐ',
    description:
      'Tự động đi qua Phó GĐ Nhà máy (kể cả kiêm nhiệm) và tự gộp trùng nếu trùng Trưởng phòng.',
    steps: [
      { name: 'Quản lý trực tiếp', approver_type: 'REPORTING_LINE', level: 1 },
      { name: 'Trưởng phòng', approver_type: 'ANCESTOR_UNIT_HEAD', unit_type: 'DEPARTMENT' },
      { name: 'Lãnh đạo Nhà máy', approver_type: 'ANCESTOR_UNIT_HEAD', unit_type: 'FACTORY' },
      { name: 'Tổng Giám đốc', approver_type: 'CEO' },
    ],
  },
  {
    key: 'financial_limit',
    label: 'Thanh toán / Tạm ứng — Theo Hạn mức duyệt tài chính + Kế toán',
    description: 'Tự động leo tuyến báo cáo đến cấp có hạn mức duyệt ≥ số tiền đề nghị.',
    steps: [
      { name: 'Quản lý trực tiếp', approver_type: 'REPORTING_LINE', level: 1 },
      { name: 'Cấp duyệt hạn mức tài chính', approver_type: 'FINANCIAL_APPROVER' },
      { name: 'Trưởng phòng Kế toán', approver_type: 'FUNCTIONAL_UNIT_HEAD', functional_tag: 'KE_TOAN' },
    ],
  },
];

interface Props {
  employees: EmployeeOption[];
  positions: OrgPositionRecord[];
  delegations: OrgDelegationRecord[];
  canEdit: boolean;
  onRefresh: () => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export default function DelegationSimulatorTab({
  employees,
  positions,
  delegations,
  canEdit,
  onRefresh,
  showToast,
}: Props) {
  // Simulator state
  const [empSearch, setEmpSearch] = useState('');
  const [selectedEmpCode, setSelectedEmpCode] = useState('');
  const [presetKey, setPresetKey] = useState(SIMULATION_PRESETS[0].key);
  const [amount, setAmount] = useState('15000000');
  const [simulating, setSimulating] = useState(false);
  const [simResult, setSimResult] = useState<ApprovalSimulationResult | null>(null);

  // Delegation dialog state
  const [delegOpen, setDelegOpen] = useState(false);
  const [savingDeleg, setSavingDeleg] = useState(false);
  const [delegForm, setDelegForm] = useState({
    delegatorUserId: '',
    delegateUserId: '',
    positionId: '',
    startAt: new Date().toISOString().slice(0, 16),
    endAt: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 16),
    reason: '',
  });

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return employees.slice(0, 100);
    return employees
      .filter(
        (e) =>
          e.employeeName.toLowerCase().includes(q) ||
          e.employeeCode.toLowerCase().includes(q) ||
          (e.departmentName || '').toLowerCase().includes(q),
      )
      .slice(0, 100);
  }, [employees, empSearch]);

  // Unique users who currently hold positions (so we have valid userId for delegation)
  const positionHolders = useMemo(() => {
    const map = new Map<number, { userId: number; employeeCode: string; employeeName: string }>();
    for (const p of positions) {
      for (const a of p.assignees) {
        if (a.userId != null && !map.has(a.userId)) {
          map.set(a.userId, {
            userId: a.userId,
            employeeCode: a.employeeCode,
            employeeName: a.employeeName,
          });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.employeeName.localeCompare(b.employeeName, 'vi'));
  }, [positions]);

  const handleSimulate = async () => {
    if (!selectedEmpCode) {
      showToast('Vui lòng chọn nhân sự để chạy mô phỏng.', 'error');
      return;
    }
    const preset = SIMULATION_PRESETS.find((p) => p.key === presetKey) || SIMULATION_PRESETS[0];
    setSimulating(true);
    try {
      const res = await orgStructureApi.simulateApproval({
        userIdOrCode: selectedEmpCode,
        steps: preset.steps,
        amount: amount ? Number(amount) : undefined,
      });
      setSimResult(res);
    } catch (err: any) {
      showToast(err?.message || 'Lỗi khi chạy mô phỏng luồng duyệt.', 'error');
    } finally {
      setSimulating(false);
    }
  };

  const handleCreateDelegation = async () => {
    if (!delegForm.delegatorUserId || !delegForm.delegateUserId) {
      showToast('Vui lòng chọn đầy đủ người ủy quyền và người nhận ủy quyền.', 'error');
      return;
    }
    setSavingDeleg(true);
    try {
      await orgStructureApi.createDelegation({
        delegatorUserId: Number(delegForm.delegatorUserId),
        delegateUserId: Number(delegForm.delegateUserId),
        positionId: delegForm.positionId ? Number(delegForm.positionId) : null,
        startAt: delegForm.startAt.replace('T', ' ') + ':00',
        endAt: delegForm.endAt.replace('T', ' ') + ':00',
        reason: delegForm.reason.trim() || null,
      });
      showToast('Đã tạo ủy quyền phê duyệt tạm thời.', 'success');
      setDelegOpen(false);
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Không thể tạo ủy quyền.', 'error');
    } finally {
      setSavingDeleg(false);
    }
  };

  const handleRevoke = async (id: number) => {
    if (!window.confirm('Thu hồi ủy quyền phê duyệt này?')) return;
    try {
      await orgStructureApi.revokeDelegation(id);
      showToast('Đã thu hồi ủy quyền.', 'success');
      await onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Không thể thu hồi ủy quyền.', 'error');
    }
  };

  const activePreset = SIMULATION_PRESETS.find((p) => p.key === presetKey) || SIMULATION_PRESETS[0];

  return (
    <div className="space-y-6">
      {/* 1. Approval Workflow Simulator */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <GitBranch className="size-4 text-primary" />
            Kiểm thử Luồng Phê duyệt Động (Approval Simulator)
          </CardTitle>
          <CardDescription>
            Kiểm tra trước chuỗi người duyệt thực tế từ sơ đồ tổ chức & kiêm nhiệm (người kiêm nhiệm mặc định dùng vị trí có cấp bậc cao nhất).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-12">
            <div className="space-y-1.5 md:col-span-4">
              <Label>Người tạo đề xuất</Label>
              <Input
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder="Lọc mã NV hoặc họ tên..."
                className="mb-1.5"
              />
              <NativeSelect
                value={selectedEmpCode}
                onChange={(e) => setSelectedEmpCode(e.target.value)}
              >
                <option value="">— Chọn nhân sự —</option>
                {filteredEmployees.map((e) => (
                  <option key={e.employeeCode} value={e.employeeCode}>
                    {e.employeeCode} — {e.employeeName} ({e.departmentName || '—'})
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5 md:col-span-5">
              <Label>Kịch bản quy trình duyệt</Label>
              <NativeSelect value={presetKey} onChange={(e) => setPresetKey(e.target.value)}>
                {SIMULATION_PRESETS.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </NativeSelect>
              <p className="text-xs text-muted-foreground">{activePreset.description}</p>
            </div>

            <div className="space-y-1.5 md:col-span-3">
              <Label>Số tiền giả lập (VNĐ)</Label>
              <Input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="VD: 15000000"
              />
              <Button className="w-full mt-1.5" onClick={handleSimulate} disabled={simulating}>
                <Play className="size-4 mr-1.5" />
                {simulating ? 'Đang mô phỏng...' : 'Chạy mô phỏng'}
              </Button>
            </div>
          </div>

          {simResult && (
            <div className="space-y-4 rounded-xl border border-border bg-muted/30 p-4">
              {/* Requester context */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <div className="text-xs text-muted-foreground">Ngữ cảnh người tạo đơn</div>
                  <div className="font-semibold text-foreground">
                    {simResult.requester.employeeName} ({simResult.requester.employeeCode})
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-muted-foreground">Vị trí áp dụng (ưu tiên cấp bậc cao nhất)</div>
                  <Badge variant="secondary" className="mt-0.5">
                    {simResult.requester.activePositionTitle || 'Chưa gán vị trí'} —{' '}
                    {simResult.requester.activeOrgUnitName || '—'}
                    {simResult.requester.rankOrder != null && ` (rank ${simResult.requester.rankOrder})`}
                  </Badge>
                </div>
              </div>

              {/* Final resolved chain */}
              <div>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Chuỗi phê duyệt thực tế ({simResult.finalSteps.length} bước)
                </div>
                {simResult.finalSteps.length === 0 ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    Chưa có bước duyệt nào được gán người ngồi ghế (kiểm tra các ghế trống trong nhật ký bên dưới).
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {simResult.finalSteps.map((step, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <div className="rounded-lg border border-emerald-200 bg-card px-3 py-2 shadow-xs">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="size-3.5" />
                            Bước {step.stepOrder}: {step.label}
                          </div>
                          <div className="mt-0.5 font-medium text-foreground">
                            {step.employeeName}{' '}
                            <span className="text-xs text-muted-foreground">({step.employeeCode})</span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap gap-1">
                            {step.positionTitles.map((t) => (
                              <Badge key={t} variant="outline" className="text-[11px]">
                                {t}
                              </Badge>
                            ))}
                            {step.mergedRoles && step.mergedRoles.length > 1 && (
                              <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 text-[11px]">
                                Gộp kiêm nhiệm ({step.mergedRoles.length} vai trò)
                              </Badge>
                            )}
                            {step.delegatedFromName && (
                              <Badge className="bg-purple-100 text-purple-800 hover:bg-purple-100 text-[11px]">
                                Ủy quyền từ {step.delegatedFromName}
                              </Badge>
                            )}
                          </div>
                        </div>
                        {idx < simResult.finalSteps.length - 1 && (
                          <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Resolution trace */}
              <div>
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Nhật ký phân giải chi tiết
                </div>
                <div className="space-y-1 text-xs">
                  {simResult.trace.map((t, i) => (
                    <div
                      key={i}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/70 bg-background px-3 py-1.5"
                    >
                      <div className="flex items-center gap-2">
                        {t.status === 'RESOLVED' ? (
                          <CheckCircle2 className="size-3.5 text-emerald-600" />
                        ) : t.status === 'VACANT_POSITION' ? (
                          <AlertTriangle className="size-3.5 text-amber-600" />
                        ) : (
                          <UserCheck className="size-3.5 text-indigo-600" />
                        )}
                        <span className="font-medium">{t.label}</span>
                        <span className="text-muted-foreground">— {t.reason}</span>
                      </div>
                      <Badge variant="outline" className="text-[10px]">
                        {t.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Delegations Management */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="size-4 text-primary" />
              Ủy quyền Phê duyệt Tạm thời
            </CardTitle>
            <CardDescription>
              Khi Trưởng phòng / Giám đốc nghỉ phép hoặc đi công tác, đơn từ tự động chuyển cho người được ủy quyền.
            </CardDescription>
          </div>
          {canEdit && (
            <Button size="sm" onClick={() => setDelegOpen(true)}>
              <Plus className="size-4 mr-1" />
              Tạo ủy quyền
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Người ủy quyền</TableHead>
                  <TableHead>Người nhận ủy quyền</TableHead>
                  <TableHead>Phạm vi vị trí</TableHead>
                  <TableHead>Hiệu lực</TableHead>
                  <TableHead>Lý do</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  {canEdit && <TableHead className="w-[80px] text-right">Hủy</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {delegations.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={canEdit ? 7 : 6} className="py-8 text-center text-muted-foreground">
                      Chưa có ủy quyền phê duyệt nào.
                    </TableCell>
                  </TableRow>
                ) : (
                  delegations.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="font-medium">
                        {d.delegatorName}{' '}
                        {d.delegatorCode && (
                          <span className="text-xs text-muted-foreground">({d.delegatorCode})</span>
                        )}
                      </TableCell>
                      <TableCell className="font-medium text-primary">
                        {d.delegateName}{' '}
                        {d.delegateCode && (
                          <span className="text-xs text-muted-foreground">({d.delegateCode})</span>
                        )}
                      </TableCell>
                      <TableCell>{d.positionTitle || 'Tất cả vị trí'}</TableCell>
                      <TableCell className="text-xs">
                        {d.startAt.slice(0, 16).replace('T', ' ')} → {d.endAt.slice(0, 16).replace('T', ' ')}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{d.reason || '—'}</TableCell>
                      <TableCell>
                        <Badge variant={d.isActive ? 'default' : 'secondary'}>
                          {d.isActive ? 'Đang bật' : 'Đã thu hồi'}
                        </Badge>
                      </TableCell>
                      {canEdit && (
                        <TableCell className="text-right">
                          {d.isActive && (
                            <Button
                              size="icon-sm"
                              variant="ghost"
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleRevoke(d.id)}
                              title="Thu hồi ủy quyền"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Create Delegation Dialog */}
      <Dialog open={delegOpen} onOpenChange={setDelegOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Tạo ủy quyền phê duyệt tạm thời</DialogTitle>
            <DialogDescription>
              Trong khoảng thời gian hiệu lực, mọi đề xuất cần duyệt của người ủy quyền sẽ chuyển sang người nhận.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 py-2">
            <div className="space-y-1.5">
              <Label>Người ủy quyền *</Label>
              <NativeSelect
                value={delegForm.delegatorUserId}
                onChange={(e) => setDelegForm({ ...delegForm, delegatorUserId: e.target.value })}
              >
                <option value="">— Chọn người ủy quyền —</option>
                {positionHolders.map((u) => (
                  <option key={u.userId} value={u.userId}>
                    {u.employeeCode} — {u.employeeName}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label>Người nhận ủy quyền *</Label>
              <NativeSelect
                value={delegForm.delegateUserId}
                onChange={(e) => setDelegForm({ ...delegForm, delegateUserId: e.target.value })}
              >
                <option value="">— Chọn người nhận —</option>
                {positionHolders.map((u) => (
                  <option key={u.userId} value={u.userId}>
                    {u.employeeCode} — {u.employeeName}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label>Áp dụng cho vị trí</Label>
              <NativeSelect
                value={delegForm.positionId}
                onChange={(e) => setDelegForm({ ...delegForm, positionId: e.target.value })}
              >
                <option value="">— Tất cả vị trí đang đảm nhiệm —</option>
                {positions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.orgUnitName})
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Từ thời điểm *</Label>
                <Input
                  type="datetime-local"
                  value={delegForm.startAt}
                  onChange={(e) => setDelegForm({ ...delegForm, startAt: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Đến thời điểm *</Label>
                <Input
                  type="datetime-local"
                  value={delegForm.endAt}
                  onChange={(e) => setDelegForm({ ...delegForm, endAt: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Lý do ủy quyền</Label>
              <Input
                value={delegForm.reason}
                onChange={(e) => setDelegForm({ ...delegForm, reason: e.target.value })}
                placeholder="VD: Đi công tác nhà máy, nghỉ phép năm..."
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDelegOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateDelegation} disabled={savingDeleg}>
              {savingDeleg ? 'Đang lưu...' : 'Xác nhận ủy quyền'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
