import { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';

function randomId() {
    return Math.random().toString(36).substr(2, 9);
}

interface EquipmentRow {
    id: string;
    index: number;
    name: string;
    reason: string;
    handling_old_equipment: string;
    unit: string;
    quantity: number | string;
    unit_price: number | string;
    total_price: number;
    reference_info: string;
    isNew: boolean;
}

const initialRows: EquipmentRow[] = [];

export default function OfficeEquipmentRequestForm() {
    const [rows, setRows] = useState<EquipmentRow[]>(initialRows);
    const dispatch = useDispatch();
    const requestFormData = useSelector((state: any) => state.requestFormData.value);

    useEffect(() => {
        dispatch(setRequestFormData({ ...requestFormData, office_equipment_request: rows }));
        dispatch(clearErrors());
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rows]);

    const handleAddRow = () => {
        const id = randomId();
        setRows((oldRows) => [
            ...oldRows,
            {
                id,
                index: oldRows.length + 1,
                name: '',
                reason: '',
                handling_old_equipment: '',
                unit: '',
                quantity: 0,
                unit_price: 0,
                total_price: 0,
                reference_info: '',
                isNew: false,
            },
        ]);
    };

    const handleDeleteRow = (id: string) => {
        setRows((oldRows) =>
            oldRows
                .filter((row) => row.id !== id)
                .map((row, idx) => ({ ...row, index: idx + 1 })),
        );
    };

    const handleFieldChange = (id: string, field: keyof EquipmentRow, value: string | number) => {
        setRows((oldRows) =>
            oldRows.map((row) => {
                if (row.id !== id) return row;
                const nextRow = { ...row, [field]: value };
                const quantity = parseFloat(String(nextRow.quantity)) || 0;
                const unitPrice = parseFloat(String(nextRow.unit_price)) || 0;
                nextRow.total_price = quantity * unitPrice;
                return nextRow;
            }),
        );
    };

    // Format số tiền với dấu phân cách
    const formatCurrency = (value: number) => {
        if (!value || value === 0) return '0';
        return new Intl.NumberFormat('vi-VN').format(value);
    };

    return (
        <div className="flex w-full flex-col gap-3">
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

            <div className="max-h-[460px] overflow-y-auto rounded-lg border bg-card">
                <Table className="border-collapse [&_td]:border [&_th]:border">
                    <TableHeader>
                        <TableRow className="bg-muted/50">
                            <TableHead className="w-[60px] text-center font-semibold">STT</TableHead>
                            <TableHead className="min-w-[200px] text-center font-semibold">Tên mặt hàng</TableHead>
                            <TableHead className="min-w-[220px] font-semibold">Lý do cung ứng</TableHead>
                            <TableHead className="w-[100px] font-semibold">Đơn vị tính</TableHead>
                            <TableHead className="w-[90px] text-center font-semibold">Số lượng</TableHead>
                            <TableHead className="min-w-[130px] text-center font-semibold">
                                Đơn giá dự tính (đ)
                            </TableHead>
                            <TableHead className="min-w-[120px] text-center font-semibold">Thành tiền (đ)</TableHead>
                            <TableHead className="min-w-[160px] font-semibold">Thông tin tham khảo</TableHead>
                            <TableHead className="min-w-[170px] font-semibold">
                                Hướng dẫn XL TB cũ (nếu có)
                            </TableHead>
                            <TableHead className="w-[80px] text-center font-semibold">Hành động</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={10} className="py-6 text-center text-sm text-muted-foreground">
                                    Chưa có mặt hàng nào. Nhấn &quot;Thêm mặt hàng&quot; để thêm dòng mới.
                                </TableCell>
                            </TableRow>
                        ) : (
                            rows.map((row, idx) => {
                                const quantity = parseFloat(String(row.quantity)) || 0;
                                const unitPrice = parseFloat(String(row.unit_price)) || 0;
                                const totalPrice = quantity * unitPrice;

                                return (
                                    <TableRow key={row.id}>
                                        <TableCell className="text-center font-medium">{idx + 1}</TableCell>
                                        <TableCell>
                                            <Input
                                                value={row.name}
                                                onChange={(e) => handleFieldChange(row.id, 'name', e.target.value)}
                                                className="h-9 min-w-[180px]"
                                                aria-label="Tên mặt hàng"
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Input
                                                value={row.reason}
                                                onChange={(e) => handleFieldChange(row.id, 'reason', e.target.value)}
                                                className="h-9 min-w-[200px]"
                                                aria-label="Lý do cung ứng"
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Input
                                                value={row.unit}
                                                onChange={(e) => handleFieldChange(row.id, 'unit', e.target.value)}
                                                className="h-9 min-w-[85px]"
                                                aria-label="Đơn vị tính"
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Input
                                                type="number"
                                                min={0}
                                                value={row.quantity}
                                                onChange={(e) =>
                                                    handleFieldChange(
                                                        row.id,
                                                        'quantity',
                                                        e.target.value === '' ? '' : Number(e.target.value),
                                                    )
                                                }
                                                className="h-9 min-w-[75px] text-center"
                                                aria-label="Số lượng"
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Input
                                                type="number"
                                                min={0}
                                                value={row.unit_price}
                                                onChange={(e) =>
                                                    handleFieldChange(
                                                        row.id,
                                                        'unit_price',
                                                        e.target.value === '' ? '' : Number(e.target.value),
                                                    )
                                                }
                                                className="h-9 min-w-[115px] text-right"
                                                aria-label="Đơn giá dự tính"
                                            />
                                        </TableCell>
                                        <TableCell className="bg-muted/50 text-right font-semibold">
                                            {formatCurrency(totalPrice)}
                                        </TableCell>
                                        <TableCell>
                                            <Input
                                                value={row.reference_info}
                                                onChange={(e) =>
                                                    handleFieldChange(row.id, 'reference_info', e.target.value)
                                                }
                                                className="h-9 min-w-[140px]"
                                                aria-label="Thông tin tham khảo"
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Input
                                                value={row.handling_old_equipment}
                                                onChange={(e) =>
                                                    handleFieldChange(row.id, 'handling_old_equipment', e.target.value)
                                                }
                                                className="h-9 min-w-[150px]"
                                                aria-label="Hướng dẫn XL TB cũ"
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
        </div>
    );
}
