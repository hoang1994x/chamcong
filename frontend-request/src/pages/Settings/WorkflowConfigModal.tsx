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
import { APPROVER_TYPES, STANDARD_DEPARTMENTS } from '../../constants/workflow.constants';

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

    useEffect(() => {
        if (workflow) {
            setSteps(Array.isArray(workflow.steps) ? JSON.parse(JSON.stringify(workflow.steps)) : []);
            setDeadlineHours(workflow.deadline_hours || 24);
            setApprovalType(workflow.approval_type || 'sequential');
            setDescription(workflow.description || '');
            setErrorMsg('');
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
                if (value === 'DIRECT_MANAGER') updated[index].title = 'Quản lý trực tiếp';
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
                        <h3 className="mb-3 text-sm font-bold text-slate-700">
                            ⚙️ Cài đặt chung của luồng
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
                        <h3 className="text-base font-bold text-slate-800">
                            📋 Trình tự các cấp phê duyệt:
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
