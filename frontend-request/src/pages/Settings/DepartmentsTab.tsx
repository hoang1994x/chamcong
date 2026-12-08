import React, { useState, useMemo } from 'react';
import {
    Box,
    Typography,
    Paper,
    Button,
    Grid,
    Chip,
    IconButton,
    TextField,
    InputAdornment,
    Tooltip,
    MenuItem,
    Select,
    FormControl,
    InputLabel,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Stack,
    Avatar,
    Divider,
    Checkbox,
    FormControlLabel,
    Alert,
    Autocomplete,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import SearchIcon from '@mui/icons-material/Search';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import BusinessIcon from '@mui/icons-material/Business';
import PersonIcon from '@mui/icons-material/Person';
import TuneIcon from '@mui/icons-material/Tune';
import PlaylistAddIcon from '@mui/icons-material/PlaylistAdd';
import CloseIcon from '@mui/icons-material/Close';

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
        <Box sx={{ p: { xs: 1.5, sm: 2.5, md: 3 } }}>
            {/* Thanh công cụ tìm kiếm & tạo phòng ban */}
            <Box
                sx={{
                    display: 'flex',
                    gap: 2,
                    mb: 3,
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                }}
            >
                <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flex: 1, flexWrap: 'wrap' }}>
                    <TextField
                        size="small"
                        placeholder="Tìm phòng ban, trưởng phòng hoặc tên nghiệp vụ đề nghị..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon fontSize="small" />
                                </InputAdornment>
                            ),
                        }}
                        sx={{ minWidth: { xs: '100%', sm: 280, md: 340 }, flex: { xs: '1 1 100%', sm: '0 1 auto' }, bgcolor: '#FFFFFF' }}
                    />
                    <Chip
                        icon={<BusinessIcon sx={{ fontSize: '16px !important' }} />}
                        label={`${enrichedDepartments.length} phòng ban • ${safeRequestTypes.length} nghiệp vụ`}
                        variant="outlined"
                        sx={{ fontWeight: 600, bgcolor: '#F8FAFC', borderColor: '#CBD5E1' }}
                    />
                </Box>

                <Stack direction="row" spacing={1.5}>
                    <Button
                        variant="outlined"
                        startIcon={<SwapHorizIcon />}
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
                        sx={{ textTransform: 'none', fontWeight: 600 }}
                    >
                        Chuyển Nghiệp Vụ Hàng Loạt
                    </Button>
                    <Button
                        variant="contained"
                        startIcon={<AddIcon />}
                        onClick={handleOpenCreateDept}
                        sx={{ textTransform: 'none', fontWeight: 600 }}
                    >
                        Thêm Phòng Ban Mới
                    </Button>
                </Stack>
            </Box>

            {/* Lưới các thẻ Phòng ban & Danh sách Nghiệp vụ trực thuộc */}
            <Grid container spacing={2.5}>
                {enrichedDepartments.map((dept) => {
                    const deptRts: any[] = dept.requestTypes || [];
                    return (
                        <Grid item xs={12} md={6} key={dept.name}>
                            <Paper
                                elevation={0}
                                sx={{
                                    border: '1px solid #E2E8F0',
                                    borderRadius: 3,
                                    overflow: 'hidden',
                                    height: '100%',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    transition: 'box-shadow 0.2s ease, border-color 0.2s ease',
                                    '&:hover': {
                                        borderColor: '#93C5FD',
                                        boxShadow: '0 6px 18px rgba(37, 99, 235, 0.06)',
                                    },
                                }}
                            >
                                {/* Header của Phòng ban */}
                                <Box
                                    sx={{
                                        p: 2,
                                        background: 'linear-gradient(180deg, #F8FAFC 0%, #F1F5F9 100%)',
                                        borderBottom: '1px solid #E2E8F0',
                                        display: 'flex',
                                        alignItems: 'flex-start',
                                        justifyContent: 'space-between',
                                        gap: 1.5,
                                    }}
                                >
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                        <Avatar
                                            sx={{
                                                width: 42,
                                                height: 42,
                                                bgcolor: '#DBEAFE',
                                                color: '#1D4ED8',
                                                fontWeight: 800,
                                                borderRadius: 2,
                                            }}
                                        >
                                            <BusinessIcon />
                                        </Avatar>
                                        <Box>
                                            <Stack direction="row" spacing={1} alignItems="center">
                                                <Typography variant="subtitle1" fontWeight="800" sx={{ color: '#0F172A' }}>
                                                    {dept.name}
                                                </Typography>
                                                <Chip
                                                    label={`${deptRts.length} đề nghị`}
                                                    size="small"
                                                    color="primary"
                                                    sx={{ height: 20, fontSize: '1.05rem', fontWeight: 700 }}
                                                />
                                                <Chip
                                                    label={`${dept.usersCount} nhân sự`}
                                                    size="small"
                                                    variant="outlined"
                                                    sx={{ height: 20, fontSize: '1.05rem', fontWeight: 600 }}
                                                />
                                            </Stack>
                                            <Typography
                                                variant="caption"
                                                sx={{ color: '#475569', display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.3 }}
                                            >
                                                <PersonIcon sx={{ fontSize: 14, color: '#2563EB' }} />
                                                Trưởng phòng:{' '}
                                                <strong>
                                                    {dept.teamLeader?.name
                                                        ? `${dept.teamLeader.name} (${dept.teamLeader.position || 'TP'})`
                                                        : 'Chưa gán Trưởng phòng'}
                                                </strong>
                                            </Typography>
                                        </Box>
                                    </Box>

                                    <Stack direction="row" spacing={0.5}>
                                        <Tooltip title="Sửa tên phòng ban / Gán Trưởng phòng">
                                            <IconButton size="small" onClick={() => handleOpenEditDept(dept)}>
                                                <EditIcon fontSize="small" sx={{ color: '#0284C7' }} />
                                            </IconButton>
                                        </Tooltip>
                                        <Tooltip title="Xóa phòng ban">
                                            <IconButton size="small" color="error" onClick={() => handleOpenDeleteDept(dept)}>
                                                <DeleteOutlineIcon fontSize="small" />
                                            </IconButton>
                                        </Tooltip>
                                    </Stack>
                                </Box>

                                {/* Danh sách các loại đề nghị đang thuộc phòng ban này */}
                                <Box sx={{ p: 2, flex: 1 }}>
                                    {deptRts.length === 0 ? (
                                        <Box
                                            sx={{
                                                py: 3.5,
                                                px: 2,
                                                textAlign: 'center',
                                                bgcolor: '#F8FAFC',
                                                borderRadius: 2,
                                                border: '1px dashed #CBD5E1',
                                            }}
                                        >
                                            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                                                Phòng ban <strong>{dept.name}</strong> chưa có loại đề nghị nào.
                                            </Typography>
                                            <Stack direction="row" spacing={1} justifyContent="center">
                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    startIcon={<AddIcon />}
                                                    onClick={() => onCreateRequestTypeForDepartment(dept.name)}
                                                >
                                                    Tạo đề nghị mới
                                                </Button>
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    startIcon={<PlaylistAddIcon />}
                                                    onClick={() => handleOpenPullIntoDept(dept.name)}
                                                >
                                                    Lấy đề nghị có sẵn vào đây
                                                </Button>
                                            </Stack>
                                        </Box>
                                    ) : (
                                        <Stack spacing={1}>
                                            {deptRts.map((rt: any) => (
                                                <Box
                                                    key={rt.id}
                                                    sx={{
                                                        p: 1.2,
                                                        px: 1.5,
                                                        borderRadius: 2,
                                                        border: '1px solid #E2E8F0',
                                                        bgcolor: '#FFFFFF',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'space-between',
                                                        gap: 1,
                                                        '&:hover': {
                                                            bgcolor: '#F8FAFC',
                                                            borderColor: '#BFDBFE',
                                                        },
                                                    }}
                                                >
                                                    <Box sx={{ minWidth: 0, flex: 1 }}>
                                                        <Stack direction="row" spacing={1} alignItems="center">
                                                            <Chip
                                                                label={`#${rt.id}`}
                                                                size="small"
                                                                sx={{
                                                                    height: 20,
                                                                    fontSize: '1.05rem',
                                                                    fontWeight: 700,
                                                                    bgcolor: '#F1F5F9',
                                                                    color: '#475569',
                                                                }}
                                                            />
                                                            <Typography
                                                                variant="body2"
                                                                fontWeight="700"
                                                                sx={{
                                                                    color: '#0F172A',
                                                                    whiteSpace: 'nowrap',
                                                                    overflow: 'hidden',
                                                                    textOverflow: 'ellipsis',
                                                                }}
                                                            >
                                                                {rt.name}
                                                            </Typography>
                                                        </Stack>
                                                        <Typography
                                                            variant="caption"
                                                            sx={{ color: '#2563EB', fontFamily: 'monospace', ml: 0.5 }}
                                                        >
                                                            {rt.path}
                                                        </Typography>
                                                    </Box>

                                                    <Stack direction="row" spacing={0.5} alignItems="center">
                                                        <Tooltip title="Sửa biểu mẫu & luồng duyệt của đề nghị này">
                                                            <IconButton
                                                                size="small"
                                                                onClick={() => onEditRequestType(rt)}
                                                                sx={{ color: '#0284C7' }}
                                                            >
                                                                <TuneIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                        <Tooltip title="Chuyển đề nghị này sang phòng ban khác">
                                                            <Button
                                                                size="small"
                                                                variant="outlined"
                                                                startIcon={<SwapHorizIcon />}
                                                                onClick={() => handleOpenMoveSingleRt(rt, dept.name)}
                                                                sx={{
                                                                    textTransform: 'none',
                                                                    fontSize: '1.1rem',
                                                                    py: 0.3,
                                                                    px: 1,
                                                                    borderRadius: 1.5,
                                                                    whiteSpace: 'nowrap',
                                                                }}
                                                            >
                                                                Chuyển PB
                                                            </Button>
                                                        </Tooltip>
                                                    </Stack>
                                                </Box>
                                            ))}
                                        </Stack>
                                    )}
                                </Box>

                                <Divider sx={{ borderColor: '#F1F5F9' }} />

                                {/* Footer Thao tác nhanh trên từng Phòng ban */}
                                <Box
                                    sx={{
                                        px: 2,
                                        py: 1.2,
                                        bgcolor: '#F8FAFC',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 1,
                                        flexWrap: 'wrap',
                                    }}
                                >
                                    <Button
                                        size="small"
                                        variant="text"
                                        startIcon={<AddIcon />}
                                        onClick={() => onCreateRequestTypeForDepartment(dept.name)}
                                        sx={{ textTransform: 'none', fontWeight: 700 }}
                                    >
                                        Thêm đề nghị mới cho {dept.name}
                                    </Button>
                                    <Button
                                        size="small"
                                        variant="text"
                                        color="secondary"
                                        startIcon={<PlaylistAddIcon />}
                                        onClick={() => handleOpenPullIntoDept(dept.name)}
                                        sx={{ textTransform: 'none', fontWeight: 600 }}
                                    >
                                        Gán đề nghị đã có vào {dept.name}
                                    </Button>
                                </Box>
                            </Paper>
                        </Grid>
                    );
                })}
            </Grid>

            {/* ================= MODAL TẠO / SỬA PHÒNG BAN ================= */}
            <Dialog open={deptModalOpen} onClose={() => setDeptModalOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle
                    sx={{
                        background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)',
                        color: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        py: 2,
                    }}
                >
                    <Typography variant="h6" fontWeight="800" sx={{ color: '#FFFFFF !important' }}>
                        {editingDept ? `Chỉnh Sửa Phòng Ban: ${editingDept.name}` : 'Thêm Phòng Ban Mới'}
                    </Typography>
                    <IconButton onClick={() => setDeptModalOpen(false)} size="small" sx={{ color: '#FFFFFF' }}>
                        <CloseIcon />
                    </IconButton>
                </DialogTitle>
                <DialogContent sx={{ p: 3 }}>
                    {deptError && (
                        <Alert severity="error" sx={{ mb: 2 }}>
                            {deptError}
                        </Alert>
                    )}
                    <Stack spacing={2.5} sx={{ mt: 1 }}>
                        <TextField
                            label="Tên phòng ban"
                            value={deptName}
                            onChange={(e) => setDeptName(e.target.value)}
                            placeholder="Ví dụ: Phòng Pháp chế, Phòng Mua hàng, Công nghệ thông tin..."
                            fullWidth
                            required
                            autoFocus
                        />

                        <Autocomplete
                            options={safeUsers}
                            getOptionLabel={(option: any) =>
                                option ? `${option.name} (${option.department || 'Chưa phân PB'} - ${option.position || 'NV'})` : ''
                            }
                            value={safeUsers.find((u) => Number(u.id) === Number(deptLeaderId)) || null}
                            onChange={(_e, newVal: any) => setDeptLeaderId(newVal ? Number(newVal.id) : null)}
                            renderInput={(params) => (
                                <TextField
                                    {...params}
                                    label="Trưởng phòng phụ trách (Người duyệt cấp Trưởng phòng)"
                                    placeholder="Tìm chọn nhân sự làm Trưởng phòng..."
                                    helperText="Hệ thống sẽ tự động lấy nhân sự này làm người phê duyệt cho bước 'Trưởng phòng đơn vị tiếp nhận'"
                                />
                            )}
                        />

                        <TextField
                            label="Mô tả chức năng / Ghi chú"
                            value={deptDescription}
                            onChange={(e) => setDeptDescription(e.target.value)}
                            multiline
                            rows={2}
                            placeholder="Mô tả phạm vi nghiệp vụ của phòng ban..."
                            fullWidth
                        />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, py: 2, bgcolor: '#F8FAFC', borderTop: '1px solid #E2E8F0' }}>
                    <Button onClick={() => setDeptModalOpen(false)} color="inherit">
                        Hủy bỏ
                    </Button>
                    <Button onClick={handleSaveDept} variant="contained" disabled={savingDept}>
                        {savingDept ? 'Đang lưu...' : editingDept ? 'Lưu Thay Đổi' : 'Tạo Phòng Ban'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ================= MODAL CHUYỂN PHÒNG BAN CHO NGHIỆP VỤ ĐỀ NGHỊ ================= */}
            <Dialog open={transferModalOpen} onClose={() => setTransferModalOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle
                    sx={{
                        background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)',
                        color: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        py: 2,
                    }}
                >
                    <Typography variant="h6" fontWeight="800" sx={{ color: '#FFFFFF !important' }}>
                        {transferMode === 'PULL_IN'
                            ? `Gán Đề Nghị Đã Có Vào Phòng Ban: ${targetDeptName}`
                            : 'Chuyển Nghiệp Vụ Đề Nghị Sang Phòng Ban Khác'}
                    </Typography>
                    <IconButton onClick={() => setTransferModalOpen(false)} size="small" sx={{ color: '#FFFFFF' }}>
                        <CloseIcon />
                    </IconButton>
                </DialogTitle>
                <DialogContent sx={{ p: 3 }}>
                    {transferError && (
                        <Alert severity="error" sx={{ mb: 2 }}>
                            {transferError}
                        </Alert>
                    )}

                    <Stack spacing={2.5} sx={{ mt: 0.5 }}>
                        <FormControl fullWidth required>
                            <InputLabel>Phòng ban đích tiếp nhận</InputLabel>
                            <Select
                                label="Phòng ban đích tiếp nhận"
                                value={targetDeptName}
                                onChange={(e) => setTargetDeptName(e.target.value)}
                            >
                                {allDeptNames.map((dName) => (
                                    <MenuItem key={dName} value={dName}>
                                        {dName}
                                    </MenuItem>
                                ))}
                                <MenuItem value="__NEW__">+ Tạo phòng ban mới và chuyển vào...</MenuItem>
                            </Select>
                        </FormControl>

                        {targetDeptName === '__NEW__' && (
                            <TextField
                                label="Nhập tên phòng ban mới"
                                value={customTargetDept}
                                onChange={(e) => setCustomTargetDept(e.target.value)}
                                placeholder="Ví dụ: Phòng Cung Ứng..."
                                fullWidth
                                required
                            />
                        )}

                        <Box>
                            <Typography variant="subtitle2" fontWeight="700" sx={{ mb: 1, color: '#0F172A' }}>
                                Chọn các loại đề nghị cần chuyển ({selectedRtIds.length} đã chọn):
                            </Typography>
                            <Paper
                                variant="outlined"
                                sx={{
                                    maxHeight: 280,
                                    overflowY: 'auto',
                                    p: 1,
                                    borderRadius: 2,
                                    bgcolor: '#F8FAFC',
                                }}
                            >
                                {safeRequestTypes.map((rt: any) => {
                                    const currentDept = rt.despartmentName || rt.departmentName || 'Chung';
                                    const isChecked = selectedRtIds.includes(Number(rt.id));
                                    const isAlreadyInTarget =
                                        targetDeptName !== '__NEW__' && currentDept === targetDeptName;

                                    return (
                                        <Box
                                            key={rt.id}
                                            onClick={() => {
                                                if (!isAlreadyInTarget) handleToggleRtId(Number(rt.id));
                                            }}
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                px: 1.5,
                                                py: 0.8,
                                                mb: 0.5,
                                                borderRadius: 1.5,
                                                cursor: isAlreadyInTarget ? 'default' : 'pointer',
                                                opacity: isAlreadyInTarget ? 0.5 : 1,
                                                bgcolor: isChecked ? '#DBEAFE' : '#FFFFFF',
                                                border: '1px solid',
                                                borderColor: isChecked ? '#60A5FA' : '#E2E8F0',
                                                '&:hover': {
                                                    bgcolor: isAlreadyInTarget
                                                        ? '#FFFFFF'
                                                        : isChecked
                                                        ? '#DBEAFE'
                                                        : '#F1F5F9',
                                                },
                                            }}
                                        >
                                            <Stack direction="row" spacing={1} alignItems="center">
                                                <Checkbox
                                                    size="small"
                                                    checked={isChecked}
                                                    disabled={isAlreadyInTarget}
                                                    sx={{ p: 0.5 }}
                                                />
                                                <Box>
                                                    <Typography variant="body2" fontWeight="700" sx={{ color: '#0F172A' }}>
                                                        #{rt.id} - {rt.name}
                                                    </Typography>
                                                    <Typography variant="caption" color="text.secondary">
                                                        {rt.path}
                                                    </Typography>
                                                </Box>
                                            </Stack>
                                            <Chip
                                                label={`Đang ở: ${currentDept}`}
                                                size="small"
                                                variant="outlined"
                                                sx={{ fontSize: '1.05rem', fontWeight: 600 }}
                                            />
                                        </Box>
                                    );
                                })}
                            </Paper>
                        </Box>

                        <FormControlLabel
                            control={
                                <Checkbox
                                    checked={syncWorkflowDept}
                                    onChange={(e) => setSyncWorkflowDept(e.target.checked)}
                                />
                            }
                            label={
                                <Typography variant="body2" sx={{ color: '#334155', fontWeight: 500 }}>
                                    Tự động cập nhật bước duyệt <strong>"Trưởng phòng tiếp nhận"</strong> trong quy trình duyệt sang Trưởng phòng của phòng ban mới
                                </Typography>
                            }
                        />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, py: 2, bgcolor: '#F8FAFC', borderTop: '1px solid #E2E8F0' }}>
                    <Button onClick={() => setTransferModalOpen(false)} color="inherit">
                        Hủy bỏ
                    </Button>
                    <Button
                        onClick={handleConfirmTransfer}
                        variant="contained"
                        disabled={transferring || selectedRtIds.length === 0}
                    >
                        {transferring ? 'Đang chuyển...' : `Chuyển ${selectedRtIds.length} Nghiệp Vụ`}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ================= MODAL XÁC NHẬN XÓA PHÒNG BAN ================= */}
            <Dialog open={deleteModalOpen} onClose={() => setDeleteModalOpen(false)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 800 }}>
                    Xóa phòng ban "{deptToDelete?.name}"?
                </DialogTitle>
                <DialogContent>
                    {deleteError && (
                        <Alert severity="error" sx={{ mb: 2 }}>
                            {deleteError}
                        </Alert>
                    )}
                    {deptToDelete && (deptToDelete.requestTypes.length > 0 || deptToDelete.usersCount > 0) ? (
                        <Stack spacing={2}>
                            <Alert severity="warning">
                                Phòng ban <strong>{deptToDelete.name}</strong> đang có{' '}
                                <strong>{deptToDelete.requestTypes.length} loại đề nghị</strong> và{' '}
                                <strong>{deptToDelete.usersCount} nhân sự</strong>. Vui lòng chọn phòng ban tiếp nhận thay thế để chuyển giao trước khi xóa:
                            </Alert>
                            <FormControl fullWidth size="small">
                                <InputLabel>Chuyển toàn bộ nghiệp vụ & nhân sự sang</InputLabel>
                                <Select
                                    label="Chuyển toàn bộ nghiệp vụ & nhân sự sang"
                                    value={fallbackDept}
                                    onChange={(e) => setFallbackDept(e.target.value)}
                                >
                                    {allDeptNames
                                        .filter((n) => n !== deptToDelete.name)
                                        .map((n) => (
                                            <MenuItem key={n} value={n}>
                                                {n}
                                            </MenuItem>
                                        ))}
                                </Select>
                            </FormControl>
                        </Stack>
                    ) : (
                        <Typography variant="body2" color="text.secondary">
                            Phòng ban này hiện chưa có loại đề nghị hoặc nhân sự nào. Bạn có chắc chắn muốn xóa khỏi hệ thống?
                        </Typography>
                    )}
                </DialogContent>
                <DialogActions sx={{ px: 3, py: 1.5 }}>
                    <Button onClick={() => setDeleteModalOpen(false)} color="inherit">
                        Hủy bỏ
                    </Button>
                    <Button onClick={handleConfirmDeleteDept} color="error" variant="contained" disabled={deleting}>
                        {deleting ? 'Đang xóa...' : 'Xác Nhận Xóa'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default DepartmentsTab;
