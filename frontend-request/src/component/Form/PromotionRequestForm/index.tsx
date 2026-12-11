import { ChangeEvent, useId } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';

interface PromotionFieldConfig {
    name: string;
    label: string;
    type?: string;
    multiline?: boolean;
    rows?: number;
}

const PROMOTION_FIELDS: PromotionFieldConfig[] = [
    { name: 'promoted_employee_name', label: 'Người được bổ nhiệm: (*)' },
    { name: 'current_position', label: 'Chức danh hiện tại: (*)' },
    { name: 'current_position_months', label: 'Số tháng giữ chức:', type: 'number' },
    { name: 'current_position_years', label: 'Số năm giữ chức:', type: 'number' },
    { name: 'current_position_from_date', label: 'Từ ngày:', type: 'date' },
    { name: 'current_position_to_date', label: 'Đến ngày:', type: 'date' },
    { name: 'promoted_position', label: 'Chức danh bổ nhiệm: (*)' },
    { name: 'promotion_reason', label: 'Lý do bổ nhiệm: (*)', multiline: true, rows: 3 },
    { name: 'promotion_duration', label: 'Thời hạn bổ nhiệm:' },
];

function PromotionRequestForm() {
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
                promotionRequest: {
                    ...requestFormData.promotionRequest,
                    [name]: value,
                },
            }),
        );
    };

    const promotionRequest = requestFormData?.promotionRequest || {};

    return (
        <div className="grid min-w-0 gap-4">
            {PROMOTION_FIELDS.map((field) => {
                const inputId = `${fieldId}-${field.name}`;
                const errorMessage = errors?.[field.name] || '';
                const errorId = errorMessage ? `${inputId}-error` : undefined;
                const value = promotionRequest[field.name] || '';

                return (
                    <div key={field.name} className="grid min-w-0 items-start gap-2 sm:grid-cols-[150px_minmax(0,1fr)]">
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

export default PromotionRequestForm;
