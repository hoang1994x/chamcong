import { Stack, Typography, TextField, MenuItem, Box } from '@mui/material';
import { useSelector, useDispatch } from 'react-redux';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';
import DateTimeInput from '../../SharedComponent/DateTimeInput';

const labelSx = { minWidth: 140, fontSize: '1.4rem' };

/**
 * DynamicFormRenderer - Render form động từ cấu hình form_schema trong Database
 */
function DynamicFormRenderer({ schema: propSchema }: { schema?: any; formData?: any; onChange?: any; errors?: any }) {
    const dispatch = useDispatch();
    const requestFormData = useSelector((state: any) => state.requestFormData?.value || {});
    const errors = useSelector((state: any) => state.requestFormData?.errors || {});
    const departments = useSelector((state: any) => state.department?.departments || []);

    // Tìm schema từ departments nếu không được truyền trực tiếp
    let schema = propSchema;
    if (!schema && requestFormData?.requestType_id) {
        for (const dept of departments || []) {
            const foundType = dept.requestTypes?.find(
                (rt: any) => Number(rt.requestTypeId || rt.id) === Number(requestFormData.requestType_id),
            );
            if (foundType?.form_schema) {
                schema =
                    typeof foundType.form_schema === 'string'
                        ? JSON.parse(foundType.form_schema)
                        : foundType.form_schema;
                break;
            }
        }
    }

    const currentFormData = requestFormData?.form_data || {};

    const handleChange = (name: string, value: any) => {
        dispatch(clearErrors());
        const updatedFormData = {
            ...currentFormData,
            [name]: value,
        };

        dispatch(
            setRequestFormData({
                ...requestFormData,
                form_data: updatedFormData,
                // Đồng thời trải phẳng vào root để backend fallback đọc được cả 2 dạng
                [name]: value,
            }),
        );
    };

    const fields = Array.isArray(schema?.fields) ? schema.fields : [];

    if (fields.length === 0) {
        return (
            <Stack spacing={2} sx={{ py: 1 }}>
                <Box
                    sx={{
                        p: 2,
                        borderRadius: 1,
                        backgroundColor: '#f5f5f5',
                        border: '1px dashed #bdbdbd',
                        textAlign: 'center',
                    }}
                >
                    <Typography sx={{ fontSize: '1.3rem', color: 'text.secondary' }}>
                        Đề xuất này chưa cấu hình các trường nhập động trong CSDL.
                        Vui lòng nhập mô tả chi tiết ở ô nội dung bên dưới.
                    </Typography>
                </Box>
                <Stack direction="row" alignItems="flex-start" spacing={2}>
                    <Typography sx={{ ...labelSx, mt: 1 }}>Nội dung chi tiết: (*)</Typography>
                    <TextField
                        fullWidth
                        multiline
                        minRows={4}
                        placeholder="Nhập nội dung yêu cầu cụ thể..."
                        value={currentFormData.content || ''}
                        onChange={(e) => handleChange('content', e.target.value)}
                        inputProps={{ style: { fontSize: '1.4rem' } }}
                        error={!!errors?.content}
                        helperText={errors?.content || ''}
                    />
                </Stack>
            </Stack>
        );
    }

    return (
        <Stack spacing={2} sx={{ py: 1 }}>
            {fields.map((field) => {
                const fieldName = field.name || field.key;
                const fieldLabel = field.label || fieldName;
                const fieldType = field.type || 'text';
                const isRequired = !!field.required;
                const fieldValue = currentFormData[fieldName] ?? '';
                const fieldError = errors?.[fieldName] || '';

                if (fieldType === 'select') {
                    return (
                        <Stack key={fieldName} direction="row" alignItems="center" spacing={2}>
                            <Typography sx={labelSx}>
                                {fieldLabel} {isRequired ? '(*)' : ''}:
                            </Typography>
                            <TextField
                                select
                                fullWidth
                                value={fieldValue}
                                onChange={(e) => handleChange(fieldName, e.target.value)}
                                size="medium"
                                inputProps={{ style: { fontSize: '1.4rem' } }}
                                error={!!fieldError}
                                helperText={fieldError}
                            >
                                {(field.options || []).map((opt) => {
                                    const optVal = typeof opt === 'object' ? opt.value : opt;
                                    const optLabel = typeof opt === 'object' ? opt.label : opt;
                                    return (
                                        <MenuItem key={optVal} value={optVal} sx={{ fontSize: '1.4rem' }}>
                                            {optLabel}
                                        </MenuItem>
                                    );
                                })}
                            </TextField>
                        </Stack>
                    );
                }

                if (fieldType === 'textarea') {
                    return (
                        <Stack key={fieldName} direction="row" alignItems="flex-start" spacing={2}>
                            <Typography sx={{ ...labelSx, mt: 1 }}>
                                {fieldLabel} {isRequired ? '(*)' : ''}:
                            </Typography>
                            <TextField
                                fullWidth
                                multiline
                                minRows={3}
                                placeholder={field.placeholder || ''}
                                value={fieldValue}
                                onChange={(e) => handleChange(fieldName, e.target.value)}
                                inputProps={{ style: { fontSize: '1.4rem' } }}
                                error={!!fieldError}
                                helperText={fieldError}
                            />
                        </Stack>
                    );
                }

                if (fieldType === 'datetime' || fieldType === 'datetime-local') {
                    return (
                        <Stack key={fieldName} direction="row" alignItems="center" spacing={2}>
                            <Typography sx={labelSx}>
                                {fieldLabel} {isRequired ? '(*)' : ''}:
                            </Typography>
                            <DateTimeInput
                                name={fieldName}
                                value={fieldValue}
                                onChange={(e) => handleChange(fieldName, e.target.value)}
                                error={!!fieldError}
                                helperText={fieldError}
                            />
                        </Stack>
                    );
                }

                return (
                    <Stack key={fieldName} direction="row" alignItems="center" spacing={2}>
                        <Typography sx={labelSx}>
                            {fieldLabel} {isRequired ? '(*)' : ''}:
                        </Typography>
                        <TextField
                            fullWidth
                            type={fieldType === 'number' ? 'number' : fieldType === 'date' ? 'date' : 'text'}
                            placeholder={field.placeholder || ''}
                            value={fieldValue}
                            onChange={(e) => handleChange(fieldName, e.target.value)}
                            size="medium"
                            InputLabelProps={fieldType === 'date' ? { shrink: true } : undefined}
                            inputProps={{ style: { fontSize: '1.4rem' } }}
                            error={!!fieldError}
                            helperText={fieldError}
                        />
                    </Stack>
                );
            })}
        </Stack>
    );
}

export default DynamicFormRenderer;
