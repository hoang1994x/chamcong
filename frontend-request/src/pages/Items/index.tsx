import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { fetchItems, setItems } from '../../redux/slice/itemsSlice';
import LoadingPage from '../../component/SharedComponent/LoadingPage';
import ConfirmForm from '../../component/Form/ConfirmForm';
import ItemsForm from '../../component/Form/ItemsForm';
import { deleteItem } from '../../services/itemsService';

function Items() {
    const { items = [], loading = false, error = null } = useSelector((state: any) => state.items || {});
    const [item, setItem] = useState<any>(null);
    const [openConfirm, setOpenConfirm] = useState(false);
    const [openForm, setOpenForm] = useState(false);
    const [formType, setFormType] = useState('create');
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
    const debounceRef = useRef<any>(null);
    const dispatch = useDispatch();

    useEffect(() => {
        dispatch(fetchItems() as any);
    }, [dispatch]);

    // Debounce search term
    useEffect(() => {
        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
        }

        debounceRef.current = setTimeout(() => {
            setDebouncedSearchTerm(searchTerm);
        }, 300); // 300ms delay

        return () => {
            if (debounceRef.current) {
                clearTimeout(debounceRef.current);
            }
        };
    }, [searchTerm]);

    // Memoize search function for better performance
    const searchItems = useCallback((itemsList: any[], term: string) => {
        if (!term.trim()) return itemsList;

        const searchLower = term.toLowerCase().trim();
        return itemsList.filter((it) => {
            const productCode = it.product_code?.toLowerCase() || '';
            const productName = it.product_name?.toLowerCase() || '';
            return productCode.includes(searchLower) || productName.includes(searchLower);
        });
    }, []);

    // Filter items based on debounced search term
    const filteredItems = useMemo(() => {
        return searchItems(items, debouncedSearchTerm);
    }, [items, debouncedSearchTerm, searchItems]);

    // Optimized handler functions với useCallback
    const handleEdit = useCallback((selectedItem: any) => {
        setItem(selectedItem);
        setFormType('edit');
        setOpenForm(true);
    }, []);

    const handleDelete = useCallback((selectedItem: any) => {
        setItem(selectedItem);
        setOpenConfirm(true);
    }, []);

    const handleSearchChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
        setSearchTerm(event.target.value);
    }, []);

    const handleClearSearch = useCallback(() => {
        setSearchTerm('');
        setDebouncedSearchTerm('');
        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
        }
    }, []);

    // Memoize getNextProductCode để tránh tính toán lại không cần thiết
    const getNextProductCode = useMemo(() => {
        if (!items.length) return 'VPP00001';
        const maxCode = items.reduce((max: number, it: any) => {
            const num = parseInt(it.product_code.replace(/\D/g, ''), 10);
            return num > max ? num : max;
        }, 0);
        const nextNum = maxCode + 1;
        return `VPP${nextNum.toString().padStart(5, '0')}`;
    }, [items]);

    const handleAddNew = useCallback(() => {
        setItem({
            product_code: getNextProductCode,
            product_name: '',
            unit: '',
        });
        setFormType('create');
        setOpenForm(true);
    }, [getNextProductCode]);

    const handleConfirmDelete = useCallback(async () => {
        if (item) {
            try {
                const response = await deleteItem(item.product_code);
                if (response) {
                    // Cập nhật lại danh sách items sau khi xóa thành công
                    const updatedItems = items.filter((i: any) => i.product_code !== item.product_code);
                    dispatch(setItems(updatedItems));
                }
            } catch (err) {
                console.error('Error deleting item:', err);
            }
        }
        setOpenConfirm(false);
        setItem(null);
    }, [item, items, dispatch]);

    const handleCancelDelete = useCallback(() => {
        setOpenConfirm(false);
        setItem(null);
    }, []);

    const handleCloseForm = useCallback(() => {
        setOpenForm(false);
        setItem(null);
    }, []);

    // Memoize confirm message
    const confirmMessage = useMemo(() => {
        return item
            ? `Bạn có chắc chắn muốn xóa sản phẩm "${item.product_name}" (${item.product_code})?`
            : 'Bạn chắc chắn muốn xóa hàng hóa này?';
    }, [item]);

    // Memoize sorted items để tránh sắp xếp lại không cần thiết
    const sortedItems = useMemo(() => {
        return [...filteredItems].sort((a, b) => {
            const numA = parseInt(a.product_code.replace(/\D/g, ''), 10);
            const numB = parseInt(b.product_code.replace(/\D/g, ''), 10);
            return numB - numA;
        });
    }, [filteredItems]);

    // Memoize TableRow component để tránh re-render
    const TableRowComponent = useCallback(
        ({ rowItem }: { rowItem: any }) => (
            <TableRow className="h-12 odd:bg-muted/50 hover:bg-accent/50">
                <TableCell className="py-2 text-sm font-medium">{rowItem.product_code}</TableCell>
                <TableCell className="py-2 text-sm whitespace-normal">{rowItem.product_name}</TableCell>
                <TableCell className="py-2 text-center">
                    <Badge
                        variant="secondary"
                        className="min-w-[60px] justify-center rounded-md bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
                    >
                        {(rowItem.unit || '').replace('\r', '')}
                    </Badge>
                </TableCell>
                <TableCell className="py-2 text-center text-sm">
                    {rowItem.created_at
                        ? new Date(rowItem.created_at).toLocaleDateString('vi-VN')
                        : new Date().toLocaleDateString('vi-VN')}
                </TableCell>
                <TableCell className="py-2 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="Sửa"
                                    onClick={() => handleEdit(rowItem)}
                                    className="text-primary hover:bg-primary hover:text-primary-foreground"
                                >
                                    <Pencil className="size-4" aria-hidden="true" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>Sửa</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="Xóa"
                                    onClick={() => handleDelete(rowItem)}
                                    className="text-destructive hover:bg-destructive hover:text-destructive-foreground"
                                >
                                    <Trash2 className="size-4" aria-hidden="true" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>Xóa</TooltipContent>
                        </Tooltip>
                    </div>
                </TableCell>
            </TableRow>
        ),
        [handleEdit, handleDelete],
    );

    // Memoize table rows
    const tableRows = useMemo(() => {
        return sortedItems.map((rowItem) => <TableRowComponent key={rowItem.product_code} rowItem={rowItem} />);
    }, [sortedItems, TableRowComponent]);

    if (loading) {
        return (
            <Card className="h-full w-full p-6">
                <LoadingPage />
            </Card>
        );
    }

    if (error) {
        return (
            <Card className="h-full w-full p-6">
                <p className="text-sm font-medium text-destructive">Lỗi: {error}</p>
            </Card>
        );
    }

    return (
        <>
            <Card className="flex h-full w-full flex-col gap-4 overflow-hidden p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <h1 className="min-w-fit flex-1 text-xl font-bold tracking-tight text-primary sm:text-2xl">
                        DANH MỤC VĂN PHÒNG PHẨM
                    </h1>

                    {/* Search and Add Button Section */}
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="relative w-full min-w-[260px] sm:w-[360px] sm:max-w-[450px]">
                            <Search
                                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                                aria-hidden="true"
                            />
                            <Input
                                type="text"
                                placeholder="Tìm kiếm..."
                                value={searchTerm}
                                onChange={handleSearchChange}
                                className="h-10 rounded-full bg-muted/60 pr-9 pl-10 text-sm"
                            />
                            {searchTerm && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-xs"
                                    aria-label="Xóa tìm kiếm"
                                    onClick={handleClearSearch}
                                    className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                >
                                    <X className="size-3.5" aria-hidden="true" />
                                </Button>
                            )}
                        </div>

                        <Button
                            type="button"
                            onClick={handleAddNew}
                            className="h-10 rounded-lg px-4 text-sm font-semibold whitespace-nowrap"
                        >
                            <Plus className="size-4" aria-hidden="true" />
                            Thêm mới
                        </Button>
                    </div>
                </div>

                <div className="max-h-[calc(100vh-200px)] flex-1 overflow-auto rounded-lg border border-border">
                    <Table aria-label="items table">
                        <TableHeader className="sticky top-0 z-10 bg-primary">
                            <TableRow className="border-primary hover:bg-primary">
                                <TableHead className="min-w-[120px] text-sm font-bold text-primary-foreground">
                                    Mã sản phẩm
                                </TableHead>
                                <TableHead className="min-w-[300px] text-sm font-bold text-primary-foreground">
                                    Tên sản phẩm
                                </TableHead>
                                <TableHead className="min-w-[100px] text-center text-sm font-bold text-primary-foreground">
                                    Đơn vị
                                </TableHead>
                                <TableHead className="min-w-[150px] text-center text-sm font-bold text-primary-foreground">
                                    Ngày tạo
                                </TableHead>
                                <TableHead className="min-w-[120px] text-center text-sm font-bold text-primary-foreground">
                                    Hành động
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {tableRows.length > 0 ? (
                                tableRows
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                                        {debouncedSearchTerm ? 'Không tìm thấy sản phẩm nào phù hợp' : 'Chưa có sản phẩm nào'}
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            </Card>

            <Dialog
                open={openConfirm}
                onOpenChange={(open) => {
                    if (!open) handleCancelDelete();
                }}
            >
                <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
                    <DialogTitle className="sr-only">Xác nhận xóa sản phẩm</DialogTitle>
                    <ConfirmForm
                        onSubmit={handleConfirmDelete}
                        onCancel={handleCancelDelete}
                        question={confirmMessage}
                    />
                </DialogContent>
            </Dialog>

            <Dialog
                open={openForm}
                onOpenChange={(open) => {
                    if (!open) handleCloseForm();
                }}
            >
                <DialogContent className="sm:max-w-[600px]" aria-describedby={undefined}>
                    <DialogTitle className="sr-only">
                        {formType === 'edit' ? 'Chỉnh sửa hàng hóa' : 'Thêm mới hàng hóa'}
                    </DialogTitle>
                    <ItemsForm onClose={handleCloseForm} type={formType} initialValues={item} />
                </DialogContent>
            </Dialog>
        </>
    );
}

export default Items;
