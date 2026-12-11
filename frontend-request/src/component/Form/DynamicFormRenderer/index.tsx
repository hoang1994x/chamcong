import { useId } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';
import DateTimeInput from '../../SharedComponent/DateTimeInput';

const EMPTY_OPTION_VALUE = '__empty__';

/**
 * DynamicFormRenderer - Render form động từ cấu hình form_schema trong Database
 */
function DynamicFormRenderer({
    schema: propSchema,
}: {
    schema?: any;
    formData?: any;
    onChange?: any;
    errors?: any;
}) {
    const baseId = useId();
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
        const contentId = `${baseId}-content`;
        const contentError = errors?.content || '';
        return (
            <div className="flex flex-col gap-4 py-2">
                <div className="rounded-lg border border-dashed border-border bg-muted p-4 text-center">
                    <p className="text-sm text-muted-foreground">
                        Đề xuất này chưa cấu hình các trường nhập động trong CSDL. Vui lòng nhập mô tả chi tiết ở ô nội dung bên dưới.
                    </p>
                </div>
                <div className="grid items-start gap-2 sm:grid-cols-[140px_minmax(0,1fr)]">
                    <Label htmlFor={contentId} className="text-sm sm:pt-2">
                        Nội dung chi tiết: (*)
                    </Label>
                    <div className="grid gap-1">
                        <Textarea
                            id={contentId}
                            rows={4}
                            placeholder="Nhập nội dung yêu cầu cụ thể..."
                            value={currentFormData.content || ''}
                            onChange={(e) => handleChange('content', e.target.value)}
                            aria-invalid={!!contentError}
                            aria-describedby={contentError ? `${contentId}-error` : undefined}
                            className="bg-card"
                        />
                        {contentError && (
                            <p id={`${contentId}-error`} className="text-xs text-destructive">
                                {contentError}
                            </p>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-4 py-2">
            {fields.map((field: any) => {
                const fieldName = field.name || field.key;
                const fieldLabel = field.label || fieldName;
                const fieldType = field.type || 'text';
                const isRequired = !!field.required;
                const fieldValue = currentFormData[fieldName] ?? '';
                const fieldError = errors?.[fieldName] || '';
                const inputId = `${baseId}-${fieldName}`;
                const errorId = `${inputId}-error`;
                const labelText = `${fieldLabel} ${isRequired ? '(*)' : ''}:`;

                if (fieldType === 'select') {
                    const options = field.options || [];
                    const hasEmptyOption = options.some(
                        (opt: any) => String(typeof opt === 'object' ? opt.value : opt) === '',
                    );
                    const selectValue =
                        String(fieldValue) === ''
                            ? hasEmptyOption
                                ? EMPTY_OPTION_VALUE
                                : ''
                            : String(fieldValue);

                    return (
                        <div key={fieldName} className="grid items-start gap-2 sm:grid-cols-[140px_minmax(0,1fr)]">
                            <Label htmlFor={inputId} className="text-sm sm:min-h-9">
                                {labelText}
                            </Label>
                            <div className="grid gap-1">
                                <Select
                                    value={selectValue}
                                    onValueChange={(val) =>
                                        handleChange(fieldName, val === EMPTY_OPTION_VALUE ? '' : val)
                                    }
                                >
                                    <SelectTrigger
                                        id={inputId}
                                        aria-invalid={!!fieldError}
                                        aria-describedby={fieldError ? errorId : undefined}
                                        className={cn('w-full bg-card', fieldError && 'border-destructive')}
                                    >
                                        <SelectValue placeholder={field.placeholder || 'Chọn...'} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {options.map((opt: any) => {
                                            const rawVal = typeof opt === 'object' ? opt.value : opt;
                                            const optVal =
                                                String(rawVal) === '' ? EMPTY_OPTION_VALUE : String(rawVal);
                                            const optLabel = typeof opt === 'object' ? opt.label : opt;
                                            return (
                                                <SelectItem key={optVal} value={optVal}>
                                                    {optLabel}
                                                </SelectItem>
                                            );
                                        })}
                                    </SelectContent>
                                </Select>
                                {fieldError && (
                                    <p id={errorId} className="text-xs text-destructive">
                                        {fieldError}
                                    </p>
                                )}
                            </div>
                        </div>
                    );
                }

                if (fieldType === 'textarea') {
                    return (
                        <div key={fieldName} className="grid items-start gap-2 sm:grid-cols-[140px_minmax(0,1fr)]">
                            <Label htmlFor={inputId} className="text-sm sm:pt-2">
                                {labelText}
                            </Label>
                            <div className="grid gap-1">
                                <Textarea
                                    id={inputId}
                                    rows={3}
                                    placeholder={field.placeholder || ''}
                                    value={fieldValue}
                                    onChange={(e) => handleChange(fieldName, e.target.value)}
                                    aria-invalid={!!fieldError}
                                    aria-describedby={fieldError ? errorId : undefined}
                                    className="bg-card"
                                />
                                {fieldError && (
                                    <p id={errorId} className="text-xs text-destructive">
                                        {fieldError}
                                    </p>
                                )}
                            </div>
                        </div>
                    );
                }

                if (fieldType === 'datetime' || fieldType === 'datetime-local') {
                    return (
                        <div key={fieldName} className="grid items-start gap-2 sm:grid-cols-[140px_minmax(0,1fr)]">
                            <Label className="text-sm sm:min-h-9">{labelText}</Label>
                            <DateTimeInput
                                name={fieldName}
                                value={fieldValue}
                                onChange={(e) => handleChange(fieldName, e.target.value)}
                                error={!!fieldError}
                                helperText={fieldError}
                            />
                        </div>
                    );
                }

                return (
                    <div key={fieldName} className="grid items-start gap-2 sm:grid-cols-[140px_minmax(0,1fr)]">
                        <Label htmlFor={inputId} className="text-sm sm:min-h-9">
                            {labelText}
                        </Label>
                        <div className="grid gap-1">
                            <Input
                                id={inputId}
                                type={fieldType === 'number' ? 'number' : fieldType === 'date' ? 'date' : 'text'}
                                placeholder={field.placeholder || ''}
                                value={fieldValue}
                                onChange={(e) => handleChange(fieldName, e.target.value)}
                                aria-invalid={!!fieldError}
                                aria-describedby={fieldError ? errorId : undefined}
                                className="bg-card"
                            />
                            {fieldError && (
                                <p id={errorId} className="text-xs text-destructive">
                                    {fieldError}
                                </p>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

export default DynamicFormRenderer;
