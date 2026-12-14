import { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  CalendarClock,
  ExternalLink,
  FileCheck2,
  FileText,
  History,
  Plus,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { API_HOST } from '../api';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { NativeSelect } from './ui/native-select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import useToast from '../hooks/useToast';
import {
  CONTRACT_TYPE_LABELS,
  DOC_TYPE_LABELS,
  hrLifecycleApi,
  uploadHrFile,
  type ContractType,
  type Employee360Profile,
  type HrDocType,
} from '../services/hrLifecycleApi';

interface Props {
  employeeCode: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canEdit?: boolean;
}

export default function Employee360Dialog({
  employeeCode,
  open,
  onOpenChange,
  canEdit = false,
}: Props) {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<Employee360Profile | null>(null);

  // Quick add contract state
  const [showAddContract, setShowAddContract] = useState(false);
  const [contractForm, setContractForm] = useState({
    contractNumber: '',
    contractType: 'FIXED_12M' as ContractType,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    baseSalary: '',
    insuranceSalary: '',
  });

  // Quick add document state
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docType, setDocType] = useState<HrDocType>('ID_CARD');
  const [docTitle, setDocTitle] = useState('');

  const load = useCallback(async () => {
    if (!employeeCode) return;
    setLoading(true);
    try {
      const data = await hrLifecycleApi.getEmployee360(employeeCode);
      setProfile(data);
    } catch (err: any) {
      showToast(err?.message || 'Không thể tải hồ sơ 360°.', 'error');
    } finally {
      setLoading(false);
    }
  }, [employeeCode, showToast]);

  useEffect(() => {
    if (open && employeeCode) {
      void load();
      setShowAddContract(false);
    }
  }, [open, employeeCode, load]);

  const handleCreateContract = async () => {
    if (!employeeCode || !contractForm.contractNumber.trim()) {
      showToast('Vui lòng nhập số hợp đồng.', 'error');
      return;
    }
    try {
      await hrLifecycleApi.createContract({
        employeeCode,
        contractNumber: contractForm.contractNumber.trim(),
        contractType: contractForm.contractType,
        startDate: contractForm.startDate,
        endDate: contractForm.endDate || null,
        baseSalary: contractForm.baseSalary ? Number(contractForm.baseSalary) : null,
        insuranceSalary: contractForm.insuranceSalary ? Number(contractForm.insuranceSalary) : null,
      });
      showToast('Đã thêm hợp đồng lao động.', 'success');
      setShowAddContract(false);
      setContractForm({
        contractNumber: '',
        contractType: 'FIXED_12M',
        startDate: new Date().toISOString().slice(0, 10),
        endDate: '',
        baseSalary: '',
        insuranceSalary: '',
      });
      await load();
    } catch (err: any) {
      showToast(err?.message || 'Không thể tạo hợp đồng.', 'error');
    }
  };

  const handleUploadDoc = async (file?: File) => {
    if (!file || !employeeCode) return;
    setUploadingDoc(true);
    try {
      const up = await uploadHrFile(file);
      await hrLifecycleApi.addDocument({
        employeeCode,
        docType,
        title: docTitle.trim() || up.fileName,
        fileUrl: up.fileUrl,
        fileName: up.fileName,
      });
      showToast('Đã tải lên giấy tờ vào hồ sơ nhân sự.', 'success');
      setDocTitle('');
      await load();
    } catch (err: any) {
      showToast(err?.message || 'Lỗi tải lên giấy tờ.', 'error');
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteDoc = async (id: number) => {
    if (!window.confirm('Xóa giấy tờ này khỏi hồ sơ?')) return;
    try {
      await hrLifecycleApi.deleteDocument(id);
      showToast('Đã xóa giấy tờ.', 'success');
      await load();
    } catch (err: any) {
      showToast(err?.message || 'Không thể xóa giấy tờ.', 'error');
    }
  };

  const emp = profile?.employee;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            <span>Hồ sơ Nhân sự 360°</span>
            {emp && (
              <>
                <span className="text-primary">{emp.employeeName}</span>
                <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{emp.employeeCode}</code>
                {emp.isProbation && (
                  <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">Đang thử việc</Badge>
                )}
                {emp.isInactive && <Badge variant="destructive">Đã nghỉ việc</Badge>}
              </>
            )}
          </DialogTitle>
          <DialogDescription>
            Toàn bộ vòng đời nhân sự: Tuyển dụng (CV gốc) → Vị trí & Kiêm nhiệm → Thử việc & Hợp đồng → Lịch sử công tác → Kho giấy tờ.
          </DialogDescription>
        </DialogHeader>

        {loading || !profile || !emp ? (
          <div className="py-12 text-center text-sm text-muted-foreground">Đang tải hồ sơ 360°...</div>
        ) : (
          <Tabs defaultValue="info" className="flex min-h-0 flex-1 flex-col">
            <TabsList className="flex h-auto flex-wrap justify-start gap-1">
              <TabsTrigger value="info" className="gap-1">
                <User className="size-3.5" /> Thông tin
              </TabsTrigger>
              <TabsTrigger value="positions" className="gap-1">
                <Briefcase className="size-3.5" /> Vị trí ({profile.assignments.length})
              </TabsTrigger>
              <TabsTrigger value="contracts" className="gap-1">
                <FileCheck2 className="size-3.5" /> Thử việc & HĐ ({profile.contracts.length})
              </TabsTrigger>
              <TabsTrigger value="timeline" className="gap-1">
                <History className="size-3.5" /> Lịch sử ({profile.events.length})
              </TabsTrigger>
              <TabsTrigger value="docs" className="gap-1">
                <FileText className="size-3.5" /> Giấy tờ & CV ({profile.documents.length})
              </TabsTrigger>
            </TabsList>

            <div className="mt-3 min-h-0 flex-1 overflow-y-auto pr-1">
              {/* TAB 1: Info */}
              <TabsContent value="info" className="space-y-3">
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-4 text-sm sm:grid-cols-3">
                  <div>
                    <div className="text-xs text-muted-foreground">Họ và tên</div>
                    <div className="font-semibold">{emp.employeeName}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">Mã NV / Mã chấm công</div>
                    <div className="font-medium">
                      {emp.employeeCode} / {emp.machineUserId ?? '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">Phòng ban / Chức vụ</div>
                    <div className="font-medium">
                      {emp.departmentName || '—'} • {emp.title || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">Điện thoại / Email</div>
                    <div className="font-medium">
                      {emp.phone || '—'} / {emp.email || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">Ngày sinh / Giới tính</div>
                    <div className="font-medium">
                      {emp.birthDate || '—'} ({emp.gender})
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">Ngày vào làm</div>
                    <div className="font-medium">{emp.hireDate || '—'}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">CCCD / Trình độ</div>
                    <div className="font-medium">
                      {emp.idCard || '—'} • {emp.educationLevel || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">Lương cơ bản / HĐ</div>
                    <div className="font-medium">
                      {emp.baseSalary.toLocaleString('vi-VN')}đ / {emp.contractSalary.toLocaleString('vi-VN')}đ
                    </div>
                  </div>
                </div>

                {profile.sourceCandidate && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-xs">
                    <div className="font-semibold text-emerald-800">
                      Nguồn tuyển dụng: {profile.sourceCandidate.candidateCode} ({profile.sourceCandidate.source})
                      {profile.sourceCandidate.interviewScore != null &&
                        ` • Điểm phỏng vấn: ${profile.sourceCandidate.interviewScore}/100`}
                    </div>
                    {profile.sourceCandidate.interviewNotes && (
                      <div className="mt-1 text-emerald-900">{profile.sourceCandidate.interviewNotes}</div>
                    )}
                  </div>
                )}
              </TabsContent>

              {/* TAB 2: Assignments */}
              <TabsContent value="positions" className="space-y-2">
                {profile.assignments.length === 0 ? (
                  <div className="py-6 text-center text-sm text-muted-foreground">
                    Chưa có phân công vị trí trong Sơ đồ Tổ chức VIP.
                  </div>
                ) : (
                  profile.assignments.map((a) => (
                    <div
                      key={a.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 text-sm"
                    >
                      <div>
                        <div className="font-semibold">
                          {a.positionTitle} <code className="text-xs text-muted-foreground">({a.positionCode})</code>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {a.orgUnitName} • {a.jobLevelName} (rank {a.rankOrder})
                          {a.decisionNumber ? ` • QĐ: ${a.decisionNumber}` : ''}
                        </div>
                      </div>
                      <div className="text-right">
                        <Badge variant={a.isActive ? 'default' : 'secondary'}>
                          {a.assignmentType === 'CONCURRENT' ? 'Kiêm nhiệm' : 'Chính thức'}
                          {!a.isActive && ' (Đã kết thúc)'}
                        </Badge>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {a.effectiveFrom} → {a.effectiveTo || 'Hiện tại'}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </TabsContent>

              {/* TAB 3: Probation & Contracts */}
              <TabsContent value="contracts" className="space-y-4">
                {profile.probations.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold uppercase text-muted-foreground">Lịch sử Thử việc</div>
                    {profile.probations.map((p) => (
                      <div key={p.id} className="rounded-lg border border-amber-200 bg-amber-50/40 p-3 text-xs">
                        <div className="flex items-center justify-between font-semibold">
                          <span>
                            Thử việc: {p.startDate} → {p.endDate}
                          </span>
                          <Badge variant="outline">
                            {p.result} {p.totalScore != null ? `(${p.totalScore}/100)` : ''}
                          </Badge>
                        </div>
                        {p.managerComment && <div className="mt-1">QL: {p.managerComment}</div>}
                        {p.hrComment && <div className="mt-0.5">HR: {p.hrComment}</div>}
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold uppercase text-muted-foreground">
                    Hợp đồng lao động ({profile.contracts.length})
                  </div>
                  {canEdit && (
                    <Button size="sm" variant="outline" onClick={() => setShowAddContract((v) => !v)}>
                      <Plus className="size-3.5 mr-1" /> Thêm hợp đồng
                    </Button>
                  )}
                </div>

                {showAddContract && (
                  <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-border bg-muted/40 p-3 sm:grid-cols-3">
                    <div>
                      <Label className="text-xs">Số HĐ *</Label>
                      <Input
                        value={contractForm.contractNumber}
                        onChange={(e) => setContractForm({ ...contractForm, contractNumber: e.target.value })}
                        placeholder="HDLD-2026-..."
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Loại HĐ</Label>
                      <NativeSelect
                        value={contractForm.contractType}
                        onChange={(e) =>
                          setContractForm({ ...contractForm, contractType: e.target.value as ContractType })
                        }
                      >
                        {(Object.keys(CONTRACT_TYPE_LABELS) as ContractType[]).map((t) => (
                          <option key={t} value={t}>
                            {CONTRACT_TYPE_LABELS[t]}
                          </option>
                        ))}
                      </NativeSelect>
                    </div>
                    <div>
                      <Label className="text-xs">Ngày bắt đầu *</Label>
                      <Input
                        type="date"
                        value={contractForm.startDate}
                        onChange={(e) => setContractForm({ ...contractForm, startDate: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Ngày kết thúc</Label>
                      <Input
                        type="date"
                        value={contractForm.endDate}
                        onChange={(e) => setContractForm({ ...contractForm, endDate: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Lương HĐ (VNĐ)</Label>
                      <Input
                        type="number"
                        value={contractForm.baseSalary}
                        onChange={(e) => setContractForm({ ...contractForm, baseSalary: e.target.value })}
                      />
                    </div>
                    <div className="flex items-end">
                      <Button size="sm" className="w-full" onClick={handleCreateContract}>
                        Lưu HĐ
                      </Button>
                    </div>
                  </div>
                )}

                {profile.contracts.length === 0 ? (
                  <div className="py-6 text-center text-sm text-muted-foreground">Chưa có hợp đồng lao động.</div>
                ) : (
                  <div className="space-y-2">
                    {profile.contracts.map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 text-sm"
                      >
                        <div>
                          <div className="font-semibold">
                            {c.contractNumber} —{' '}
                            {CONTRACT_TYPE_LABELS[c.contractType as ContractType] || c.contractType}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Hiệu lực: {c.startDate} → {c.endDate || 'Không xác định thời hạn'}
                            {c.baseSalary != null && ` • Lương: ${c.baseSalary.toLocaleString('vi-VN')}đ`}
                          </div>
                        </div>
                        <Badge variant={c.status === 'ACTIVE' ? 'default' : 'secondary'}>{c.status}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* TAB 4: Timeline */}
              <TabsContent value="timeline" className="space-y-2">
                {profile.events.length === 0 ? (
                  <div className="py-6 text-center text-sm text-muted-foreground">
                    Chưa có mốc biến động nhân sự nào được ghi nhận.
                  </div>
                ) : (
                  profile.events.map((ev) => (
                    <div key={ev.id} className="flex gap-3 rounded-lg border border-border bg-card p-3 text-sm">
                      <CalendarClock className="mt-0.5 size-4 shrink-0 text-primary" />
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold">{ev.title}</span>
                          <span className="text-xs text-muted-foreground">{ev.eventDate}</span>
                        </div>
                        {ev.description && <div className="mt-0.5 text-xs text-muted-foreground">{ev.description}</div>}
                      </div>
                    </div>
                  ))
                )}
              </TabsContent>

              {/* TAB 5: Documents & Original CV */}
              <TabsContent value="docs" className="space-y-3">
                {canEdit && (
                  <div className="flex flex-wrap items-end gap-2 rounded-lg border border-dashed border-border bg-muted/40 p-3">
                    <div className="w-44">
                      <Label className="text-xs">Loại giấy tờ</Label>
                      <NativeSelect value={docType} onChange={(e) => setDocType(e.target.value as HrDocType)}>
                        {(Object.keys(DOC_TYPE_LABELS) as HrDocType[]).map((t) => (
                          <option key={t} value={t}>
                            {DOC_TYPE_LABELS[t]}
                          </option>
                        ))}
                      </NativeSelect>
                    </div>
                    <div className="min-w-[180px] flex-1">
                      <Label className="text-xs">Tên tài liệu</Label>
                      <Input
                        value={docTitle}
                        onChange={(e) => setDocTitle(e.target.value)}
                        placeholder="VD: Bằng Dược sĩ Đại học, CCCD..."
                      />
                    </div>
                    <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90">
                      <Upload className="size-3.5" />
                      {uploadingDoc ? 'Đang tải...' : 'Tải lên'}
                      <input
                        type="file"
                        className="hidden"
                        accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
                        onChange={(e) => void handleUploadDoc(e.target.files?.[0])}
                      />
                    </label>
                  </div>
                )}

                {profile.documents.length === 0 ? (
                  <div className="py-6 text-center text-sm text-muted-foreground">Chưa có giấy tờ số hóa.</div>
                ) : (
                  <div className="space-y-2">
                    {profile.documents.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 text-sm"
                      >
                        <div>
                          <div className="flex items-center gap-2 font-medium">
                            <Badge variant="outline" className="text-[11px]">
                              {DOC_TYPE_LABELS[d.docType as HrDocType] || d.docType}
                            </Badge>
                            <span>{d.title}</span>
                          </div>
                          {d.note && <div className="mt-0.5 text-xs text-muted-foreground">{d.note}</div>}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <a
                            href={`${API_HOST}${d.fileUrl}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-primary hover:bg-muted"
                          >
                            <ExternalLink className="size-3.5" /> Mở tệp
                          </a>
                          {canEdit && (
                            <Button
                              size="icon-sm"
                              variant="ghost"
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleDeleteDoc(d.id)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
            </div>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
