import { useMemo, useEffect, useId } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import SearchableSelect from '@/component/SharedComponent/SearchableSelect';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';
import { banklist } from '../../../services/bankService';
import { useFormFieldConfig } from '../../../hooks/useFormFieldConfig';
import { buildMergedBankOptions } from '../../../hooks/usePaymentFormState';
import BusinessAdvanceClearanceVouchersForm from '../BusinessAdvanceClearanceVouchersForm';
import BusinessAdvanceClearanceSpendingsForm from '../BusinessAdvanceClearanceSpendingsForm';
import { numberToVietnameseWords, formatNumberWithCommas, parseFormattedNumber } from '../../../utils/numberToWords';

function BusinessAdvanceClearanceForm() {
    const dispatch = useDispatch();
    const fieldId = useId();
    const { getFieldOptions } = useFormFieldConfig();
    const requestFormData = useSelector((state) => state.requestFormData.value);
    const user = useSelector((state) => state.user.userInfo);
    const errors = useSelector((state) => state.requestFormData.errors);

    // Helper text đọc số ra chữ
    const unspentAmountInWords = () => {
        const amount = requestFormData?.business_advance_clearance_request?.unspent_amount;
        if (!amount || amount === 0) return '';
        return numberToVietnameseWords(amount);
    };

    const handleChange = (e) => {
        dispatch(clearErrors());
        const { name, value } = e.target;

        if (name === 'unspent_amount') {
            // Format value with commas
            const formattedValue = formatNumberWithCommas(value);
            // Convert to number for storage
            const numericValue = parseFormattedNumber(formattedValue);

            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    business_advance_clearance_request: {
                        ...requestFormData.business_advance_clearance_request,
                        unspent_amountText: formattedValue,
                        unspent_amount: numericValue,
                    },
                }),
            );
            return;
        }

        dispatch(
            setRequestFormData({
                ...requestFormData,
                business_advance_clearance_request: {
                    ...requestFormData.business_advance_clearance_request,
                    [name]: value,
                },
            }),
        );
    };

    const handleBankChange = (bankName: string) => {
        dispatch(clearErrors());
        dispatch(
            setRequestFormData({
                ...requestFormData,
                business_advance_clearance_request: {
                    ...requestFormData.business_advance_clearance_request,
                    bank_name: bankName || '',
                },
            }),
        );
    };

    // Tính tổng số tiền ứng kỳ này
    const totalVoucherAmount = useMemo(() => {
        const vouchers = requestFormData?.business_advance_clearance_request?.vouchers || [];
        return vouchers.reduce((sum, v) => sum + (parseFloat(v.amount) || 0), 0);
    }, [requestFormData]);

    // Tính tổng số tiền đã chi
    const totalSpendingAmount = useMemo(() => {
        const spendings = requestFormData?.business_advance_clearance_request?.spendings || [];
        return spendings.reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0);
    }, [requestFormData]);

    // Số tiền còn lại = số tiền kỳ trước chưa chi hết + tổng số tiền ứng - tổng số tiền chi
    const remainAmount = useMemo(() => {
        const unspent = parseFloat(requestFormData?.business_advance_clearance_request?.unspent_amount) || 0;
        return unspent + totalVoucherAmount - totalSpendingAmount;
    }, [requestFormData, totalVoucherAmount, totalSpendingAmount]);

    // Chuẩn bị danh sách ngân hàng
    const extraBanks = getFieldOptions('bank_name', []);
    const bankOptions = buildMergedBankOptions(banklist, extraBanks);
    const currentBankName = requestFormData?.business_advance_clearance_request?.bank_name || '';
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

    // Set giá trị mặc định vào redux khi mount
    useEffect(() => {
        const advance = requestFormData?.business_advance_clearance_request || {};
        let changed = false;
        const defaultData = { ...advance };

        if (defaultData.address === undefined) {
            defaultData.address = user?.department || '';
            changed = true;
        }
        if (defaultData.unspent_amountText === undefined) {
            defaultData.unspent_amountText = '0';
            changed = true;
        }
        if (defaultData.unspent_amount === undefined) {
            defaultData.unspent_amount = 0;
            changed = true;
        }
        if (defaultData.bank_name === undefined) {
            defaultData.bank_name = '';
            changed = true;
        }
        if (defaultData.bank_account_number === undefined) {
            defaultData.bank_account_number = '';
            changed = true;
        }
        if (defaultData.beneficiary_name === undefined) {
            defaultData.beneficiary_name = '';
            changed = true;
        }

        if (changed) {
            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    business_advance_clearance_request: defaultData,
                }),
            );
        }
    }, [dispatch, requestFormData, user]);

    const rowClassName = 'grid min-w-0 items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]';
    const labelClassName = 'text-sm sm:min-h-9';
    const unspentWords = unspentAmountInWords();

    return (
        <div className="grid min-w-0 gap-4">
            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={`${fieldId}-address`}>
                    Địa chỉ/Bộ phận
                </Label>
                <div className="grid min-w-0 gap-1.5">
                    <Input
                        id={`${fieldId}-address`}
                        name="address"
                        value={
                            requestFormData?.business_advance_clearance_request?.address !== undefined
                                ? requestFormData.business_advance_clearance_request.address
                                : user?.department || ''
                        }
                        onChange={handleChange}
                        aria-invalid={!!errors?.address}
                    />
                    {errors?.address && <p className="text-xs text-destructive">{errors.address}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={`${fieldId}-unspent_amount`}>
                    Số tiền ứng kỳ trước chưa chi hết:
                </Label>
                <div className="grid min-w-0 gap-1.5">
                    <div className="relative">
                        <Input
                            id={`${fieldId}-unspent_amount`}
                            name="unspent_amount"
                            value={
                                requestFormData?.business_advance_clearance_request?.unspent_amountText !== undefined
                                    ? requestFormData.business_advance_clearance_request.unspent_amountText
                                    : '0'
                            }
                            onChange={handleChange}
                            aria-invalid={!!errors?.unspent_amount}
                            className="pr-8"
                        />
                        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
                            đ
                        </span>
                    </div>
                    {errors?.unspent_amount ? (
                        <p className="text-xs text-destructive">{errors.unspent_amount}</p>
                    ) : unspentWords ? (
                        <p className="text-xs text-muted-foreground">{unspentWords}</p>
                    ) : null}
                </div>
            </div>

            <p className="text-sm font-medium">Số tiền ứng kỳ này:</p>
            <BusinessAdvanceClearanceVouchersForm />

            <p className="text-sm font-medium">Số tiền đã chi:</p>
            <BusinessAdvanceClearanceSpendingsForm />

            <p className="text-sm font-medium text-primary">Số tiền còn lại: {remainAmount} đ</p>

            {remainAmount < 0 && (
                <>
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
                                value={requestFormData?.business_advance_clearance_request?.bank_account_number || ''}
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
                                value={requestFormData?.business_advance_clearance_request?.beneficiary_name || ''}
                                onChange={handleChange}
                                aria-invalid={!!errors?.beneficiary_name}
                            />
                            {errors?.beneficiary_name && (
                                <p className="text-xs text-destructive">{errors.beneficiary_name}</p>
                            )}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

export default BusinessAdvanceClearanceForm;
