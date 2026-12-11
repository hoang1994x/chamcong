import React, { useEffect, useState, useMemo } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import {
    Plus,
    Pencil,
    Trash2,
    Search,
    Package,
    X,
    AlertCircle,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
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
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';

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

    const totalCount = filteredAndSortedItems.length;
    const fromCount = totalCount === 0 ? 0 : page * rowsPerPage + 1;
    const toCount = Math.min((page + 1) * rowsPerPage, totalCount);

    return (
        <div className="p-3 sm:p-5 md:p-6">
            {/* Thanh công cụ tìm kiếm & Thêm mới */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-1 flex-wrap items-center gap-3">
                    <div className="relative w-full sm:w-auto sm:min-w-[280px] md:min-w-[340px]">
                        <Search
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                            aria-hidden="true"
                        />
                        <Input
                            placeholder="Tìm theo mã VPP, tên văn phòng phẩm hoặc đơn vị tính..."
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value);
                                setPage(0);
                            }}
                            className="bg-white pl-9"
                        />
                    </div>
                    <Badge
                        variant="outline"
                        className="gap-1.5 border-slate-300 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700"
                    >
                        <Package className="size-3.5" aria-hidden="true" />
                        Tổng cộng: {filteredAndSortedItems.length} mặt hàng VPP
                    </Badge>
                </div>

                <Button className="font-semibold" onClick={handleOpenCreate}>
                    <Plus className="size-4" aria-hidden="true" />
                    Thêm Văn Phòng Phẩm Mới
                </Button>
            </div>

            {/* Bảng danh mục Văn phòng phẩm */}
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-card">
                <Table>
                    <TableHeader className="bg-slate-50">
                        <TableRow className="hover:bg-slate-50">
                            <TableHead className="w-[150px] px-4 py-3 font-bold">Mã Hàng (VPP)</TableHead>
                            <TableHead className="px-4 py-3 font-bold">Tên Văn Phòng Phẩm / Thiết Bị</TableHead>
                            <TableHead className="w-[150px] px-4 py-3 text-center font-bold">Đơn Vị Tính</TableHead>
                            <TableHead className="w-[160px] px-4 py-3 text-center font-bold">Ngày Tạo</TableHead>
                            <TableHead className="w-[150px] px-4 py-3 text-center font-bold">Thao Tác</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {paginatedItems.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                                    {searchTerm
                                        ? 'Không tìm thấy mặt hàng văn phòng phẩm nào phù hợp'
                                        : 'Chưa có danh mục văn phòng phẩm nào'}
                                </TableCell>
                            </TableRow>
                        ) : (
                            paginatedItems.map((item: any) => (
                                <TableRow key={item.product_code}>
                                    <TableCell className="px-4 py-3">
                                        <Badge
                                            variant="outline"
                                            className="border-blue-200 bg-blue-50 font-mono text-xs font-bold text-blue-700"
                                        >
                                            {item.product_code}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="px-4 py-3 whitespace-normal">
                                        <span className="font-semibold text-slate-900">{item.product_name}</span>
                                    </TableCell>
                                    <TableCell className="px-4 py-3 text-center">
                                        <Badge variant="outline" className="min-w-[64px] justify-center font-semibold">
                                            {(item.unit || '').replace(/\r/g, '').trim() || '-'}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="px-4 py-3 text-center text-sm text-slate-500">
                                        {item.created_at
                                            ? new Date(item.created_at).toLocaleDateString('vi-VN')
                                            : '-'}
                                    </TableCell>
                                    <TableCell className="px-4 py-3 text-center">
                                        <div className="flex items-center justify-center gap-1">
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        aria-label="Chỉnh sửa mặt hàng"
                                                        onClick={() => handleOpenEdit(item)}
                                                        className="text-primary hover:bg-primary/10 hover:text-primary"
                                                    >
                                                        <Pencil className="size-4" aria-hidden="true" />
                                                    </Button>
                                                </TooltipTrigger>
                                                <TooltipContent>Chỉnh sửa mặt hàng</TooltipContent>
                                            </Tooltip>
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        aria-label="Xóa mặt hàng"
                                                        onClick={() => {
                                                            setItemToDelete(item);
                                                            setDeleteConfirmOpen(true);
                                                        }}
                                                        className="text-destructive hover:bg-red-50 hover:text-destructive"
                                                    >
                                                        <Trash2 className="size-4" aria-hidden="true" />
                                                    </Button>
                                                </TooltipTrigger>
                                                <TooltipContent>Xóa mặt hàng</TooltipContent>
                                            </Tooltip>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>

                {/* Phân trang */}
                <div className="flex flex-wrap items-center justify-end gap-4 border-t border-slate-200 px-4 py-2.5 text-sm text-slate-600">
                    <div className="flex items-center gap-2">
                        <span>Số dòng mỗi trang:</span>
                        <Select
                            value={String(rowsPerPage)}
                            onValueChange={(val) => {
                                setRowsPerPage(parseInt(val, 10));
                                setPage(0);
                            }}
                        >
                            <SelectTrigger size="sm" className="w-[74px] bg-white">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {[10, 15, 25, 50, 100].map((opt) => (
                                    <SelectItem key={opt} value={String(opt)}>
                                        {opt}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <span className="tabular-nums">
                        {fromCount}–{toCount} trong {totalCount}
                    </span>

                    <div className="flex items-center gap-1">
                        <Button
                            variant="outline"
                            size="icon-sm"
                            aria-label="Trang trước"
                            disabled={page <= 0}
                            onClick={() => setPage((p) => Math.max(0, p - 1))}
                        >
                            <ChevronLeft className="size-4" aria-hidden="true" />
                        </Button>
                        <Button
                            variant="outline"
                            size="icon-sm"
                            aria-label="Trang sau"
                            disabled={(page + 1) * rowsPerPage >= totalCount}
                            onClick={() => setPage((p) => p + 1)}
                        >
                            <ChevronRight className="size-4" aria-hidden="true" />
                        </Button>
                    </div>
                </div>
            </div>

            {/* Modal Thêm / Sửa Văn phòng phẩm */}
            <Dialog open={modalOpen} onOpenChange={setModalOpen}>
                <DialogContent showCloseButton={false} className="gap-0 overflow-hidden p-0 sm:max-w-[460px]">
                    <DialogHeader className="flex flex-row items-center justify-between space-y-0 bg-gradient-to-br from-[#1E3A8A] to-[#2563EB] px-6 py-4 text-white">
                        <DialogTitle className="text-lg font-extrabold text-white">
                            {mode === 'edit' ? `Sửa Văn Phòng Phẩm: ${productCode}` : 'Thêm Văn Phòng Phẩm Mới'}
                        </DialogTitle>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Đóng"
                            onClick={() => setModalOpen(false)}
                            className="text-white hover:bg-white/20 hover:text-white"
                        >
                            <X className="size-4" aria-hidden="true" />
                        </Button>
                    </DialogHeader>

                    <div className="space-y-5 p-6">
                        {formError && (
                            <Alert variant="destructive">
                                <AlertCircle className="size-4" aria-hidden="true" />
                                <AlertDescription>{formError}</AlertDescription>
                            </Alert>
                        )}

                        <div className="space-y-2">
                            <Label htmlFor="vpp-code-input">
                                Mã hàng (Tự động sinh hoặc tùy chỉnh) <span className="text-destructive">*</span>
                            </Label>
                            <Input
                                id="vpp-code-input"
                                value={productCode}
                                onChange={(e) => setProductCode(e.target.value)}
                                disabled={mode === 'edit'}
                            />
                            {mode === 'create' && (
                                <p className="text-xs text-muted-foreground">
                                    Mã gợi ý tiếp theo theo chuẩn VPPxxxxx
                                </p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="vpp-name-input">
                                Tên văn phòng phẩm / Hàng hóa <span className="text-destructive">*</span>
                            </Label>
                            <Input
                                id="vpp-name-input"
                                value={productName}
                                onChange={(e) => setProductName(e.target.value)}
                                placeholder="Ví dụ: Bút bi Thiên Long TL-027 xanh..."
                                autoFocus
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="vpp-unit-input">
                                Đơn vị tính <span className="text-destructive">*</span>
                            </Label>
                            <Input
                                id="vpp-unit-input"
                                value={unit}
                                onChange={(e) => setUnit(e.target.value)}
                                placeholder="Ví dụ: Cái, Chiếc, Hộp, Ram, Quyển, Tập..."
                            />
                        </div>
                    </div>

                    <DialogFooter className="border-t border-slate-200 bg-slate-50 px-6 py-4">
                        <Button variant="outline" onClick={() => setModalOpen(false)}>
                            Hủy bỏ
                        </Button>
                        <Button onClick={handleSaveItem} disabled={saving}>
                            {saving ? 'Đang lưu...' : mode === 'edit' ? 'Lưu Thay Đổi' : 'Thêm Mặt Hàng'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Dialog Xác nhận xóa VPP */}
            <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
                <DialogContent className="sm:max-w-[440px]">
                    <DialogHeader>
                        <DialogTitle className="font-extrabold">Xóa mặt hàng văn phòng phẩm?</DialogTitle>
                    </DialogHeader>
                    <p className="text-sm text-foreground">
                        Bạn có chắc chắn muốn xóa mặt hàng <strong>{itemToDelete?.product_name}</strong> (
                        {itemToDelete?.product_code}) khỏi danh mục hệ thống?
                    </p>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>
                            Hủy bỏ
                        </Button>
                        <Button variant="destructive" onClick={handleConfirmDelete} disabled={deleting}>
                            {deleting ? 'Đang xóa...' : 'Xác Nhận Xóa'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default StationeryItemsTab;
