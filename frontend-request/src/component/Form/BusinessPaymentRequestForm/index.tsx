import { Stack, Typography, TextField, Autocomplete, InputAdornment, Select, MenuItem } from '@mui/material';
import FileUpload from '../FileUpload';
import { banklist } from '../../../services/bankService';
import { usePaymentFormState, filterBankOptions, buildMergedBankOptions } from '../../../hooks/usePaymentFormState';
import { useFormFieldConfig } from '../../../hooks/useFormFieldConfig';

function BusinessPaymentRequestForm() {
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

    return (
        <Stack spacing={3}>
            <Stack direction="row" alignItems="center" spacing={2}>
                <Typography sx={{ minWidth: 120, fontSize: '1.4rem' }}>Loại thanh toán (*):</Typography>
                <Select
                    fullWidth
                    name="payment_type"
                    value={currentPaymentType}
                    onChange={handleChange}
                    size="medium"
                    sx={{ fontSize: '1.4rem' }}
                    error={!!errors?.payment_type}
                >
                    {paymentTypeOptions.map((opt) => (
                        <MenuItem key={opt} value={opt} sx={{ fontSize: '1.4rem' }}>
                            {opt}
                        </MenuItem>
                    ))}
                </Select>
            </Stack>

            <Stack direction="row" alignItems="center" spacing={2}>
                <Typography sx={{ minWidth: 120, fontSize: '1.4rem' }}>Nội dung thanh toán: (*)</Typography>
                <TextField
                    fullWidth
                    name="payment_content"
                    value={requestFormData?.business_payment_request?.payment_content || ''}
                    onChange={handleChange}
                    multiline
                    size="medium"
                    inputProps={{ style: { fontSize: '1.4rem' } }}
                    error={!!errors?.payment_content}
                    helperText={errors?.payment_content || ''}
                />
            </Stack>

            <Stack direction="row" alignItems="center" spacing={2}>
                <Typography sx={{ minWidth: 120, fontSize: '1.4rem' }}>Cho đối tượng (*)</Typography>
                <TextField
                    fullWidth
                    name="pay_to"
                    value={requestFormData?.business_payment_request?.pay_to || ''}
                    onChange={handleChange}
                    size="medium"
                    inputProps={{ style: { fontSize: '1.4rem' } }}
                    error={!!errors?.pay_to}
                    helperText={errors?.pay_to || ''}
                />
            </Stack>

            <Stack direction="row" alignItems="center" spacing={2}>
                <Typography sx={{ minWidth: 120, fontSize: '1.4rem' }}>Số tiền (*)</Typography>
                <TextField
                    fullWidth
                    name="amountText"
                    value={requestFormData?.business_payment_request?.amountText || ''}
                    onChange={handleChange}
                    size="medium"
                    inputProps={{
                        style: { fontSize: '1.4rem' },
                    }}
                    error={!!errors?.amountText}
                    helperText={errors?.amountText || ''}
                    InputProps={{
                        endAdornment: (
                            <InputAdornment position="end">
                                <Select
                                    name="currency"
                                    value={requestFormData?.business_payment_request?.currency || 'VND'}
                                    onChange={handleChange}
                                    size="small"
                                    variant="standard"
                                    sx={{
                                        minWidth: 80,
                                        fontSize: '1.4rem',
                                        '&:before': { display: 'none' },
                                        '&:after': { display: 'none' },
                                        '& .MuiSelect-select': {
                                            paddingRight: '24px !important',
                                        },
                                    }}
                                    disableUnderline
                                >
                                    {currencyOptions.map((code) => (
                                        <MenuItem key={code} value={code} sx={{ fontSize: '1.4rem' }}>
                                            {code}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </InputAdornment>
                        ),
                    }}
                />
            </Stack>

            <Stack direction="row" alignItems="center" spacing={2}>
                <Typography sx={{ minWidth: 120, fontSize: '1.4rem' }}>Thời hạn thanh toán</Typography>
                <TextField
                    fullWidth
                    name="due_date"
                    value={requestFormData?.business_payment_request?.due_date || ''}
                    onChange={handleChange}
                    size="medium"
                    type="date"
                    inputProps={{ style: { fontSize: '1.4rem' }, min: new Date().toISOString().split('T')[0] }}
                    error={!!errors?.due_date}
                    helperText={errors?.due_date || ''}
                    InputLabelProps={{
                        shrink: true,
                    }}
                />
            </Stack>

            {/* Chỉ hiển thị thông tin ngân hàng khi currency là VND */}
            {(requestFormData?.business_payment_request?.currency || 'VND') === 'VND' && (
                <>
                    <Stack direction="row" alignItems="center" spacing={2}>
                        <Typography sx={{ minWidth: 120, fontSize: '1.4rem' }}>Ngân hàng</Typography>
                        <Autocomplete
                            freeSolo
                            fullWidth
                            options={bankOptions}
                            getOptionLabel={(option: any) =>
                                typeof option === 'string' ? option : option?.label || ''
                            }
                            filterOptions={filterBankOptions}
                            value={
                                bankOptions.find(
                                    (b) => b.label === requestFormData?.business_payment_request?.bank_name,
                                ) ||
                                requestFormData?.business_payment_request?.bank_name ||
                                null
                            }
                            onInputChange={(_, newInputValue, reason) => {
                                if (reason === 'input' || reason === 'clear') {
                                    handleBankChange(newInputValue || '');
                                }
                            }}
                            onChange={(_, newValue: any) => {
                                handleBankChange(
                                    typeof newValue === 'string'
                                        ? newValue
                                        : newValue
                                        ? newValue.label
                                        : '',
                                );
                            }}
                            renderOption={(props, option: any) => (
                                <li {...props} key={option.value || option.label}>
                                    <Typography sx={{ fontSize: 14 }}>{option.label || option}</Typography>
                                </li>
                            )}
                            renderInput={(params) => (
                                <TextField
                                    {...params}
                                    name="bank_name"
                                    size="medium"
                                    multiline
                                    inputProps={{
                                        ...params.inputProps,
                                        style: { fontSize: '1.4rem' },
                                    }}
                                    error={!!errors?.bank_name}
                                    helperText={errors?.bank_name || ''}
                                />
                            )}
                        />
                    </Stack>

                    <Stack direction="row" alignItems="center" spacing={2}>
                        <Typography sx={{ minWidth: 120, fontSize: '1.4rem' }}>Số tài khoản</Typography>
                        <TextField
                            fullWidth
                            name="bank_account_number"
                            value={requestFormData?.business_payment_request?.bank_account_number || ''}
                            onChange={handleChange}
                            size="medium"
                            type="text"
                            inputProps={{
                                style: { fontSize: '1.4rem' },
                                maxLength: 20,
                            }}
                            error={!!errors?.bank_account_number}
                            helperText={errors?.bank_account_number || ''}
                        />
                    </Stack>

                    <Stack direction="row" alignItems="center" spacing={2}>
                        <Typography sx={{ minWidth: 120, fontSize: '1.4rem' }}>Chủ tài khoản</Typography>
                        <TextField
                            fullWidth
                            name="beneficiary_name"
                            value={requestFormData?.business_payment_request?.beneficiary_name || ''}
                            onChange={handleChange}
                            size="medium"
                            inputProps={{
                                style: { fontSize: '1.4rem' },
                            }}
                            error={!!errors?.beneficiary_name}
                            helperText={errors?.beneficiary_name || ''}
                        />
                    </Stack>
                </>
            )}

            {/* File Upload Components */}
            {currentPaymentType && isInvoiceType && (
                <FileUpload fieldName="invoices" label="Hóa đơn" multiple={true} maxSize={100} />
            )}
            {currentPaymentType && !isInvoiceType && (
                <FileUpload fieldName="receipts" label="Bảng kê vật tư / Chứng từ" multiple={true} maxSize={100} />
            )}
        </Stack>
    );
}

export default BusinessPaymentRequestForm;
