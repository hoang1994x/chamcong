import React, { useState, useMemo } from 'react';
import {
    Plus,
    Pencil,
    Trash2,
    Search,
    ArrowLeftRight,
    Building2,
    User,
    SlidersHorizontal,
    ListPlus,
    X,
    AlertCircle,
    AlertTriangle,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';
import { SearchableSelect, SearchableSelectOption } from '@/component/SharedComponent/SearchableSelect';

interface DepartmentsTabProps {
    departments: any[];
    requestTypes: any[];
    users: any[];
    onCreateDepartment: (payload: { name: string; description?: string; team_leader?: number | null }) => Promise<void>;
    onUpdateDepartment: (
        oldName: string,
        payload: { newName?: string; description?: string; team_leader?: number | null },
    ) => Promise<void>;
    onDeleteDepartment: (name: string, fallbackDepartment?: string) => Promise<void>;
    onTransferRequestTypes: (payload: {
        requestTypeIds: number[];
        targetDepartment: string;
        syncWorkflowDepartment: boolean;
    }) => Promise<void>;
    onCreateRequestTypeForDepartment: (deptName: string) => void;
    onEditRequestType: (rt: any) => void;
}

const DepartmentsTab: React.FC<DepartmentsTabProps> = ({
    departments,
    requestTypes,
    users,
    onCreateDepartment,
    onUpdateDepartment,
    onDeleteDepartment,
    onTransferRequestTypes,
    onCreateRequestTypeForDepartment,
    onEditRequestType,
}) => {
    const [searchTerm, setSearchTerm] = useState('');

    // Modal Thêm / Sửa Phòng ban
    const [deptModalOpen, setDeptModalOpen] = useState(false);
    const [editingDept, setEditingDept] = useState<any>(null);
    const [deptName, setDeptName] = useState('');
    const [deptDescription, setDeptDescription] = useState('');
    const [deptLeaderId, setDeptLeaderId] = useState<number | null>(null);
    const [savingDept, setSavingDept] = useState(false);
    const [deptError, setDeptError] = useState('');

    // Modal Chuyển Phòng ban cho 1 hoặc nhiều đề nghị
    const [transferModalOpen, setTransferModalOpen] = useState(false);
    const [transferMode, setTransferMode] = useState<'MOVE_OUT' | 'PULL_IN'>('MOVE_OUT');
    const [sourceDeptName, setSourceDeptName] = useState('');
    const [targetDeptName, setTargetDeptName] = useState('');
    const [customTargetDept, setCustomTargetDept] = useState('');
    const [selectedRtIds, setSelectedRtIds] = useState<number[]>([]);
    const [syncWorkflowDept, setSyncWorkflowDept] = useState(true);
    const [transferring, setTransferring] = useState(false);
    const [transferError, setTransferError] = useState('');

    // Modal Xóa Phòng ban
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [deptToDelete, setDeptToDelete] = useState<any>(null);
    const [fallbackDept, setFallbackDept] = useState('');
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState('');

    const safeUsers = Array.isArray(users) ? users : [];
    const safeRequestTypes = Array.isArray(requestTypes) ? requestTypes : [];

    const userLeaderOptions = useMemo<SearchableSelectOption[]>(
        () =>
            safeUsers.map((u: any) => ({
                value: String(u.id),
                label: `${u.name} (${u.department || 'Chưa phân PB'} - ${u.position || 'NV'})`,
            })),
        [safeUsers],
    );

    // Tổng hợp danh sách phòng ban đầy đủ (từ API teams + từ requestTypes/users nếu chưa có trong teams)
    const enrichedDepartments = useMemo(() => {
        const map = new Map<string, any>();

        (Array.isArray(departments) ? departments : []).forEach((d: any) => {
            const name = (d.name || d.departmentName || '').trim();
            if (!name) return;
            map.set(name, {
                name,
                description: d.description || `Phòng ban ${name}`,
                team_leader: d.team_leader ?? d.teamLeader?.id ?? null,
                teamLeader: d.teamLeader || safeUsers.find((u) => Number(u.id) === Number(d.team_leader)) || null,
                requestTypes: [],
                usersCount: 0,
            });
        });

        safeRequestTypes.forEach((rt: any) => {
            const dName = (rt.despartmentName || rt.departmentName || 'Chung').trim();
            if (!map.has(dName)) {
                map.set(dName, {
                    name: dName,
                    description: `Phòng ban ${dName}`,
                    team_leader: null,
                    teamLeader: null,
                    requestTypes: [],
                    usersCount: 0,
                });
            }
            map.get(dName).requestTypes.push(rt);
        });

        safeUsers.forEach((u: any) => {
            const dName = (u.department || '').trim();
            if (!dName) return;
            if (!map.has(dName)) {
                map.set(dName, {
                    name: dName,
                    description: `Phòng ban ${dName}`,
                    team_leader: null,
                    teamLeader: null,
                    requestTypes: [],
                    usersCount: 0,
                });
            }
            map.get(dName).usersCount += 1;
        });

        const term = searchTerm.toLowerCase().trim();
        return Array.from(map.values())
            .filter((d) => {
                if (!term) return true;
                const matchDept =
                    d.name.toLowerCase().includes(term) ||
                    (d.description && d.description.toLowerCase().includes(term)) ||
                    (d.teamLeader?.name && d.teamLeader.name.toLowerCase().includes(term));
                const matchRt = d.requestTypes.some(
                    (rt: any) =>
                        (rt.name && rt.name.toLowerCase().includes(term)) ||
                        (rt.path && rt.path.toLowerCase().includes(term)),
                );
                return matchDept || matchRt;
            })
            .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    }, [departments, safeRequestTypes, safeUsers, searchTerm]);

    const allDeptNames = useMemo(() => {
        const names = new Set<string>();
        (Array.isArray(departments) ? departments : []).forEach((d: any) => {
            const n = (d.name || d.departmentName || '').trim();
            if (n) names.add(n);
        });
        safeRequestTypes.forEach((rt: any) => {
            const n = (rt.despartmentName || rt.departmentName || '').trim();
            if (n) names.add(n);
        });
        safeUsers.forEach((u: any) => {
            const n = (u.department || '').trim();
            if (n) names.add(n);
        });
        return Array.from(names).sort((a, b) => a.localeCompare(b, 'vi'));
    }, [departments, safeRequestTypes, safeUsers]);

    // --- Mở Modal Tạo/Sửa Phòng Ban ---
    const handleOpenCreateDept = () => {
        setEditingDept(null);
        setDeptName('');
        setDeptDescription('');
        setDeptLeaderId(null);
        setDeptError('');
        setDeptModalOpen(true);
    };

    const handleOpenEditDept = (dept: any) => {
        setEditingDept(dept);
        setDeptName(dept.name);
        setDeptDescription(dept.description || '');
        setDeptLeaderId(dept.team_leader ? Number(dept.team_leader) : null);
        setDeptError('');
        setDeptModalOpen(true);
    };

    const handleSaveDept = async () => {
        const trimmedName = deptName.trim();
        if (!trimmedName) {
            setDeptError('Vui lòng nhập tên phòng ban!');
            return;
        }
        try {
            setSavingDept(true);
            setDeptError('');
            if (editingDept) {
                await onUpdateDepartment(editingDept.name, {
                    newName: trimmedName,
                    description: deptDescription.trim(),
                    team_leader: deptLeaderId,
                });
            } else {
                await onCreateDepartment({
                    name: trimmedName,
                    description: deptDescription.trim() || `Phòng ban ${trimmedName}`,
                    team_leader: deptLeaderId,
                });
            }
            setDeptModalOpen(false);
        } catch (err: any) {
            setDeptError(err.response?.data?.message || err.message || 'Lỗi khi lưu phòng ban');
        } finally {
            setSavingDept(false);
        }
    };

    // --- Mở Modal Chuyển Nghiệp Vụ ---
    const handleOpenMoveSingleRt = (rt: any, currentDeptName: string) => {
        setTransferMode('MOVE_OUT');
        setSourceDeptName(currentDeptName);
        const otherDept = allDeptNames.find((d) => d !== currentDeptName) || '__NEW__';
        setTargetDeptName(otherDept);
        setCustomTargetDept('');
        setSelectedRtIds([Number(rt.id)]);
        setSyncWorkflowDept(true);
        setTransferError('');
        setTransferModalOpen(true);
    };

    const handleOpenPullIntoDept = (targetDept: string) => {
        setTransferMode('PULL_IN');
        setSourceDeptName('');
        setTargetDeptName(targetDept);
        setCustomTargetDept('');
        setSelectedRtIds([]);
        setSyncWorkflowDept(true);
        setTransferError('');
        setTransferModalOpen(true);
    };

    const handleToggleRtId = (id: number) => {
        setSelectedRtIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
    };

    const handleConfirmTransfer = async () => {
        if (selectedRtIds.length === 0) {
            setTransferError('Vui lòng chọn ít nhất 1 loại đề nghị để chuyển!');
            return;
        }
        const finalTarget = targetDeptName === '__NEW__' ? customTargetDept.trim() : targetDeptName.trim();
        if (!finalTarget) {
            setTransferError('Vui lòng chọn hoặc nhập tên phòng ban đích!');
            return;
        }
        try {
            setTransferring(true);
            setTransferError('');
            await onTransferRequestTypes({
                requestTypeIds: selectedRtIds,
                targetDepartment: finalTarget,
                syncWorkflowDepartment: syncWorkflowDept,
            });
            setTransferModalOpen(false);
        } catch (err: any) {
            setTransferError(err.response?.data?.message || err.message || 'Lỗi khi chuyển phòng ban');
        } finally {
            setTransferring(false);
        }
    };

    // --- Mở Modal Xóa Phòng Ban ---
    const handleOpenDeleteDept = (dept: any) => {
        setDeptToDelete(dept);
        const otherDepts = allDeptNames.filter((n) => n !== dept.name);
        setFallbackDept(otherDepts[0] || '');
        setDeleteError('');
        setDeleteModalOpen(true);
    };

    const handleConfirmDeleteDept = async () => {
        if (!deptToDelete) return;
        const hasDeps = deptToDelete.requestTypes.length > 0 || deptToDelete.usersCount > 0;
        if (hasDeps && !fallbackDept.trim()) {
            setDeleteError('Vui lòng chọn phòng ban tiếp nhận thay thế cho các nghiệp vụ & nhân sự hiện có!');
            return;
        }
        try {
            setDeleting(true);
            setDeleteError('');
            await onDeleteDepartment(deptToDelete.name, hasDeps ? fallbackDept.trim() : undefined);
            setDeleteModalOpen(false);
        } catch (err: any) {
            setDeleteError(err.response?.data?.message || err.message || 'Lỗi khi xóa phòng ban');
        } finally {
            setDeleting(false);
        }
    };

    return (
        <div className="p-3 sm:p-5 md:p-6">
            {/* Thanh công cụ tìm kiếm & tạo phòng ban */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-1 flex-wrap items-center gap-3">
                    <div className="relative w-full sm:w-auto sm:min-w-[280px] md:min-w-[340px]">
                        <Search
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                            aria-hidden="true"
                        />
                        <Input
                            placeholder="Tìm phòng ban, trưởng phòng hoặc tên nghiệp vụ đề nghị..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="bg-white pl-9"
                        />
                    </div>
                    <Badge
                        variant="outline"
                        className="gap-1.5 border-slate-300 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700"
                    >
                        <Building2 className="size-3.5" aria-hidden="true" />
                        {enrichedDepartments.length} phòng ban • {safeRequestTypes.length} nghiệp vụ
                    </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <Button
                        variant="outline"
                        className="font-semibold"
                        onClick={() => {
                            setTransferMode('MOVE_OUT');
                            setSourceDeptName('');
                            setTargetDeptName(allDeptNames[0] || '__NEW__');
                            setCustomTargetDept('');
                            setSelectedRtIds([]);
                            setSyncWorkflowDept(true);
                            setTransferError('');
                            setTransferModalOpen(true);
                        }}
                    >
                        <ArrowLeftRight className="size-4" aria-hidden="true" />
                        Chuyển Nghiệp Vụ Hàng Loạt
                    </Button>
                    <Button className="font-semibold" onClick={handleOpenCreateDept}>
                        <Plus className="size-4" aria-hidden="true" />
                        Thêm Phòng Ban Mới
                    </Button>
                </div>
            </div>

            {/* Lưới các thẻ Phòng ban & Danh sách Nghiệp vụ trực thuộc */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {enrichedDepartments.map((dept) => {
                    const deptRts: any[] = dept.requestTypes || [];
                    return (
                        <div
                            key={dept.name}
                            className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-card transition-all duration-200 hover:border-blue-300 hover:shadow-[0_6px_18px_rgba(37,99,235,0.06)]"
                        >
                            {/* Header của Phòng ban */}
                            <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-gradient-to-b from-slate-50 to-slate-100 p-4">
                                <div className="flex items-center gap-3">
                                    <div className="flex size-[42px] shrink-0 items-center justify-center rounded-lg bg-blue-100 font-extrabold text-blue-700">
                                        <Building2 className="size-5" aria-hidden="true" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="text-base font-extrabold text-slate-900">{dept.name}</h3>
                                            <Badge className="h-5 px-2 text-xs font-bold">
                                                {deptRts.length} đề nghị
                                            </Badge>
                                            <Badge variant="outline" className="h-5 px-2 text-xs font-semibold">
                                                {dept.usersCount} nhân sự
                                            </Badge>
                                        </div>
                                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                                            <User className="size-3.5 shrink-0 text-blue-600" aria-hidden="true" />
                                            <span>
                                                Trưởng phòng:{' '}
                                                <strong>
                                                    {dept.teamLeader?.name
                                                        ? `${dept.teamLeader.name} (${dept.teamLeader.position || 'TP'})`
                                                        : 'Chưa gán Trưởng phòng'}
                                                </strong>
                                            </span>
                                        </p>
                                    </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-1">
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                aria-label="Sửa tên phòng ban / Gán Trưởng phòng"
                                                onClick={() => handleOpenEditDept(dept)}
                                                className="text-sky-600 hover:bg-sky-50 hover:text-sky-700"
                                            >
                                                <Pencil className="size-4" aria-hidden="true" />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>Sửa tên phòng ban / Gán Trưởng phòng</TooltipContent>
                                    </Tooltip>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                aria-label="Xóa phòng ban"
                                                onClick={() => handleOpenDeleteDept(dept)}
                                                className="text-destructive hover:bg-red-50 hover:text-destructive"
                                            >
                                                <Trash2 className="size-4" aria-hidden="true" />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>Xóa phòng ban</TooltipContent>
                                    </Tooltip>
                                </div>
                            </div>

                            {/* Danh sách các loại đề nghị đang thuộc phòng ban này */}
                            <div className="flex-1 p-4">
                                {deptRts.length === 0 ? (
                                    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-7 text-center">
                                        <p className="mb-3 text-sm text-muted-foreground">
                                            Phòng ban <strong>{dept.name}</strong> chưa có loại đề nghị nào.
                                        </p>
                                        <div className="flex flex-wrap justify-center gap-2">
                                            <Button
                                                size="sm"
                                                onClick={() => onCreateRequestTypeForDepartment(dept.name)}
                                            >
                                                <Plus className="size-4" aria-hidden="true" />
                                                Tạo đề nghị mới
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => handleOpenPullIntoDept(dept.name)}
                                            >
                                                <ListPlus className="size-4" aria-hidden="true" />
                                                Lấy đề nghị có sẵn vào đây
                                            </Button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex flex-col gap-2">
                                        {deptRts.map((rt: any) => (
                                            <div
                                                key={rt.id}
                                                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 transition-colors hover:border-blue-200 hover:bg-slate-50"
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-2">
                                                        <Badge
                                                            variant="secondary"
                                                            className="h-5 bg-slate-100 px-1.5 text-xs font-bold text-slate-600"
                                                        >
                                                            #{rt.id}
                                                        </Badge>
                                                        <span className="truncate text-sm font-bold text-slate-900">
                                                            {rt.name}
                                                        </span>
                                                    </div>
                                                    <div className="ml-1 mt-0.5 font-mono text-xs text-blue-600">
                                                        {rt.path}
                                                    </div>
                                                </div>

                                                <div className="flex shrink-0 items-center gap-1">
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon-sm"
                                                                aria-label="Sửa biểu mẫu & luồng duyệt của đề nghị này"
                                                                onClick={() => onEditRequestType(rt)}
                                                                className="text-sky-600 hover:bg-sky-50 hover:text-sky-700"
                                                            >
                                                                <SlidersHorizontal className="size-4" aria-hidden="true" />
                                                            </Button>
                                                        </TooltipTrigger>
                                                        <TooltipContent>
                                                            Sửa biểu mẫu &amp; luồng duyệt của đề nghị này
                                                        </TooltipContent>
                                                    </Tooltip>
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <Button
                                                                size="xs"
                                                                variant="outline"
                                                                onClick={() => handleOpenMoveSingleRt(rt, dept.name)}
                                                                className="h-7 px-2.5 text-xs font-medium whitespace-nowrap"
                                                            >
                                                                <ArrowLeftRight className="size-3.5" aria-hidden="true" />
                                                                Chuyển PB
                                                            </Button>
                                                        </TooltipTrigger>
                                                        <TooltipContent>
                                                            Chuyển đề nghị này sang phòng ban khác
                                                        </TooltipContent>
                                                    </Tooltip>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="border-t border-slate-100" />

                            {/* Footer Thao tác nhanh trên từng Phòng ban */}
                            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-4 py-2.5">
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => onCreateRequestTypeForDepartment(dept.name)}
                                    className="font-bold text-primary hover:bg-primary/10 hover:text-primary"
                                >
                                    <Plus className="size-4" aria-hidden="true" />
                                    Thêm đề nghị mới cho {dept.name}
                                </Button>
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleOpenPullIntoDept(dept.name)}
                                    className="font-semibold text-purple-700 hover:bg-purple-50 hover:text-purple-800"
                                >
                                    <ListPlus className="size-4" aria-hidden="true" />
                                    Gán đề nghị đã có vào {dept.name}
                                </Button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* ================= MODAL TẠO / SỬA PHÒNG BAN ================= */}
            <Dialog open={deptModalOpen} onOpenChange={setDeptModalOpen}>
                <DialogContent showCloseButton={false} className="gap-0 overflow-hidden p-0 sm:max-w-[600px]">
                    <DialogHeader className="flex flex-row items-center justify-between space-y-0 bg-gradient-to-br from-[#1E3A8A] to-[#2563EB] px-6 py-4 text-white">
                        <DialogTitle className="text-lg font-extrabold text-white">
                            {editingDept ? `Chỉnh Sửa Phòng Ban: ${editingDept.name}` : 'Thêm Phòng Ban Mới'}
                        </DialogTitle>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Đóng"
                            onClick={() => setDeptModalOpen(false)}
                            className="text-white hover:bg-white/20 hover:text-white"
                        >
                            <X className="size-4" aria-hidden="true" />
                        </Button>
                    </DialogHeader>

                    <div className="space-y-5 p-6">
                        {deptError && (
                            <Alert variant="destructive">
                                <AlertCircle className="size-4" aria-hidden="true" />
                                <AlertDescription>{deptError}</AlertDescription>
                            </Alert>
                        )}

                        <div className="space-y-2">
                            <Label htmlFor="dept-name-input">
                                Tên phòng ban <span className="text-destructive">*</span>
                            </Label>
                            <Input
                                id="dept-name-input"
                                value={deptName}
                                onChange={(e) => setDeptName(e.target.value)}
                                placeholder="Ví dụ: Phòng Pháp chế, Phòng Mua hàng, Công nghệ thông tin..."
                                autoFocus
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="dept-leader-select">
                                Trưởng phòng phụ trách (Người duyệt cấp Trưởng phòng)
                            </Label>
                            <SearchableSelect
                                id="dept-leader-select"
                                options={userLeaderOptions}
                                value={deptLeaderId ? String(deptLeaderId) : ''}
                                onChange={(val) => setDeptLeaderId(val ? Number(val) : null)}
                                placeholder="Tìm chọn nhân sự làm Trưởng phòng..."
                                searchPlaceholder="Tìm theo tên, phòng ban, chức vụ..."
                                emptyText="Không tìm thấy nhân sự phù hợp."
                                clearable
                            />
                            <p className="text-xs text-muted-foreground">
                                Hệ thống sẽ tự động lấy nhân sự này làm người phê duyệt cho bước &apos;Trưởng phòng đơn vị tiếp nhận&apos;
                            </p>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="dept-desc-input">Mô tả chức năng / Ghi chú</Label>
                            <Textarea
                                id="dept-desc-input"
                                value={deptDescription}
                                onChange={(e) => setDeptDescription(e.target.value)}
                                rows={2}
                                placeholder="Mô tả phạm vi nghiệp vụ của phòng ban..."
                            />
                        </div>
                    </div>

                    <DialogFooter className="border-t border-slate-200 bg-slate-50 px-6 py-4">
                        <Button variant="outline" onClick={() => setDeptModalOpen(false)}>
                            Hủy bỏ
                        </Button>
                        <Button onClick={handleSaveDept} disabled={savingDept}>
                            {savingDept ? 'Đang lưu...' : editingDept ? 'Lưu Thay Đổi' : 'Tạo Phòng Ban'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ================= MODAL CHUYỂN PHÒNG BAN CHO NGHIỆP VỤ ĐỀ NGHỊ ================= */}
            <Dialog open={transferModalOpen} onOpenChange={setTransferModalOpen}>
                <DialogContent showCloseButton={false} className="gap-0 overflow-hidden p-0 sm:max-w-[600px]">
                    <DialogHeader className="flex flex-row items-center justify-between space-y-0 bg-gradient-to-br from-[#1E3A8A] to-[#2563EB] px-6 py-4 text-white">
                        <DialogTitle className="text-lg font-extrabold text-white">
                            {transferMode === 'PULL_IN'
                                ? `Gán Đề Nghị Đã Có Vào Phòng Ban: ${targetDeptName}`
                                : 'Chuyển Nghiệp Vụ Đề Nghị Sang Phòng Ban Khác'}
                        </DialogTitle>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Đóng"
                            onClick={() => setTransferModalOpen(false)}
                            className="text-white hover:bg-white/20 hover:text-white"
                        >
                            <X className="size-4" aria-hidden="true" />
                        </Button>
                    </DialogHeader>

                    <div className="space-y-5 p-6">
                        {transferError && (
                            <Alert variant="destructive">
                                <AlertCircle className="size-4" aria-hidden="true" />
                                <AlertDescription>{transferError}</AlertDescription>
                            </Alert>
                        )}

                        <div className="space-y-2">
                            <Label>
                                Phòng ban đích tiếp nhận <span className="text-destructive">*</span>
                            </Label>
                            <Select
                                value={targetDeptName || undefined}
                                onValueChange={(val) => setTargetDeptName(val)}
                            >
                                <SelectTrigger className="w-full bg-white">
                                    <SelectValue placeholder="Chọn phòng ban đích tiếp nhận" />
                                </SelectTrigger>
                                <SelectContent>
                                    {allDeptNames.map((dName) => (
                                        <SelectItem key={dName} value={dName}>
                                            {dName}
                                        </SelectItem>
                                    ))}
                                    <SelectItem value="__NEW__">+ Tạo phòng ban mới và chuyển vào...</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {targetDeptName === '__NEW__' && (
                            <div className="space-y-2">
                                <Label htmlFor="custom-target-dept">
                                    Nhập tên phòng ban mới <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="custom-target-dept"
                                    value={customTargetDept}
                                    onChange={(e) => setCustomTargetDept(e.target.value)}
                                    placeholder="Ví dụ: Phòng Cung Ứng..."
                                />
                            </div>
                        )}

                        <div>
                            <div className="mb-2 text-sm font-bold text-slate-900">
                                Chọn các loại đề nghị cần chuyển ({selectedRtIds.length} đã chọn):
                            </div>
                            <div className="max-h-[280px] overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2">
                                {safeRequestTypes.map((rt: any) => {
                                    const currentDept = rt.despartmentName || rt.departmentName || 'Chung';
                                    const isChecked = selectedRtIds.includes(Number(rt.id));
                                    const isAlreadyInTarget =
                                        targetDeptName !== '__NEW__' && currentDept === targetDeptName;

                                    return (
                                        <div
                                            key={rt.id}
                                            onClick={() => {
                                                if (!isAlreadyInTarget) handleToggleRtId(Number(rt.id));
                                            }}
                                            className={cn(
                                                'mb-1 flex items-center justify-between gap-2 rounded-md border px-3 py-2 transition-colors last:mb-0',
                                                isAlreadyInTarget
                                                    ? 'cursor-default border-slate-200 bg-white opacity-50'
                                                    : isChecked
                                                    ? 'cursor-pointer border-blue-400 bg-blue-100'
                                                    : 'cursor-pointer border-slate-200 bg-white hover:bg-slate-100',
                                            )}
                                        >
                                            <div className="flex min-w-0 items-center gap-2.5">
                                                <Checkbox
                                                    checked={isChecked}
                                                    disabled={isAlreadyInTarget}
                                                    onClick={(e) => e.stopPropagation()}
                                                    onCheckedChange={() => {
                                                        if (!isAlreadyInTarget) handleToggleRtId(Number(rt.id));
                                                    }}
                                                />
                                                <div className="min-w-0">
                                                    <div className="truncate text-sm font-bold text-slate-900">
                                                        #{rt.id} - {rt.name}
                                                    </div>
                                                    <div className="truncate text-xs text-muted-foreground">
                                                        {rt.path}
                                                    </div>
                                                </div>
                                            </div>
                                            <Badge variant="outline" className="shrink-0 text-xs font-semibold">
                                                Đang ở: {currentDept}
                                            </Badge>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="flex items-start gap-2.5">
                            <Checkbox
                                id="sync-workflow-dept"
                                checked={syncWorkflowDept}
                                onCheckedChange={(checked) => setSyncWorkflowDept(Boolean(checked))}
                                className="mt-0.5"
                            />
                            <Label
                                htmlFor="sync-workflow-dept"
                                className="cursor-pointer text-sm leading-snug font-medium text-slate-700"
                            >
                                <span>
                                    Tự động cập nhật bước duyệt <strong>&quot;Trưởng phòng tiếp nhận&quot;</strong> trong quy trình duyệt sang Trưởng phòng của phòng ban mới
                                </span>
                            </Label>
                        </div>
                    </div>

                    <DialogFooter className="border-t border-slate-200 bg-slate-50 px-6 py-4">
                        <Button variant="outline" onClick={() => setTransferModalOpen(false)}>
                            Hủy bỏ
                        </Button>
                        <Button
                            onClick={handleConfirmTransfer}
                            disabled={transferring || selectedRtIds.length === 0}
                        >
                            {transferring ? 'Đang chuyển...' : `Chuyển ${selectedRtIds.length} Nghiệp Vụ`}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ================= MODAL XÁC NHẬN XÓA PHÒNG BAN ================= */}
            <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
                <DialogContent className="sm:max-w-[460px]">
                    <DialogHeader>
                        <DialogTitle className="font-extrabold">
                            Xóa phòng ban &quot;{deptToDelete?.name}&quot;?
                        </DialogTitle>
                    </DialogHeader>

                    <div className="space-y-4">
                        {deleteError && (
                            <Alert variant="destructive">
                                <AlertCircle className="size-4" aria-hidden="true" />
                                <AlertDescription>{deleteError}</AlertDescription>
                            </Alert>
                        )}

                        {deptToDelete && (deptToDelete.requestTypes.length > 0 || deptToDelete.usersCount > 0) ? (
                            <div className="space-y-4">
                                <Alert className="border-amber-200 bg-amber-50 text-amber-900 [&>svg]:text-amber-600">
                                    <AlertTriangle className="size-4" aria-hidden="true" />
                                    <AlertDescription className="text-amber-900">
                                        <span>
                                            Phòng ban <strong>{deptToDelete.name}</strong> đang có{' '}
                                            <strong>{deptToDelete.requestTypes.length} loại đề nghị</strong> và{' '}
                                            <strong>{deptToDelete.usersCount} nhân sự</strong>. Vui lòng chọn phòng ban tiếp nhận thay thế để chuyển giao trước khi xóa:
                                        </span>
                                    </AlertDescription>
                                </Alert>

                                <div className="space-y-2">
                                    <Label>Chuyển toàn bộ nghiệp vụ &amp; nhân sự sang</Label>
                                    <Select
                                        value={fallbackDept || undefined}
                                        onValueChange={(val) => setFallbackDept(val)}
                                    >
                                        <SelectTrigger className="w-full bg-white">
                                            <SelectValue placeholder="Chọn phòng ban tiếp nhận" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {allDeptNames
                                                .filter((n) => n !== deptToDelete.name)
                                                .map((n) => (
                                                    <SelectItem key={n} value={n}>
                                                        {n}
                                                    </SelectItem>
                                                ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                Phòng ban này hiện chưa có loại đề nghị hoặc nhân sự nào. Bạn có chắc chắn muốn xóa khỏi hệ thống?
                            </p>
                        )}
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeleteModalOpen(false)}>
                            Hủy bỏ
                        </Button>
                        <Button variant="destructive" onClick={handleConfirmDeleteDept} disabled={deleting}>
                            {deleting ? 'Đang xóa...' : 'Xác Nhận Xóa'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default DepartmentsTab;
