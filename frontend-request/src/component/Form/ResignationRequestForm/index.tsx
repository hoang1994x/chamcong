import { ChangeEvent, useId } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';

interface ResignationFieldConfig {
    name: string;
    label: string;
    type?: string;
    multiline?: boolean;
    rows?: number;
}

const RESIGNATION_FIELDS: ResignationFieldConfig[] = [
    { name: 'employee_name', label: 'Tên nhân viên: (*)' },
    { name: 'employee_code', label: 'Mã nhân viên:' },
    { name: 'department', label: 'Phòng/ban: (*)' },
    { name: 'position', label: 'Chức danh: (*)' },
    { name: 'joined_date', label: 'Ngày bắt đầu xin nghỉ:', type: 'date' },
    { name: 'resignation_date', label: 'Nghỉ việc kể từ ngày: (*)', type: 'date' },
    { name: 'resignation_reason', label: 'Lý do xin thôi việc: (*)', multiline: true, rows: 3 },
    { name: 'shares_count', label: 'Số lượng cổ phần:', type: 'number' },
    { name: 'shares_value', label: 'Giá trị cổ phần:' },
    { name: 'shares_return_method', label: 'Hình thức hoàn trả:', multiline: true, rows: 2 },
    { name: 'other_request', label: 'Đề nghị khác:', multiline: true, rows: 2 },
];

function ResignationRequestForm() {
    const dispatch = useDispatch();
    const fieldId = useId();
    const requestFormData = useSelector((state: any) => state.requestFormData.value);
    const errors = useSelector((state: any) => state.requestFormData.errors);

    const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        dispatch(clearErrors());
        const { name, value } = event.target;

        dispatch(
            setRequestFormData({
                ...requestFormData,
                resignationRequest: {
                    ...requestFormData.resignationRequest,
                    [name]: value,
                },
            }),
        );
    };

    const resignationRequest = requestFormData?.resignationRequest || {};

    return (
        <div className="grid min-w-0 gap-4">
            {RESIGNATION_FIELDS.map((field) => {
                const inputId = `${fieldId}-${field.name}`;
                const errorMessage = errors?.[field.name] || '';
                const errorId = errorMessage ? `${inputId}-error` : undefined;
                const value = resignationRequest[field.name] || '';

                return (
                    <div key={field.name} className="grid min-w-0 items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]">
                        <Label htmlFor={inputId} className="text-sm leading-snug sm:min-h-9">
                            {field.label}
                        </Label>
                        <div className="grid min-w-0 gap-1">
                            {field.multiline ? (
                                <Textarea
                                    id={inputId}
                                    name={field.name}
                                    rows={field.rows}
                                    value={value}
                                    onChange={handleChange}
                                    aria-invalid={!!errorMessage}
                                    aria-describedby={errorId}
                                />
                            ) : (
                                <Input
                                    id={inputId}
                                    name={field.name}
                                    type={field.type || 'text'}
                                    value={value}
                                    onChange={handleChange}
                                    aria-invalid={!!errorMessage}
                                    aria-describedby={errorId}
                                />
                            )}
                            {errorMessage && (
                                <p id={errorId} className="text-xs text-destructive">
                                    {errorMessage}
                                </p>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

export default ResignationRequestForm;
