import { ChangeEvent, useId } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';

interface TransferFieldConfig {
    name: string;
    label: string;
    type?: string;
    multiline?: boolean;
    rows?: number;
}

const TRANSFER_FIELDS: TransferFieldConfig[] = [
    { name: 'employee_name', label: 'Nhân viên: (*)' },
    { name: 'joined_date', label: 'Ngày vào làm:', type: 'date' },
    { name: 'current_position', label: 'Chức danh hiện tại: (*)' },
    { name: 'from_department', label: 'Phòng/ban hiện tại: (*)' },
    { name: 'transfer_position', label: 'Chức danh điều chuyển: (*)' },
    { name: 'transfer_time', label: 'Thời gian điều chuyển: (*)', type: 'date' },
    { name: 'transfer_reason', label: 'Lý do điều chuyển: (*)', multiline: true, rows: 3 },
];

function TransferRequestForm() {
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
                transferRequest: {
                    ...requestFormData.transferRequest,
                    [name]: value,
                },
            }),
        );
    };

    const transferRequest = requestFormData?.transferRequest || {};

    return (
        <div className="grid min-w-0 gap-4">
            {TRANSFER_FIELDS.map((field) => {
                const inputId = `${fieldId}-${field.name}`;
                const errorMessage = errors?.[field.name] || '';
                const errorId = errorMessage ? `${inputId}-error` : undefined;
                const value = transferRequest[field.name] || '';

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

export default TransferRequestForm;
