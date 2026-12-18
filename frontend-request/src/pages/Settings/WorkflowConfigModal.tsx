import React, { useState, useEffect } from 'react';
import {
    Plus,
    Trash2,
    ArrowUp,
    ArrowDown,
    RotateCcw,
    CheckCircle2,
    GitBranch,
    AlertCircle,
    AlertTriangle,
    X,
    Play,
    ArrowRight,
    Settings2,
    ListChecks,
} from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
    APPROVER_TYPES,
    ORG_FUNCTIONAL_TAGS,
    ORG_UNIT_TYPES,
    STANDARD_DEPARTMENTS,
} from '../../constants/workflow.constants';
import {
    getWorkflowOrgMetadataService,
    simulateWorkflowService,
} from '../../services/workflowService';

interface WorkflowConfigModalProps {
    open: boolean;
    onClose: () => void;
    workflow: any;
    roles?: any[];
    users?: any[];
    onSave: (requestTypeId: number, payload: any) => Promise<void>;
    onResetDefault: (requestTypeId: number) => void;
}

export default function WorkflowConfigModal({
    open,
    onClose,
    workflow,
    roles = [],
    users = [],
    onSave,
    onResetDefault,
}: WorkflowConfigModalProps) {
    const [steps, setSteps] = useState<any[]>([]);
    const [deadlineHours, setDeadlineHours] = useState(24);
    const [approvalType, setApprovalType] = useState('sequential');
    const [description, setDescription] = useState('');
    const [saving, setSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [orgMetadata, setOrgMetadata] = useState<{
        jobLevels: Array<{ id: number; code: string; name: string; rankOrder: number }>;
        positions: Array<{ id: number; code: string; title: string; orgUnitName: string; rankOrder: number }>;
    }>({ jobLevels: [], positions: [] });
    const [simUserId, setSimUserId] = useState('');
    const [simAmount, setSimAmount] = useState('');
    const [simLoading, setSimLoading] = useState(false);
    const [simResult, setSimResult] = useState<any>(null);

    useEffect(() => {
        if (open) {
            getWorkflowOrgMetadataService()
                .then((meta) => setOrgMetadata(meta))
                .catch(() => {});
        }
    }, [open]);

    useEffect(() => {
        if (workflow) {
            setSteps(Array.isArray(workflow.steps) ? JSON.parse(JSON.stringify(workflow.steps)) : []);
            setDeadlineHours(workflow.deadline_hours || 24);
            setApprovalType(workflow.approval_type || 'sequential');
            setDescription(workflow.description || '');
            setErrorMsg('');
            setSimResult(null);
        }
    }, [workflow, open]);

    if (!workflow) return null;

    const handleAddStep = () => {
        const nextStepNumber = steps.length + 1;
        setSteps([
            ...steps,
            {
                step: nextStepNumber,
                title: `Phê duyệt cấp ${nextStepNumber}`,
                approver_type: 'DIRECT_MANAGER',
                department: '',
                user_id: null,
                role_code: '',
                is_required: true,
            },
        ]);
    };

    const handleRemoveStep = (index: number) => {
        const updated = steps
            .filter((_, i) => i !== index)
            .map((s, idx) => ({
                ...s,
                step: idx + 1,
            }));
        setSteps(updated);
    };

    const handleMoveStep = (index: number, direction: number) => {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= steps.length) return;

        const updated = [...steps];
        const temp = updated[index];
        updated[index] = updated[targetIndex];
        updated[targetIndex] = temp;

        setSteps(updated.map((s, idx) => ({ ...s, step: idx + 1 })));
    };

    const handleStepChange = (index: number, field: string, value: any) => {
        setSteps((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], [field]: value };

            // Tự động gán default title nếu đổi approver_type
            if (field === 'approver_type') {
                if (value === 'REPORTING_LINE') {
                    updated[index].title = 'Quản lý trực tiếp (Tuyến báo cáo)';
                    updated[index].level = updated[index].level || 1;
                } else if (value === 'REPORTING_CHAIN_UNTIL_RANK') {
                    updated[index].title = 'Chuỗi quản lý đến Trưởng phòng';
                    updated[index].target_rank = updated[index].target_rank || 40;
                } else if (value === 'ANCESTOR_UNIT_HEAD') {
                    updated[index].title = 'Lãnh đạo Nhà máy / Khối';
                    updated[index].unit_type = updated[index].unit_type || 'FACTORY';
                } else if (value === 'POSITION_CODE') {
                    updated[index].title = 'Vị trí định biên';
                } else if (value === 'FUNCTIONAL_UNIT_HEAD') {
                    updated[index].title = 'Lãnh đạo bộ phận chức năng';
                    updated[index].functional_tag = updated[index].functional_tag || 'TO_CHUC';
                } else if (value === 'FINANCIAL_APPROVER') {
                    updated[index].title = 'Cấp duyệt hạn mức tài chính';
                } else if (value === 'DIRECT_MANAGER') updated[index].title = 'Quản lý trực tiếp';
                else if (value === 'CEO') updated[index].title = 'Ban Giám Đốc (CEO)';
                else if (value === 'FUNCTIONAL_LEADER') updated[index].title = 'Trưởng phòng chuyên trách';
                else if (value === 'DEPARTMENT_LEADER') updated[index].title = 'Trưởng phòng đơn vị';
            }

            return updated;
        });
    };

    const handleSubmit = async () => {
        setErrorMsg('');
        if (steps.length === 0) {
            setErrorMsg('Vui lòng thiết lập ít nhất 1 cấp phê duyệt cho đề nghị.');
            return;
        }

        setSaving(true);
        try {
            await onSave(workflow.request_type_id, {
                steps,
                deadline_hours: Number(deadlineHours) || 24,
                approval_type: approvalType,
                description,
            });
            onClose();
        } catch (err: any) {
            setErrorMsg(err.response?.data?.message || err.message || 'Lỗi khi lưu cấu hình luồng');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose(); }}>
            <DialogContent
                showCloseButton={false}
                className="flex max-h-[90vh] flex-col gap-0 overflow-hidden rounded-xl p-0 sm:max-w-4xl"
            >
                <DialogHeader className="flex flex-row items-center justify-between gap-4 bg-gradient-to-br from-slate-900 to-slate-800 px-6 py-4 text-left text-white">
                    <div className="flex items-center gap-3">
                        <GitBranch className="size-7 shrink-0 text-sky-400" aria-hidden="true" />
                        <div>
                            <DialogTitle className="text-lg font-bold text-white">
                                Cấu Hình Luồng Phê Duyệt
                            </DialogTitle>
                            <DialogDescription className="mt-0.5 text-xs text-slate-400">
                                {workflow.request_type_name} ({workflow.request_type_code || `Mã ${workflow.request_type_id}`}) • Bộ phận: {workflow.department_name || 'Chung'}
                            </DialogDescription>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <Badge variant="outline" className="border-sky-400 font-semibold text-sky-400">
                            {steps.length} Cấp Phê Duyệt
                        </Badge>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={onClose}
                            aria-label="Đóng hộp thoại"
                            className="text-slate-300 hover:bg-white/10 hover:text-white"
                        >
                            <X className="size-4" aria-hidden="true" />
                        </Button>
                    </div>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto bg-muted p-6">
                    {errorMsg && (
                        <Alert variant="destructive" className="mb-5 rounded-lg border-destructive/30 bg-danger-soft">
                            <AlertCircle className="size-4" aria-hidden="true" />
                            <AlertDescription>{errorMsg}</AlertDescription>
                        </Alert>
                    )}

                    {/* Các thiết lập chung */}
                    <div className="mb-6 rounded-xl border border-border bg-card p-4 shadow-xs">
                        <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-slate-700">
                            <Settings2 className="size-4 text-slate-500" aria-hidden="true" />
                            <span>Cài đặt chung của luồng</span>
                        </h3>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="wf-approval-type">Hình thức duyệt</Label>
                                <Select value={approvalType} onValueChange={setApprovalType}>
                                    <SelectTrigger id="wf-approval-type" className="w-full bg-card">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="sequential">
                                            Lần lượt theo từng bước (Tuần tự Cấp 1 → 2 → 3)
                                        </SelectItem>
                                        <SelectItem value="parallel">
                                            Đồng thời (Tất cả các cấp cùng duyệt)
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="wf-deadline-hours">Thời hạn xử lý mỗi cấp (Giờ)</Label>
                                <Input
                                    id="wf-deadline-hours"
                                    type="number"
                                    value={deadlineHours}
                                    onChange={(e) => setDeadlineHours(Number(e.target.value))}
                                    className="bg-card"
                                />
                                <p className="text-xs text-muted-foreground">Ví dụ: 12h, 24h hoặc 48h</p>
                            </div>
                        </div>
                    </div>

                    {/* Danh sách các cấp duyệt */}
                    <div className="mb-4 flex items-center justify-between gap-3">
                        <h3 className="flex items-center gap-1.5 text-base font-bold text-slate-800">
                            <ListChecks className="size-4 text-sky-600" aria-hidden="true" />
                            <span>Trình tự các cấp phê duyệt:</span>
                        </h3>
                        <Button
                            type="button"
                            size="sm"
                            onClick={handleAddStep}
                            className="rounded-lg bg-sky-600 font-semibold text-white hover:bg-sky-700"
                        >
                            <Plus className="size-4" aria-hidden="true" />
                            Thêm Cấp Duyệt
                        </Button>
                    </div>

                    {steps.length === 0 ? (
                        <Alert className="rounded-lg border-amber-200 bg-warning-soft text-amber-900">
                            <AlertTriangle className="size-4 text-amber-600" aria-hidden="true" />
                            <AlertDescription className="text-amber-900">
                                Chưa có cấp phê duyệt nào. Bấm <strong>"Thêm Cấp Duyệt"</strong> để tạo bước đầu tiên.
                            </AlertDescription>
                        </Alert>
                    ) : (
                        <div className="space-y-4">
                            {steps.map((step, idx) => (
                                <div
                                    key={idx}
                                    className="rounded-xl border-[1.5px] border-slate-300 bg-card p-4 transition-all hover:border-sky-600 hover:shadow-md"
                                >
                                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex flex-1 items-center gap-2.5">
                                            <Badge className="bg-sky-600 text-xs font-bold text-white hover:bg-sky-600">
                                                CẤP {step.step}
                                            </Badge>
                                            <Input
                                                placeholder="Tiêu đề bước duyệt (VD: Quản lý trực tiếp)"
                                                value={step.title || ''}
                                                onChange={(e) => handleStepChange(idx, 'title', e.target.value)}
                                                className="h-8 min-w-[220px] flex-1 rounded-none border-0 border-b border-border bg-transparent px-1 font-semibold shadow-none focus-visible:border-sky-600 focus-visible:ring-0"
                                            />
                                        </div>

                                        <div className="flex items-center gap-1">
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <span className="inline-flex">
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon-sm"
                                                            disabled={idx === 0}
                                                            aria-label="Chuyển lên"
                                                            onClick={() => handleMoveStep(idx, -1)}
                                                        >
                                                            <ArrowUp className="size-4" aria-hidden="true" />
                                                        </Button>
                                                    </span>
                                                </TooltipTrigger>
                                                <TooltipContent>Chuyển lên</TooltipContent>
                                            </Tooltip>

                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <span className="inline-flex">
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon-sm"
                                                            disabled={idx === steps.length - 1}
                                                            aria-label="Chuyển xuống"
                                                            onClick={() => handleMoveStep(idx, 1)}
                                                        >
                                                            <ArrowDown className="size-4" aria-hidden="true" />
                                                        </Button>
                                                    </span>
                                                </TooltipTrigger>
                                                <TooltipContent>Chuyển xuống</TooltipContent>
                                            </Tooltip>

                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        aria-label="Xóa cấp này"
                                                        className="text-destructive hover:bg-danger-soft hover:text-destructive"
                                                        onClick={() => handleRemoveStep(idx)}
                                                    >
                                                        <Trash2 className="size-4" aria-hidden="true" />
                                                    </Button>
                                                </TooltipTrigger>
                                                <TooltipContent>Xóa cấp này</TooltipContent>
                                            </Tooltip>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label>Loại Người Phê Duyệt</Label>
                                            <Select
                                                value={step.approver_type || 'DIRECT_MANAGER'}
                                                onValueChange={(val) => handleStepChange(idx, 'approver_type', val)}
                                            >
                                                <SelectTrigger className="w-full bg-card">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {APPROVER_TYPES.map((t) => (
                                                        <SelectItem key={t.value} value={t.value}>
                                                            {t.label}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        {/* Org V2: Tuyến báo cáo bậc 1/2/3 */}
                                        {step.approver_type === 'REPORTING_LINE' && (
                                            <div className="space-y-1.5">
                                                <Label>Bậc báo cáo (1 = Quản lý trực tiếp, 2 = Cấp trên bậc 2...)</Label>
                                                <Input
                                                    type="number"
                                                    min={1}
                                                    max={5}
                                                    value={step.level ?? 1}
                                                    onChange={(e) => handleStepChange(idx, 'level', Number(e.target.value) || 1)}
                                                    className="bg-card"
                                                />
                                            </div>
                                        )}

                                        {/* Org V2: Leo tuyến báo cáo đến cấp bậc */}
                                        {step.approver_type === 'REPORTING_CHAIN_UNTIL_RANK' && (
                                            <div className="space-y-1.5">
                                                <Label>Dừng ở Cấp bậc mục tiêu</Label>
                                                <Select
                                                    value={String(step.target_rank ?? 40)}
                                                    onValueChange={(val) => handleStepChange(idx, 'target_rank', Number(val))}
                                                >
                                                    <SelectTrigger className="w-full bg-card">
                                                        <SelectValue placeholder="Chọn cấp bậc dừng" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {(orgMetadata.jobLevels.length > 0
                                                            ? orgMetadata.jobLevels
                                                            : [
                                                                  { id: 3, code: 'TEAM_LEAD', name: 'Tổ trưởng / Trưởng nhóm', rankOrder: 20 },
                                                                  { id: 4, code: 'DEPUTY_HEAD', name: 'Phó Trưởng phòng', rankOrder: 30 },
                                                                  { id: 5, code: 'DEPT_HEAD', name: 'Trưởng phòng / Quản đốc', rankOrder: 40 },
                                                                  { id: 6, code: 'FACTORY_VP', name: 'Phó Giám đốc Nhà máy / Khối', rankOrder: 50 },
                                                                  { id: 7, code: 'FACTORY_DIR', name: 'Giám đốc Nhà máy / Khối', rankOrder: 60 },
                                                                  { id: 9, code: 'CEO', name: 'Tổng Giám đốc (CEO)', rankOrder: 80 },
                                                              ]
                                                        ).map((l) => (
                                                            <SelectItem key={l.code} value={String(l.rankOrder)}>
                                                                {l.name} (rank {l.rankOrder})
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}

                                        {/* Org V2: Lãnh đạo Đơn vị cấp trên (Phòng / Khối / Nhà máy / Chi nhánh) */}
                                        {step.approver_type === 'ANCESTOR_UNIT_HEAD' && (
                                            <div className="space-y-1.5">
                                                <Label>Loại Đơn vị cấp trên</Label>
                                                <Select
                                                    value={step.unit_type || 'FACTORY'}
                                                    onValueChange={(val) => handleStepChange(idx, 'unit_type', val)}
                                                >
                                                    <SelectTrigger className="w-full bg-card">
                                                        <SelectValue placeholder="Chọn loại đơn vị" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {ORG_UNIT_TYPES.map((u) => (
                                                            <SelectItem key={u.value} value={u.value}>
                                                                {u.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}

                                        {/* Org V2: Theo Vị trí định biên */}
                                        {step.approver_type === 'POSITION_CODE' && (
                                            <div className="space-y-1.5">
                                                <Label>Chọn Vị trí định biên</Label>
                                                <Select
                                                    value={step.position_code || undefined}
                                                    onValueChange={(val) => handleStepChange(idx, 'position_code', val)}
                                                >
                                                    <SelectTrigger className="w-full bg-card">
                                                        <SelectValue placeholder="Chọn vị trí từ Sơ đồ Tổ chức" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {orgMetadata.positions.map((p) => (
                                                            <SelectItem key={p.code} value={p.code}>
                                                                {p.title} — {p.orgUnitName} ({p.code})
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}

                                        {/* Org V2: Lãnh đạo bộ phận chức năng theo nhãn */}
                                        {step.approver_type === 'FUNCTIONAL_UNIT_HEAD' && (
                                            <div className="space-y-1.5">
                                                <Label>Nhãn đơn vị chức năng</Label>
                                                <Select
                                                    value={step.functional_tag || 'TO_CHUC'}
                                                    onValueChange={(val) => handleStepChange(idx, 'functional_tag', val)}
                                                >
                                                    <SelectTrigger className="w-full bg-card">
                                                        <SelectValue placeholder="Chọn nhãn chức năng" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {ORG_FUNCTIONAL_TAGS.map((t) => (
                                                            <SelectItem key={t.value} value={t.value}>
                                                                {t.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}

                                        {/* Trường hợp chọn Trưởng phòng chuyên trách */}
                                        {step.approver_type === 'FUNCTIONAL_LEADER' && (
                                            <div className="space-y-1.5">
                                                <Label>Chọn Phòng Ban Chuyên Trách</Label>
                                                <Select
                                                    value={step.department || undefined}
                                                    onValueChange={(val) => handleStepChange(idx, 'department', val)}
                                                >
                                                    <SelectTrigger className="w-full bg-card">
                                                        <SelectValue placeholder="Chọn phòng ban chuyên trách" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {STANDARD_DEPARTMENTS.filter(Boolean).map((d) => (
                                                            <SelectItem key={d} value={d}>
                                                                Trưởng phòng {d}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}

                                        {/* Trường hợp chọn theo Vai trò RBAC */}
                                        {step.approver_type === 'ROLE' && (
                                            <div className="space-y-1.5">
                                                <Label>Chọn Vai Trò RBAC</Label>
                                                <Select
                                                    value={step.role_code || undefined}
                                                    onValueChange={(val) => handleStepChange(idx, 'role_code', val)}
                                                >
                                                    <SelectTrigger className="w-full bg-card">
                                                        <SelectValue placeholder="Chọn vai trò RBAC" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {roles
                                                            .filter((r) => Boolean(r.code))
                                                            .map((r) => (
                                                                <SelectItem key={r.code} value={r.code}>
                                                                    {r.name} ({r.code})
                                                                </SelectItem>
                                                            ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}

                                        {/* Trường hợp chỉ định cụ thể một người */}
                                        {step.approver_type === 'SPECIFIC_USER' && (
                                            <div className="space-y-1.5">
                                                <Label>Chọn Nhân Sự Cố Định</Label>
                                                <Select
                                                    value={step.user_id != null && step.user_id !== '' ? String(step.user_id) : undefined}
                                                    onValueChange={(val) => {
                                                        const targetUser = users.find((u) => String(u.id) === val);
                                                        handleStepChange(idx, 'user_id', targetUser ? targetUser.id : val);
                                                        if (targetUser) {
                                                            handleStepChange(idx, 'user_name', targetUser.name);
                                                        }
                                                    }}
                                                >
                                                    <SelectTrigger className="w-full bg-card">
                                                        <SelectValue placeholder="Chọn nhân sự cố định" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {users
                                                            .filter((u) => u.id != null && String(u.id) !== '')
                                                            .map((u) => (
                                                                <SelectItem key={u.id} value={String(u.id)}>
                                                                    {u.name} ({u.email || u.position})
                                                                </SelectItem>
                                                            ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Công cụ chạy thử luồng duyệt trực tiếp từ Sơ đồ Tổ chức VIP */}
                    {steps.length > 0 && (
                        <div className="mt-6 rounded-xl border border-sky-200 bg-sky-50/50 p-4">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h4 className="text-sm font-bold text-sky-900">
                                        🧪 Chạy thử luồng phê duyệt (Org-Aware Simulator)
                                    </h4>
                                    <p className="text-xs text-sky-700">
                                        Chọn 1 nhân sự để kiểm tra chuỗi duyệt thực tế (tự động gộp kiêm nhiệm, áp dụng ủy quyền & chống tự duyệt).
                                    </p>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                                <div className="sm:col-span-6">
                                    <Select value={simUserId || undefined} onValueChange={setSimUserId}>
                                        <SelectTrigger className="w-full bg-card">
                                            <SelectValue placeholder="Chọn nhân sự giả lập tạo đơn..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {users
                                                .filter((u) => u.id != null)
                                                .map((u) => (
                                                    <SelectItem key={u.id} value={String(u.id)}>
                                                        {u.name} ({u.employee_code || u.department || `#${u.id}`})
                                                    </SelectItem>
                                                ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="sm:col-span-3">
                                    <Input
                                        type="number"
                                        placeholder="Số tiền (VNĐ)"
                                        value={simAmount}
                                        onChange={(e) => setSimAmount(e.target.value)}
                                        className="bg-card"
                                    />
                                </div>
                                <div className="sm:col-span-3">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={!simUserId || simLoading}
                                        onClick={async () => {
                                            setSimLoading(true);
                                            setErrorMsg('');
                                            try {
                                                const res = await simulateWorkflowService({
                                                    userIdOrCode: Number(simUserId),
                                                    steps,
                                                    amount: simAmount ? Number(simAmount) : undefined,
                                                    requestTypeId: workflow.request_type_id,
                                                });
                                                setSimResult(res);
                                            } catch (err: any) {
                                                setErrorMsg(err?.response?.data?.message || err?.message || 'Lỗi mô phỏng');
                                            } finally {
                                                setSimLoading(false);
                                            }
                                        }}
                                        className="w-full border-sky-300 bg-card text-sky-800 hover:bg-sky-100"
                                    >
                                        <Play className="size-3.5" aria-hidden="true" />
                                        {simLoading ? 'Đang chạy...' : 'Chạy thử'}
                                    </Button>
                                </div>
                            </div>

                            {simResult && (
                                <div className="mt-3 space-y-2 rounded-lg border border-sky-200 bg-card p-3 text-xs">
                                    <div className="text-muted-foreground">
                                        Vị trí áp dụng của <strong>{simResult.requester?.employeeName}</strong>:{' '}
                                        <Badge variant="secondary" className="ml-1">
                                            {simResult.requester?.activePositionTitle || 'Chưa gán vị trí'} (
                                            {simResult.requester?.activeOrgUnitName || '—'})
                                        </Badge>
                                    </div>
                                    {simResult.finalSteps?.length > 0 ? (
                                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                            {simResult.finalSteps.map((fs: any, i: number) => (
                                                <React.Fragment key={i}>
                                                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 font-medium text-emerald-900">
                                                        B{fs.stepOrder}: {fs.employeeName}
                                                        {fs.mergedRoles?.length > 1 && (
                                                            <Badge className="bg-amber-100 text-amber-800 text-[10px]">
                                                                Gộp kiêm nhiệm
                                                            </Badge>
                                                        )}
                                                    </span>
                                                    {i < simResult.finalSteps.length - 1 && (
                                                        <ArrowRight className="size-3.5 text-muted-foreground" />
                                                    )}
                                                </React.Fragment>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="text-amber-700">
                                            Chưa tìm thấy người ngồi ghế cho các bước trên (hãy gán nhân sự vào vị trí trong mục Cơ cấu tổ chức VIP).
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <DialogFooter className="flex-row items-center justify-between border-t border-border bg-slate-100 px-6 py-4 sm:justify-between">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onResetDefault(workflow.request_type_id)}
                        className="border-amber-300 text-amber-700 hover:bg-warning-soft hover:text-amber-800"
                    >
                        <RotateCcw className="size-4" aria-hidden="true" />
                        Khôi Phục Mặc Định
                    </Button>

                    <div className="flex items-center gap-2">
                        <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
                            Hủy
                        </Button>
                        <Button
                            type="button"
                            onClick={handleSubmit}
                            disabled={saving}
                            className="rounded-lg bg-sky-600 px-6 font-bold text-white hover:bg-sky-700"
                        >
                            <CheckCircle2 className="size-4" aria-hidden="true" />
                            {saving ? 'Đang lưu...' : 'Lưu Luồng Phê Duyệt'}
                        </Button>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
