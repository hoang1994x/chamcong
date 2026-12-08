import { useDispatch, useSelector } from 'react-redux';
import { setRequestFormData, clearErrors } from '../redux/slice/requestFormDataSlice';
import { formatCurrencyAmountInput, parseCurrencyAmountInput } from '../utils/numberToWords';
import { removeAccentsAndUppercase, formatBankAccountNumber, parseBankAccountNumber } from '../utils/bankAccount';
import { SUPPORTED_CURRENCIES, CurrencyOption } from '../constants/currencies';

export type PaymentSubFormKey =
    | 'payment_request'
    | 'business_payment_request'
    | 'union_payment_request';

export const filterBankOptions = (options: any[], { inputValue }: any) => {
    const normalizedInput = removeAccentsAndUppercase(inputValue || '').toLowerCase();
    if (!normalizedInput) return options;
    return options.filter((option: any) => {
        if (typeof option === 'string') {
            return removeAccentsAndUppercase(option).toLowerCase().includes(normalizedInput);
        }
        const name = removeAccentsAndUppercase(option?.name || option?.label || '').toLowerCase();
        const shortName = removeAccentsAndUppercase(option?.shortName || option?.value || '').toLowerCase();
        return name.includes(normalizedInput) || shortName.includes(normalizedInput);
    });
};

export const buildMergedBankOptions = (banklistObj: Record<string, any>, extraBanks: string[] = []) => {
    const baseOptions = Object.values(banklistObj || {}).map((bank: any) => ({
        label: `${bank.name} - ${bank.shortName}`,
        value: bank.shortName,
        name: bank.name,
        shortName: bank.shortName,
        ...bank,
    }));

    const existingLabels = new Set(baseOptions.map((b) => b.label.toLowerCase()));
    const customOptions = (Array.isArray(extraBanks) ? extraBanks : [])
        .map((item) => String(item || '').trim())
        .filter((item) => item && !existingLabels.has(item.toLowerCase()))
        .map((item) => ({
            label: item,
            value: item,
            name: item,
            shortName: item,
        }));

    return [...customOptions, ...baseOptions];
};

export function usePaymentFormState(subFormKey: PaymentSubFormKey) {
    const dispatch: any = useDispatch();
    const requestFormData: any = useSelector((state: any) => state.requestFormData.value);
    const errors: any = useSelector((state: any) => state.requestFormData.errors);
    const user: any = useSelector((state: any) => state.user.userInfo);

    const subForm = requestFormData?.[subFormKey] || {};
    const currencies: CurrencyOption[] = SUPPORTED_CURRENCIES;

    const handleBankChange = (bankLabel: string) => {
        dispatch(clearErrors());
        dispatch(
            setRequestFormData({
                ...requestFormData,
                [subFormKey]: {
                    ...subForm,
                    bank_name: bankLabel,
                },
            }),
        );
    };

    const handleChange = (e: any) => {
        dispatch(clearErrors());
        const { name, value } = e.target;

        // Xóa dấu tiếng Việt và viết hoa nếu là tên người thụ hưởng
        let processedValue = value;
        if (name === 'beneficiary_name') {
            processedValue = removeAccentsAndUppercase(value);
        }

        const previousCurrency = subForm?.currency || 'VND';

        const updatedSubForm = {
            ...subForm,
            [name]: processedValue,
        };

        // Format số tiền & parse giá trị số
        if (name === 'amountText') {
            const currency = updatedSubForm.currency || 'VND';
            const formattedValue = formatCurrencyAmountInput(value, currency);
            const numericValue = parseCurrencyAmountInput(formattedValue, currency);
            updatedSubForm.amountText = formattedValue;
            updatedSubForm.amount = numericValue;
        }

        // Đổi loại tiền tệ -> cập nhật lại format số tiền
        if (name === 'currency' && updatedSubForm.amountText) {
            const numericValue =
                updatedSubForm.amount ??
                parseCurrencyAmountInput(updatedSubForm.amountText, previousCurrency);
            const formattedValue = formatCurrencyAmountInput(numericValue, value);
            updatedSubForm.amountText = formattedValue;
            updatedSubForm.amount = parseCurrencyAmountInput(formattedValue, value);
        }

        // Format số tài khoản ngân hàng nếu có
        if (name === 'bank_account_number') {
            const formattedValue = formatBankAccountNumber(value);
            const cleanValue = parseBankAccountNumber(formattedValue);
            updatedSubForm.bank_account_number = formattedValue;
            updatedSubForm.bank_account_clean = cleanValue;
        }

        // Tự động đồng bộ requestName theo tiêu chuẩn hệ thống
        const requestName = `${user?.name || ''}  ${user?.department || ''}  ${updatedSubForm.payment_content || ''} (${updatedSubForm.amountText || ''} ${updatedSubForm.currency || 'VNĐ'} )`;

        dispatch(
            setRequestFormData({
                ...requestFormData,
                requestName,
                [subFormKey]: updatedSubForm,
            }),
        );
    };

    return {
        dispatch,
        requestFormData,
        subForm,
        errors,
        user,
        currencies,
        handleChange,
        handleBankChange,
    };
}
