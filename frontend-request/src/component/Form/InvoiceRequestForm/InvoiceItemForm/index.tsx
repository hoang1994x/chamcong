import { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { setRequestFormData, clearErrors } from '../../../../redux/slice/requestFormDataSlice';
import { getSapItems } from '../../../../services/sapitemService';

interface SapItem {
    ItemCode?: string;
    ItemName?: string;
    SalesUnit?: string;
}

interface InvoiceItemRow {
    id: number;
    product_code: string;
    product_name: string;
    batch_number?: string;
    quantity: string | number;
    unit_price: string | number;
    unit: string;
    tax_rate: string | number;
    vat_rate?: string | number;
    note: string;
    isNew: boolean;
}

const createRandomId = () => Math.floor(Math.random() * 100000);

const initialRows: InvoiceItemRow[] = [
    {
        id: createRandomId(),
        product_code: '',
        product_name: '',
        batch_number: '',
        quantity: '',
        unit_price: '',
        unit: '',
        tax_rate: '',
        note: '',
        isNew: true,
    },
];

interface SapAutocompleteInputProps {
    value: string;
    options: string[];
    onChange: (value: string) => void;
    onPaste?: React.ClipboardEventHandler<HTMLInputElement>;
    placeholder?: string;
    ariaLabel: string;
    className?: string;
}

function SapAutocompleteInput({
    value,
    options,
    onChange,
    onPaste,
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
                    onPaste={onPaste}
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

export default function InvoiceItemForm() {
    const dispatch = useDispatch();
    const requestFormData = useSelector((state: any) => state.requestFormData.value);

    const [rows, setRows] = useState<InvoiceItemRow[]>(initialRows);
    const [items, setItems] = useState<SapItem[]>([]);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const sapItems = await getSapItems();
                setItems(Array.isArray(sapItems) ? sapItems : []);
            } catch {
                setItems([]);
            }
        };
        fetchData();
    }, []);

    useEffect(() => {
        dispatch(
            setRequestFormData({
                ...requestFormData,
                invoice_request: { ...requestFormData.invoice_request, items: rows },
            }),
        );
        dispatch(clearErrors());
    }, [rows]);

    const productCodeOptions = useMemo(
        () => Array.from(new Set(items.map((i) => i.ItemCode).filter((v): v is string => Boolean(v)))),
        [items],
    );
    const productNameOptions = useMemo(
        () => Array.from(new Set(items.map((i) => i.ItemName).filter((v): v is string => Boolean(v)))),
        [items],
    );
    const unitOptions = useMemo(
        () => Array.from(new Set(items.map((i) => i.SalesUnit).filter((v): v is string => Boolean(v)))),
        [items],
    );

    const handleAddRow = () => {
        setRows((oldRows) => [
            ...oldRows,
            {
                id: createRandomId(),
                product_code: '',
                product_name: '',
                batch_number: '',
                quantity: '',
                unit_price: '',
                unit: '',
                tax_rate: '',
                note: '',
                isNew: true,
            },
        ]);
    };

    const handleDeleteRow = (id: number) => {
        setRows((prevRows) => prevRows.filter((row) => row.id !== id));
    };

    const handleFieldChange = (id: number, field: keyof InvoiceItemRow, value: string) => {
        let matchedItem: SapItem | undefined;
        if (field === 'product_code') matchedItem = items.find((i) => i.ItemCode === value);
        if (field === 'product_name') matchedItem = items.find((i) => i.ItemName === value);

        setRows((prevRows) =>
            prevRows.map((row) => {
                if (row.id !== id) return row;
                if (matchedItem) {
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

    const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
        const pasteData = (event.clipboardData || (window as any).clipboardData)?.getData('text') || '';
        // Kiểm tra có phải bảng không (có tab hoặc nhiều dòng)
        const isTable = pasteData.includes('\t') || pasteData.includes('\n');
        if (!isTable) {
            return;
        }
        // Nếu là bảng: parse và push từng dòng vào items (rows)
        const rowsData = pasteData
            .trim()
            .split('\n')
            .map((row) => row.split('\t'));
        const newRows: InvoiceItemRow[] = rowsData.map((cols) => ({
            id: createRandomId(),
            product_code: cols[0] || '',
            product_name: cols[1] || '',
            unit: cols[2] || '',
            quantity: cols[3] || '',
            unit_price: cols[4] || '',
            tax_rate: cols[5] || '',
            note: cols[6] || '',
            isNew: false,
        }));
        setRows((prev) => [...prev, ...newRows]);
        event.preventDefault();
    };

    const getRowTotalFormatted = (row: InvoiceItemRow) => {
        const quantity = parseFloat(String(row.quantity)) || 0;
        const unitPrice = parseFloat(String(row.unit_price)) || 0;
        const taxRate = parseFloat(String(row.tax_rate || row.vat_rate || '')) || 0;
        const total = quantity * unitPrice + quantity * unitPrice * (taxRate / 100);
        if (!total || Number.isNaN(total)) return '';
        return new Intl.NumberFormat('vi-VN').format(total);
    };

    return (
        <div className="w-full space-y-2">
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

            <div className="max-h-80 overflow-auto rounded-md border bg-card">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/50 hover:bg-muted/50">
                            <TableHead className="min-w-[130px] border-r font-semibold">Mã hàng</TableHead>
                            <TableHead className="min-w-[260px] border-r font-semibold">Tên hàng</TableHead>
                            <TableHead className="min-w-[100px] border-r font-semibold">ĐVT</TableHead>
                            <TableHead className="min-w-[105px] border-r font-semibold">Số lượng</TableHead>
                            <TableHead className="min-w-[160px] border-r font-semibold">
                                Đơn giá(Chưa VAT) (đ)
                            </TableHead>
                            <TableHead className="min-w-[120px] border-r font-semibold">Thuế suất (%)</TableHead>
                            <TableHead className="min-w-[130px] border-r text-right font-semibold">
                                Thành tiền(đ)
                            </TableHead>
                            <TableHead className="min-w-[160px] border-r font-semibold">Ghi chú</TableHead>
                            <TableHead className="w-[84px] text-center font-semibold">Hành động</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={9} className="h-20 text-center text-sm text-muted-foreground">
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
                                            onPaste={handlePaste}
                                            placeholder="Mã hàng"
                                            ariaLabel="Mã hàng"
                                        />
                                    </TableCell>
                                    <TableCell className="border-r p-1.5">
                                        <SapAutocompleteInput
                                            value={row.product_name}
                                            options={productNameOptions}
                                            onChange={(val) => handleFieldChange(row.id, 'product_name', val)}
                                            onPaste={handlePaste}
                                            placeholder="Tên hàng"
                                            ariaLabel="Tên hàng"
                                        />
                                    </TableCell>
                                    <TableCell className="border-r p-1.5">
                                        <SapAutocompleteInput
                                            value={row.unit}
                                            options={unitOptions}
                                            onChange={(val) => handleFieldChange(row.id, 'unit', val)}
                                            onPaste={handlePaste}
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
                                            aria-label="Đơn giá(Chưa VAT) (đ)"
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
    );
}
