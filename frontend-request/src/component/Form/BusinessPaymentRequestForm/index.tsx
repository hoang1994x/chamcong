import { useMemo, useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import SearchableSelect from '@/component/SharedComponent/SearchableSelect';
import FileUpload from '../FileUpload';
import { banklist } from '../../../services/bankService';
import { usePaymentFormState, buildMergedBankOptions } from '../../../hooks/usePaymentFormState';
import { useFormFieldConfig } from '../../../hooks/useFormFieldConfig';

function BusinessPaymentRequestForm() {
    const fieldId = useId();
    const { requestFormData, subForm, errors, currencies, handleChange, handleBankChange } =
        usePaymentFormState('business_payment_request');
    const { getFieldOptions } = useFormFieldConfig();

    const paymentTypeOptions = getFieldOptions('payment_type', ['Có hóa đơn', 'Không hóa đơn']);
    const currencyOptions = getFieldOptions(
        'currency',
        currencies.map((c) => c.code),
    );
    const extraBanks = getFieldOptions('bank_name', []);
    const currentPaymentType = requestFormData?.business_payment_request?.payment_type || '';
    const isInvoiceType = currentPaymentType === 'invoice' || currentPaymentType === 'Có hóa đơn';

    // Chuẩn bị danh sách ngân hàng
    const bankOptions = buildMergedBankOptions(banklist, extraBanks);
    const currentBankName = requestFormData?.business_payment_request?.bank_name || '';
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

    const rowClassName = 'grid min-w-0 items-start gap-2 sm:grid-cols-[150px_minmax(0,1fr)]';
    const labelClassName = 'text-sm sm:min-h-9';

    return (
        <div className="grid min-w-0 gap-4">
            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={`${fieldId}-payment_type`}>
                    Loại thanh toán (*):
                </Label>
                <div className="grid min-w-0 gap-1.5">
                    <Select
                        value={currentPaymentType}
                        onValueChange={(val) => handleChange({ target: { name: 'payment_type', value: val } })}
                    >
                        <SelectTrigger
                            id={`${fieldId}-payment_type`}
                            className="w-full"
                            aria-invalid={!!errors?.payment_type}
                        >
                            <SelectValue placeholder="Chọn loại thanh toán" />
                        </SelectTrigger>
                        <SelectContent>
                            {paymentTypeOptions.filter(Boolean).map((opt) => (
                                <SelectItem key={opt} value={opt}>
                                    {opt}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {errors?.payment_type && <p className="text-xs text-destructive">{errors.payment_type}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={`${fieldId}-payment_content`}>
                    Nội dung thanh toán: (*)
                </Label>
                <div className="grid min-w-0 gap-1.5">
                    <Textarea
                        id={`${fieldId}-payment_content`}
                        name="payment_content"
                        value={requestFormData?.business_payment_request?.payment_content || ''}
                        onChange={handleChange}
                        aria-invalid={!!errors?.payment_content}
                    />
                    {errors?.payment_content && <p className="text-xs text-destructive">{errors.payment_content}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={`${fieldId}-pay_to`}>
                    Cho đối tượng (*)
                </Label>
                <div className="grid min-w-0 gap-1.5">
                    <Input
                        id={`${fieldId}-pay_to`}
                        name="pay_to"
                        value={requestFormData?.business_payment_request?.pay_to || ''}
                        onChange={handleChange}
                        aria-invalid={!!errors?.pay_to}
                    />
                    {errors?.pay_to && <p className="text-xs text-destructive">{errors.pay_to}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={`${fieldId}-amountText`}>
                    Số tiền (*)
                </Label>
                <div className="grid min-w-0 gap-1.5">
                    <div className="flex w-full items-center gap-2">
                        <Input
                            id={`${fieldId}-amountText`}
                            name="amountText"
                            value={requestFormData?.business_payment_request?.amountText || ''}
                            onChange={handleChange}
                            aria-invalid={!!errors?.amountText}
                            className="flex-1"
                        />
                        <Select
                            value={requestFormData?.business_payment_request?.currency || 'VND'}
                            onValueChange={(val) => handleChange({ target: { name: 'currency', value: val } })}
                        >
                            <SelectTrigger className="w-[92px] shrink-0" aria-label="Loại tiền tệ">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {currencyOptions.filter(Boolean).map((code) => (
                                    <SelectItem key={code} value={code}>
                                        {code}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    {errors?.amountText && <p className="text-xs text-destructive">{errors.amountText}</p>}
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
                        value={requestFormData?.business_payment_request?.due_date || ''}
                        onChange={handleChange}
                        aria-invalid={!!errors?.due_date}
                    />
                    {errors?.due_date && <p className="text-xs text-destructive">{errors.due_date}</p>}
                </div>
            </div>

            {/* Chỉ hiển thị thông tin ngân hàng khi currency là VND */}
            {(subForm?.currency || 'VND') === 'VND' && (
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
                                onChange={(val) => handleBankChange(val || '')}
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
                                type="text"
                                maxLength={20}
                                value={requestFormData?.business_payment_request?.bank_account_number || ''}
                                onChange={handleChange}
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
                                value={requestFormData?.business_payment_request?.beneficiary_name || ''}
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

            {/* File Upload Components */}
            {currentPaymentType && isInvoiceType && (
                <FileUpload fieldName="invoices" label="Hóa đơn" multiple={true} maxSize={100} />
            )}
            {currentPaymentType && !isInvoiceType && (
                <FileUpload fieldName="receipts" label="Bảng kê vật tư / Chứng từ" multiple={true} maxSize={100} />
            )}
        </div>
    );
}

export default BusinessPaymentRequestForm;
