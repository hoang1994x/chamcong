import DateTimeInput from '../../SharedComponent/DateTimeInput';
import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { useSelector, useDispatch } from 'react-redux';
import { setRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';

function LunchStopForm() {
    const dispatch = useDispatch();
    const fieldId = useId();
    const requestFormData = useSelector((state) => state.requestFormData.value);
    const errors = useSelector((state) => state.requestFormData.errors);

    const handleChange = (event) => {
        dispatch(clearErrors());
        const { name, value } = event.target;
        dispatch(
            setRequestFormData({
                ...requestFormData,
                lunch_stop_request: {
                    ...requestFormData.lunch_stop_request,
                    [name]: value, // Update the specific field in lunch_stop_request
                },
            }),
        );
    };


    return (
        <>
            <div className="grid min-w-0 items-start gap-2 sm:grid-cols-[120px_minmax(0,1fr)]">
                <Label className="text-sm sm:min-h-9" htmlFor={fieldId + '-from_date'}>Thời gian bắt đầu: (*)</Label>
                <DateTimeInput
                    id={fieldId + '-from_date'}
                    name="from_date"
                    value={requestFormData?.lunch_stop_request?.from_date || ''}
                    onChange={handleChange}

                    error={!!errors?.from_date}
                    helperText={errors?.from_date || ''}
                />
            </div>
            <div className="grid min-w-0 items-start gap-2 sm:grid-cols-[120px_minmax(0,1fr)]">
                <Label className="text-sm sm:min-h-9" htmlFor={fieldId + '-to_date'}>Thời gian kết thúc: (*)</Label>
                <DateTimeInput
                    id={fieldId + '-to_date'}
                    name="to_date"
                    value={requestFormData?.lunch_stop_request?.to_date || ''}
                    onChange={handleChange}

                    error={!!errors?.to_date}
                    helperText={errors?.to_date || ''}
                />
            </div>
            <div className="grid min-w-0 items-start gap-2 sm:grid-cols-[120px_minmax(0,1fr)]">
                <Label className="text-sm sm:min-h-9" htmlFor={fieldId + '-reason'}>Lý do: (*)</Label>
                <div className="grid min-w-0 gap-1">
                    <Input
                    id={fieldId + '-reason'}
                    name="reason"
                    value={requestFormData?.lunch_stop_request?.reason || ''}
                    onChange={handleChange}
                    type="text"
                    aria-invalid={!!errors?.reason}
                />
                    {errors?.reason && <p className="text-xs text-destructive">{errors.reason}</p>}
                </div>
            </div>
            

        </>
    );
}

export default LunchStopForm;
