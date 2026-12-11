import { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { getSapItems } from '../../../services/sapitemService';
import { updateInvoiceItems } from '../../../services/invoiceItemService';
import { fetchRequestDetail } from '../../../redux/slice/requestDetailSlice';

interface SapItem {
    ItemCode?: string;
    ItemName?: string;
    SalesUnit?: string;
}

interface InvoiceRow {
    id: number | string;
    product_code: string;
    product_name: string;
    quantity: string | number;
    unit_price: string | number;
    unit: string;
    tax_rate: string | number;
    note: string;
    isNew: boolean;
    originalId?: number | string;
}

interface EditInvoiceProps {
    onClose: () => void;
}

const createRandomId = () => Math.floor(Math.random() * 100000);

interface SapAutocompleteInputProps {
    value: string;
    options: string[];
    onChange: (value: string) => void;
    placeholder?: string;
    ariaLabel: string;
    className?: string;
}

function SapAutocompleteInput({
    value,
    options,
    onChange,
    placeholder,
    ariaLabel,
    className,
}: SapAutocompleteInputProps) {
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const inputRef = useRef<HTMLInputElement>(null);

    const filteredOptions = useMemo(() => {
        const keyword = value.trim().toLowerCase();
        const matches = keyword
            ? options.filter((opt) => opt.toLowerCase().includes(keyword))
            : options;
        return matches.slice(0, 60);
    }, [options, value]);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            setOpen(true);
            setActiveIndex(0);
            return;
        }
        if (!open || filteredOptions.length === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((prev) => (prev <= 0 ? filteredOptions.length - 1 : prev - 1));
        } else if (e.key === 'Enter' && activeIndex >= 0 && filteredOptions[activeIndex]) {
            e.preventDefault();
            onChange(filteredOptions[activeIndex]);
            setOpen(false);
            setActiveIndex(-1);
        } else if (e.key === 'Escape') {
            setOpen(false);
            setActiveIndex(-1);
        }
    };

    return (
        <Popover open={open && filteredOptions.length > 0} onOpenChange={setOpen}>
            <PopoverAnchor asChild>
                <Input
                    ref={inputRef}
                    type="text"
                    value={value}
                    onFocus={() => {
                        setOpen(true);
                        setActiveIndex(-1);
                    }}
                    onBlur={() => {
                        setOpen(false);
                        setActiveIndex(-1);
                    }}
                    onChange={(e) => {
                        onChange(e.target.value);
                        setOpen(true);
                        setActiveIndex(-1);
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder={placeholder}
                    aria-label={ariaLabel}
                    className={cn('h-8 text-sm', className)}
                />
            </PopoverAnchor>
            <PopoverContent
                container={inputRef.current?.closest<HTMLElement>('[role="dialog"]')}
                onOpenAutoFocus={(e) => e.preventDefault()}
                onCloseAutoFocus={(e) => e.preventDefault()}
                align="start"
                className="w-[var(--radix-popover-trigger-width)] min-w-[220px] max-w-[380px] p-1"
            >
                <div className="max-h-56 overflow-y-auto">
                    {filteredOptions.map((option, idx) => (
                        <button
                            key={`${option}-${idx}`}
                            type="button"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                onChange(option);
                                setOpen(false);
                                setActiveIndex(-1);
                            }}
                            className={cn(
                                'w-full rounded-sm px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground',
                                idx === activeIndex && 'bg-accent text-accent-foreground',
                            )}
                        >
                            <span className="block truncate">{option}</span>
                        </button>
                    ))}
                </div>
            </PopoverContent>
        </Popover>
    );
}

function EditInvoice({ onClose }: EditInvoiceProps) {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const dispatch = useDispatch();

    // State cho danh sách items và SAP items
    const [rows, setRows] = useState<InvoiceRow[]>([]);
    const [sapItems, setSapItems] = useState<SapItem[]>([]);

    // Lấy danh sách SAP items
    useEffect(() => {
        const fetchData = async () => {
            try {
                const items = await getSapItems();
                setSapItems(Array.isArray(items) ? items : []);
            } catch {
                setSapItems([]);
            }
        };
        fetchData();
    }, []);

    // Khởi tạo dữ liệu từ requestDetail
    useEffect(() => {
        if (requestDetail?.invoiceRequest?.items) {
            const formattedRows = requestDetail.invoiceRequest.items.map((item: any) => ({
                id: item.id || createRandomId(),
                product_code: item.product_code || '',
                product_name: item.product_name || '',
                quantity: item.quantity || 1,
                unit_price: item.unit_price || 0,
                unit: item.unit || '',
                tax_rate: item.tax_rate || 0,
                note: item.notes || item.note || '',
                isNew: false,
                originalId: item.id, // Lưu ID gốc để update
            }));
            setRows(formattedRows);
        }
    }, [requestDetail]);

    const productCodeOptions = useMemo(
        () => Array.from(new Set(sapItems.map((i) => i.ItemCode).filter((v): v is string => Boolean(v)))),
        [sapItems],
    );
    const productNameOptions = useMemo(
        () => Array.from(new Set(sapItems.map((i) => i.ItemName).filter((v): v is string => Boolean(v)))),
        [sapItems],
    );
    const unitOptions = useMemo(
        () => Array.from(new Set(sapItems.map((i) => i.SalesUnit).filter((v): v is string => Boolean(v)))),
        [sapItems],
    );

    const handleAddRow = () => {
        setRows((oldRows) => [
            ...oldRows,
            {
                id: createRandomId(),
                product_code: '',
                product_name: '',
                quantity: '',
                unit_price: '',
                unit: '',
                tax_rate: '',
                note: '',
                isNew: true,
            },
        ]);
    };

    const handleDeleteRow = (id: number | string) => {
        setRows((prevRows) => prevRows.filter((row) => row.id !== id));
    };

    const handleFieldChange = (id: number | string, field: keyof InvoiceRow, value: string) => {
        let matchedItem: SapItem | undefined;
        if (field === 'product_code') matchedItem = sapItems.find((i) => i.ItemCode === value);
        if (field === 'product_name') matchedItem = sapItems.find((i) => i.ItemName === value);

        setRows((prevRows) =>
            prevRows.map((row) => {
                if (row.id !== id) return row;
                if (matchedItem) {
                    // Tự động fill thông tin khi chọn mã hàng hoặc tên hàng
                    return {
                        ...row,
                        product_code: matchedItem.ItemCode || '',
                        product_name: matchedItem.ItemName || '',
                        unit: matchedItem.SalesUnit || '',
                    };
                }
                return { ...row, [field]: value };
            }),
        );
    };

    const getRowTotalFormatted = (row: InvoiceRow) => {
        const quantity = parseFloat(String(row.quantity)) || 0;
        const unitPrice = parseFloat(String(row.unit_price)) || 0;
        const taxRate = parseFloat(String(row.tax_rate)) || 0;
        const total = quantity * unitPrice * (1 + taxRate / 100);
        if (!total || Number.isNaN(total)) return '';
        return new Intl.NumberFormat('vi-VN').format(total);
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
                unit_price: row.unit_price,
                unit: row.unit,
                tax_rate: row.tax_rate,
                notes: row.note,
                isNew: row.isNew, // Để backend biết đây là item mới hay cập nhật
            }));

            await updateInvoiceItems({
                invoice_request_id: requestDetail.invoiceRequest.id,
                invoiceItems: updateData,
            });
            (dispatch as any)(fetchRequestDetail(requestDetail.id));
            onClose();
        } catch (error) {
            console.error('Error saving:', error);
            toast.error('Có lỗi xảy ra khi cập nhật!');
        }
    };

    return (
        <div className="w-full space-y-4">
            <h2 className="text-center text-xl font-bold text-primary">
                CHỈNH SỬA DANH SÁCH HÓA ĐƠN
            </h2>

            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button type="button" variant="outline" size="sm" onClick={handleAddRow}>
                                <Plus className="size-4" aria-hidden="true" />
                                Thêm dòng
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>Thêm dòng mới</TooltipContent>
                    </Tooltip>
                </div>

                <div className="max-h-[500px] overflow-auto rounded-md border bg-card">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-muted/50 hover:bg-muted/50">
                                <TableHead className="min-w-[130px] border-r font-semibold">Mã hàng</TableHead>
                                <TableHead className="min-w-[260px] border-r font-semibold">Tên hàng</TableHead>
                                <TableHead className="min-w-[100px] border-r font-semibold">ĐVT</TableHead>
                                <TableHead className="min-w-[105px] border-r font-semibold">Số lượng</TableHead>
                                <TableHead className="min-w-[150px] border-r font-semibold">
                                    Đơn giá (Chưa VAT)
                                </TableHead>
                                <TableHead className="min-w-[120px] border-r font-semibold">Thuế suất (%)</TableHead>
                                <TableHead className="min-w-[140px] border-r text-right font-semibold">
                                    Thành tiền
                                </TableHead>
                                <TableHead className="min-w-[160px] border-r font-semibold">Ghi chú</TableHead>
                                <TableHead className="w-[84px] text-center font-semibold">Hành động</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={9} className="h-24 text-center text-sm text-muted-foreground">
                                        Chưa có dữ liệu. Nhấn &quot;Thêm dòng&quot; để thêm mới.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                rows.map((row) => (
                                    <TableRow key={row.id}>
                                        <TableCell className="border-r p-1.5">
                                            <SapAutocompleteInput
                                                value={row.product_code}
                                                options={productCodeOptions}
                                                onChange={(val) => handleFieldChange(row.id, 'product_code', val)}
                                                placeholder="Mã hàng"
                                                ariaLabel="Mã hàng"
                                            />
                                        </TableCell>
                                        <TableCell className="border-r p-1.5">
                                            <SapAutocompleteInput
                                                value={row.product_name}
                                                options={productNameOptions}
                                                onChange={(val) => handleFieldChange(row.id, 'product_name', val)}
                                                placeholder="Tên hàng"
                                                ariaLabel="Tên hàng"
                                            />
                                        </TableCell>
                                        <TableCell className="border-r p-1.5">
                                            <SapAutocompleteInput
                                                value={row.unit}
                                                options={unitOptions}
                                                onChange={(val) => handleFieldChange(row.id, 'unit', val)}
                                                placeholder="ĐVT"
                                                ariaLabel="ĐVT"
                                            />
                                        </TableCell>
                                        <TableCell className="border-r p-1.5">
                                            <Input
                                                type="number"
                                                value={row.quantity}
                                                onChange={(e) => handleFieldChange(row.id, 'quantity', e.target.value)}
                                                placeholder="0"
                                                aria-label="Số lượng"
                                                className="h-8 text-right text-sm"
                                            />
                                        </TableCell>
                                        <TableCell className="border-r p-1.5">
                                            <Input
                                                type="number"
                                                value={row.unit_price}
                                                onChange={(e) => handleFieldChange(row.id, 'unit_price', e.target.value)}
                                                placeholder="0"
                                                aria-label="Đơn giá (Chưa VAT)"
                                                className="h-8 text-right text-sm"
                                            />
                                        </TableCell>
                                        <TableCell className="border-r p-1.5">
                                            <Input
                                                type="number"
                                                value={row.tax_rate}
                                                onChange={(e) => handleFieldChange(row.id, 'tax_rate', e.target.value)}
                                                placeholder="0"
                                                aria-label="Thuế suất (%)"
                                                className="h-8 text-right text-sm"
                                            />
                                        </TableCell>
                                        <TableCell className="border-r px-2 py-1.5 text-right text-sm font-medium">
                                            {getRowTotalFormatted(row)}
                                        </TableCell>
                                        <TableCell className="border-r p-1.5">
                                            <Input
                                                type="text"
                                                value={row.note}
                                                onChange={(e) => handleFieldChange(row.id, 'note', e.target.value)}
                                                placeholder="Ghi chú"
                                                aria-label="Ghi chú"
                                                className="h-8 text-sm"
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

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <Button type="button" variant="outline" size="lg" onClick={onClose}>
                    Hủy
                </Button>
                <Button type="button" size="lg" onClick={handleSave}>
                    Lưu thay đổi
                </Button>
            </div>
        </div>
    );
}

export default EditInvoice;
