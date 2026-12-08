import React, { useState, useEffect, useCallback } from 'react';
import {
    Box,
    Typography,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TablePagination,
    Chip,
    IconButton,
    TextField,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Button,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    InputAdornment,
    Tooltip,
    CircularProgress,
    Divider,
    Grid,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import RefreshIcon from '@mui/icons-material/Refresh';
import VisibilityIcon from '@mui/icons-material/Visibility';
import HistoryEduIcon from '@mui/icons-material/HistoryEdu';
import { getAuditLogs, AuditLogItem } from '../../services/auditService';

const ENTITY_TYPES = [
    { value: 'ALL', label: 'Tất cả phân hệ' },
    { value: 'REQUEST', label: 'Đề xuất (REQUEST)' },
    { value: 'WORKFLOW', label: 'Luồng duyệt (WORKFLOW)' },
    { value: 'RBAC', label: 'Phân quyền (RBAC)' },
    { value: 'AUTH', label: 'Xác thực (AUTH)' },
    { value: 'USER', label: 'Nhân sự (USER)' },
];

const getActionColor = (action: string): { bg: string; color: string } => {
    const upper = (action || '').toUpperCase();
    if (upper.includes('CREATE') || upper.includes('LOGIN')) {
        return { bg: '#dcfce7', color: '#15803d' };
    }
    if (upper.includes('DELETE') || upper.includes('REJECT') || upper.includes('CANCEL') || upper.includes('BLOCK')) {
        return { bg: '#fee2e2', color: '#b91c1c' };
    }
    if (upper.includes('APPROVE') || upper.includes('COMPLETE')) {
        return { bg: '#dbeafe', color: '#1d4ed8' };
    }
    if (upper.includes('UPDATE') || upper.includes('ASSIGN') || upper.includes('FORWARD')) {
        return { bg: '#fef3c7', color: '#b45309' };
    }
    return { bg: '#f1f5f9', color: '#334155' };
};

const formatDateTime = (isoStr?: string) => {
    if (!isoStr) return '-';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    return d.toLocaleString('vi-VN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    });
};

const AuditLogsTab: React.FC = () => {
    const [logs, setLogs] = useState<AuditLogItem[]>([]);
    const [loading, setLoading] = useState<boolean>(false);
    const [page, setPage] = useState<number>(0);
    const [rowsPerPage, setRowsPerPage] = useState<number>(20);
    const [total, setTotal] = useState<number>(0);

    const [entityTypeFilter, setEntityTypeFilter] = useState<string>('ALL');
    const [actionSearch, setActionSearch] = useState<string>('');
    const [entityIdSearch, setEntityIdSearch] = useState<string>('');

    const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

    const fetchLogs = useCallback(async () => {
        setLoading(true);
        try {
            const params: Record<string, any> = {
                page: page + 1,
                limit: rowsPerPage,
            };
            if (entityTypeFilter !== 'ALL') {
                params.entity_type = entityTypeFilter;
            }
            if (actionSearch.trim()) {
                params.action = actionSearch.trim();
            }
            if (entityIdSearch.trim()) {
                params.entity_id = entityIdSearch.trim();
            }

            const res: any = await getAuditLogs(params);
            const list = res?.result || res?.data || [];
            const pagination = res?.pagination || {};
            setLogs(Array.isArray(list) ? list : []);
            setTotal(Number(pagination.total) || (Array.isArray(list) ? list.length : 0));
        } catch (error) {
            console.error('Failed to load audit logs:', error);
        } finally {
            setLoading(false);
        }
    }, [page, rowsPerPage, entityTypeFilter, actionSearch, entityIdSearch]);

    useEffect(() => {
        fetchLogs();
    }, [fetchLogs]);

    const handleChangePage = (_event: unknown, newPage: number) => {
        setPage(newPage);
    };

    const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
        setRowsPerPage(parseInt(event.target.value, 10));
        setPage(0);
    };

    return (
        <Box sx={{ p: { xs: 1.5, sm: 2.5, md: 3 } }}>
            {/* Thanh công cụ lọc */}
            <Box
                sx={{
                    display: 'flex',
                    gap: 2,
                    mb: 2.5,
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                }}
            >
                <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', flex: 1 }}>
                    <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 190 }, flex: { xs: '1 1 100%', sm: '0 1 auto' }, bgcolor: '#fff' }}>
                        <InputLabel>Phân hệ (Entity)</InputLabel>
                        <Select
                            value={entityTypeFilter}
                            label="Phân hệ (Entity)"
                            onChange={(e) => {
                                setEntityTypeFilter(e.target.value);
                                setPage(0);
                            }}
                        >
                            {ENTITY_TYPES.map((item) => (
                                <MenuItem key={item.value} value={item.value}>
                                    {item.label}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>

                    <TextField
                        size="small"
                        placeholder="Lọc mã hành động (VD: CREATE, APPROVE...)"
                        value={actionSearch}
                        onChange={(e) => {
                            setActionSearch(e.target.value);
                            setPage(0);
                        }}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon fontSize="small" />
                                </InputAdornment>
                            ),
                        }}
                        sx={{ minWidth: { xs: '100%', sm: 240, md: 280 }, flex: { xs: '1 1 100%', sm: '0 1 auto' }, bgcolor: '#fff' }}
                    />

                    <TextField
                        size="small"
                        placeholder="ID đối tượng (VD: 15)"
                        value={entityIdSearch}
                        onChange={(e) => {
                            setEntityIdSearch(e.target.value);
                            setPage(0);
                        }}
                        sx={{ width: { xs: '100%', sm: 160 }, bgcolor: '#fff' }}
                    />
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Typography variant="body2" color="text.secondary">
                        Tổng số <strong>{total}</strong> bản ghi
                    </Typography>
                    <Button
                        variant="outlined"
                        size="small"
                        startIcon={loading ? <CircularProgress size={16} /> : <RefreshIcon />}
                        onClick={fetchLogs}
                        disabled={loading}
                        sx={{ textTransform: 'none', borderRadius: 1.5 }}
                    >
                        Làm mới
                    </Button>
                </Box>
            </Box>

            {/* Bảng dữ liệu Audit Logs */}
            <TableContainer
                component={Paper}
                elevation={0}
                sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}
            >
                <Table size="small">
                    <TableHead sx={{ backgroundColor: '#f8fafc' }}>
                        <TableRow>
                            <TableCell sx={{ fontWeight: 'bold', width: 70 }}>ID</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', width: 165 }}>Thời gian</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', width: 200 }}>Người thực hiện</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', width: 180 }}>Hành động</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', width: 140 }}>Đối tượng</TableCell>
                            <TableCell sx={{ fontWeight: 'bold' }}>Mô tả chi tiết</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', width: 90, textAlign: 'center' }}>
                                Chi tiết
                            </TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {logs.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={7} align="center" sx={{ py: 6 }}>
                                    <HistoryEduIcon sx={{ fontSize: 42, color: '#94a3b8', mb: 1 }} />
                                    <Typography color="text.secondary">
                                        {loading
                                            ? 'Đang tải nhật ký kiểm toán...'
                                            : 'Chưa có bản ghi nhật ký kiểm toán nào khớp với bộ lọc.'}
                                    </Typography>
                                </TableCell>
                            </TableRow>
                        ) : (
                            logs.map((log) => {
                                const badgeStyle = getActionColor(log.action);
                                return (
                                    <TableRow key={log.id} hover>
                                        <TableCell sx={{ fontWeight: 600, color: '#64748b' }}>
                                            #{log.id}
                                        </TableCell>
                                        <TableCell sx={{ fontSize: '0.8rem', color: '#334155' }}>
                                            {formatDateTime(log.created_at)}
                                        </TableCell>
                                        <TableCell>
                                            <Typography variant="body2" fontWeight={600} sx={{ color: '#0f172a' }}>
                                                {log.user_name || (log.user_id ? `User #${log.user_id}` : 'Hệ thống')}
                                            </Typography>
                                            {log.user_email && (
                                                <Typography variant="caption" color="text.secondary">
                                                    {log.user_email}
                                                </Typography>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <Chip
                                                label={log.action}
                                                size="small"
                                                sx={{
                                                    fontFamily: 'monospace',
                                                    fontWeight: 700,
                                                    fontSize: '0.72rem',
                                                    backgroundColor: badgeStyle.bg,
                                                    color: badgeStyle.color,
                                                }}
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Chip
                                                label={
                                                    log.entity_id
                                                        ? `${log.entity_type} #${log.entity_id}`
                                                        : log.entity_type
                                                }
                                                size="small"
                                                variant="outlined"
                                                sx={{ fontWeight: 600, fontSize: '0.75rem' }}
                                            />
                                        </TableCell>
                                        <TableCell sx={{ color: '#334155', maxWidth: 380 }}>
                                            <Typography
                                                variant="body2"
                                                 sx={{
                                                    overflow: 'hidden',
                                                    textOverflow: 'ellipsis',
                                                    whiteSpace: 'nowrap',
                                                }}
                                                title={log.description || ''}
                                            >
                                                {log.description || '-'}
                                            </Typography>
                                        </TableCell>
                                        <TableCell align="center">
                                            <Tooltip title="Xem dữ liệu kiểm toán chi tiết (JSON)">
                                                <IconButton
                                                    size="small"
                                                    color="primary"
                                                    onClick={() => setSelectedLog(log)}
                                                >
                                                    <VisibilityIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
                <TablePagination
                    component="div"
                    count={total}
                    page={page}
                    onPageChange={handleChangePage}
                    rowsPerPage={rowsPerPage}
                    onRowsPerPageChange={handleChangeRowsPerPage}
                    rowsPerPageOptions={[10, 20, 50, 100]}
                    labelRowsPerPage="Số dòng mỗi trang:"
                    labelDisplayedRows={({ from, to, count }) => `${from}-${to} trên ${count}`}
                />
            </TableContainer>

            {/* Modal xem chi tiết JSON Old/New Values */}
            <Dialog
                open={Boolean(selectedLog)}
                onClose={() => setSelectedLog(null)}
                maxWidth="md"
                fullWidth
            >
                <DialogTitle sx={{ fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 1 }}>
                    <HistoryEduIcon color="primary" />
                    Chi tiết Nhật ký Kiểm toán #{selectedLog?.id}
                </DialogTitle>
                <DialogContent dividers>
                    {selectedLog && (
                        <Box>
                            <Grid container spacing={2} sx={{ mb: 2 }}>
                                <Grid item xs={12} sm={6}>
                                    <Typography variant="caption" color="text.secondary">
                                        Thời gian ghi nhận
                                    </Typography>
                                    <Typography variant="body2" fontWeight={600}>
                                        {formatDateTime(selectedLog.created_at)}
                                    </Typography>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <Typography variant="caption" color="text.secondary">
                                        Người thực hiện
                                    </Typography>
                                    <Typography variant="body2" fontWeight={600}>
                                        {selectedLog.user_name || 'Hệ thống'}{' '}
                                        {selectedLog.user_email ? `(${selectedLog.user_email})` : ''}
                                    </Typography>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <Typography variant="caption" color="text.secondary">
                                        Hành động & Phân hệ
                                    </Typography>
                                    <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
                                        <Chip label={selectedLog.action} size="small" color="primary" />
                                        <Chip
                                            label={`${selectedLog.entity_type}${
                                                selectedLog.entity_id ? ` #${selectedLog.entity_id}` : ''
                                            }`}
                                            size="small"
                                            variant="outlined"
                                        />
                                    </Box>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <Typography variant="caption" color="text.secondary">
                                        Địa chỉ IP
                                    </Typography>
                                    <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                                        {selectedLog.ip_address || 'N/A'}
                                    </Typography>
                                </Grid>
                                <Grid item xs={12}>
                                    <Typography variant="caption" color="text.secondary">
                                        Mô tả
                                    </Typography>
                                    <Typography variant="body2" fontWeight={500}>
                                        {selectedLog.description || '-'}
                                    </Typography>
                                </Grid>
                            </Grid>

                            <Divider sx={{ my: 2 }} />

                            <Grid container spacing={2}>
                                <Grid item xs={12} md={6}>
                                    <Typography variant="subtitle2" fontWeight="bold" sx={{ mb: 1, color: '#dc2626' }}>
                                        Dữ liệu trước thay đổi (Old Values)
                                    </Typography>
                                    <Paper
                                        variant="outlined"
                                        sx={{
                                            p: 1.5,
                                            bgcolor: '#f8fafc',
                                            maxHeight: 300,
                                            overflow: 'auto',
                                            fontFamily: 'monospace',
                                            fontSize: '0.78rem',
                                            whiteSpace: 'pre-wrap',
                                        }}
                                    >
                                        {selectedLog.old_values
                                            ? JSON.stringify(selectedLog.old_values, null, 2)
                                            : 'Không có dữ liệu (Null)'}
                                    </Paper>
                                </Grid>
                                <Grid item xs={12} md={6}>
                                    <Typography variant="subtitle2" fontWeight="bold" sx={{ mb: 1, color: '#16a34a' }}>
                                        Dữ liệu sau thay đổi (New Values)
                                    </Typography>
                                    <Paper
                                        variant="outlined"
                                        sx={{
                                            p: 1.5,
                                            bgcolor: '#f8fafc',
                                            maxHeight: 300,
                                            overflow: 'auto',
                                            fontFamily: 'monospace',
                                            fontSize: '0.78rem',
                                            whiteSpace: 'pre-wrap',
                                        }}
                                    >
                                        {selectedLog.new_values
                                            ? JSON.stringify(selectedLog.new_values, null, 2)
                                            : 'Không có dữ liệu (Null)'}
                                    </Paper>
                                </Grid>
                            </Grid>
                        </Box>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setSelectedLog(null)} variant="contained">
                        Đóng
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default AuditLogsTab;
