import { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';

interface VoucherRow {
    id: string;
    voucher_number: string;
    voucher_date: string;
    amount: string | number;
}

function randomId() {
    return Math.random().toString(36).substring(2, 11);
}

function formatIsoDate(value: string): string | null {
    if (!value) return null;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

const initialRows: VoucherRow[] = [];

export default function BusinessAdvanceClearanceVouchersForm() {
    const [rows, setRows] = useState<VoucherRow[]>(initialRows);
    const dispatch = useDispatch();
    const requestFormData = useSelector((state: any) => state.requestFormData.value);

    useEffect(() => {
        const vouchersForRedux = rows.map(({ voucher_number, voucher_date, amount }) => ({
            voucher_number,
            voucher_date: formatIsoDate(voucher_date),
            amount,
        }));
        dispatch(
            setRequestFormData({
                ...requestFormData,
                business_advance_clearance_request: {
                    ...requestFormData.business_advance_clearance_request,
                    vouchers: vouchersForRedux,
                },
            }),
        );
        dispatch(clearErrors());
    }, [rows]);

    const handleAddRow = () => {
        setRows((oldRows) => [
            ...oldRows,
            {
                id: randomId(),
                voucher_number: '',
                voucher_date: '',
                amount: '',
            },
        ]);
    };

    const handleFieldChange = (id: string, field: keyof Omit<VoucherRow, 'id'>, value: string) => {
        setRows((prevRows) =>
            prevRows.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
        );
    };

    const handleDeleteRow = (id: string) => {
        setRows((prevRows) => prevRows.filter((row) => row.id !== id));
    };

    return (
        <div className="w-full space-y-2">
            <div className="flex items-center justify-between">
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button type="button" variant="outline" size="sm" onClick={handleAddRow}>
                            <Plus className="size-4" aria-hidden="true" />
                            Thêm
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent>Thêm chứng từ mới</TooltipContent>
                </Tooltip>
            </div>

            <div className="max-h-64 overflow-y-auto rounded-md border bg-card">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/50 hover:bg-muted/50">
                            <TableHead className="min-w-[140px] border-r font-semibold">Số phiếu chi</TableHead>
                            <TableHead className="w-[160px] border-r font-semibold">Ngày</TableHead>
                            <TableHead className="min-w-[180px] border-r font-semibold">Số tiền (vnđ)</TableHead>
                            <TableHead className="w-[90px] text-center font-semibold">Hành động</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={4} className="h-20 text-center text-sm text-muted-foreground">
                                    Chưa có dữ liệu. Nhấn &quot;Thêm&quot; để thêm chứng từ mới.
                                </TableCell>
                            </TableRow>
                        ) : (
                            rows.map((row) => (
                                <TableRow key={row.id}>
                                    <TableCell className="border-r p-1.5">
                                        <Input
                                            type="text"
                                            value={row.voucher_number}
                                            onChange={(e) => handleFieldChange(row.id, 'voucher_number', e.target.value)}
                                            placeholder="Số phiếu chi"
                                            aria-label="Số phiếu chi"
                                            className="h-8 text-sm"
                                        />
                                    </TableCell>
                                    <TableCell className="border-r p-1.5">
                                        <Input
                                            type="date"
                                            value={row.voucher_date}
                                            onChange={(e) => handleFieldChange(row.id, 'voucher_date', e.target.value)}
                                            aria-label="Ngày"
                                            className="h-8 text-sm"
                                        />
                                    </TableCell>
                                    <TableCell className="border-r p-1.5">
                                        <Input
                                            type="number"
                                            value={row.amount}
                                            onChange={(e) => handleFieldChange(row.id, 'amount', e.target.value)}
                                            placeholder="0"
                                            aria-label="Số tiền (vnđ)"
                                            className="h-8 text-right text-sm"
                                        />
                                    </TableCell>
                                    <TableCell className="p-1.5 text-center">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            onClick={() => handleDeleteRow(row.id)}
                                            aria-label="Xóa dòng"
                                            className="text-muted-foreground hover:text-destructive"
                                        >
                                            <Trash2 className="size-4" aria-hidden="true" />
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
