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
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import AccountTreeIcon from '@mui/icons-material/AccountTree';
import { APPROVER_TYPES, STANDARD_DEPARTMENTS } from '../../constants/workflow.constants';

export default function WorkflowConfigModal({
    open,
    onClose,
    workflow,
    roles = [],
    users = [],
    onSave,
    onResetDefault,
}) {
    const [steps, setSteps] = useState([]);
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

    const handleRemoveStep = (index) => {
        const updated = steps.filter((_, i) => i !== index).map((s, idx) => ({
            ...s,
            step: idx + 1,
        }));
        setSteps(updated);
    };

    const handleMoveStep = (index, direction) => {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= steps.length) return;

        const updated = [...steps];
        const temp = updated[index];
        updated[index] = updated[targetIndex];
        updated[targetIndex] = temp;

        setSteps(updated.map((s, idx) => ({ ...s, step: idx + 1 })));
    };

    const handleStepChange = (index, field, value) => {
        const updated = [...steps];
        updated[index] = { ...updated[index], [field]: value };

        // Tự động gán default title nếu đổi approver_type
        if (field === 'approver_type') {
            if (value === 'DIRECT_MANAGER') updated[index].title = 'Quản lý trực tiếp';
            else if (value === 'CEO') updated[index].title = 'Ban Giám Đốc (CEO)';
            else if (value === 'FUNCTIONAL_LEADER') updated[index].title = 'Trưởng phòng chuyên trách';
            else if (value === 'DEPARTMENT_LEADER') updated[index].title = 'Trưởng phòng đơn vị';
        }

        setSteps(updated);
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
        } catch (err) {
            setErrorMsg(err.response?.data?.message || err.message || 'Lỗi khi lưu cấu hình luồng');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
            <DialogTitle
                sx={{
                    background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
                    color: '#fff',
                    p: 2.5,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <AccountTreeIcon sx={{ color: '#38bdf8', fontSize: 28 }} />
                    <Box>
                        <Typography variant="h6" fontWeight="bold" sx={{ color: '#FFFFFF !important' }}>
                            Cấu Hình Luồng Phê Duyệt
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#94a3b8' }}>
                            {workflow.request_type_name} ({workflow.request_type_code || `Mã ${workflow.request_type_id}`}) • Bộ phận: {workflow.department_name || 'Chung'}
                        </Typography>
                    </Box>
                </Box>
                <Chip
                    label={`${steps.length} Cấp Phê Duyệt`}
                    color="primary"
                    variant="outlined"
                    sx={{ color: '#38bdf8', borderColor: '#38bdf8', fontWeight: 600 }}
                />
            </DialogTitle>

            <DialogContent sx={{ p: 3, backgroundColor: '#f8fafc' }}>
                {errorMsg && (
                    <Alert severity="error" sx={{ mb: 2.5, borderRadius: 2 }}>
                        {errorMsg}
                    </Alert>
                )}

                {/* Các thiết lập chung */}
                <Paper elevation={0} sx={{ p: 2, mb: 3, borderRadius: 2, border: '1px solid #e2e8f0', bgcolor: '#fff' }}>
                    <Typography variant="subtitle2" fontWeight={700} sx={{ color: '#334155', mb: 1.5 }}>
                        ⚙️ Cài đặt chung của luồng
                    </Typography>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                        <FormControl fullWidth size="small">
                            <InputLabel>Hình thức duyệt</InputLabel>
                            <Select
                                value={approvalType}
                                label="Hình thức duyệt"
                                onChange={(e) => setApprovalType(e.target.value)}
                            >
                                <MenuItem value="sequential">Lần lượt theo từng bước (Tuần tự Cấp 1 → 2 → 3)</MenuItem>
                                <MenuItem value="parallel">Đồng thời (Tất cả các cấp cùng duyệt)</MenuItem>
                            </Select>
                        </FormControl>

                        <TextField
                            fullWidth
                            size="small"
                            type="number"
                            label="Thời hạn xử lý mỗi cấp (Giờ)"
                            value={deadlineHours}
                            onChange={(e) => setDeadlineHours(Number(e.target.value))}
                            helperText="Ví dụ: 12h, 24h hoặc 48h"
                        />
                    </Stack>
                </Paper>

                {/* Danh sách các cấp duyệt */}
                <Box sx={{ mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="subtitle1" fontWeight={700} sx={{ color: '#1e293b' }}>
                        📋 Trình tự các cấp phê duyệt:
                    </Typography>
                    <Button
                        variant="contained"
                        size="small"
                        startIcon={<AddIcon />}
                        onClick={handleAddStep}
                        sx={{
                            backgroundColor: '#0284c7',
                            textTransform: 'none',
                            fontWeight: 600,
                            borderRadius: 2,
                            '&:hover': { backgroundColor: '#0369a1' },
                        }}
                    >
                        Thêm Cấp Duyệt
                    </Button>
                </Box>

                {steps.length === 0 ? (
                    <Alert severity="warning" sx={{ borderRadius: 2 }}>
                        Chưa có cấp phê duyệt nào. Bấm <strong>"Thêm Cấp Duyệt"</strong> để tạo bước đầu tiên.
                    </Alert>
                ) : (
                    <Stack spacing={2}>
                        {steps.map((step, idx) => (
                            <Paper
                                key={idx}
                                elevation={0}
                                sx={{
                                    p: 2,
                                    borderRadius: 2.5,
                                    border: '1.5px solid #cbd5e1',
                                    backgroundColor: '#fff',
                                    transition: 'all 0.2s',
                                    '&:hover': { borderColor: '#0284c7', boxShadow: '0 4px 12px rgba(2,132,199,0.08)' },
                                }}
                            >
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <Chip
                                            label={`CẤP ${step.step}`}
                                            size="small"
                                            sx={{
                                                backgroundColor: '#0284c7',
                                                color: '#fff',
                                                fontWeight: 700,
                                                fontSize: '0.75rem',
                                            }}
                                        />
                                        <TextField
                                            size="small"
                                            variant="standard"
                                            placeholder="Tiêu đề bước duyệt (VD: Quản lý trực tiếp)"
                                            value={step.title}
                                            onChange={(e) => handleStepChange(idx, 'title', e.target.value)}
                                            sx={{ minWidth: 220, fontWeight: 600 }}
                                        />
                                    </Box>

                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                        <Tooltip title="Chuyển lên">
                                            <span>
                                                <IconButton
                                                    size="small"
                                                    disabled={idx === 0}
                                                    onClick={() => handleMoveStep(idx, -1)}
                                                >
                                                    <ArrowUpwardIcon fontSize="small" />
                                                </IconButton>
                                            </span>
                                        </Tooltip>
                                        <Tooltip title="Chuyển xuống">
                                            <span>
                                                <IconButton
                                                    size="small"
                                                    disabled={idx === steps.length - 1}
                                                    onClick={() => handleMoveStep(idx, 1)}
                                                >
                                                    <ArrowDownwardIcon fontSize="small" />
                                                </IconButton>
                                            </span>
                                        </Tooltip>
                                        <Tooltip title="Xóa cấp này">
                                            <IconButton
                                                size="small"
                                                color="error"
                                                onClick={() => handleRemoveStep(idx)}
                                            >
                                                <DeleteOutlineIcon fontSize="small" />
                                            </IconButton>
                                        </Tooltip>
                                    </Box>
                                </Box>

                                <Grid container spacing={2}>
                                    <Grid item xs={12} sm={6}>
                                        <FormControl fullWidth size="small">
                                            <InputLabel>Loại Người Phê Duyệt</InputLabel>
                                            <Select
                                                value={step.approver_type || 'DIRECT_MANAGER'}
                                                label="Loại Người Phê Duyệt"
                                                onChange={(e) => handleStepChange(idx, 'approver_type', e.target.value)}
                                            >
                                                {APPROVER_TYPES.map((t) => (
                                                    <MenuItem key={t.value} value={t.value}>
                                                        {t.label}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                    </Grid>

                                    {/* Trường hợp chọn Trưởng phòng chuyên trách */}
                                    {step.approver_type === 'FUNCTIONAL_LEADER' && (
                                        <Grid item xs={12} sm={6}>
                                            <FormControl fullWidth size="small">
                                                <InputLabel>Chọn Phòng Ban Chuyên Trách</InputLabel>
                                                <Select
                                                    value={step.department || ''}
                                                    label="Chọn Phòng Ban Chuyên Trách"
                                                    onChange={(e) => handleStepChange(idx, 'department', e.target.value)}
                                                >
                                                    {STANDARD_DEPARTMENTS.map((d) => (
                                                        <MenuItem key={d} value={d}>
                                                            Trưởng phòng {d}
                                                        </MenuItem>
                                                    ))}
                                                </Select>
                                            </FormControl>
                                        </Grid>
                                    )}

                                    {/* Trường hợp chọn theo Vai trò RBAC */}
                                    {step.approver_type === 'ROLE' && (
                                        <Grid item xs={12} sm={6}>
                                            <FormControl fullWidth size="small">
                                                <InputLabel>Chọn Vai Trò RBAC</InputLabel>
                                                <Select
                                                    value={step.role_code || ''}
                                                    label="Chọn Vai Trò RBAC"
                                                    onChange={(e) => handleStepChange(idx, 'role_code', e.target.value)}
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

                                    {/* Trường hợp chỉ định cụ thể một người */}
                                    {step.approver_type === 'SPECIFIC_USER' && (
                                        <Grid item xs={12} sm={6}>
                                            <FormControl fullWidth size="small">
                                                <InputLabel>Chọn Nhân Sự Cố Định</InputLabel>
                                                <Select
                                                    value={step.user_id || ''}
                                                    label="Chọn Nhân Sự Cố Định"
                                                    onChange={(e) => {
                                                        const targetUser = users.find((u) => u.id === e.target.value);
                                                        handleStepChange(idx, 'user_id', e.target.value);
                                                        if (targetUser) {
                                                            handleStepChange(idx, 'user_name', targetUser.name);
                                                        }
                                                    }}
                                                >
                                                    {users.map((u) => (
                                                        <MenuItem key={u.id} value={u.id}>
                                                            {u.name} ({u.email || u.position})
                                                        </MenuItem>
                                                    ))}
                                                </Select>
                                            </FormControl>
                                        </Grid>
                                    )}
                                </Grid>
                            </Paper>
                        ))}
                    </Stack>
                )}
            </DialogContent>

            <DialogActions sx={{ p: 2.5, backgroundColor: '#f1f5f9', justifyContent: 'space-between' }}>
                <Button
                    variant="outlined"
                    color="warning"
                    size="small"
                    startIcon={<RestartAltIcon />}
                    onClick={() => onResetDefault(workflow.request_type_id)}
                    sx={{ textTransform: 'none' }}
                >
                    Khôi Phục Mặc Định
                </Button>

                <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button onClick={onClose} disabled={saving} sx={{ textTransform: 'none' }}>
                        Hủy
                    </Button>
                    <Button
                        variant="contained"
                        color="primary"
                        onClick={handleSubmit}
                        disabled={saving}
                        startIcon={<CheckCircleOutlineIcon />}
                        sx={{
                            fontWeight: 700,
                            textTransform: 'none',
                            borderRadius: 2,
                            px: 3,
                            backgroundColor: '#0284c7',
                            '&:hover': { backgroundColor: '#0369a1' },
                        }}
                    >
                        {saving ? 'Đang lưu...' : 'Lưu Luồng Phê Duyệt'}
                    </Button>
                </Box>
            </DialogActions>
        </Dialog>
    );
}
