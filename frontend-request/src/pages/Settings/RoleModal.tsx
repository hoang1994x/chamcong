import { useState, useEffect } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    TextField,
    Box,
    Typography,
    Grid,
    FormControlLabel,
    Checkbox,
    Accordion,
    AccordionSummary,
    AccordionDetails,
    Chip,
    Divider,
    Alert,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ShieldIcon from '@mui/icons-material/Shield';

const MODULE_LABELS: Record<string, string> = {
    REQUEST: 'Quản lý Đề xuất & Phê duyệt',
    REPORT: 'Báo cáo & Thống kê',
    USER: 'Quản lý Nhân sự',
    DEPARTMENT: 'Cơ cấu Phòng ban',
    REQUEST_TYPE: 'Cấu hình Loại đề xuất & Schema',
    RBAC: 'Phân quyền Hệ thống',
    FILE: 'Quản lý Tệp tin',
    SYNC: 'Đồng bộ HRM',
};

function RoleModal({ open, onClose, role, permissionsGrouped = {}, onSave }) {
    const isEdit = Boolean(role && role.id);
    const [name, setName] = useState('');
    const [code, setCode] = useState('');
    const [description, setDescription] = useState('');
    const [selectedPermIds, setSelectedPermIds] = useState(new Set());
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (role) {
            setName(role.name || '');
            setCode(role.code || '');
            setDescription(role.description || '');
            const permIds = new Set(
                Array.isArray(role.permissions) ? role.permissions.map((p) => p.id) : []
            );
            setSelectedPermIds(permIds);
        } else {
            setName('');
            setCode('');
            setDescription('');
            setSelectedPermIds(new Set());
        }
        setError('');
    }, [role, open]);

    const handleTogglePerm = (permId) => {
        const next = new Set(selectedPermIds);
        if (next.has(permId)) {
            next.delete(permId);
        } else {
            next.add(permId);
        }
        setSelectedPermIds(next);
    };

    const handleToggleModule = (moduleKey, modulePerms) => {
        const next = new Set(selectedPermIds);
        const allSelected = modulePerms.every((p) => next.has(p.id));

        if (allSelected) {
            modulePerms.forEach((p) => next.delete(p.id));
        } else {
            modulePerms.forEach((p) => next.add(p.id));
        }
        setSelectedPermIds(next);
    };

    const handleSave = async () => {
        if (!name.trim()) {
            setError('Vui lòng nhập tên vai trò');
            return;
        }
        if (!isEdit && !code.trim()) {
            setError('Vui lòng nhập mã vai trò');
            return;
        }

        try {
            setSaving(true);
            setError('');
            await onSave({
                id: role?.id,
                name: name.trim(),
                code: code.trim().toUpperCase(),
                description: description.trim(),
                permissionIds: Array.from(selectedPermIds),
            });
            onClose();
        } catch (err) {
            setError(err.response?.data?.error || err.message || 'Lỗi lưu vai trò');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
            <DialogTitle sx={{ pb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                <ShieldIcon color="primary" />
                <Typography variant="h6" fontWeight="bold">
                    {isEdit ? `Chỉnh sửa Vai trò: ${role?.name}` : 'Thêm mới Vai trò Hệ thống'}
                </Typography>
            </DialogTitle>

            <DialogContent dividers sx={{ pt: 2 }}>
                {error && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                        {error}
                    </Alert>
                )}

                <Grid container spacing={2} sx={{ mb: 3 }}>
                    <Grid item xs={12} sm={6}>
                        <TextField
                            label="Mã vai trò (Role Code)"
                            fullWidth
                            size="small"
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            disabled={isEdit && role?.is_system}
                            helperText={
                                isEdit && role?.is_system
                                    ? 'Vai trò hệ thống không được đổi mã'
                                    : 'Ví dụ: SPECIALIST_FINANCE'
                            }
                        />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                        <TextField
                            label="Tên hiển thị vai trò"
                            fullWidth
                            size="small"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Ví dụ: Chuyên viên Tài chính"
                        />
                    </Grid>
                    <Grid item xs={12}>
                        <TextField
                            label="Mô tả chức năng vai trò"
                            fullWidth
                            multiline
                            rows={2}
                            size="small"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Mô tả phạm vi quyền hạn và trách nhiệm..."
                        />
                    </Grid>
                </Grid>

                <Box sx={{ mb: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="subtitle1" fontWeight="bold">
                        Danh sách quyền được gán ({selectedPermIds.size} quyền được chọn)
                    </Typography>
                    <Chip
                        label={`${selectedPermIds.size} quyền`}
                        color="primary"
                        size="small"
                        variant="outlined"
                    />
                </Box>
                <Divider sx={{ mb: 2 }} />

                {Object.entries(permissionsGrouped).map(([moduleKey, perms]: [string, any]) => {
                    const moduleCount = perms.filter((p) => selectedPermIds.has(p.id)).length;
                    const allSelected = moduleCount === perms.length;

                    return (
                        <Accordion key={moduleKey} defaultExpanded sx={{ mb: 1.5, border: '1px solid #e0e0e0', borderRadius: '8px !important', '&:before': { display: 'none' } }}>
                            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', pr: 2 }}>
                                    <Typography fontWeight="600" fontSize="14px">
                                        {MODULE_LABELS[moduleKey] || moduleKey}
                                    </Typography>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <Chip
                                            label={`${moduleCount}/${perms.length}`}
                                            size="small"
                                            color={moduleCount > 0 ? 'success' : 'default'}
                                            variant="outlined"
                                        />
                                        <Button
                                            size="small"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleToggleModule(moduleKey, perms);
                                            }}
                                            sx={{ textTransform: 'none', fontSize: '12px' }}
                                        >
                                            {allSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                                        </Button>
                                    </Box>
                                </Box>
                            </AccordionSummary>
                            <AccordionDetails sx={{ pt: 0 }}>
                                <Grid container spacing={1}>
                                    {perms.map((perm) => (
                                        <Grid item xs={12} sm={6} key={perm.id}>
                                            <FormControlLabel
                                                control={
                                                    <Checkbox
                                                        checked={selectedPermIds.has(perm.id)}
                                                        onChange={() => handleTogglePerm(perm.id)}
                                                        size="small"
                                                        color="primary"
                                                    />
                                                }
                                                label={
                                                    <Box>
                                                        <Typography fontSize="13px" fontWeight="500">
                                                            {perm.name}
                                                        </Typography>
                                                        <Typography fontSize="11px" color="text.secondary">
                                                            {perm.code} - {perm.description}
                                                        </Typography>
                                                    </Box>
                                                }
                                                sx={{ alignItems: 'flex-start', m: 0, py: 0.5 }}
                                            />
                                        </Grid>
                                    ))}
                                </Grid>
                            </AccordionDetails>
                        </Accordion>
                    );
                })}
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 2 }}>
                <Button onClick={onClose} color="inherit" disabled={saving}>
                    Hủy bỏ
                </Button>
                <Button onClick={handleSave} variant="contained" color="primary" disabled={saving}>
                    {saving ? 'Đang lưu...' : 'Lưu vai trò'}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default RoleModal;
