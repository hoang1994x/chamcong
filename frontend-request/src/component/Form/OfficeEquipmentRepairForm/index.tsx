import { useEffect, useId } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import dayjs from 'dayjs';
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
import FileUpload from '../FileUpload';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';
import DateTimeInput from '../../SharedComponent/DateTimeInput';
import { useFormFieldConfig } from '../../../hooks/useFormFieldConfig';

function OfficeEquipmentRepairForm() {
    const dispatch = useDispatch();
    const fieldId = useId();
    const { getFieldOptions } = useFormFieldConfig();
    const requestFormData = useSelector((state: any) => state.requestFormData.value);
    const errors = useSelector((state: any) => state.requestFormData.errors);

    // useEffect để init default values
    useEffect(() => {
        if (!requestFormData?.office_equipment_repair) {
            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    office_equipment_repair: {
                        asset_name: '',
                        damage_description: '',
                        damage_location: '',
                        urgency_level: '',
                        detected_at: '',
                        requester_phone: '',
                        proposed_solution: '',
                        note: '',
                    },
                }),
            );
        }
    }, [dispatch, requestFormData]);

    const updateField = (name: string, value: string) => {
        dispatch(clearErrors());
        dispatch(
            setRequestFormData({
                ...requestFormData,
                office_equipment_repair: {
                    ...requestFormData.office_equipment_repair,
                    [name]: value,
                },
            }),
        );
    };

    const handleChange = (e: { target: { name: string; value: string } }) => {
        updateField(e.target.name, e.target.value);
    };

    // Options cho các dropdown (đọc động từ Cài đặt form_schema)
    const urgencyLevels: string[] = getFieldOptions('urgency_level', [
        'Khẩn cấp ( Xử lý ngay)',
        'Ảnh hưởng nhẹ ( Xử lý trong 1-5 ngày)',
        'Chưa cần gấp',
    ]);

    const repair = requestFormData?.office_equipment_repair;
    const rowClassName = 'grid min-w-0 items-start gap-2 sm:grid-cols-[150px_minmax(0,1fr)]';
    const labelClassName = 'text-sm sm:min-h-9';

    return (
        <div className="grid min-w-0 gap-4">
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-asset_name'} className={labelClassName}>
                    Tên tài sản: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-asset_name'}
                        name="asset_name"
                        value={repair?.asset_name || ''}
                        onChange={handleChange}
                        aria-invalid={!!errors?.asset_name}
                    />
                    {errors?.asset_name && (
                        <p className="text-xs text-destructive">{errors.asset_name}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-damage_description'} className={labelClassName}>
                    Mô tả hư hỏng: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Textarea
                        id={fieldId + '-damage_description'}
                        name="damage_description"
                        value={repair?.damage_description || ''}
                        onChange={handleChange}
                        rows={2}
                        aria-invalid={!!errors?.damage_description}
                    />
                    {errors?.damage_description && (
                        <p className="text-xs text-destructive">{errors.damage_description}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-damage_location'} className={labelClassName}>
                    Vị trí hư hỏng: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-damage_location'}
                        name="damage_location"
                        value={repair?.damage_location || ''}
                        onChange={handleChange}
                        aria-invalid={!!errors?.damage_location}
                    />
                    {errors?.damage_location && (
                        <p className="text-xs text-destructive">{errors.damage_location}</p>
                    )}
                </div>
            </div>

            <FileUpload fieldName="damage_images" label="Hình ảnh ( nếu có)" multiple={true} maxSize={100} />

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-urgency_level'} className={labelClassName}>
                    Mức độ khẩn cấp: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Select
                        value={repair?.urgency_level || ''}
                        onValueChange={(value) => updateField('urgency_level', value)}
                    >
                        <SelectTrigger
                            id={fieldId + '-urgency_level'}
                            className="w-full bg-card"
                            aria-invalid={!!errors?.urgency_level}
                        >
                            <SelectValue placeholder="Chọn mức độ khẩn cấp" />
                        </SelectTrigger>
                        <SelectContent>
                            {urgencyLevels.filter(Boolean).map((level) => (
                                <SelectItem key={level} value={level}>
                                    {level}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {errors?.urgency_level && (
                        <p className="text-xs text-destructive">{errors.urgency_level}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName}>Thời gian phát hiện: (*)</Label>
                <DateTimeInput
                    name="detected_at"
                    value={repair?.detected_at || ''}
                    onChange={handleChange}
                    maxDateTime={dayjs().endOf('day')}
                    error={!!errors?.detected_at}
                    helperText={errors?.detected_at || ''}
                />
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-requester_phone'} className={labelClassName}>
                    Số điện thoại liên hệ: (*)
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                        id={fieldId + '-requester_phone'}
                        name="requester_phone"
                        value={repair?.requester_phone || ''}
                        onChange={handleChange}
                        pattern="[0-9]*"
                        maxLength={11}
                        aria-invalid={!!errors?.requester_phone}
                    />
                    {errors?.requester_phone && (
                        <p className="text-xs text-destructive">{errors.requester_phone}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-proposed_solution'} className={labelClassName}>
                    Giải pháp đề xuất:
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Textarea
                        id={fieldId + '-proposed_solution'}
                        name="proposed_solution"
                        value={repair?.proposed_solution || ''}
                        onChange={handleChange}
                        rows={2}
                        aria-invalid={!!errors?.proposed_solution}
                    />
                    {errors?.proposed_solution && (
                        <p className="text-xs text-destructive">{errors.proposed_solution}</p>
                    )}
                </div>
            </div>
        </div>
    );
}

export default OfficeEquipmentRepairForm;
