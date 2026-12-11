import { useId } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';
import DateTimeInput from '../../SharedComponent/DateTimeInput';

function AdministrativeForm() {
    const dispatch = useDispatch();
    const fieldId = useId();
    const requestFormData = useSelector((state: any) => state.requestFormData.value);
    const errors = useSelector((state: any) => state.requestFormData.errors);

    const handleChange = (event: { target: { name: string; value: string } }) => {
        dispatch(clearErrors());
        const { name, value } = event.target;
        dispatch(
            setRequestFormData({
                ...requestFormData,
                administrative_request: {
                    ...requestFormData.administrative_request,
                    [name]: value, // Update the specific field in administrative_request
                },
            }),
        );
    };

    const rowClassName = 'grid min-w-0 items-start gap-2 sm:grid-cols-[160px_minmax(0,1fr)]';
    const labelClassName = 'text-sm sm:min-h-9';
    const admin = requestFormData?.administrative_request;

    return (
        <div className="grid min-w-0 gap-4">
            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-purpose'} className={labelClassName}>
                    Mục đích(*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Textarea
                        id={fieldId + '-purpose'}
                        name="purpose"
                        value={admin?.purpose || ''}
                        onChange={handleChange}
                        rows={4}
                        aria-invalid={!!errors?.purpose}
                    />
                    {errors?.purpose && <p className="text-xs text-destructive">{errors.purpose}</p>}
                </div>
            </div>

            <div className={rowClassName}>
                <Label htmlFor={fieldId + '-detailed_content'} className={labelClassName}>
                    Nội dung chi tiết yêu cầu (*):
                </Label>
                <div className="grid min-w-0 gap-1">
                    <Textarea
                        id={fieldId + '-detailed_content'}
                        name="detailed_content"
                        value={admin?.detailed_content || ''}
                        onChange={handleChange}
                        rows={4}
                        placeholder="Số lượng, địa điểm,..."
                        aria-invalid={!!errors?.detailed_content}
                    />
                    {errors?.detailed_content && (
                        <p className="text-xs text-destructive">{errors.detailed_content}</p>
                    )}
                </div>
            </div>

            <div className={rowClassName}>
                <Label className={labelClassName}>Thời gian mong muốn hoàn thành: (*)</Label>
                <DateTimeInput
                    name="completion_time"
                    value={admin?.completion_time || ''}
                    onChange={handleChange}
                    error={!!errors?.completion_time}
                    helperText={errors?.completion_time || ''}
                />
            </div>
        </div>
    );
}

export default AdministrativeForm;
