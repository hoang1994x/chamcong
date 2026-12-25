import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Check, ChevronsUpDown, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';
import InvoiceItemForm from './InvoiceItemForm';
import { getBusinessPartners } from '../../../services/businessPartnerService';

export default function InvoiceRequestForm() {
    const dispatch = useDispatch();
    const fieldId = useId();
    const anchorRef = useRef<HTMLDivElement>(null);
    const requestFormData = useSelector((state) => state.requestFormData.value);
    const user = useSelector((state) => state.user.userInfo);
    const errors = useSelector((state) => state.requestFormData.errors);
    const [customers, setCustomers] = useState<any[]>([]);
    const [customerOpen, setCustomerOpen] = useState(false);

    useEffect(() => {
        const fetchCustomers = async () => {
            try {
                const response = await getBusinessPartners();
                setCustomers(Array.isArray(response) ? response : []);
            } catch {
                setCustomers([]);
            }
        };
        fetchCustomers();
    }, []);

    const customerName = requestFormData.invoice_request?.customer_name || '';

    const filteredCustomers = useMemo(() => {
        const query = customerName.trim().toLowerCase();
        if (!query || customers.some((c) => c.CardName === customerName)) {
            return customers;
        }
        return customers.filter((c) => (c.CardName || '').toLowerCase().includes(query));
    }, [customers, customerName]);

    // Khi chọn khách hàng, tự động điền địa chỉ
    const handleCustomerChange = (value: any) => {
        dispatch(clearErrors());
        if (typeof value === 'string') {
            // Nhập tay: chỉ điền tên, địa chỉ và mã số thuế để trống
            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    invoice_request: {
                        ...requestFormData.invoice_request,
                        customer_name: value,
                        customer_address: '',
                        customer_tax_code: '',
                    },
                }),
            );
        } else if (value && value.CardName) {
            // Chọn từ danh sách: điền đầy đủ
            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    requestName: `${user?.name || ''} đề nghị xuất hoá đơn cho ${value.CardName}`,
                    invoice_request: {
                        ...requestFormData.invoice_request,
                        customer_name: value.CardName,
                        customer_address: value.U_Diachi || '',
                        customer_tax_code: value.FederalTaxID || '',
                    },
                }),
            );
        } else {
            // Không chọn gì
            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    invoice_request: {
                        ...requestFormData.invoice_request,
                        customer_name: '',
                        customer_address: '',
                        customer_tax_code: '',
                    },
                }),
            );
        }
    };

    // Khi sửa địa chỉ hoặc mã số thuế thủ công
    const handleChange = (e) => {
        dispatch(clearErrors());
        const { name, value } = e.target;
        dispatch(
            setRequestFormData({
                ...requestFormData,
                invoice_request: {
                    ...requestFormData.invoice_request,
                    [name]: value,
                },
            }),
        );
    };

    const getTotalInvoiceAmount = () => {
        const items = requestFormData.invoice_request?.items || [];
        return items.reduce((sum, item) => {
            const quantity = parseFloat(item.quantity) || 0;
            const unitPrice = parseFloat(item.unit_price) || 0;
            const taxRate = parseFloat(item.tax_rate) || 0;
            const total = quantity * unitPrice + quantity * unitPrice * (taxRate / 100);
            return sum + total;
        }, 0);
    };

    const rowClassName = 'grid min-w-0 items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]';
    const labelClassName = 'text-sm sm:min-h-9';

    return (
        <div className="grid min-w-0 gap-3">
            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={`${fieldId}-customer_name`}>
                    Tên khách hàng(*)
                </Label>
                <div className="grid min-w-0 gap-1.5">
                    <Popover open={customerOpen} onOpenChange={setCustomerOpen}>
                        <PopoverAnchor asChild>
                            <div ref={anchorRef} className="flex min-w-0 items-center gap-1">
                                <Input
                                    id={`${fieldId}-customer_name`}
                                    name="customer_name"
                                    value={customerName}
                                    onFocus={() => setCustomerOpen(true)}
                                    onChange={(e) => {
                                        handleCustomerChange(e.target.value);
                                        setCustomerOpen(true);
                                    }}
                                    placeholder="Nhập hoặc chọn khách hàng..."
                                    aria-invalid={!!errors?.customer_name}
                                    className="min-w-0 flex-1"
                                />
                                {customerName && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="icon"
                                        aria-label="Xóa tên khách hàng"
                                        onClick={() => handleCustomerChange(null)}
                                    >
                                        <X aria-hidden="true" />
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    aria-label="Mở danh sách khách hàng"
                                    aria-expanded={customerOpen}
                                    onClick={() => setCustomerOpen((prev) => !prev)}
                                >
                                    <ChevronsUpDown className="opacity-60" aria-hidden="true" />
                                </Button>
                            </div>
                        </PopoverAnchor>
                        <PopoverContent
                            container={anchorRef.current?.closest<HTMLElement>('[role="dialog"]')}
                            onOpenAutoFocus={(e) => e.preventDefault()}
                            align="start"
                            style={anchorRef.current ? { width: anchorRef.current.offsetWidth } : undefined}
                            className="min-w-[260px] p-1"
                        >
                            <div className="max-h-60 overflow-y-auto">
                                {filteredCustomers.length === 0 ? (
                                    <p className="px-2 py-4 text-center text-sm text-muted-foreground">
                                        Không tìm thấy khách hàng. Tiếp tục nhập để dùng tên tùy chỉnh.
                                    </p>
                                ) : (
                                    filteredCustomers.map((option) => {
                                        const isSelected = option.CardName === customerName;
                                        return (
                                            <button
                                                key={option.CardCode || option.CardName}
                                                type="button"
                                                onClick={() => {
                                                    handleCustomerChange(option);
                                                    setCustomerOpen(false);
                                                }}
                                                className={cn(
                                                    'flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground',
                                                    isSelected && 'bg-accent text-accent-foreground',
                                                )}
                                            >
                                                <Check
                                                    className={cn(
                                                        'size-4 shrink-0',
                                                        isSelected ? 'opacity-100' : 'opacity-0',
                                                    )}
                                                    aria-hidden="true"
                                                />
                                                <span className="truncate">{option.CardName}</span>
                                            </button>
                                        );
                                    })
                                )}
                            </div>
                        </PopoverContent>
                    </Popover>
                    {errors?.customer_name && <p className="text-xs text-destructive">{errors.customer_name}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={`${fieldId}-customer_address`}>
                    Địa chỉ(*)
                </Label>
                <div className="grid min-w-0 gap-1.5">
                    <Input
                        id={`${fieldId}-customer_address`}
                        name="customer_address"
                        value={requestFormData.invoice_request?.customer_address || ''}
                        onChange={handleChange}
                        aria-invalid={!!errors?.customer_address}
                    />
                    {errors?.customer_address && <p className="text-xs text-destructive">{errors.customer_address}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={`${fieldId}-customer_tax_code`}>
                    Mã số thuế(*)
                </Label>
                <div className="grid min-w-0 gap-1.5">
                    <Input
                        id={`${fieldId}-customer_tax_code`}
                        name="customer_tax_code"
                        value={requestFormData.invoice_request?.customer_tax_code || ''}
                        onChange={handleChange}
                        aria-invalid={!!errors?.customer_tax_code}
                    />
                    {errors?.customer_tax_code && (
                        <p className="text-xs text-destructive">{errors.customer_tax_code}</p>
                    )}
                </div>
            </div>

            <InvoiceItemForm />

            <div className="grid min-w-0 items-center gap-2 sm:grid-cols-[160px_minmax(0,1fr)]">
                <span className="text-sm">Tổng giá trị hoá đơn:</span>
                <span className="text-sm font-semibold text-primary">
                    {getTotalInvoiceAmount().toLocaleString('vi-VN')} đ
                </span>
            </div>
        </div>
    );
}

