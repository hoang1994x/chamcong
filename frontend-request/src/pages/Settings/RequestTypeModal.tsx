import React, { useState, useEffect } from 'react';
import {
    Plus,
    Trash2,
    ArrowUp,
    ArrowDown,
    List,
    SlidersHorizontal,
    GitBranch,
    RotateCcw,
    X,
    Lock,
    AlertCircle,
    Info,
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
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { APPROVER_TYPES } from '../../constants/workflow.constants';
import { REQUEST_TYPE_METADATA } from '../../constants/requestTypes.constants';
import {
    getEffectiveFormFields,
    getBuiltInFieldsForRequestType,
    DEFAULT_REQUEST_TYPE_SCHEMAS,
    FormFieldSchema,
} from '../../constants/defaultFormSchemas.constants';

const slugify = (text: string) => {
    return text
        .toString()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
};

const sanitizeFieldName = (text: string) => {
    return text
        .toString()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9_]+/g, '_')
        .replace(/^_+|_+$/g, '');
};

const parseSelectOptions = (options: any): string[] => {
    if (Array.isArray(options)) return options;
    if (typeof options === 'string') {
        return options
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
    }
    return [];
};

export default function RequestTypeModal({
    open,
    onClose,
    requestType,
    workflow,
    departments = [],
    initialDepartment = '',
    roles = [],
    users = [],
    onSave,
}: {
    open: boolean;
    onClose: () => void;
    requestType: any;
    workflow: any;
    departments?: string[];
    initialDepartment?: string;
    roles?: any[];
    users?: any[];
    onSave: (payload: any) => Promise<void>;
}) {
    const [activeTab, setActiveTab] = useState(0);

    // Tab 1: General Info
    const [name, setName] = useState('');
    const [despartmentName, setDespartmentName] = useState('');
    const [customDepartment, setCustomDepartment] = useState('');
    const [path, setPath] = useState('');
    const [description, setDescription] = useState('');
    const [sort, setSort] = useState(0);
    const [approvalType, setApprovalType] = useState('sequential');
    const [deadlineHours, setDeadlineHours] = useState(24);

    // Tab 2: Dynamic Form Fields (Schema Builder)
    const [fields, setFields] = useState<FormFieldSchema[]>([]);
    const [newOptionInputs, setNewOptionInputs] = useState<Record<number, string>>({});

    // Tab 3: Workflow Steps
    const [steps, setSteps] = useState<any[]>([]);

    const [saving, setSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    const builtInFields = getBuiltInFieldsForRequestType(requestType);

    useEffect(() => {
        if (requestType) {
            setName(requestType.name || '');
            setDespartmentName(requestType.despartmentName || requestType.departmentName || '');
            setCustomDepartment('');
            setPath(requestType.path || '');
            setDescription(requestType.description || '');
            setSort(requestType.sort || 0);
            setApprovalType(requestType.approval_type || 'sequential');
            setDeadlineHours(requestType.approval_deadline_hours || 24);

            // Tự động nạp các trường hiện có của Form (từ DB form_schema hoặc từ Built-in Form Schema)
            const loadedFields = getEffectiveFormFields(requestType);
            setFields(loadedFields);

            if (workflow && Array.isArray(workflow.steps) && workflow.steps.length > 0) {
                setSteps(JSON.parse(JSON.stringify(workflow.steps)));
            } else {
                setSteps([
                    {
                        step: 1,
                        title: 'Quản lý trực tiếp',
                        approver_type: 'DIRECT_MANAGER',
                        department: '',
                        user_id: null,
                        role_code: '',
                        is_required: true,
                    },
                    {
                        step: 2,
                        title: `Trưởng phòng ${requestType.despartmentName || ''}`,
                        approver_type: 'DEPARTMENT_LEADER',
                        department: requestType.despartmentName || '',
                        user_id: null,
                        role_code: '',
                        is_required: true,
                    },
                ]);
            }
        } else {
            // New request type default
            const defaultDept = initialDepartment || departments[0] || 'Tổ chức';
            setName('');
            setDespartmentName(defaultDept);
            setCustomDepartment('');
            setPath('');
            setDescription('');
            setSort(0);
            setApprovalType('sequential');
            setDeadlineHours(24);
            setFields([
                {
                    name: 'content',
                    label: 'Nội dung chi tiết',
                    type: 'textarea',
                    required: true,
                    placeholder: 'Mô tả chi tiết nội dung đề xuất...',
                    isSystemField: false,
                },
            ]);
            setSteps([
                {
                    step: 1,
                    title: 'Quản lý trực tiếp',
                    approver_type: 'DIRECT_MANAGER',
                    department: '',
                    user_id: null,
                    role_code: '',
                    is_required: true,
                },
                {
                    step: 2,
                    title: `Trưởng phòng ${defaultDept}`,
                    approver_type: 'DEPARTMENT_LEADER',
                    department: defaultDept,
                    user_id: null,
                    role_code: '',
                    is_required: true,
                },
            ]);
        }
        setActiveTab(0);
        setErrorMsg('');
    }, [requestType, workflow, open, departments, initialDepartment]);

    const handleNameChange = (val: string) => {
        setName(val);
        if (!requestType) {
            setPath(`/${slugify(val)}`);
        }
    };

    // --- Xử lý Form Fields (Schema Builder) ---
    const handleAddField = () => {
        const nextIndex = fields.length + 1;
        setFields([
            ...fields,
            {
                name: `custom_field_${nextIndex}`,
                label: `Trường bổ sung ${nextIndex}`,
                type: 'text',
                required: false,
                placeholder: '',
                options: '',
                isSystemField: false,
            },
        ]);
    };

    const handleResetBuiltInFields = () => {
        if (builtInFields.length > 0) {
            setFields(builtInFields);
        }
    };

    const handleFieldChange = (index: number, prop: string, value: any) => {
        const updated: any[] = [...fields];
        updated[index] = { ...updated[index], [prop]: value };

        if (
            prop === 'label' &&
            !updated[index].isSystemField &&
            (!updated[index].name ||
                updated[index].name.startsWith('field_') ||
                updated[index].name.startsWith('custom_field_'))
        ) {
            updated[index].name = sanitizeFieldName(value);
        }

        setFields(updated);
    };

    const handleAddOptionToField = (idx: number, field: FormFieldSchema) => {
        const rawInput = (newOptionInputs[idx] || '').trim();
        if (!rawInput) return;
        const currentArr = parseSelectOptions(field.options);
        const toAdd = rawInput
            .split(',')
            .map((s) => s.trim())
            .filter((s) => Boolean(s) && !currentArr.includes(s));
        if (toAdd.length > 0) {
            handleFieldChange(idx, 'options', [...currentArr, ...toAdd]);
        }
        setNewOptionInputs((prev) => ({
            ...prev,
            [idx]: '',
        }));
    };

    const handleRemoveField = (index: number) => {
        setFields(fields.filter((_, i) => i !== index));
    };

    const handleMoveField = (index: number, dir: number) => {
        const target = index + dir;
        if (target < 0 || target >= fields.length) return;
        const updated = [...fields];
        const temp = updated[index];
        updated[index] = updated[target];
        updated[target] = temp;
        setFields(updated);
    };

    // --- Xử lý Workflow Steps ---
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
        setSteps(steps.filter((_, i) => i !== index).map((s, idx) => ({ ...s, step: idx + 1 })));
    };

    const handleMoveStep = (index: number, dir: number) => {
        const target = index + dir;
        if (target < 0 || target >= steps.length) return;
        const updated = [...steps];
        const temp = updated[index];
        updated[index] = updated[target];
        updated[target] = temp;
        setSteps(updated.map((s, idx) => ({ ...s, step: idx + 1 })));
    };

    const handleStepChange = (index: number, prop: string, value: any) => {
        setSteps((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], [prop]: value };
            if (prop === 'approver_type') {
                if (value === 'DIRECT_MANAGER') updated[index].title = 'Quản lý trực tiếp';
                else if (value === 'CEO') updated[index].title = 'Ban Giám Đốc (CEO)';
                else if (value === 'FUNCTIONAL_LEADER') updated[index].title = 'Trưởng phòng chuyên trách';
                else if (value === 'DEPARTMENT_LEADER') updated[index].title = 'Trưởng phòng đơn vị';
            }
            return updated;
        });
    };

    // --- Submit Modal ---
    const handleSave = async () => {
        if (!name.trim()) {
            setErrorMsg('Vui lòng nhập tên loại đề nghị!');
            setActiveTab(0);
            return;
        }

        const finalDept = despartmentName === '__NEW__' ? customDepartment.trim() : despartmentName.trim();
        if (!finalDept) {
            setErrorMsg('Vui lòng chọn hoặc nhập phòng ban phụ trách!');
            setActiveTab(0);
            return;
        }

        const nameSet = new Set();
        for (const f of fields) {
            const fName = (f.name || '').trim();
            if (!fName) {
                setErrorMsg('Tất cả các trường form đều phải có Mã trường (Key)!');
                setActiveTab(1);
                return;
            }
            if (nameSet.has(fName)) {
                setErrorMsg(`Mã trường "${fName}" bị trùng lặp, vui lòng đặt tên khác!`);
                setActiveTab(1);
                return;
            }
            nameSet.add(fName);
        }

        const payload = {
            name: name.trim(),
            despartmentName: finalDept,
            path: path.trim() || `/${slugify(name)}`,
            description: description.trim(),
            sort: Number(sort) || 0,
            approval_type: approvalType,
            approval_deadline_hours: Number(deadlineHours) || 24,
            form_schema: {
                fields: fields.map((f, fIdx) => {
                    let currentOpts =
                        f.type === 'select' && typeof f.options === 'string'
                            ? f.options
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean)
                            : Array.isArray(f.options)
                            ? [...f.options]
                            : f.options;

                    // Nếu người dùng đang gõ dở lựa chọn mới trong ô input của trường select mà bấm Lưu luôn -> tự động gộp vào
                    const pendingOptText = (newOptionInputs[fIdx] || '').trim();
                    if (f.type === 'select' && pendingOptText) {
                        const existingArr = Array.isArray(currentOpts) ? currentOpts : [];
                        const extraOpts = pendingOptText
                            .split(',')
                            .map((s) => s.trim())
                            .filter((s) => Boolean(s) && !existingArr.includes(s));
                        currentOpts = [...existingArr, ...extraOpts];
                    }

                    return {
                        ...f,
                        options: currentOpts,
                    };
                }),
            },
            workflow_steps: steps,
        };

        try {
            setSaving(true);
            await onSave(payload);
            onClose();
        } catch (err: any) {
            setErrorMsg(err.response?.data?.message || err.message || 'Lỗi khi lưu loại đề nghị');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose(); }}>
            <DialogContent
                showCloseButton={false}
                className="flex max-h-[92vh] flex-col gap-0 overflow-hidden rounded-xl p-0 sm:max-w-4xl"
            >
                <DialogHeader className="flex flex-row items-center justify-between gap-4 bg-gradient-to-br from-blue-900 to-blue-600 px-6 py-4 text-left text-white">
                    <div className="flex items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white/18">
                            <SlidersHorizontal className="size-5 text-white" aria-hidden="true" />
                        </div>
                        <div>
                            <DialogTitle className="text-lg font-extrabold leading-tight text-white">
                                {requestType
                                    ? `Chỉnh Sửa Biểu Mẫu & Luồng Duyệt: ${requestType.name}`
                                    : 'Thêm Mới Loại Đề Nghị Động'}
                            </DialogTitle>
                            <DialogDescription className="mt-1 text-xs text-white/85">
                                Quản lý các trường nhập liệu hiện có, bổ sung trường tùy chỉnh và cấu hình luồng phê duyệt
                            </DialogDescription>
                        </div>
                    </div>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={onClose}
                        aria-label="Đóng hộp thoại"
                        className="shrink-0 text-white/85 hover:bg-white/15 hover:text-white"
                    >
                        <X className="size-4" aria-hidden="true" />
                    </Button>
                </DialogHeader>

                <Tabs
                    value={String(activeTab)}
                    onValueChange={(val) => setActiveTab(Number(val))}
                    className="flex min-h-0 flex-1 flex-col gap-0"
                >
                    <div className="border-b border-border bg-muted px-6 pt-1">
                        <TabsList variant="line" className="h-auto w-full justify-start gap-2 overflow-x-auto bg-transparent p-0">
                            <TabsTrigger value="0" className="gap-1.5 px-3 py-2.5 text-sm font-medium">
                                <List className="size-4" aria-hidden="true" />
                                1. Thông tin chung
                            </TabsTrigger>
                            <TabsTrigger value="1" className="gap-1.5 px-3 py-2.5 text-sm font-medium">
                                <SlidersHorizontal className="size-4" aria-hidden="true" />
                                {`2. Các trường Biểu mẫu (${fields.length} trường)`}
                            </TabsTrigger>
                            <TabsTrigger value="2" className="gap-1.5 px-3 py-2.5 text-sm font-medium">
                                <GitBranch className="size-4" aria-hidden="true" />
                                {`3. Luồng duyệt (${steps.length} cấp)`}
                            </TabsTrigger>
                        </TabsList>
                    </div>

                    <div className="min-h-[460px] flex-1 overflow-y-auto p-6">
                        {errorMsg && (
                            <Alert
                                variant="destructive"
                                className="mb-4 rounded-lg border-destructive/30 bg-danger-soft pr-10"
                            >
                                <AlertCircle className="size-4" aria-hidden="true" />
                                <AlertDescription>{errorMsg}</AlertDescription>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-xs"
                                    aria-label="Đóng thông báo lỗi"
                                    onClick={() => setErrorMsg('')}
                                    className="absolute top-2.5 right-2.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                >
                                    <X className="size-3.5" aria-hidden="true" />
                                </Button>
                            </Alert>
                        )}

                        {/* TAB 0: THÔNG TIN CHUNG */}
                        {activeTab === 0 && (
                            <div className="space-y-5">
                                <div className="space-y-1.5">
                                    <Label htmlFor="rt-name">
                                        Tên loại đề nghị <span className="text-destructive">*</span>
                                    </Label>
                                    <Input
                                        id="rt-name"
                                        value={name}
                                        onChange={(e) => handleNameChange(e.target.value)}
                                        placeholder="Ví dụ: Đề nghị mua sắm máy móc chuyên dụng"
                                        required
                                        autoFocus
                                    />
                                </div>

                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="dept-select">
                                            Phòng ban tiếp nhận <span className="text-destructive">*</span>
                                        </Label>
                                        <Select
                                            value={despartmentName || undefined}
                                            onValueChange={setDespartmentName}
                                        >
                                            <SelectTrigger id="dept-select" className="w-full bg-card">
                                                <SelectValue placeholder="Chọn phòng ban tiếp nhận" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {departments.filter(Boolean).map((dept) => (
                                                    <SelectItem key={dept} value={dept}>
                                                        {dept}
                                                    </SelectItem>
                                                ))}
                                                <SelectItem value="__NEW__">+ Thêm phòng ban mới...</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    {despartmentName === '__NEW__' && (
                                        <div className="space-y-1.5">
                                            <Label htmlFor="rt-custom-dept">
                                                Tên phòng ban mới <span className="text-destructive">*</span>
                                            </Label>
                                            <Input
                                                id="rt-custom-dept"
                                                value={customDepartment}
                                                onChange={(e) => setCustomDepartment(e.target.value)}
                                                placeholder="Nhập tên phòng ban mới..."
                                                required
                                            />
                                        </div>
                                    )}

                                    <div
                                        className={
                                            despartmentName === '__NEW__'
                                                ? 'space-y-1.5 sm:col-span-2'
                                                : 'space-y-1.5'
                                        }
                                    >
                                        <Label htmlFor="rt-path">Đường dẫn URL (Path)</Label>
                                        <Input
                                            id="rt-path"
                                            value={path}
                                            onChange={(e) => setPath(e.target.value)}
                                            placeholder="/ten-loai-de-nghi"
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            Đường dẫn truy cập trực tiếp trên thanh menu
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="rt-approval-type">Hình thức phê duyệt</Label>
                                        <Select value={approvalType} onValueChange={setApprovalType}>
                                            <SelectTrigger id="rt-approval-type" className="w-full bg-card">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="sequential">Tuần tự từng cấp (Sequential)</SelectItem>
                                                <SelectItem value="parallel">Đồng thời tất cả (Parallel)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="rt-deadline">Thời hạn duyệt mỗi cấp (Giờ)</Label>
                                        <Input
                                            id="rt-deadline"
                                            type="number"
                                            min={1}
                                            value={deadlineHours}
                                            onChange={(e) => setDeadlineHours(Number(e.target.value) || 0)}
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="rt-sort">Thứ tự hiển thị (Sort)</Label>
                                        <Input
                                            id="rt-sort"
                                            type="number"
                                            value={sort}
                                            onChange={(e) => setSort(Number(e.target.value) || 0)}
                                        />
                                        <p className="text-xs text-muted-foreground">Số nhỏ hơn hiển thị trước</p>
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="rt-description">Mô tả / Hướng dẫn điền phiếu</Label>
                                    <Textarea
                                        id="rt-description"
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        rows={3}
                                        placeholder="Mô tả mục đích của loại đề nghị này và lưu ý cho nhân viên khi lập phiếu..."
                                    />
                                </div>
                            </div>
                        )}

                        {/* TAB 1: FORM BUILDER ĐỘNG & TRƯỜNG CÓ SẴN */}
                        {activeTab === 1 && (
                            <div>
                                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h3 className="text-base font-bold text-foreground">
                                            Cấu Trúc Các Trường Nhập Liệu Trong Biểu Mẫu
                                        </h3>
                                        <p className="text-xs text-muted-foreground">
                                            Hiển thị đầy đủ các trường đang có trong Form tạo đề nghị và cho phép thêm trường bổ sung
                                        </p>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <Select
                                            value=""
                                            onValueChange={(val) => {
                                                const tplId = Number(val);
                                                const tplFields = DEFAULT_REQUEST_TYPE_SCHEMAS[tplId];
                                                if (Array.isArray(tplFields) && tplFields.length > 0) {
                                                    setFields(
                                                        tplFields.map((f) => ({
                                                            ...f,
                                                            isSystemField: Boolean(
                                                                requestType && Number(requestType.id) === tplId,
                                                            ),
                                                        })),
                                                    );
                                                }
                                            }}
                                        >
                                            <SelectTrigger size="sm" className="min-w-[230px] bg-card">
                                                <SelectValue placeholder="Sao chép trường từ mẫu có sẵn" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {Object.values(REQUEST_TYPE_METADATA).map((meta: any) => (
                                                    <SelectItem key={meta.id} value={String(meta.id)}>
                                                        {meta.name} ({DEFAULT_REQUEST_TYPE_SCHEMAS[meta.id]?.length || 0} trường)
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>

                                        {builtInFields.length > 0 && (
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={handleResetBuiltInFields}
                                                        className="border-amber-300 text-amber-700 hover:bg-warning-soft hover:text-amber-800"
                                                    >
                                                        <RotateCcw className="size-4" aria-hidden="true" />
                                                        Khôi phục gốc
                                                    </Button>
                                                </TooltipTrigger>
                                                <TooltipContent>
                                                    Khôi phục lại danh sách các trường mặc định của biểu mẫu gốc
                                                </TooltipContent>
                                            </Tooltip>
                                        )}

                                        <Button type="button" size="sm" onClick={handleAddField}>
                                            <Plus className="size-4" aria-hidden="true" />
                                            Thêm Trường Dữ Liệu
                                        </Button>
                                    </div>
                                </div>

                                {builtInFields.length > 0 && (
                                    <Alert className="mb-4 rounded-lg border-sky-200 bg-info-soft text-sky-900">
                                        <Info className="size-4 text-info" aria-hidden="true" />
                                        <AlertDescription className="inline text-sky-900">
                                            Biểu mẫu <strong>{requestType?.name}</strong> có sẵn{' '}
                                            <strong>{builtInFields.length} trường chuẩn</strong> (đánh dấu{' '}
                                            <Badge
                                                variant="secondary"
                                                className="mx-1 inline-flex h-5 bg-white/80 text-xs font-bold text-slate-700"
                                            >
                                                Trường hệ thống
                                            </Badge>
                                            ). Bạn có thể bấm <strong>"+ Thêm Trường Dữ Liệu"</strong> để gắn thêm các ô nhập liệu bổ sung vào cuối Form tạo đề nghị này.
                                        </AlertDescription>
                                    </Alert>
                                )}

                                {fields.length === 0 ? (
                                    <div className="rounded-lg border border-dashed border-slate-300 bg-card p-8 text-center">
                                        <p className="mb-3 text-sm text-muted-foreground">
                                            Chưa có trường dữ liệu nào cho biểu mẫu này.
                                        </p>
                                        <Button type="button" variant="outline" onClick={handleAddField}>
                                            <Plus className="size-4" aria-hidden="true" />
                                            Thêm Trường Đầu Tiên
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {fields.map((field, idx) => {
                                            const isSys = !!field.isSystemField;
                                            const optionList = parseSelectOptions(field.options);
                                            return (
                                                <div
                                                    key={idx}
                                                    className={
                                                        isSys
                                                            ? 'rounded-xl border border-border bg-muted p-4'
                                                            : 'rounded-xl border border-blue-200 bg-card p-4'
                                                    }
                                                >
                                                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <Badge
                                                                variant="secondary"
                                                                className={
                                                                    isSys
                                                                        ? 'h-5.5 bg-slate-200 font-bold text-slate-700'
                                                                        : 'h-5.5 bg-blue-100 font-bold text-blue-700'
                                                                }
                                                            >
                                                                #{idx + 1}
                                                            </Badge>
                                                            {isSys ? (
                                                                <Badge
                                                                    variant="outline"
                                                                    className="h-5.5 border-slate-300 text-xs text-slate-600"
                                                                >
                                                                    <Lock className="size-3" aria-hidden="true" />
                                                                    Trường hệ thống (Có sẵn trong Form)
                                                                </Badge>
                                                            ) : (
                                                                <Badge className="h-5.5 text-xs">
                                                                    Trường tùy chỉnh bổ sung
                                                                </Badge>
                                                            )}
                                                        </div>

                                                        <div className="flex items-center gap-1">
                                                            <div className="mr-2 flex items-center gap-2">
                                                                <Switch
                                                                    id={`field-required-${idx}`}
                                                                    size="sm"
                                                                    checked={!!field.required}
                                                                    onCheckedChange={(checked) =>
                                                                        handleFieldChange(idx, 'required', checked)
                                                                    }
                                                                />
                                                                <Label
                                                                    htmlFor={`field-required-${idx}`}
                                                                    className="cursor-pointer text-xs font-semibold whitespace-nowrap"
                                                                >
                                                                    Bắt buộc
                                                                </Label>
                                                            </div>

                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <span className="inline-flex">
                                                                        <Button
                                                                            type="button"
                                                                            variant="ghost"
                                                                            size="icon-sm"
                                                                            aria-label="Đưa lên trên"
                                                                            onClick={() => handleMoveField(idx, -1)}
                                                                            disabled={idx === 0}
                                                                        >
                                                                            <ArrowUp className="size-4" aria-hidden="true" />
                                                                        </Button>
                                                                    </span>
                                                                </TooltipTrigger>
                                                                <TooltipContent>Đưa lên trên</TooltipContent>
                                                            </Tooltip>

                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <span className="inline-flex">
                                                                        <Button
                                                                            type="button"
                                                                            variant="ghost"
                                                                            size="icon-sm"
                                                                            aria-label="Đưa xuống dưới"
                                                                            onClick={() => handleMoveField(idx, 1)}
                                                                            disabled={idx === fields.length - 1}
                                                                        >
                                                                            <ArrowDown className="size-4" aria-hidden="true" />
                                                                        </Button>
                                                                    </span>
                                                                </TooltipTrigger>
                                                                <TooltipContent>Đưa xuống dưới</TooltipContent>
                                                            </Tooltip>

                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <Button
                                                                        type="button"
                                                                        variant="ghost"
                                                                        size="icon-sm"
                                                                        aria-label={
                                                                            isSys
                                                                                ? 'Ẩn/Xóa trường này khỏi cấu hình'
                                                                                : 'Xóa trường dữ liệu này'
                                                                        }
                                                                        className="text-destructive hover:bg-danger-soft hover:text-destructive"
                                                                        onClick={() => handleRemoveField(idx)}
                                                                    >
                                                                        <Trash2 className="size-4" aria-hidden="true" />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent>
                                                                    {isSys
                                                                        ? 'Ẩn/Xóa trường này khỏi cấu hình'
                                                                        : 'Xóa trường dữ liệu này'}
                                                                </TooltipContent>
                                                            </Tooltip>
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[5fr_3.5fr_3.5fr]">
                                                        <div className="space-y-1">
                                                            <Label className="text-xs">Tên hiển thị (Label)</Label>
                                                            <Input
                                                                value={field.label || ''}
                                                                onChange={(e) =>
                                                                    handleFieldChange(idx, 'label', e.target.value)
                                                                }
                                                                placeholder="Ví dụ: Số tiền thanh toán"
                                                                className="h-8 bg-card text-sm"
                                                            />
                                                        </div>

                                                        <div className="space-y-1">
                                                            <Label className="text-xs">Mã trường (Key)</Label>
                                                            <Input
                                                                value={field.name || ''}
                                                                onChange={(e) =>
                                                                    handleFieldChange(idx, 'name', e.target.value)
                                                                }
                                                                disabled={isSys}
                                                                placeholder="so_tien (không dấu)"
                                                                className="h-8 bg-card text-sm"
                                                            />
                                                        </div>

                                                        <div className="space-y-1">
                                                            <Label className="text-xs">Kiểu dữ liệu</Label>
                                                            <Select
                                                                value={field.type || 'text'}
                                                                disabled={isSys && field.type === 'table'}
                                                                onValueChange={(val) =>
                                                                    handleFieldChange(idx, 'type', val)
                                                                }
                                                            >
                                                                <SelectTrigger size="sm" className="w-full bg-card">
                                                                    <SelectValue />
                                                                </SelectTrigger>
                                                                <SelectContent>
                                                                    <SelectItem value="text">Văn bản ngắn</SelectItem>
                                                                    <SelectItem value="textarea">Văn bản dài</SelectItem>
                                                                    <SelectItem value="number">Số / Tiền tệ</SelectItem>
                                                                    <SelectItem value="date">Ngày tháng (DD/MM/YYYY)</SelectItem>
                                                                    <SelectItem value="datetime">Ngày &amp; Giờ (DD/MM/YYYY HH:mm)</SelectItem>
                                                                    <SelectItem value="select">Danh sách chọn</SelectItem>
                                                                    <SelectItem value="checkbox">Đánh dấu (Có/Không)</SelectItem>
                                                                    <SelectItem value="table">Bảng danh mục chi tiết</SelectItem>
                                                                </SelectContent>
                                                            </Select>
                                                        </div>

                                                        {field.type === 'select' && (
                                                            <div className="col-span-full rounded-lg border border-dashed border-slate-300 bg-muted p-3">
                                                                <p className="mb-2 text-xs font-bold text-slate-700">
                                                                    Danh sách các lựa chọn của &quot;{field.label || field.name}&quot; (Bấm X để xóa hoặc thêm lựa chọn mới bên dưới):
                                                                </p>
                                                                <div className="mb-2.5 flex flex-wrap gap-1.5">
                                                                    {optionList.map((opt: string, optIdx: number, arr: string[]) => (
                                                                        <Badge
                                                                            key={`${opt}-${optIdx}`}
                                                                            variant="outline"
                                                                            className="gap-1 border-blue-200 bg-blue-50 pr-1 font-semibold text-blue-800"
                                                                        >
                                                                            <span>{opt}</span>
                                                                            <button
                                                                                type="button"
                                                                                aria-label={`Xóa lựa chọn ${opt}`}
                                                                                onClick={() => {
                                                                                    const nextOpts = arr.filter(
                                                                                        (_, i) => i !== optIdx,
                                                                                    );
                                                                                    handleFieldChange(idx, 'options', nextOpts);
                                                                                }}
                                                                                className="ml-0.5 rounded-full p-0.5 text-blue-600 transition-colors hover:bg-blue-200 hover:text-blue-900"
                                                                            >
                                                                                <X className="size-3" aria-hidden="true" />
                                                                            </button>
                                                                        </Badge>
                                                                    ))}
                                                                </div>
                                                                <div className="flex gap-2">
                                                                    <Input
                                                                        placeholder="Nhập tên lựa chọn / lý do mới rồi nhấn Enter (hoặc cách nhau bởi dấu phẩy)..."
                                                                        value={newOptionInputs[idx] ?? ''}
                                                                        onChange={(e) =>
                                                                            setNewOptionInputs((prev) => ({
                                                                                ...prev,
                                                                                [idx]: e.target.value,
                                                                            }))
                                                                        }
                                                                        onKeyDown={(e) => {
                                                                            if (e.key === 'Enter') {
                                                                                e.preventDefault();
                                                                                handleAddOptionToField(idx, field);
                                                                            }
                                                                        }}
                                                                        className="h-8 flex-1 bg-card text-sm"
                                                                    />
                                                                    <Button
                                                                        type="button"
                                                                        variant="outline"
                                                                        size="sm"
                                                                        onClick={() => handleAddOptionToField(idx, field)}
                                                                        className="px-3 whitespace-nowrap"
                                                                    >
                                                                        <Plus className="size-4" aria-hidden="true" />
                                                                        Thêm mục chọn
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* TAB 2: CẤU HÌNH LUỒNG DUYỆT */}
                        {activeTab === 2 && (
                            <div>
                                <div className="mb-4 flex items-center justify-between gap-3">
                                    <div>
                                        <h3 className="text-base font-bold text-foreground">
                                            Thiết Lập Các Cấp Phê Duyệt
                                        </h3>
                                        <p className="text-xs text-muted-foreground">
                                            Thứ tự duyệt tự động luân chuyển từ Cấp 1 đến cấp cuối cùng
                                        </p>
                                    </div>
                                    <Button type="button" size="sm" onClick={handleAddStep}>
                                        <Plus className="size-4" aria-hidden="true" />
                                        Thêm Cấp Duyệt
                                    </Button>
                                </div>

                                <div className="space-y-4">
                                    {steps.map((step, idx) => (
                                        <div
                                            key={idx}
                                            className="rounded-xl border border-slate-300 bg-card p-4"
                                        >
                                            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-12">
                                                <div className="space-y-1 sm:col-span-3">
                                                    <Label className="text-xs">{`Cấp ${idx + 1} - Tiêu đề`}</Label>
                                                    <Input
                                                        value={step.title || ''}
                                                        onChange={(e) =>
                                                            handleStepChange(idx, 'title', e.target.value)
                                                        }
                                                        className="h-8 text-sm"
                                                    />
                                                </div>

                                                <div className="space-y-1 sm:col-span-4">
                                                    <Label className="text-xs">Đối tượng phê duyệt</Label>
                                                    <Select
                                                        value={step.approver_type || 'DIRECT_MANAGER'}
                                                        onValueChange={(val) =>
                                                            handleStepChange(idx, 'approver_type', val)
                                                        }
                                                    >
                                                        <SelectTrigger size="sm" className="w-full bg-card">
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

                                                {step.approver_type === 'SPECIFIC_USER' && (
                                                    <div className="space-y-1 sm:col-span-3">
                                                        <Label className="text-xs">Chọn nhân sự duyệt</Label>
                                                        <Select
                                                            value={
                                                                step.user_id != null && step.user_id !== ''
                                                                    ? String(step.user_id)
                                                                    : undefined
                                                            }
                                                            onValueChange={(val) => {
                                                                const targetUser = users.find(
                                                                    (u) => String(u.id) === val,
                                                                );
                                                                handleStepChange(
                                                                    idx,
                                                                    'user_id',
                                                                    targetUser ? targetUser.id : val,
                                                                );
                                                            }}
                                                        >
                                                            <SelectTrigger size="sm" className="w-full bg-card">
                                                                <SelectValue placeholder="Chọn nhân sự duyệt" />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                {users
                                                                    .filter((u) => u.id != null && String(u.id) !== '')
                                                                    .map((u) => (
                                                                        <SelectItem key={u.id} value={String(u.id)}>
                                                                            {u.name} ({u.employee_code || u.email})
                                                                        </SelectItem>
                                                                    ))}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                )}

                                                {step.approver_type === 'ROLE' && (
                                                    <div className="space-y-1 sm:col-span-3">
                                                        <Label className="text-xs">Chọn vai trò hệ thống</Label>
                                                        <Select
                                                            value={step.role_code || undefined}
                                                            onValueChange={(val) =>
                                                                handleStepChange(idx, 'role_code', val)
                                                            }
                                                        >
                                                            <SelectTrigger size="sm" className="w-full bg-card">
                                                                <SelectValue placeholder="Chọn vai trò hệ thống" />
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

                                                {step.approver_type === 'FUNCTIONAL_LEADER' && (
                                                    <div className="space-y-1 sm:col-span-3">
                                                        <Label className="text-xs">Phòng ban phụ trách</Label>
                                                        <Select
                                                            value={step.department || undefined}
                                                            onValueChange={(val) =>
                                                                handleStepChange(idx, 'department', val)
                                                            }
                                                        >
                                                            <SelectTrigger size="sm" className="w-full bg-card">
                                                                <SelectValue placeholder="Chọn phòng ban" />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                {departments.filter(Boolean).map((dept) => (
                                                                    <SelectItem key={dept} value={dept}>
                                                                        {dept}
                                                                    </SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                )}

                                                <div className="flex items-center justify-end gap-1 sm:col-span-2 sm:col-start-11">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        aria-label="Chuyển lên"
                                                        onClick={() => handleMoveStep(idx, -1)}
                                                        disabled={idx === 0}
                                                    >
                                                        <ArrowUp className="size-4" aria-hidden="true" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        aria-label="Chuyển xuống"
                                                        onClick={() => handleMoveStep(idx, 1)}
                                                        disabled={idx === steps.length - 1}
                                                    >
                                                        <ArrowDown className="size-4" aria-hidden="true" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        aria-label="Xóa cấp duyệt"
                                                        className="text-destructive hover:bg-danger-soft hover:text-destructive"
                                                        onClick={() => handleRemoveStep(idx)}
                                                    >
                                                        <Trash2 className="size-4" aria-hidden="true" />
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </Tabs>

                <DialogFooter className="border-t border-border bg-muted px-6 py-4">
                    <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
                        Hủy Bỏ
                    </Button>
                    <Button type="button" onClick={handleSave} disabled={saving} className="min-w-[140px]">
                        {saving ? 'Đang lưu...' : requestType ? 'Lưu Thay Đổi' : 'Tạo Loại Đề Nghị'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
