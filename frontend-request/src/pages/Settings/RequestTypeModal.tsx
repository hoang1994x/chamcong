import React, { useState, useEffect } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    TextField,
    Box,
    Typography,
    Stack,
    IconButton,
    MenuItem,
    Select,
    FormControl,
    InputLabel,
    Chip,
    Paper,
    Grid,
    Alert,
    Tooltip,
    Tabs,
    Tab,
    FormControlLabel,
    Switch,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
import TuneIcon from '@mui/icons-material/Tune';
import AccountTreeIcon from '@mui/icons-material/AccountTree';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import CloseIcon from '@mui/icons-material/Close';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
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
        const updated = [...steps];
        updated[index] = { ...updated[index], [prop]: value };
        if (prop === 'approver_type') {
            if (value === 'DIRECT_MANAGER') updated[index].title = 'Quản lý trực tiếp';
            else if (value === 'CEO') updated[index].title = 'Ban Giám Đốc (CEO)';
            else if (value === 'FUNCTIONAL_LEADER') updated[index].title = 'Trưởng phòng chuyên trách';
            else if (value === 'DEPARTMENT_LEADER') updated[index].title = 'Trưởng phòng đơn vị';
        }
        setSteps(updated);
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
        <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
            <DialogTitle
                sx={{
                    background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)',
                    color: '#FFFFFF',
                    py: 2,
                    px: 3,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Box
                        sx={{
                            width: 40,
                            height: 40,
                            borderRadius: 2,
                            bgcolor: 'rgba(255,255,255,0.18)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <TuneIcon sx={{ color: '#FFFFFF', fontSize: 22 }} />
                    </Box>
                    <Box>
                        <Typography variant="h6" fontWeight="800" sx={{ color: '#FFFFFF !important', lineHeight: 1.25 }}>
                            {requestType
                                ? `Chỉnh Sửa Biểu Mẫu & Luồng Duyệt: ${requestType.name}`
                                : 'Thêm Mới Loại Đề Nghị Động'}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.85)', display: 'block', mt: 0.3 }}>
                            Quản lý các trường nhập liệu hiện có, bổ sung trường tùy chỉnh và cấu hình luồng phê duyệt
                        </Typography>
                    </Box>
                </Box>
                <IconButton
                    onClick={onClose}
                    size="small"
                    aria-label="Đóng hộp thoại"
                    sx={{ color: 'rgba(255,255,255,0.85)', '&:hover': { bgcolor: 'rgba(255,255,255,0.15)' } }}
                >
                    <CloseIcon />
                </IconButton>
            </DialogTitle>

            <Tabs
                value={activeTab}
                onChange={(_, val) => setActiveTab(val)}
                sx={{
                    px: 3,
                    pt: 0.5,
                    borderBottom: 1,
                    borderColor: 'divider',
                    backgroundColor: '#F8FAFC',
                }}
            >
                <Tab icon={<FormatListBulletedIcon />} iconPosition="start" label="1. Thông tin chung" />
                <Tab
                    icon={<TuneIcon />}
                    iconPosition="start"
                    label={`2. Các trường Biểu mẫu (${fields.length} trường)`}
                />
                <Tab
                    icon={<AccountTreeIcon />}
                    iconPosition="start"
                    label={`3. Luồng duyệt (${steps.length} cấp)`}
                />
            </Tabs>

            <DialogContent sx={{ p: 3, minHeight: 460 }}>
                {errorMsg && (
                    <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setErrorMsg('')}>
                        {errorMsg}
                    </Alert>
                )}

                {/* TAB 0: THÔNG TIN CHUNG */}
                {activeTab === 0 && (
                    <Stack spacing={2.5}>
                        <TextField
                            label="Tên loại đề nghị"
                            value={name}
                            onChange={(e) => handleNameChange(e.target.value)}
                            placeholder="Ví dụ: Đề nghị mua sắm máy móc chuyên dụng"
                            fullWidth
                            required
                            autoFocus
                        />

                        <Grid container spacing={2}>
                            <Grid item xs={12} sm={6}>
                                <FormControl fullWidth required>
                                    <InputLabel id="dept-select-label">Phòng ban tiếp nhận</InputLabel>
                                    <Select
                                        labelId="dept-select-label"
                                        label="Phòng ban tiếp nhận"
                                        value={despartmentName}
                                        onChange={(e) => setDespartmentName(e.target.value)}
                                    >
                                        {departments.map((dept) => (
                                            <MenuItem key={dept} value={dept}>
                                                {dept}
                                            </MenuItem>
                                        ))}
                                        <MenuItem value="__NEW__">+ Thêm phòng ban mới...</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>

                            {despartmentName === '__NEW__' && (
                                <Grid item xs={12} sm={6}>
                                    <TextField
                                        label="Tên phòng ban mới"
                                        value={customDepartment}
                                        onChange={(e) => setCustomDepartment(e.target.value)}
                                        placeholder="Nhập tên phòng ban mới..."
                                        fullWidth
                                        required
                                    />
                                </Grid>
                            )}

                            <Grid item xs={12} sm={despartmentName === '__NEW__' ? 12 : 6}>
                                <TextField
                                    label="Đường dẫn URL (Path)"
                                    value={path}
                                    onChange={(e) => setPath(e.target.value)}
                                    placeholder="/ten-loai-de-nghi"
                                    fullWidth
                                    helperText="Đường dẫn truy cập trực tiếp trên thanh menu"
                                />
                            </Grid>
                        </Grid>

                        <Grid container spacing={2}>
                            <Grid item xs={12} sm={4}>
                                <FormControl fullWidth>
                                    <InputLabel>Hình thức phê duyệt</InputLabel>
                                    <Select
                                        label="Hình thức phê duyệt"
                                        value={approvalType}
                                        onChange={(e) => setApprovalType(e.target.value)}
                                    >
                                        <MenuItem value="sequential">Tuần tự từng cấp (Sequential)</MenuItem>
                                        <MenuItem value="parallel">Đồng thời tất cả (Parallel)</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>
                            <Grid item xs={12} sm={4}>
                                <TextField
                                    label="Thời hạn duyệt mỗi cấp (Giờ)"
                                    type="number"
                                    value={deadlineHours}
                                    onChange={(e) => setDeadlineHours(Number(e.target.value) || 0)}
                                    fullWidth
                                    inputProps={{ min: 1 }}
                                />
                            </Grid>
                            <Grid item xs={12} sm={4}>
                                <TextField
                                    label="Thứ tự hiển thị (Sort)"
                                    type="number"
                                    value={sort}
                                    onChange={(e) => setSort(Number(e.target.value) || 0)}
                                    fullWidth
                                    helperText="Số nhỏ hơn hiển thị trước"
                                />
                            </Grid>
                        </Grid>

                        <TextField
                            label="Mô tả / Hướng dẫn điền phiếu"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            multiline
                            rows={3}
                            placeholder="Mô tả mục đích của loại đề nghị này và lưu ý cho nhân viên khi lập phiếu..."
                            fullWidth
                        />
                    </Stack>
                )}

                {/* TAB 1: FORM BUILDER ĐỘNG & TRƯỜNG CÓ SẴN */}
                {activeTab === 1 && (
                    <Box>
                        <Box
                            sx={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                                gap: 1.5,
                                mb: 2,
                            }}
                        >
                            <Box>
                                <Typography variant="subtitle1" fontWeight="bold" sx={{ color: '#0F172A' }}>
                                    Cấu Trúc Các Trường Nhập Liệu Trong Biểu Mẫu
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                    Hiển thị đầy đủ các trường đang có trong Form tạo đề nghị và cho phép thêm trường bổ sung
                                </Typography>
                            </Box>
                            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                                <FormControl size="small" sx={{ minWidth: 230, bgcolor: '#FFFFFF' }}>
                                    <InputLabel>Sao chép trường từ mẫu có sẵn</InputLabel>
                                    <Select
                                        label="Sao chép trường từ mẫu có sẵn"
                                        value=""
                                        onChange={(e) => {
                                            const tplId = Number(e.target.value);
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
                                        {Object.values(REQUEST_TYPE_METADATA).map((meta: any) => (
                                            <MenuItem key={meta.id} value={meta.id}>
                                                {meta.name} ({DEFAULT_REQUEST_TYPE_SCHEMAS[meta.id]?.length || 0} trường)
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                                {builtInFields.length > 0 && (
                                    <Tooltip title="Khôi phục lại danh sách các trường mặc định của biểu mẫu gốc">
                                        <Button
                                            variant="outlined"
                                            color="warning"
                                            size="small"
                                            startIcon={<RestartAltIcon />}
                                            onClick={handleResetBuiltInFields}
                                        >
                                            Khôi phục gốc
                                        </Button>
                                    </Tooltip>
                                )}
                                <Button
                                    variant="contained"
                                    startIcon={<AddIcon />}
                                    onClick={handleAddField}
                                    size="small"
                                >
                                    Thêm Trường Dữ Liệu
                                </Button>
                            </Stack>
                        </Box>

                        {builtInFields.length > 0 && (
                            <Alert severity="info" sx={{ mb: 2, borderRadius: 2 }}>
                                Biểu mẫu <strong>{requestType?.name}</strong> có sẵn{' '}
                                <strong>{builtInFields.length} trường chuẩn</strong> (đánh dấu{' '}
                                <Chip
                                    label="Trường hệ thống"
                                    size="small"
                                    sx={{ height: 20, fontSize: '1.05rem', fontWeight: 700, mx: 0.5 }}
                                />
                                ). Bạn có thể bấm <strong>"+ Thêm Trường Dữ Liệu"</strong> để gắn thêm các ô nhập liệu bổ sung vào cuối Form tạo đề nghị này.
                            </Alert>
                        )}

                        {fields.length === 0 ? (
                            <Paper sx={{ p: 4, textAlign: 'center', border: '1px dashed #CBD5E1', borderRadius: 2 }}>
                                <Typography color="text.secondary" sx={{ mb: 1.5 }}>
                                    Chưa có trường dữ liệu nào cho biểu mẫu này.
                                </Typography>
                                <Button variant="outlined" startIcon={<AddIcon />} onClick={handleAddField}>
                                    Thêm Trường Đầu Tiên
                                </Button>
                            </Paper>
                        ) : (
                            <Stack spacing={1.5}>
                                {fields.map((field, idx) => {
                                    const isSys = !!field.isSystemField;
                                    return (
                                        <Paper
                                            key={idx}
                                            elevation={0}
                                            sx={{
                                                p: 2,
                                                border: '1px solid',
                                                borderColor: isSys ? '#E2E8F0' : '#BFDBFE',
                                                borderRadius: 2.5,
                                                backgroundColor: isSys ? '#F8FAFC' : '#FFFFFF',
                                            }}
                                        >
                                            <Stack
                                                direction="row"
                                                alignItems="center"
                                                justifyContent="space-between"
                                                sx={{ mb: 1.5 }}
                                            >
                                                <Stack direction="row" spacing={1} alignItems="center">
                                                    <Chip
                                                        label={`#${idx + 1}`}
                                                        size="small"
                                                        sx={{
                                                            height: 22,
                                                            fontWeight: 700,
                                                            bgcolor: isSys ? '#E2E8F0' : '#DBEAFE',
                                                            color: isSys ? '#334155' : '#1D4ED8',
                                                        }}
                                                    />
                                                    {isSys ? (
                                                        <Chip
                                                            icon={<LockOutlinedIcon sx={{ fontSize: '14px !important' }} />}
                                                            label="Trường hệ thống (Có sẵn trong Form)"
                                                            size="small"
                                                            variant="outlined"
                                                            sx={{
                                                                height: 22,
                                                                fontSize: '1.1rem',
                                                                color: '#475569',
                                                                borderColor: '#CBD5E1',
                                                            }}
                                                        />
                                                    ) : (
                                                        <Chip
                                                            label="Trường tùy chỉnh bổ sung"
                                                            size="small"
                                                            color="primary"
                                                            sx={{ height: 22, fontSize: '1.1rem' }}
                                                        />
                                                    )}
                                                </Stack>

                                                <Stack direction="row" spacing={0.5} alignItems="center">
                                                    <FormControlLabel
                                                        control={
                                                            <Switch
                                                                size="small"
                                                                checked={!!field.required}
                                                                onChange={(e) =>
                                                                    handleFieldChange(idx, 'required', e.target.checked)
                                                                }
                                                            />
                                                        }
                                                        label="Bắt buộc"
                                                        sx={{
                                                            mr: 1,
                                                            '& .MuiFormControlLabel-label': {
                                                                fontSize: '1.25rem',
                                                                fontWeight: 600,
                                                                whiteSpace: 'nowrap',
                                                            },
                                                        }}
                                                    />
                                                    <Tooltip title="Đưa lên trên">
                                                        <span>
                                                            <IconButton
                                                                size="small"
                                                                onClick={() => handleMoveField(idx, -1)}
                                                                disabled={idx === 0}
                                                            >
                                                                <ArrowUpwardIcon fontSize="small" />
                                                            </IconButton>
                                                        </span>
                                                    </Tooltip>
                                                    <Tooltip title="Đưa xuống dưới">
                                                        <span>
                                                            <IconButton
                                                                size="small"
                                                                onClick={() => handleMoveField(idx, 1)}
                                                                disabled={idx === fields.length - 1}
                                                            >
                                                                <ArrowDownwardIcon fontSize="small" />
                                                            </IconButton>
                                                        </span>
                                                    </Tooltip>
                                                    <Tooltip
                                                        title={
                                                            isSys
                                                                ? 'Ẩn/Xóa trường này khỏi cấu hình'
                                                                : 'Xóa trường dữ liệu này'
                                                        }
                                                    >
                                                        <IconButton
                                                            size="small"
                                                            color="error"
                                                            onClick={() => handleRemoveField(idx)}
                                                        >
                                                            <DeleteOutlineIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                </Stack>
                                            </Stack>

                                            <Grid container spacing={1.5} alignItems="flex-start">
                                                <Grid item xs={12} sm={5}>
                                                    <TextField
                                                        label="Tên hiển thị (Label)"
                                                        value={field.label || ''}
                                                        onChange={(e) =>
                                                            handleFieldChange(idx, 'label', e.target.value)
                                                        }
                                                        size="small"
                                                        fullWidth
                                                        placeholder="Ví dụ: Số tiền thanh toán"
                                                    />
                                                </Grid>
                                                <Grid item xs={12} sm={3.5}>
                                                    <TextField
                                                        label="Mã trường (Key)"
                                                        value={field.name || ''}
                                                        onChange={(e) =>
                                                            handleFieldChange(idx, 'name', e.target.value)
                                                        }
                                                        size="small"
                                                        fullWidth
                                                        disabled={isSys}
                                                        placeholder="so_tien (không dấu)"
                                                    />
                                                </Grid>
                                                <Grid item xs={12} sm={3.5}>
                                                    <FormControl fullWidth size="small">
                                                        <InputLabel>Kiểu dữ liệu</InputLabel>
                                                        <Select
                                                            label="Kiểu dữ liệu"
                                                            value={field.type || 'text'}
                                                            disabled={isSys && field.type === 'table'}
                                                            onChange={(e) =>
                                                                handleFieldChange(idx, 'type', e.target.value)
                                                            }
                                                        >
                                                            <MenuItem value="text">Văn bản ngắn</MenuItem>
                                                            <MenuItem value="textarea">Văn bản dài</MenuItem>
                                                            <MenuItem value="number">Số / Tiền tệ</MenuItem>
                                                            <MenuItem value="date">Ngày tháng (DD/MM/YYYY)</MenuItem>
                                                            <MenuItem value="datetime">Ngày & Giờ (DD/MM/YYYY HH:mm)</MenuItem>
                                                            <MenuItem value="select">Danh sách chọn</MenuItem>
                                                            <MenuItem value="checkbox">Đánh dấu (Có/Không)</MenuItem>
                                                            <MenuItem value="table">Bảng danh mục chi tiết</MenuItem>
                                                        </Select>
                                                    </FormControl>
                                                </Grid>

                                                {field.type === 'select' && (
                                                    <Grid item xs={12}>
                                                        <Box
                                                            sx={{
                                                                p: 1.5,
                                                                borderRadius: 2,
                                                                bgcolor: '#F8FAFC',
                                                                border: '1px dashed #CBD5E1',
                                                            }}
                                                        >
                                                            <Typography
                                                                variant="caption"
                                                                fontWeight="700"
                                                                sx={{ color: '#334155', display: 'block', mb: 1 }}
                                                            >
                                                                Danh sách các lựa chọn của "{field.label || field.name}" (Bấm X để xóa hoặc thêm lựa chọn mới bên dưới):
                                                            </Typography>
                                                            <Box
                                                                sx={{
                                                                    display: 'flex',
                                                                    flexWrap: 'wrap',
                                                                    gap: 0.8,
                                                                    mb: 1.2,
                                                                }}
                                                            >
                                                                {(Array.isArray(field.options)
                                                                    ? field.options
                                                                    : typeof field.options === 'string'
                                                                    ? field.options
                                                                          .split(',')
                                                                          .map((s) => s.trim())
                                                                          .filter(Boolean)
                                                                    : []
                                                                ).map((opt: string, optIdx: number, arr: string[]) => (
                                                                    <Chip
                                                                        key={`${opt}-${optIdx}`}
                                                                        label={opt}
                                                                        size="small"
                                                                        onDelete={() => {
                                                                            const nextOpts = arr.filter(
                                                                                (_, i) => i !== optIdx,
                                                                            );
                                                                            handleFieldChange(idx, 'options', nextOpts);
                                                                        }}
                                                                        sx={{
                                                                            fontWeight: 600,
                                                                            bgcolor: '#EFF6FF',
                                                                            color: '#1E40AF',
                                                                            border: '1px solid #BFDBFE',
                                                                        }}
                                                                    />
                                                                ))}
                                                            </Box>
                                                            <Stack direction="row" spacing={1}>
                                                                <TextField
                                                                    size="small"
                                                                    fullWidth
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
                                                                            const rawInput = (
                                                                                newOptionInputs[idx] || ''
                                                                            ).trim();
                                                                            if (!rawInput) return;
                                                                            const currentArr = Array.isArray(
                                                                                field.options,
                                                                            )
                                                                                ? field.options
                                                                                : typeof field.options === 'string'
                                                                                ? field.options
                                                                                      .split(',')
                                                                                      .map((s) => s.trim())
                                                                                      .filter(Boolean)
                                                                                : [];
                                                                            const toAdd = rawInput
                                                                                .split(',')
                                                                                .map((s) => s.trim())
                                                                                .filter(
                                                                                    (s) =>
                                                                                        Boolean(s) &&
                                                                                        !currentArr.includes(s),
                                                                                );
                                                                            if (toAdd.length > 0) {
                                                                                handleFieldChange(idx, 'options', [
                                                                                    ...currentArr,
                                                                                    ...toAdd,
                                                                                ]);
                                                                            }
                                                                            setNewOptionInputs((prev) => ({
                                                                                ...prev,
                                                                                [idx]: '',
                                                                            }));
                                                                        }
                                                                    }}
                                                                    sx={{ bgcolor: '#FFFFFF' }}
                                                                />
                                                                <Button
                                                                    variant="outlined"
                                                                    size="small"
                                                                    startIcon={<AddIcon />}
                                                                    onClick={() => {
                                                                        const rawInput = (
                                                                            newOptionInputs[idx] || ''
                                                                        ).trim();
                                                                        if (!rawInput) return;
                                                                        const currentArr = Array.isArray(field.options)
                                                                            ? field.options
                                                                            : typeof field.options === 'string'
                                                                            ? field.options
                                                                                  .split(',')
                                                                                  .map((s) => s.trim())
                                                                                  .filter(Boolean)
                                                                            : [];
                                                                        const toAdd = rawInput
                                                                            .split(',')
                                                                            .map((s) => s.trim())
                                                                            .filter(
                                                                                (s) =>
                                                                                    Boolean(s) &&
                                                                                    !currentArr.includes(s),
                                                                            );
                                                                        if (toAdd.length > 0) {
                                                                            handleFieldChange(idx, 'options', [
                                                                                ...currentArr,
                                                                                ...toAdd,
                                                                            ]);
                                                                        }
                                                                        setNewOptionInputs((prev) => ({
                                                                            ...prev,
                                                                            [idx]: '',
                                                                        }));
                                                                    }}
                                                                    sx={{ whiteSpace: 'nowrap', px: 2 }}
                                                                >
                                                                    Thêm mục chọn
                                                                </Button>
                                                            </Stack>
                                                        </Box>
                                                    </Grid>
                                                )}
                                            </Grid>
                                        </Paper>
                                    );
                                })}
                            </Stack>
                        )}
                    </Box>
                )}

                {/* TAB 2: CẤU HÌNH LUỒNG DUYỆT */}
                {activeTab === 2 && (
                    <Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                            <Box>
                                <Typography variant="subtitle1" fontWeight="bold" sx={{ color: '#0F172A' }}>
                                    Thiết Lập Các Cấp Phê Duyệt
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                    Thứ tự duyệt tự động luân chuyển từ Cấp 1 đến cấp cuối cùng
                                </Typography>
                            </Box>
                            <Button variant="contained" startIcon={<AddIcon />} onClick={handleAddStep} size="small">
                                Thêm Cấp Duyệt
                            </Button>
                        </Box>

                        <Stack spacing={2}>
                            {steps.map((step, idx) => (
                                <Paper
                                    key={idx}
                                    elevation={0}
                                    sx={{
                                        p: 2,
                                        border: '1px solid #CBD5E1',
                                        borderRadius: 2.5,
                                        backgroundColor: '#FFFFFF',
                                    }}
                                >
                                    <Grid container spacing={2} alignItems="center">
                                        <Grid item xs={12} sm={3.5}>
                                            <TextField
                                                label={`Cấp ${idx + 1} - Tiêu đề`}
                                                value={step.title || ''}
                                                onChange={(e) => handleStepChange(idx, 'title', e.target.value)}
                                                size="small"
                                                fullWidth
                                            />
                                        </Grid>

                                        <Grid item xs={12} sm={4}>
                                            <FormControl fullWidth size="small">
                                                <InputLabel>Đối tượng phê duyệt</InputLabel>
                                                <Select
                                                    label="Đối tượng phê duyệt"
                                                    value={step.approver_type || 'DIRECT_MANAGER'}
                                                    onChange={(e) =>
                                                        handleStepChange(idx, 'approver_type', e.target.value)
                                                    }
                                                >
                                                    {APPROVER_TYPES.map((t) => (
                                                        <MenuItem key={t.value} value={t.value}>
                                                            {t.label}
                                                        </MenuItem>
                                                    ))}
                                                </Select>
                                            </FormControl>
                                        </Grid>

                                        {step.approver_type === 'SPECIFIC_USER' && (
                                            <Grid item xs={12} sm={3}>
                                                <FormControl fullWidth size="small">
                                                    <InputLabel>Chọn nhân sự duyệt</InputLabel>
                                                    <Select
                                                        label="Chọn nhân sự duyệt"
                                                        value={step.user_id || ''}
                                                        onChange={(e) =>
                                                            handleStepChange(idx, 'user_id', e.target.value)
                                                        }
                                                    >
                                                        {users.map((u) => (
                                                            <MenuItem key={u.id} value={u.id}>
                                                                {u.name} ({u.employee_code || u.email})
                                                            </MenuItem>
                                                        ))}
                                                    </Select>
                                                </FormControl>
                                            </Grid>
                                        )}

                                        {step.approver_type === 'ROLE' && (
                                            <Grid item xs={12} sm={3}>
                                                <FormControl fullWidth size="small">
                                                    <InputLabel>Chọn vai trò hệ thống</InputLabel>
                                                    <Select
                                                        label="Chọn vai trò hệ thống"
                                                        value={step.role_code || ''}
                                                        onChange={(e) =>
                                                            handleStepChange(idx, 'role_code', e.target.value)
                                                        }
                                                    >
                                                        {roles.map((r) => (
                                                            <MenuItem key={r.code} value={r.code}>
                                                                {r.name} ({r.code})
                                                            </MenuItem>
                                                        ))}
                                                    </Select>
                                                </FormControl>
                                            </Grid>
                                        )}

                                        {step.approver_type === 'FUNCTIONAL_LEADER' && (
                                            <Grid item xs={12} sm={3}>
                                                <FormControl fullWidth size="small">
                                                    <InputLabel>Phòng ban phụ trách</InputLabel>
                                                    <Select
                                                        label="Phòng ban phụ trách"
                                                        value={step.department || ''}
                                                        onChange={(e) =>
                                                            handleStepChange(idx, 'department', e.target.value)
                                                        }
                                                    >
                                                        {departments.map((dept) => (
                                                            <MenuItem key={dept} value={dept}>
                                                                {dept}
                                                            </MenuItem>
                                                        ))}
                                                    </Select>
                                                </FormControl>
                                            </Grid>
                                        )}

                                        <Grid item xs={12} sm sx={{ textAlign: 'right' }}>
                                            <IconButton
                                                size="small"
                                                onClick={() => handleMoveStep(idx, -1)}
                                                disabled={idx === 0}
                                            >
                                                <ArrowUpwardIcon fontSize="small" />
                                            </IconButton>
                                            <IconButton
                                                size="small"
                                                onClick={() => handleMoveStep(idx, 1)}
                                                disabled={idx === steps.length - 1}
                                            >
                                                <ArrowDownwardIcon fontSize="small" />
                                            </IconButton>
                                            <IconButton
                                                size="small"
                                                color="error"
                                                onClick={() => handleRemoveStep(idx)}
                                            >
                                                <DeleteOutlineIcon fontSize="small" />
                                            </IconButton>
                                        </Grid>
                                    </Grid>
                                </Paper>
                            ))}
                        </Stack>
                    </Box>
                )}
            </DialogContent>

            <DialogActions sx={{ p: 2.5, backgroundColor: '#F8FAFC', borderTop: '1px solid #E2E8F0' }}>
                <Button onClick={onClose} color="inherit" disabled={saving}>
                    Hủy Bỏ
                </Button>
                <Button variant="contained" onClick={handleSave} disabled={saving} sx={{ minWidth: 140 }}>
                    {saving ? 'Đang lưu...' : requestType ? 'Lưu Thay Đổi' : 'Tạo Loại Đề Nghị'}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
