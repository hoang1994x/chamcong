import { useEffect, useMemo, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import SearchableSelect, { type SearchableSelectOption } from '@/component/SharedComponent/SearchableSelect';
import { fetchItems } from '../../../redux/slice/itemsSlice';
import { updateSupplyStationery } from '../../../services/SupplyStationeryService';
import { fetchRequestDetail } from '../../../redux/slice/requestDetailSlice';

const createRandomId = () => Math.floor(Math.random() * 100000);

interface StationeryRow {
    id: number | string;
    product_code: string;
    product_name: string;
    quantity: number | string;
    unit: string;
    usage_purpose: string;
    note: string;
    isNew: boolean;
    originalId?: number | string;
}

interface EditSupplyStationeryProps {
    onClose: () => void;
}

// Hàm bỏ dấu tiếng Việt
function removeVietnameseTones(str: string) {
    return str
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D');
}

function EditSupplyStationery({ onClose }: EditSupplyStationeryProps) {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const rawItems = useSelector((state: any) => state.items.items);
    const items = useMemo(() => (Array.isArray(rawItems) ? rawItems : []), [rawItems]);
    const dispatch = useDispatch();

    // Lấy danh sách mặt hàng từ backend khi component được mount
    useEffect(() => {
        dispatch(fetchItems() as any);
    }, [dispatch]);

    const [rows, setRows] = useState<StationeryRow[]>([]);

    // Khởi tạo dữ liệu từ requestDetail
    useEffect(() => {
        if (requestDetail?.supplyStationery) {
            const formattedRows: StationeryRow[] = requestDetail.supplyStationery.map((item: any) => ({
                id: item.id || createRandomId(),
                product_code: item.product_code || '',
                product_name: item.product_name || '',
                quantity: item.quantity || 1,
                unit: item.unit || '',
                usage_purpose: item.usage_purpose || '',
                note: item.note || '',
                isNew: false,
                originalId: item.id, // Lưu ID gốc để update
            }));
            setRows(formattedRows);
        }
    }, [requestDetail]);

    const baseItemOptions: SearchableSelectOption<any>[] = useMemo(() => {
        const seen = new Set<string>();
        const opts: SearchableSelectOption<any>[] = [];
        for (const item of items) {
            const name = item?.product_name;
            if (!name || seen.has(name)) continue;
            seen.add(name);
            const cleanUnit = item.unit ? String(item.unit).replace(/\r/g, '').trim() : '';
            opts.push({
                value: name,
                label: name,
                description: [item.product_code, cleanUnit].filter(Boolean).join(' • ') || undefined,
                raw: item,
            });
        }
        return opts;
    }, [items]);

    const handleAddRow = () => {
        setRows((oldRows) => [
            ...oldRows,
            {
                id: createRandomId(),
                product_code: '',
                product_name: '',
                quantity: 1,
                unit: '',
                usage_purpose: '',
                note: '',
                isNew: false,
            },
        ]);
    };

    const handleDeleteRow = (id: number | string) => {
        setRows((oldRows) => oldRows.filter((row) => row.id !== id));
    };

    const handleFieldChange = (id: number | string, field: keyof StationeryRow, value: string | number) => {
        setRows((oldRows) =>
            oldRows.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
        );
    };

    const handleProductSelect = (
        id: number | string,
        selectedName: string,
        option?: SearchableSelectOption<any>,
    ) => {
        setRows((oldRows) =>
            oldRows.map((row) => {
                if (row.id !== id) return row;
                if (!selectedName) {
                    return {
                        ...row,
                        product_name: '',
                        product_code: '',
                        unit: '',
                    };
                }
                const matchedItem =
                    option?.raw ||
                    items.find(
                        (item: any) =>
                            removeVietnameseTones((item.product_name || '').toLowerCase()) ===
                            removeVietnameseTones(selectedName.toLowerCase()),
                    );
                return {
                    ...row,
                    product_name: matchedItem?.product_name || selectedName,
                    product_code: matchedItem ? matchedItem.product_code || '' : row.product_code,
                    unit: matchedItem
                        ? matchedItem.unit?.replace(/\r/g, '').trim() || ''
                        : row.unit,
                };
            }),
        );
    };

    // Xử lý lưu dữ liệu
    const handleSave = async () => {
        try {
            // Chuẩn bị dữ liệu để gửi API
            const updateData = rows.map((row) => ({
                id: row.originalId, // ID gốc từ database
                product_code: row.product_code,
                product_name: row.product_name,
                quantity: row.quantity,
                unit: row.unit,
                usage_purpose: row.usage_purpose,
                note: row.note,
                isNew: row.isNew, // Để backend biết đây là item mới hay cập nhật
            }));
            await updateSupplyStationery({
                request_id: requestDetail.id,
                supplyStationeries: updateData,
            });
            dispatch(fetchRequestDetail(requestDetail.id) as any);
            toast.success('Cập nhật danh sách văn phòng phẩm thành công!');
            onClose();
        } catch (error) {
            console.error('Error saving:', error);
            toast.error('Có lỗi xảy ra khi cập nhật!');
        }
    };

    return (
        <div className="flex w-full flex-col gap-4">
            <h2 className="text-center text-lg font-bold text-primary">
                CHỈNH SỬA DANH SÁCH VĂN PHÒNG PHẨM
            </h2>

            <div className="flex items-center justify-between">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddRow}
                    title="Thêm mặt hàng mới"
                >
                    <Plus className="size-4" aria-hidden="true" />
                    Thêm mặt hàng
                </Button>
            </div>

            <div className="max-h-[500px] overflow-y-auto rounded-lg border bg-card">
                <Table className="border-collapse [&_td]:border [&_th]:border">
                    <TableHeader>
                        <TableRow className="bg-muted/50">
                            <TableHead className="w-[110px] font-semibold">Mã hàng</TableHead>
                            <TableHead className="min-w-[260px] font-semibold">Tên hàng</TableHead>
                            <TableHead className="w-[100px] font-semibold">Số lượng</TableHead>
                            <TableHead className="w-[110px] font-semibold">Đơn vị tính</TableHead>
                            <TableHead className="min-w-[180px] font-semibold">Mục đích sử dụng</TableHead>
                            <TableHead className="min-w-[150px] font-semibold">Ghi chú</TableHead>
                            <TableHead className="w-[80px] text-center font-semibold">Hành động</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={7} className="py-6 text-center text-sm text-muted-foreground">
                                    Chưa có mặt hàng nào. Nhấn &quot;Thêm mặt hàng&quot; để thêm dòng mới.
                                </TableCell>
                            </TableRow>
                        ) : (
                            rows.map((row) => {
                                const isUnitReadOnly = Boolean(row.product_code && row.product_code.trim() !== '');
                                const rowOptions =
                                    row.product_name &&
                                    !baseItemOptions.some((opt) => opt.value === row.product_name)
                                        ? [{ value: row.product_name, label: row.product_name }, ...baseItemOptions]
                                        : baseItemOptions;

                                return (
                                    <TableRow key={row.id}>
                                        <TableCell>
                                            <Input
                                                value={row.product_code}
                                                onChange={(e) =>
                                                    handleFieldChange(row.id, 'product_code', e.target.value)
                                                }
                                                className="h-9 min-w-[90px]"
                                                aria-label="Mã hàng"
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <SearchableSelect
                                                options={rowOptions}
                                                value={row.product_name}
                                                onChange={(val, opt) => handleProductSelect(row.id, val, opt)}
                                                placeholder="Chọn mặt hàng..."
                                                searchPlaceholder="Tìm tên hoặc mã hàng..."
                                                clearable
                                                className="min-w-[220px]"
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Input
                                                type="number"
                                                min={1}
                                                value={row.quantity}
                                                onChange={(e) =>
                                                    handleFieldChange(
                                                        row.id,
                                                        'quantity',
                                                        e.target.value === '' ? '' : Number(e.target.value),
                                                    )
                                                }
                                                className="h-9 min-w-[80px]"
                                                aria-label="Số lượng"
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Input
                                                value={row.unit}
                                                disabled={isUnitReadOnly}
                                                onChange={(e) => {
                                                    if (!isUnitReadOnly) {
                                                        handleFieldChange(row.id, 'unit', e.target.value);
                                                    }
                                                }}
                                                className="h-9 min-w-[90px]"
                                                aria-label="Đơn vị tính"
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Input
                                                value={row.usage_purpose}
                                                onChange={(e) =>
                                                    handleFieldChange(row.id, 'usage_purpose', e.target.value)
                                                }
                                                className="h-9 min-w-[160px]"
                                                aria-label="Mục đích sử dụng"
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Input
                                                value={row.note}
                                                onChange={(e) => handleFieldChange(row.id, 'note', e.target.value)}
                                                className="h-9 min-w-[130px]"
                                                aria-label="Ghi chú"
                                            />
                                        </TableCell>
                                        <TableCell className="text-center">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon-sm"
                                                onClick={() => handleDeleteRow(row.id)}
                                                aria-label="Xóa mặt hàng"
                                                className="text-destructive hover:text-destructive"
                                            >
                                                <Trash2 className="size-4" aria-hidden="true" />
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
            </div>

            <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={onClose}>
                    Hủy
                </Button>
                <Button type="button" onClick={handleSave}>
                    Lưu thay đổi
                </Button>
            </div>
        </div>
    );
}

export default EditSupplyStationery;
