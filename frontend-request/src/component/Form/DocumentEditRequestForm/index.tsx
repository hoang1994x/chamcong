import { useId } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';
import { useFormFieldConfig } from '../../../hooks/useFormFieldConfig';

function DocumentEditRequestForm() {
    const dispatch = useDispatch();
    const fieldId = useId();
    const { getFieldOptions } = useFormFieldConfig();
    const requestFormData = useSelector((state: any) => state.requestFormData.value);
    const errors = useSelector((state: any) => state.requestFormData.errors);

    const editTypes: string[] = getFieldOptions('type', [
        'Chỉnh sửa nội dung',
        'Biên soạn mới',
        'Gia hạn',
        'Thu hồi',
        'Khác',
    ]);

    const updateField = (name: string, value: string) => {
        dispatch(clearErrors());
        dispatch(
            setRequestFormData({
                ...requestFormData,
                document_edit_request: {
                    ...requestFormData.document_edit_request,
                    [name]: value,
                },
            }),
        );
    };

    const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        updateField(event.target.name, event.target.value);
    };

    const docEdit = requestFormData?.document_edit_request;
    const rowClassName = 'grid min-w-0 items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]';
    const labelClassName = 'text-sm sm:min-h-9';

    return (
        <div className="grid min-w-0 gap-4">
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-type'} className={labelClassName}>
                    Loại yêu cầu: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Select
                        value={docEdit?.type || ''}
                        onValueChange={(value) => updateField('type', value)}
                    >
                        <SelectTrigger
                            id={fieldId + '-type'}
                            className="w-full bg-card"
                            aria-invalid={!!errors?.type}
                        >
                            <SelectValue placeholder="Chọn loại yêu cầu" />
                        </SelectTrigger>
                        <SelectContent>
                            {editTypes.filter(Boolean).map((type) => (
                                <SelectItem key={type} value={type}>
                                    {type}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {errors?.type && <p className="text-xs text-destructive">{errors.type}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-document_name'} className={labelClassName}>
                    Tên tài liệu: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-document_name'}
                        name="document_name"
                        value={docEdit?.document_name || ''}
                        onChange={handleChange}
                        aria-invalid={!!errors?.document_name}
                    />
                    {errors?.document_name && (
                        <p className="text-xs text-destructive">{errors.document_name}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-reason'} className={labelClassName}>
                    Lý do chỉnh sửa/biên soạn (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Textarea
                        id={fieldId + '-reason'}
                        name="reason"
                        value={docEdit?.reason || ''}
                        onChange={handleChange}
                        rows={2}
                        aria-invalid={!!errors?.reason}
                    />
                    {errors?.reason && <p className="text-xs text-destructive">{errors.reason}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-deadline'} className={labelClassName}>
                    Hạn hoàn thành:
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-deadline'}
                        name="deadline"
                        type="date"
                        value={docEdit?.deadline || ''}
                        onChange={handleChange}
                        min={new Date().toISOString().split('T')[0]} // Chỉ cho phép chọn từ hôm nay trở đi
                        aria-invalid={!!errors?.deadline}
                    />
                    {errors?.deadline && (
                        <p className="text-xs text-destructive">{errors.deadline}</p>
                    )}
                </div>
            </div>
        </div>
    );
}

export default DocumentEditRequestForm;
