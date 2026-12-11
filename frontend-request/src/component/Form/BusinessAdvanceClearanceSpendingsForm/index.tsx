import { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';

interface SpendingRow {
    id: string;
    document_number: string;
    spending_date: string;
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

const initialRows: SpendingRow[] = [];

export default function BusinessAdvanceClearanceSpendingsForm() {
    const [rows, setRows] = useState<SpendingRow[]>(initialRows);
    const dispatch = useDispatch();
    const requestFormData = useSelector((state: any) => state.requestFormData.value);

    useEffect(() => {
        // Loại bỏ id, đồng thời chuẩn hóa ngày về dạng YYYY-MM-DD hoặc null
        const spendingsForRedux = rows.map(({ document_number, spending_date, amount }) => ({
            document_number,
            spending_date: formatIsoDate(spending_date),
            amount,
        }));
        dispatch(
            setRequestFormData({
                ...requestFormData,
                business_advance_clearance_request: {
                    ...requestFormData.business_advance_clearance_request,
                    spendings: spendingsForRedux,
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
                document_number: '',
                spending_date: '',
                amount: '',
            },
        ]);
    };

    const handleFieldChange = (id: string, field: keyof Omit<SpendingRow, 'id'>, value: string) => {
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
                    <TooltipContent>Thêm</TooltipContent>
                </Tooltip>
            </div>

            <div className="max-h-64 overflow-y-auto rounded-md border bg-card">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/50 hover:bg-muted/50">
                            <TableHead className="min-w-[160px] border-r font-semibold">Số chứng từ</TableHead>
                            <TableHead className="w-[160px] border-r font-semibold">Ngày chi</TableHead>
                            <TableHead className="min-w-[160px] border-r font-semibold">Số tiền chi (vnđ)</TableHead>
                            <TableHead className="w-[90px] text-center font-semibold">Hành động</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={4} className="h-20 text-center text-sm text-muted-foreground">
                                    Chưa có dữ liệu. Nhấn &quot;Thêm&quot; để thêm dòng mới.
                                </TableCell>
                            </TableRow>
                        ) : (
                            rows.map((row) => (
                                <TableRow key={row.id}>
                                    <TableCell className="border-r p-1.5">
                                        <Input
                                            type="text"
                                            value={row.document_number}
                                            onChange={(e) => handleFieldChange(row.id, 'document_number', e.target.value)}
                                            placeholder="Số chứng từ"
                                            aria-label="Số chứng từ"
                                            className="h-8 text-sm"
                                        />
                                    </TableCell>
                                    <TableCell className="border-r p-1.5">
                                        <Input
                                            type="date"
                                            value={row.spending_date}
                                            onChange={(e) => handleFieldChange(row.id, 'spending_date', e.target.value)}
                                            aria-label="Ngày chi"
                                            className="h-8 text-sm"
                                        />
                                    </TableCell>
                                    <TableCell className="border-r p-1.5">
                                        <Input
                                            type="number"
                                            value={row.amount}
                                            onChange={(e) => handleFieldChange(row.id, 'amount', e.target.value)}
                                            placeholder="0"
                                            aria-label="Số tiền chi (vnđ)"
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
