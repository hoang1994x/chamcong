import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useSelector, useDispatch } from 'react-redux';
import { setRequestFormData } from '../../../redux/slice/requestFormDataSlice';
import { clearErrors } from '../../../redux/slice/requestFormDataSlice';
import { useMemo, useEffect, useState } from 'react';
import { convertTimeTextToHours, generateHourOverTimeOptions } from '../../../utils/timeCalculator';
import { getOverTimeHours } from '../../../services/overTimeHoursService';
import DateTimeInput from '../../SharedComponent/DateTimeInput';

const getTodayDateTimeMin = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}T00:00`;
};

function OvertimeRequestForm() {
    const dispatch = useDispatch();
    const fieldId = useId();
    const requestFormData = useSelector((state) => state.requestFormData.value);
    const errors = useSelector((state) => state.requestFormData.errors);
    const user = useSelector((state) => state.user.userInfo);
    const [totalOverTimeHours, setTotalOverTimeHours] = useState<any>({});
    const todayDateTimeMin = useMemo(() => getTodayDateTimeMin(), []);

    const handleChange = (event) => {
        dispatch(clearErrors());
        const { name, value } = event.target;
        if (name === 'hoursText') {
            const totalHours = convertTimeTextToHours(value);
            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    overtime_registration: {
                        ...requestFormData.overtime_registration,
                        [name]: value,
                        hours: totalHours,
                    },
                }),
            );
            return;
        }
        dispatch(
            setRequestFormData({
                ...requestFormData,
                overtime_registration: {
                    ...requestFormData.overtime_registration,
                    [name]: value,
                },
            }),
        );
    };

    // Generate hour options based on selected start and end times
    const hourOptions = useMemo(() => {
        const start = requestFormData?.overtime_registration?.start_time;
        const end = requestFormData?.overtime_registration?.end_time;

        if (!start || !end) return [];

        return generateHourOverTimeOptions(new Date(start), new Date(end));
    }, [requestFormData?.overtime_registration?.start_time, requestFormData?.overtime_registration?.end_time]);

    // Fetch overtime hours when component mounts
    useEffect(() => {
        const fetchOverTimeHours = async () => {
            try {
                const response = await getOverTimeHours(user.id);
                setTotalOverTimeHours(response);
            } catch (error) {
                console.error('Error fetching overtime hours:', error);
            }
        };

        fetchOverTimeHours();
    }, []);

    return (
        <>
            <div className="grid min-w-0 items-start gap-2 sm:grid-cols-[120px_minmax(0,1fr)]">
                <Label className="text-sm sm:min-h-9" htmlFor={fieldId + '-start_time'}>Thời gian bắt đầu: (*)</Label>
                <DateTimeInput
                    id={fieldId + '-start_time'}
                    name="start_time"
                    value={requestFormData?.overtime_registration?.start_time || ''}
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
                    value={requestFormData?.overtime_registration?.end_time || ''}
                    onChange={handleChange}
                    minDateTime={requestFormData?.overtime_registration?.start_time || todayDateTimeMin}
                    error={!!errors?.end_time}
                    helperText={errors?.end_time || ''}
                />
            </div>
            <div className="grid min-w-0 items-start gap-2 sm:grid-cols-[120px_minmax(0,1fr)]">
                <Label className="text-sm sm:min-h-9" htmlFor={fieldId + '-hoursText'}>Thời gian làm thêm: (*)</Label>
                <NativeSelect
                    id={fieldId + '-hoursText'}
                    name="hoursText"
                    value={requestFormData?.overtime_registration?.hoursText || ''}
                    onChange={handleChange}
                    aria-invalid={!!errors?.hoursText}
                    disabled={
                        !requestFormData?.overtime_registration?.start_time ||
                        !requestFormData?.overtime_registration?.end_time
                    }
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
                <Label className="text-sm sm:min-h-9" htmlFor={fieldId + '-reason'}>Nội dung công việc: (*)</Label>
                <div className="grid min-w-0 gap-1">
                    <Textarea
                    id={fieldId + '-reason'}
                    name="reason"
                    value={requestFormData?.overtime_registration?.reason || ''}
                    onChange={handleChange}
                    aria-invalid={!!errors?.reason}
                />
                    {errors?.reason && <p className="text-xs text-destructive">{errors.reason}</p>}
                </div>
            </div>
            <div className="grid min-w-0 items-start gap-2 sm:grid-cols-[120px_minmax(0,1fr)]">
                <Label className="text-sm sm:min-h-9" htmlFor={fieldId + '-monthlyOverTime'}>Đã làm thêm/tháng:</Label>
                <Input
                    id={fieldId + '-monthlyOverTime'}
                    name="monthlyOverTime"
                    value={(totalOverTimeHours?.monthlyOverTime || 0) + ' giờ'}
                    disabled
                />
            </div>
            <div className="grid min-w-0 items-start gap-2 sm:grid-cols-[120px_minmax(0,1fr)]">
                <Label className="text-sm sm:min-h-9" htmlFor={fieldId + '-totalOverTimeHours'}>Đã làm thêm/năm:</Label>
                <Input
                    id={fieldId + '-totalOverTimeHours'}
                    name="totalOverTimeHours"
                    value={(totalOverTimeHours?.totalOverTimeHours || 0) + ' giờ'}
                    disabled
                />
            </div>
        </>
    );
}

export default OvertimeRequestForm;
