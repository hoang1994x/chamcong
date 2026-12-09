import { useState, useEffect, useMemo, useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import SearchableSelect from '@/component/SharedComponent/SearchableSelect';
import { useSelector, useDispatch } from 'react-redux';
import dayjs from 'dayjs';
import { setRequestFormData, clearErrors, setFormErrors } from '../../../redux/slice/requestFormDataSlice';
import { getLeaveHours } from '../../../services/leavehoursService';
import { convertTimeTextToHours, generateHourOptions } from '../../../utils/timeCalculator';
import DateTimeInput from '../../SharedComponent/DateTimeInput';
import { useFormFieldConfig } from '../../../hooks/useFormFieldConfig';

function LeaveRequestForm() {
    const dispatch = useDispatch();
    const fieldId = useId();
    const { getFieldOptions } = useFormFieldConfig();
    const requestFormData = useSelector((state) => state.requestFormData.value);
    const errors = useSelector((state) => state.requestFormData.errors);
    const userInfo = useSelector((state) => state.user.userInfo);
    const users = useSelector((state) => state.users.users);
    const [handoverUser, setHandoverUser] = useState(null);

    // Filter users theo department của userInfo
    const filteredUsers = useMemo(() => {
        const userList = Array.isArray(users) ? users : (users as any)?.result || (users as any)?.data || [];
        if (!userInfo?.department || !Array.isArray(userList)) return [];

        return userList.filter(
            (user: any) => user.department === userInfo.department && user.id !== userInfo.id, // Loại bỏ chính user hiện tại
        );
    }, [users, userInfo?.department, userInfo?.id]);

    const handleHandoverUserChange = (newValue) => {
        setHandoverUser(newValue);
        dispatch(
            setRequestFormData({
                ...requestFormData,
                leave_registration: {
                    ...requestFormData.leave_registration,
                    handover_user_id: newValue?.id || null,
                },
            }),
        );
    };

    const handleChange = (event) => {
        dispatch(clearErrors());
        const { name, value } = event.target;
        if (name === 'hoursText') {
            const totalHours = convertTimeTextToHours(value);
            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    leave_registration: {
                        ...requestFormData.leave_registration,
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
                leave_registration: {
                    ...requestFormData.leave_registration,
                    [name]: value,
                },
            }),
        );
    };

    const handleTimeChange = (event: any) => {
        const { name, value } = event.target;
        dispatch(clearErrors());

        if (!value) {
            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    leave_registration: {
                        ...requestFormData.leave_registration,
                        [name]: '',
                    },
                }),
            );
            return;
        }

        const today = dayjs().startOf('day');
        const selectedDate = dayjs(value);

        // Validate both start and end time against today
        if (!selectedDate.isValid() || selectedDate.isBefore(today)) {
            dispatch(
                setFormErrors({
                    ...errors,
                    [name]: 'Thời gian không thể nhỏ hơn ngày hiện tại',
                }),
            );
            return;
        }

        dispatch(
            setRequestFormData({
                ...requestFormData,
                leave_registration: {
                    ...requestFormData.leave_registration,
                    [name]: value,
                },
            }),
        );
    };

    const leaveReasons = getFieldOptions('reason', [
        'Nghỉ phép năm',
        'Nghỉ không hưởng lương',
        'Nghỉ ốm',
        'Nghỉ sinh con',
        'Nghỉ chế độ đám cưới',
        'Nghỉ chế độ đám tang',
        'Nghỉ chế độ vợ đẻ',
        'Nghỉ con ốm',
        'Nghỉ dưỡng sức',
        'Nghỉ thai sản',
        'Nghỉ khám thai',
        'Nghỉ thứ Bảy theo chính sách làm việc linh hoạt',
    ]);

    // Generate hour/month options based on selected start and end times
    const hourOptions = useMemo(() => {
        const start = requestFormData?.leave_registration?.start_time;
        const end = requestFormData?.leave_registration?.end_time;
        if (!start || !end) return [];
        const startDate = dayjs(start);
        const endDate = dayjs(end);
        const diffMonth = endDate.diff(startDate, 'month', true); // true: float
        if (diffMonth > 1) {
            // Nếu lớn hơn 1 tháng, tạo option theo tháng
            const months = Math.floor(diffMonth);
            return Array.from({ length: months }, (_, i) => `${i + 1} tháng`);
        }
        // Ngược lại, option theo giờ/ngày như cũ
        return generateHourOptions(new Date(start), new Date(end));
    }, [requestFormData?.leave_registration?.start_time, requestFormData?.leave_registration?.end_time]);

    const [leaveDay, setLeaveDay] = useState<{
        hasAnnualLeaveDay: number | string;
        usedLeaveDay: number | string;
    }>({
        hasAnnualLeaveDay: 0,
        usedLeaveDay: 0,
    });

    useEffect(() => {
        const fetchLeaveHours = async () => {
            try {
                const fetchLeaveHours = await getLeaveHours(userInfo?.id);
                const hasAnnualLeaveDay =
                    ((fetchLeaveHours?.totalAnnualLeaveHours - fetchLeaveHours?.usedLeaveHours || 0) / 8).toFixed(1) ||
                    0;
                const usedLeaveDay = (fetchLeaveHours?.usedLeaveHours / 8).toFixed(1) || 0;
                if (fetchLeaveHours) {
                    setLeaveDay({
                        hasAnnualLeaveDay,
                        usedLeaveDay,
                    });
                }
            } catch (error) {
                console.error('Error fetching leave hoursText:', error);
            }
        };
        fetchLeaveHours();
    }, []);

    // Effect để sync handoverUser với requestFormData khi load data
    useEffect(() => {
        const handoverUserId = requestFormData?.leave_registration?.handover_user_id;
        if (handoverUserId && filteredUsers.length > 0) {
            const foundUser = filteredUsers.find((user) => user.id === handoverUserId);
            setHandoverUser(foundUser || null);
        }
    }, [requestFormData?.leave_registration?.handover_user_id, filteredUsers]);

    const leave = requestFormData?.leave_registration;
    const rowClassName = 'grid min-w-0 items-start gap-2 sm:grid-cols-[120px_minmax(0,1fr)]';
    const labelClassName = 'text-sm sm:min-h-9';

    return (
        <div className="grid min-w-0 gap-4">
            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-reason'}>Lý do xin nghỉ:(*)</Label>
                <NativeSelect
                    id={fieldId + '-reason'}
                    name="reason"
                    value={leave?.reason || ''}
                    onChange={handleChange}
                    aria-invalid={!!errors?.reason}
                >
                    <option value="" disabled />
                    {leaveReasons.map((reason) => <option key={reason} value={reason}>{reason}</option>)}
                </NativeSelect>
            </div>
            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-start'}>Thời gian bắt đầu: (*)</Label>
                <DateTimeInput
                    id={fieldId + '-start'}
                    name="start_time"
                    value={leave?.start_time || ''}
                    onChange={handleTimeChange}
                    minDateTime={dayjs().startOf('day')}
                    error={!!errors?.start_time}
                    helperText={errors?.start_time || ''}
                />
            </div>
            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-end'}>Thời gian kết thúc: (*)</Label>
                <DateTimeInput
                    id={fieldId + '-end'}
                    name="end_time"
                    value={leave?.end_time || ''}
                    onChange={handleTimeChange}
                    minDateTime={leave?.start_time || dayjs().startOf('day')}
                    error={!!errors?.end_time}
                    helperText={errors?.end_time || ''}
                />
            </div>
            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-hours'}>Thời gian nghỉ: (*)</Label>
                <NativeSelect
                    id={fieldId + '-hours'}
                    name="hoursText"
                    value={leave?.hoursText || ''}
                    onChange={handleChange}
                    aria-invalid={!!errors?.hoursText}
                    disabled={!leave?.start_time || !leave?.end_time}
                >
                    <option value="" disabled />
                    {hourOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                </NativeSelect>
            </div>
            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-handover'}>Người bàn giao:</Label>
                <SearchableSelect
                    id={fieldId + '-handover'}
                    options={filteredUsers.map((user) => ({
                        value: String(user.id),
                        label: user.name,
                        description: user.position,
                        raw: user,
                    }))}
                    value={handoverUser ? String(handoverUser.id) : ''}
                    onChange={(_value, option) => handleHandoverUserChange(option?.raw || null)}
                    emptyText={`Không có đồng nghiệp nào trong phòng ban ${userInfo?.department}`}
                    clearable
                />
            </div>
            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-used'}>Số ngày phép đã dùng</Label>
                <Input id={fieldId + '-used'} name="usedLeaveHours" value={leaveDay?.usedLeaveDay || 0} disabled />
            </div>
            <div className={rowClassName}>
                <Label className={labelClassName} htmlFor={fieldId + '-remaining'}>Số ngày phép còn lại</Label>
                <Input id={fieldId + '-remaining'} name="hasLeaveHours" value={leaveDay?.hasAnnualLeaveDay || 0} disabled />
            </div>
        </div>
    );
}

export default LeaveRequestForm;
