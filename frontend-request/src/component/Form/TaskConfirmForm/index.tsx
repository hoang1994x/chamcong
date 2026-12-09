import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { useSelector, useDispatch } from 'react-redux';
import { setRequestFormData } from '../../../redux/slice/requestFormDataSlice';
import { clearErrors } from '../../../redux/slice/requestFormDataSlice';
import { convertTimeTextToHours, generateHourOptions } from '../../../utils/timeCalculator';
import { useMemo } from 'react';
import DateTimeInput from '../../SharedComponent/DateTimeInput';

const getTodayDateTimeMin = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}T00:00`;
};

function TaskRequestForm() {
    const dispatch = useDispatch();
    const fieldId = useId();
    const requestFormData = useSelector((state) => state.requestFormData.value);
    const errors = useSelector((state) => state.requestFormData.errors);
    const todayDateTimeMin = useMemo(() => getTodayDateTimeMin(), []);

    const handleChange = (event) => {
        dispatch(clearErrors());
        const { name, value } = event.target;
        if (name === 'hoursText') {
            const totalHours = convertTimeTextToHours(value);
            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    task_registration: {
                        ...requestFormData.task_registration,
                        [name]: value, // Update the specific field in task_registration
                        hours: totalHours, // Update total hours based on selected time text
                    },
                }),
            );
            return;
        }
        dispatch(
            setRequestFormData({
                ...requestFormData,
                task_registration: {
                    ...requestFormData.task_registration,
                    [name]: value, // Update the specific field in task_registration
                },
            }),
        );
    };

    const taskReasons = [
        'Làm từ xa',
        'Công tác',
        'Làm việc tại HN',
        'Làm việc tại BN',
        'Làm việc tại HB',
        'Đào tạo/Học tập',
        'Khác',
    ];

    const hourOptions = useMemo(() => {
        const start = requestFormData?.task_registration?.start_time;
        const end = requestFormData?.task_registration?.end_time;

        if (!start || !end) return [];

        return generateHourOptions(new Date(start), new Date(end));
    }, [requestFormData?.task_registration?.start_time, requestFormData?.task_registration?.end_time]);

    return (
        <>
            <div className="grid min-w-0 items-start gap-2 sm:grid-cols-[120px_minmax(0,1fr)]">
                <Label className="text-sm sm:min-h-9" htmlFor={fieldId + '-start_time'}>Thời gian bắt đầu: (*)</Label>
                <DateTimeInput
                    id={fieldId + '-start_time'}
                    name="start_time"
                    value={requestFormData?.task_registration?.start_time || ''}
                    onChange={handleChange}
                    minDateTime={todayDateTimeMin}
                    error={!!errors?.start_time}
                    helperText={errors?.start_time || ''}
                />
            </div>
            <div className="grid min-w-0 items-start gap-2 sm:grid-cols-[120px_minmax(0,1fr)]">
                <Label className="text-sm sm:min-h-9" htmlFor={fieldId + '-end_time'}>Thời gian kết thúc: (*)</Label>
                <DateTimeInput
                    id={fieldId + '-end_time'}
                    name="end_time"
                    value={requestFormData?.task_registration?.end_time || ''}
                    onChange={handleChange}
                    minDateTime={requestFormData?.task_registration?.start_time || todayDateTimeMin}
                    error={!!errors?.end_time}
                    helperText={errors?.end_time || ''}
                />
            </div>
            <div className="grid min-w-0 items-start gap-2 sm:grid-cols-[120px_minmax(0,1fr)]">
                <Label className="text-sm sm:min-h-9" htmlFor={fieldId + '-hoursText'}>Thời gian xác nhận: (*)</Label>
                <NativeSelect
                    id={fieldId + '-hoursText'}
                    name="hoursText"
                    value={requestFormData?.task_registration?.hoursText || ''}
                    onChange={handleChange}
                    aria-invalid={!!errors?.hoursText}
                >
                    <option value="" disabled />
                    {hourOptions.map((option) => (
                        <option key={option} value={option}>
                            {option}
                        </option>
                    ))}
                </NativeSelect>
            </div>
            <div className="grid min-w-0 items-start gap-2 sm:grid-cols-[120px_minmax(0,1fr)]">
                <Label className="text-sm sm:min-h-9" htmlFor={fieldId + '-reason'}>Lý do xác nhận:(*)</Label>
                <NativeSelect
                    id={fieldId + '-reason'}
                    name="reason"
                    value={requestFormData?.task_registration?.reason || ''}
                    onChange={handleChange}
                    aria-invalid={!!errors?.reason}
                >
                    <option value="" disabled />
                    {taskReasons.map((reason) => (
                        <option key={reason} value={reason}>
                            {reason}
                        </option>
                    ))}
                </NativeSelect>
            </div>
        </>
    );
}

export default TaskRequestForm;
