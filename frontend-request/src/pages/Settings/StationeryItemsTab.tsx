import React, { useEffect, useState, useMemo } from 'react';
import {
    Box,
    Typography,
    Paper,
    Button,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Chip,
    IconButton,
    TextField,
    InputAdornment,
    Tooltip,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Stack,
    Alert,
    TablePagination,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import SearchIcon from '@mui/icons-material/Search';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import CloseIcon from '@mui/icons-material/Close';
import { useSelector, useDispatch } from 'react-redux';
import { fetchItems, setItems } from '../../redux/slice/itemsSlice';
import { createNewItem, updateItem, deleteItem } from '../../services/itemsService';

interface StationeryItemsTabProps {
    onNotify?: (message: string, severity?: 'success' | 'error' | 'info' | 'warning') => void;
}

const StationeryItemsTab: React.FC<StationeryItemsTabProps> = ({ onNotify }) => {
    const dispatch = useDispatch();
    const rawItems = useSelector((state: any) => state.items?.items);
    const items = useMemo(() => (Array.isArray(rawItems) ? rawItems : []), [rawItems]);

    const [searchTerm, setSearchTerm] = useState('');
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(15);

    // Modal Thêm / Sửa VPP
    const [modalOpen, setModalOpen] = useState(false);
    const [mode, setMode] = useState<'create' | 'edit'>('create');
    const [productCode, setProductCode] = useState('');
    const [productName, setProductName] = useState('');
    const [unit, setUnit] = useState('');
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');

    // Modal Xóa VPP
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState<any>(null);
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        dispatch(fetchItems() as any);
    }, [dispatch]);

    const nextProductCode = useMemo(() => {
        if (!items.length) return 'VPP00001';
        const maxCode = items.reduce((max: number, item: any) => {
            const num = parseInt(String(item.product_code || '').replace(/\D/g, ''), 10);
            return !Number.isNaN(num) && num > max ? num : max;
        }, 0);
        return `VPP${(maxCode + 1).toString().padStart(5, '0')}`;
    }, [items]);

    const filteredAndSortedItems = useMemo(() => {
        const term = searchTerm.toLowerCase().trim();
        const filtered = !term
            ? items
            : items.filter((item: any) => {
                  const code = String(item.product_code || '').toLowerCase();
                  const name = String(item.product_name || '').toLowerCase();
                  const u = String(item.unit || '').toLowerCase();
                  return code.includes(term) || name.includes(term) || u.includes(term);
              });

        return [...filtered].sort((a: any, b: any) => {
            const numA = parseInt(String(a.product_code || '').replace(/\D/g, ''), 10) || 0;
            const numB = parseInt(String(b.product_code || '').replace(/\D/g, ''), 10) || 0;
            return numB - numA;
        });
    }, [items, searchTerm]);

    const paginatedItems = useMemo(() => {
        const start = page * rowsPerPage;
        return filteredAndSortedItems.slice(start, start + rowsPerPage);
    }, [filteredAndSortedItems, page, rowsPerPage]);

    const handleOpenCreate = () => {
        setMode('create');
        setProductCode(nextProductCode);
        setProductName('');
        setUnit('Cái');
        setFormError('');
        setModalOpen(true);
    };

    const handleOpenEdit = (item: any) => {
        setMode('edit');
        setProductCode(item.product_code || '');
        setProductName(item.product_name || '');
        setUnit((item.unit || '').replace(/\r/g, '').trim());
        setFormError('');
        setModalOpen(true);
    };

    const handleSaveItem = async () => {
        if (!productCode.trim()) {
            setFormError('Vui lòng nhập Mã văn phòng phẩm!');
            return;
        }
        if (!productName.trim()) {
            setFormError('Vui lòng nhập Tên văn phòng phẩm!');
            return;
        }
        if (!unit.trim()) {
            setFormError('Vui lòng nhập Đơn vị tính (VD: Cái, Hộp, Ram, Quyển...)!');
            return;
        }

        try {
            setSaving(true);
            setFormError('');
            const payload = {
                product_code: productCode.trim(),
                product_name: productName.trim(),
                unit: unit.trim(),
            };

            if (mode === 'edit') {
                const updated = await updateItem(payload);
                const nextList = items.map((i: any) =>
                    i.product_code === payload.product_code ? { ...i, ...(updated || payload) } : i,
                );
                dispatch(setItems(nextList));
                onNotify?.(`Đã cập nhật văn phòng phẩm "${payload.product_name}" thành công!`, 'success');
            } else {
                const created = await createNewItem(payload);
                dispatch(setItems([created || payload, ...items]));
                onNotify?.(`Đã thêm mới văn phòng phẩm "${payload.product_name}" (${payload.product_code})!`, 'success');
            }
            setModalOpen(false);
        } catch (err: any) {
            setFormError(err.message || 'Lỗi khi lưu văn phòng phẩm');
        } finally {
            setSaving(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!itemToDelete) return;
        try {
            setDeleting(true);
            await deleteItem(itemToDelete.product_code);
            dispatch(setItems(items.filter((i: any) => i.product_code !== itemToDelete.product_code)));
            onNotify?.(`Đã xóa văn phòng phẩm "${itemToDelete.product_name}"!`, 'success');
            setDeleteConfirmOpen(false);
            setItemToDelete(null);
        } catch (err: any) {
            onNotify?.(err.message || 'Lỗi khi xóa văn phòng phẩm', 'error');
        } finally {
            setDeleting(false);
        }
    };

    return (
        <Box sx={{ p: { xs: 1.5, sm: 2.5, md: 3 } }}>
            {/* Thanh công cụ tìm kiếm & Thêm mới */}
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
                <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flex: 1, flexWrap: 'wrap' }}>
                    <TextField
                        size="small"
                        placeholder="Tìm theo mã VPP, tên văn phòng phẩm hoặc đơn vị tính..."
                        value={searchTerm}
                        onChange={(e) => {
                            setSearchTerm(e.target.value);
                            setPage(0);
                        }}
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
                        icon={<Inventory2OutlinedIcon sx={{ fontSize: '16px !important' }} />}
                        label={`Tổng cộng: ${filteredAndSortedItems.length} mặt hàng VPP`}
                        variant="outlined"
                        sx={{ fontWeight: 600, bgcolor: '#F8FAFC', borderColor: '#CBD5E1' }}
                    />
                </Box>

                <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={handleOpenCreate}
                    sx={{ textTransform: 'none', fontWeight: 600 }}
                >
                    Thêm Văn Phòng Phẩm Mới
                </Button>
            </Box>

            {/* Bảng danh mục Văn phòng phẩm */}
            <TableContainer
                component={Paper}
                elevation={0}
                sx={{ border: '1px solid #E2E8F0', borderRadius: 2 }}
            >
                <Table>
                    <TableHead sx={{ backgroundColor: '#F8FAFC' }}>
                        <TableRow>
                            <TableCell sx={{ fontWeight: 'bold', width: 150 }}>Mã Hàng (VPP)</TableCell>
                            <TableCell sx={{ fontWeight: 'bold' }}>Tên Văn Phòng Phẩm / Thiết Bị</TableCell>
                            <TableCell sx={{ fontWeight: 'bold', width: 150, textAlign: 'center' }}>
                                Đơn Vị Tính
                            </TableCell>
                            <TableCell sx={{ fontWeight: 'bold', width: 160, textAlign: 'center' }}>
                                Ngày Tạo
                            </TableCell>
                            <TableCell sx={{ fontWeight: 'bold', width: 150, textAlign: 'center' }}>
                                Thao Tác
                            </TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {paginatedItems.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                                    <Typography color="text.secondary">
                                        {searchTerm
                                            ? 'Không tìm thấy mặt hàng văn phòng phẩm nào phù hợp'
                                            : 'Chưa có danh mục văn phòng phẩm nào'}
                                    </Typography>
                                </TableCell>
                            </TableRow>
                        ) : (
                            paginatedItems.map((item: any) => (
                                <TableRow key={item.product_code} hover>
                                    <TableCell>
                                        <Chip
                                            label={item.product_code}
                                            size="small"
                                            sx={{
                                                fontWeight: 700,
                                                fontFamily: 'monospace',
                                                bgcolor: '#EFF6FF',
                                                color: '#1D4ED8',
                                                border: '1px solid #BFDBFE',
                                            }}
                                        />
                                    </TableCell>
                                    <TableCell>
                                        <Typography fontWeight="600" sx={{ color: '#0F172A' }}>
                                            {item.product_name}
                                        </Typography>
                                    </TableCell>
                                    <TableCell align="center">
                                        <Chip
                                            label={(item.unit || '').replace(/\r/g, '').trim() || '-'}
                                            size="small"
                                            variant="outlined"
                                            sx={{ fontWeight: 600, minWidth: 64 }}
                                        />
                                    </TableCell>
                                    <TableCell align="center" sx={{ color: '#64748B', fontSize: '0.85rem' }}>
                                        {item.created_at
                                            ? new Date(item.created_at).toLocaleDateString('vi-VN')
                                            : '-'}
                                    </TableCell>
                                    <TableCell align="center">
                                        <Stack direction="row" spacing={0.5} justifyContent="center">
                                            <Tooltip title="Chỉnh sửa mặt hàng">
                                                <IconButton
                                                    size="small"
                                                    color="primary"
                                                    onClick={() => handleOpenEdit(item)}
                                                >
                                                    <EditIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                            <Tooltip title="Xóa mặt hàng">
                                                <IconButton
                                                    size="small"
                                                    color="error"
                                                    onClick={() => {
                                                        setItemToDelete(item);
                                                        setDeleteConfirmOpen(true);
                                                    }}
                                                >
                                                    <DeleteOutlineIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                        </Stack>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
                <TablePagination
                    component="div"
                    count={filteredAndSortedItems.length}
                    page={page}
                    onPageChange={(_e, newPage) => setPage(newPage)}
                    rowsPerPage={rowsPerPage}
                    onRowsPerPageChange={(e) => {
                        setRowsPerPage(parseInt(e.target.value, 10));
                        setPage(0);
                    }}
                    rowsPerPageOptions={[10, 15, 25, 50, 100]}
                    labelRowsPerPage="Số dòng mỗi trang:"
                    labelDisplayedRows={({ from, to, count }) => `${from}–${to} trong ${count}`}
                />
            </TableContainer>

            {/* Modal Thêm / Sửa Văn phòng phẩm */}
            <Dialog open={modalOpen} onClose={() => setModalOpen(false)} maxWidth="xs" fullWidth>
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
                        {mode === 'edit' ? `Sửa Văn Phòng Phẩm: ${productCode}` : 'Thêm Văn Phòng Phẩm Mới'}
                    </Typography>
                    <IconButton onClick={() => setModalOpen(false)} size="small" sx={{ color: '#FFFFFF' }}>
                        <CloseIcon />
                    </IconButton>
                </DialogTitle>
                <DialogContent sx={{ p: 3 }}>
                    {formError && (
                        <Alert severity="error" sx={{ mb: 2 }}>
                            {formError}
                        </Alert>
                    )}
                    <Stack spacing={2.5} sx={{ mt: 1 }}>
                        <TextField
                            label="Mã hàng (Tự động sinh hoặc tùy chỉnh)"
                            value={productCode}
                            onChange={(e) => setProductCode(e.target.value)}
                            disabled={mode === 'edit'}
                            fullWidth
                            required
                            helperText={mode === 'create' ? 'Mã gợi ý tiếp theo theo chuẩn VPPxxxxx' : ''}
                        />
                        <TextField
                            label="Tên văn phòng phẩm / Hàng hóa"
                            value={productName}
                            onChange={(e) => setProductName(e.target.value)}
                            placeholder="Ví dụ: Bút bi Thiên Long TL-027 xanh..."
                            fullWidth
                            required
                            autoFocus
                        />
                        <TextField
                            label="Đơn vị tính"
                            value={unit}
                            onChange={(e) => setUnit(e.target.value)}
                            placeholder="Ví dụ: Cái, Chiếc, Hộp, Ram, Quyển, Tập..."
                            fullWidth
                            required
                        />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, py: 2, bgcolor: '#F8FAFC', borderTop: '1px solid #E2E8F0' }}>
                    <Button onClick={() => setModalOpen(false)} color="inherit">
                        Hủy bỏ
                    </Button>
                    <Button onClick={handleSaveItem} variant="contained" disabled={saving}>
                        {saving ? 'Đang lưu...' : mode === 'edit' ? 'Lưu Thay Đổi' : 'Thêm Mặt Hàng'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Dialog Xác nhận xóa VPP */}
            <Dialog open={deleteConfirmOpen} onClose={() => setDeleteConfirmOpen(false)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 800 }}>Xóa mặt hàng văn phòng phẩm?</DialogTitle>
                <DialogContent>
                    <Typography>
                        Bạn có chắc chắn muốn xóa mặt hàng <strong>{itemToDelete?.product_name}</strong> (
                        {itemToDelete?.product_code}) khỏi danh mục hệ thống?
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ px: 3, py: 1.5 }}>
                    <Button onClick={() => setDeleteConfirmOpen(false)} color="inherit">
                        Hủy bỏ
                    </Button>
                    <Button onClick={handleConfirmDelete} color="error" variant="contained" disabled={deleting}>
                        {deleting ? 'Đang xóa...' : 'Xác Nhận Xóa'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default StationeryItemsTab;
