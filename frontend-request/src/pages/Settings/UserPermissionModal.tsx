import { useState, useEffect } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Box,
    Typography,
    Grid,
    FormControlLabel,
    Checkbox,
    Chip,
    Alert,
    Avatar,
    RadioGroup,
    Radio,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    Tabs,
    Tab,
} from '@mui/material';
import PersonIcon from '@mui/icons-material/Person';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import KeyIcon from '@mui/icons-material/Key';
import { getUserPermissions } from '../../services/rbacService';

function UserPermissionModal({
    open,
    onClose,
    user,
    rolesList = [],
    permissionsAll = [],
    permissionsGrouped = {},
    onSave,
}) {
    const [tabIndex, setTabIndex] = useState(0);
    const [selectedRoleIds, setSelectedRoleIds] = useState(new Set());
    // customPermissionsMap: permId -> true (grant) | false (deny)
    const [customPermissionsMap, setCustomPermissionsMap] = useState(new Map());
    const [loadingDetails, setLoadingDetails] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!user || !open) return;

        const fetchDetails = async () => {
            try {
                setLoadingDetails(true);
                setError('');
                const res = await getUserPermissions(user.id);
                const data = res.data;

                // 1. Roles hiện tại của user
                const roleIds = new Set(
                    Array.isArray(data.roles) ? data.roles.map((r) => r.id) : []
                );
                setSelectedRoleIds(roleIds);

                // 2. Custom permissions hiện tại
                const permMap = new Map();
                if (Array.isArray(data.customPermissions)) {
                    data.customPermissions.forEach((cp) => {
                        if (cp.permission_id) {
                            permMap.set(cp.permission_id, cp.is_granted);
                        }
                    });
                }
                setCustomPermissionsMap(permMap);
            } catch (err) {
                console.error('Error fetching user permission details:', err);
                setError('Không thể tải thông tin phân quyền của nhân viên này');
            } finally {
                setLoadingDetails(false);
            }
        };

        fetchDetails();
    }, [user, open]);

    const handleToggleRole = (roleId) => {
        const next = new Set(selectedRoleIds);
        if (next.has(roleId)) {
            next.delete(roleId);
        } else {
            next.add(roleId);
        }
        setSelectedRoleIds(next);
    };

    // Quyền kế thừa từ các Role đã chọn
    const inheritedPermissionCodes = new Set();
    rolesList.forEach((r) => {
        if (selectedRoleIds.has(r.id)) {
            if (Array.isArray(r.permissions)) {
                r.permissions.forEach((p) => inheritedPermissionCodes.add(p.code));
            }
        }
    });

    const handleSetCustomPermissionState = (permId, state) => {
        // state: 'inherit' | 'grant' | 'deny'
        const next = new Map(customPermissionsMap);
        if (state === 'inherit') {
            next.delete(permId);
        } else if (state === 'grant') {
            next.set(permId, true);
        } else if (state === 'deny') {
            next.set(permId, false);
        }
        setCustomPermissionsMap(next);
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            setError('');

            const roleIdsArray = Array.from(selectedRoleIds);
            const permissionsArray = Array.from(customPermissionsMap.entries()).map(
                ([permissionId, isGranted]) => ({
                    permissionId,
                    isGranted,
                })
            );

            await onSave(user.id, roleIdsArray, permissionsArray);
            onClose();
        } catch (err) {
            setError(err.response?.data?.error || err.message || 'Lỗi khi lưu phân quyền');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
            <DialogTitle sx={{ pb: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Avatar sx={{ bgcolor: 'primary.main', width: 36, height: 36 }}>
                        <PersonIcon />
                    </Avatar>
                    <Box>
                        <Typography variant="h6" fontWeight="bold">
                            Phân quyền: {user?.name}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            {user?.position} - {user?.department} | Mã NV: {user?.employee_code || user?.id}
                        </Typography>
                    </Box>
                </Box>
                <Chip
                    label={`${selectedRoleIds.size} vai trò`}
                    color="primary"
                    variant="outlined"
                    size="small"
                />
            </DialogTitle>

            <Tabs
                value={tabIndex}
                onChange={(e, val) => setTabIndex(val)}
                sx={{ px: 3, borderBottom: 1, borderColor: 'divider' }}
            >
                <Tab icon={<AdminPanelSettingsIcon />} iconPosition="start" label="1. Vai trò (Roles)" />
                <Tab icon={<KeyIcon />} iconPosition="start" label="2. Tùy biến quyền riêng (Chức năng)" />
            </Tabs>

            <DialogContent sx={{ minHeight: 380, pt: 2 }}>
                {error && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                        {error}
                    </Alert>
                )}

                {loadingDetails ? (
                    <Box sx={{ py: 6, textAlign: 'center' }}>
                        <Typography color="text.secondary">Đang tải cấu hình quyền của nhân viên...</Typography>
                    </Box>
                ) : (
                    <>
                        {/* TAB 1: GÁN VAI TRÒ */}
                        {tabIndex === 0 && (
                            <Box>
                                <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 2 }}>
                                    Chọn một hoặc nhiều vai trò cho nhân viên này. Quyền hạn của các vai trò sẽ được tự động cộng dồn:
                                </Typography>
                                <Grid container spacing={2}>
                                    {rolesList.map((role) => {
                                        const isChecked = selectedRoleIds.has(role.id);
                                        return (
                                            <Grid item xs={12} sm={6} key={role.id}>
                                                <Paper
                                                    elevation={0}
                                                    sx={{
                                                        p: 1.5,
                                                        border: isChecked ? '2px solid #1976d2' : '1px solid #e0e0e0',
                                                        borderRadius: 2,
                                                        backgroundColor: isChecked ? '#f0f7ff' : '#fff',
                                                        cursor: 'pointer',
                                                    }}
                                                    onClick={() => handleToggleRole(role.id)}
                                                >
                                                    <FormControlLabel
                                                        control={
                                                            <Checkbox
                                                                checked={isChecked}
                                                                onChange={() => handleToggleRole(role.id)}
                                                                color="primary"
                                                            />
                                                        }
                                                        label={
                                                            <Box>
                                                                <Typography fontWeight="600" fontSize="14px">
                                                                    {role.name}
                                                                </Typography>
                                                                <Typography fontSize="12px" color="text.secondary">
                                                                    {role.description || role.code}
                                                                </Typography>
                                                                <Box sx={{ mt: 0.5 }}>
                                                                    <Chip
                                                                        label={`${role.permissions?.length || 0} quyền`}
                                                                        size="small"
                                                                        variant="outlined"
                                                                        sx={{ fontSize: '11px', height: 20 }}
                                                                    />
                                                                </Box>
                                                            </Box>
                                                        }
                                                        sx={{ m: 0, alignItems: 'flex-start' }}
                                                    />
                                                </Paper>
                                            </Grid>
                                        );
                                    })}
                                </Grid>
                            </Box>
                        )}

                        {/* TAB 2: TÙY BIẾN QUYỀN RIÊNG */}
                        {tabIndex === 1 && (
                            <Box>
                                <Alert severity="info" sx={{ mb: 2, fontSize: '13px' }}>
                                    <strong>Tùy biến quyền cá nhân:</strong> Cho phép <strong>Cấp thêm (+)</strong> quyền ngoài vai trò mặc định hoặc <strong>Tước bỏ (-)</strong> quyền của nhân sự này.
                                </Alert>

                                <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #e0e0e0', maxHeight: 420 }}>
                                    <Table stickyHeader size="small">
                                        <TableHead>
                                            <TableRow>
                                                <TableCell sx={{ fontWeight: 'bold' }}>Chức năng / Quyền hạn</TableCell>
                                                <TableCell sx={{ fontWeight: 'bold' }}>Quyền theo Vai trò</TableCell>
                                                <TableCell sx={{ fontWeight: 'bold', width: 280 }}>Tùy biến riêng cho nhân sự này</TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {permissionsAll.map((perm) => {
                                                const hasFromRole = inheritedPermissionCodes.has(perm.code);
                                                const customVal = customPermissionsMap.get(perm.id);

                                                let currentState = 'inherit';
                                                if (customVal === true) currentState = 'grant';
                                                else if (customVal === false) currentState = 'deny';

                                                return (
                                                    <TableRow key={perm.id} hover>
                                                        <TableCell>
                                                            <Typography fontSize="13px" fontWeight="500">
                                                                {perm.name}
                                                            </Typography>
                                                            <Typography fontSize="11px" color="text.secondary">
                                                                {perm.code}
                                                            </Typography>
                                                        </TableCell>
                                                        <TableCell>
                                                            {hasFromRole ? (
                                                                <Chip label="Được cấp từ vai trò" size="small" color="success" variant="outlined" sx={{ fontSize: '11px' }} />
                                                            ) : (
                                                                <Typography fontSize="12px" color="text.secondary">
                                                                    Không có
                                                                </Typography>
                                                            )}
                                                        </TableCell>
                                                        <TableCell>
                                                            <RadioGroup
                                                                row
                                                                value={currentState}
                                                                onChange={(e) =>
                                                                    handleSetCustomPermissionState(perm.id, e.target.value)
                                                                }
                                                            >
                                                                <FormControlLabel
                                                                    value="inherit"
                                                                    control={<Radio size="small" />}
                                                                    label={<Typography fontSize="12px">Mặc định</Typography>}
                                                                />
                                                                <FormControlLabel
                                                                    value="grant"
                                                                    control={<Radio size="small" color="success" />}
                                                                    label={
                                                                        <Typography fontSize="12px" color="success.main" fontWeight="600">
                                                                            + Cấp thêm
                                                                        </Typography>
                                                                    }
                                                                />
                                                                <FormControlLabel
                                                                    value="deny"
                                                                    control={<Radio size="small" color="error" />}
                                                                    label={
                                                                        <Typography fontSize="12px" color="error.main" fontWeight="600">
                                                                            - Tước bỏ
                                                                        </Typography>
                                                                    }
                                                                />
                                                            </RadioGroup>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            </Box>
                        )}
                    </>
                )}
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 2 }}>
                <Button onClick={onClose} color="inherit" disabled={saving}>
                    Hủy bỏ
                </Button>
                <Button onClick={handleSave} variant="contained" color="primary" disabled={saving || loadingDetails}>
                    {saving ? 'Đang lưu...' : 'Lưu phân quyền'}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default UserPermissionModal;
