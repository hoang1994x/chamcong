import { useEffect, useLayoutEffect, useMemo, useId } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import SearchableSelect from '@/component/SharedComponent/SearchableSelect';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';
import { numberToVietnameseWords, formatNumberWithCommas, parseFormattedNumber } from '../../../utils/numberToWords';
import { removeAccentsAndUppercase, formatBankAccountNumber, parseBankAccountNumber } from '../../../utils/bankAccount';
import { banklist } from '../../../services/bankService';
import { useFormFieldConfig } from '../../../hooks/useFormFieldConfig';
import { buildMergedBankOptions } from '../../../hooks/usePaymentFormState';

function BusinessAdvanceMoneyRequestForm() {
    const dispatch = useDispatch();
    const fieldId = useId();
    const { getFieldOptions } = useFormFieldConfig();
    const requestFormData = useSelector((state) => state.requestFormData.value);
    const errors = useSelector((state) => state.requestFormData.errors);
    const userInfo = useSelector((state) => state.user.userInfo);

    // Initialize default values when component mounts
    useEffect(() => {
        if (userInfo) {
            const currentAdvanceRequest = requestFormData?.business_advance_money_request || {};
            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    business_advance_money_request: {
                        ...currentAdvanceRequest,
                        address: userInfo.department || '',
                        beneficiary_name: removeAccentsAndUppercase(userInfo.name || ''),
                    },
                }),
            );
        }
    }, []);

    // Sử dụng useLayoutEffect để chạy ĐỒNG BỘ sau khi DOM được update
    useLayoutEffect(() => {
        if (
            userInfo &&
            (!requestFormData?.business_advance_money_request?.address ||
                !requestFormData?.business_advance_money_request?.beneficiary_name)
        ) {
            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    business_advance_money_request: {
                        ...requestFormData?.business_advance_money_request,
                        address: requestFormData?.business_advance_money_request?.address || userInfo.department || '',
                        beneficiary_name:
                            requestFormData?.business_advance_money_request?.beneficiary_name ||
                            removeAccentsAndUppercase(userInfo.name || ''),
                    },
                }),
            );
        }
    }, [userInfo, requestFormData, dispatch]);

    const handleChange = (e) => {
        dispatch(clearErrors());
        const { name, value } = e.target;

        // Special handling for beneficiary_name - remove accents and uppercase
        let processedValue = value;
        if (name === 'beneficiary_name') {
            processedValue = removeAccentsAndUppercase(value);
        }

        if (name === 'amountText') {
            // Format the input value with commas
            const formattedValue = formatNumberWithCommas(value);
            // Convert to number for storage
            const numericValue = parseFormattedNumber(formattedValue);

            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    business_advance_money_request: {
                        ...requestFormData.business_advance_money_request,
                        amountText: formattedValue,
                        amount: numericValue,
                    },
                }),
            );
            return; // Return early to avoid the general dispatch below
        }

        if (name === 'bank_account_number') {
            // Format bank account number with spaces every 4 digits
            const formattedValue = formatBankAccountNumber(value);
            // Store clean number for backend
            const cleanValue = parseBankAccountNumber(formattedValue);

            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    business_advance_money_request: {
                        ...requestFormData.business_advance_money_request,
                        bank_account_number: formattedValue,
                        bank_account_clean: cleanValue,
                    },
                }),
            );
            return;
        }

        dispatch(
            setRequestFormData({
                ...requestFormData,
                business_advance_money_request: {
                    ...requestFormData.business_advance_money_request,
                    [name]: processedValue,
                },
            }),
        );
    };

    const handleBankChange = (bankName: string) => {
        dispatch(clearErrors());
        dispatch(
            setRequestFormData({
                ...requestFormData,
                business_advance_money_request: {
                    ...requestFormData.business_advance_money_request,
                    bank_name: bankName || '',
                },
            }),
        );
    };

    // Get amount in words for helper text
    const amountInWords = () => {
        const amount = requestFormData?.business_advance_money_request?.amount;
        if (!amount || amount === 0) return '';
        return numberToVietnameseWords(amount);
    };

    // Chuẩn bị danh sách ngân hàng (kết hợp 60+ ngân hàng chuẩn VietQR + ngân hàng thêm mới trong Cài đặt)
    const extraBanks = getFieldOptions('bank_name', []);
    const bankOptions = buildMergedBankOptions(banklist, extraBanks);
    const currentBankName = requestFormData?.business_advance_money_request?.bank_name || '';
    const bankSelectOptions = useMemo(() => {
        const mapped = bankOptions.map((b: any) => ({
            value: b.label,
            label: b.label,
        }));
        if (currentBankName && !mapped.some((o) => o.value === currentBankName)) {
            return [{ value: currentBankName, label: currentBankName }, ...mapped];
        }
        return mapped;
    }, [bankOptions, currentBankName]);

    // Thêm options cho lý do tạm ứng (đọc động từ Cài đặt form_schema)
    const reasonOptions = getFieldOptions('reason', ['Tạm ứng tiền mua vật tư', 'Tạm ứng lương']);

    const rowClassName = 'grid min-w-0 items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]';
    const labelClassName = 'text-sm sm:min-h-9';
    const amountWords = amountInWords();

    return (
        <div className="grid min-w-0 gap-4">
            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={`${fieldId}-reason`}>
                    Lý do tạm ứng: (*)
                </Label>
                <div className="grid min-w-0 gap-1.5">
                    <Select
                        value={requestFormData?.business_advance_money_request?.reason || ''}
                        onValueChange={(val) => handleChange({ target: { name: 'reason', value: val } })}
                    >
                        <SelectTrigger
                            id={`${fieldId}-reason`}
                            className="w-full"
                            aria-invalid={!!errors?.reason}
                        >
                            <SelectValue placeholder="Chọn lý do tạm ứng" />
                        </SelectTrigger>
                        <SelectContent>
                            {reasonOptions.filter(Boolean).map((reason) => (
                                <SelectItem key={reason} value={reason}>
                                    {reason}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {errors?.reason && <p className="text-xs text-destructive">{errors.reason}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={`${fieldId}-address`}>
                    Bộ phận/Địa chỉ (*)
                </Label>
                <div className="grid min-w-0 gap-1.5">
                    <Input
                        id={`${fieldId}-address`}
                        name="address"
                        value={requestFormData?.business_advance_money_request?.address || ''}
                        onChange={handleChange}
                        aria-invalid={!!errors?.address}
                    />
                    {errors?.address && <p className="text-xs text-destructive">{errors.address}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={`${fieldId}-amountText`}>
                    Sô tiền tạm ứng (*)
                </Label>
                <div className="grid min-w-0 gap-1.5">
                    <div className="relative">
                        <Input
                            id={`${fieldId}-amountText`}
                            name="amountText"
                            value={requestFormData?.business_advance_money_request?.amountText || ''}
                            onChange={handleChange}
                            aria-invalid={!!errors?.amountText}
                            className="pr-11"
                        />
                        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
                            vnđ
                        </span>
                    </div>
                    {errors?.amountText ? (
                        <p className="text-xs text-destructive">{errors.amountText}</p>
                    ) : amountWords ? (
                        <p className="text-xs text-muted-foreground">{amountWords}</p>
                    ) : null}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={`${fieldId}-due_date`}>
                    Thời hạn thanh toán
                </Label>
                <div className="grid min-w-0 gap-1.5">
                    <Input
                        id={`${fieldId}-due_date`}
                        name="due_date"
                        type="date"
                        min={new Date().toISOString().split('T')[0]}
                        value={requestFormData?.business_advance_money_request?.due_date || ''}
                        onChange={handleChange}
                        aria-invalid={!!errors?.due_date}
                    />
                    {errors?.due_date && <p className="text-xs text-destructive">{errors.due_date}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={`${fieldId}-bank_name`}>
                    Ngân hàng
                </Label>
                <div className="grid min-w-0 gap-1.5">
                    <SearchableSelect
                        id={`${fieldId}-bank_name`}
                        options={bankSelectOptions}
                        value={currentBankName}
                        onChange={(val) => handleBankChange(val)}
                        placeholder="Chọn ngân hàng..."
                        searchPlaceholder="Tìm kiếm ngân hàng..."
                        emptyText="Không tìm thấy ngân hàng."
                        error={!!errors?.bank_name}
                        clearable
                    />
                    {errors?.bank_name && <p className="text-xs text-destructive">{errors.bank_name}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={`${fieldId}-bank_account_number`}>
                    Số tài khoản
                </Label>
                <div className="grid min-w-0 gap-1.5">
                    <Input
                        id={`${fieldId}-bank_account_number`}
                        name="bank_account_number"
                        value={requestFormData?.business_advance_money_request?.bank_account_number || ''}
                        onChange={handleChange}
                        maxLength={20}
                        aria-invalid={!!errors?.bank_account_number}
                    />
                    {errors?.bank_account_number && (
                        <p className="text-xs text-destructive">{errors.bank_account_number}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={`${fieldId}-beneficiary_name`}>
                    Chủ tài khoản
                </Label>
                <div className="grid min-w-0 gap-1.5">
                    <Input
                        id={`${fieldId}-beneficiary_name`}
                        name="beneficiary_name"
                        value={requestFormData?.business_advance_money_request?.beneficiary_name || ''}
                        onChange={handleChange}
                        disabled={true}
                        maxLength={100}
                        aria-invalid={!!errors?.beneficiary_name}
                    />
                    {errors?.beneficiary_name && <p className="text-xs text-destructive">{errors.beneficiary_name}</p>}
                </div>
            </div>
        </div>
    );
}

export default BusinessAdvanceMoneyRequestForm;
