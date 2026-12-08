import { useState, useEffect, useMemo } from 'react';
import { Stack, Typography, TextField, Select, MenuItem, Autocomplete } from '@mui/material';
import { useSelector, useDispatch } from 'react-redux';
import dayjs from 'dayjs';
import { setRequestFormData, clearErrors, setFormErrors } from '../../../redux/slice/requestFormDataSlice';
import { getLeaveHours } from '../../../services/leavehoursService';
import { convertTimeTextToHours, generateHourOptions } from '../../../utils/timeCalculator';
import DateTimeInput from '../../SharedComponent/DateTimeInput';
import { useFormFieldConfig } from '../../../hooks/useFormFieldConfig';

function LeaveRequestForm() {
    const dispatch = useDispatch();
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

    const handleHandoverUserChange = (event, newValue) => {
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

    return (
        <Stack spacing={2}>
            <Stack direction="row" alignItems="center" spacing={2}>
                <Typography sx={{ minWidth: 120, fontSize: '1.4rem' }}>Lý do xin nghỉ:(*)</Typography>
                <Select
                    fullWidth
                    name="reason"
                    value={requestFormData?.leave_registration?.reason || ''}
                    onChange={handleChange}
                    size="medium"
                    sx={{ fontSize: '1.4rem' }}
                    error={!!errors?.reason}
                >
                    {leaveReasons.map((reason) => (
                        <MenuItem key={reason} value={reason} sx={{ fontSize: '1.4rem' }}>
                            {reason}
                        </MenuItem>
                    ))}
                </Select>
            </Stack>
            <Stack direction="row" alignItems="center" spacing={2}>
                <Typography sx={{ minWidth: 120, fontSize: '1.4rem' }}>Thời gian bắt đầu: (*)</Typography>
                <DateTimeInput
                    name="start_time"
                    value={requestFormData?.leave_registration?.start_time || ''}
                    onChange={handleTimeChange}
                    minDateTime={dayjs().startOf('day')}
                    error={!!errors?.start_time}
                    helperText={errors?.start_time || ''}
                />
            </Stack>

            <Stack direction="row" alignItems="center" spacing={2}>
                <Typography sx={{ minWidth: 120, fontSize: '1.4rem' }}>Thời gian kết thúc: (*)</Typography>
                <DateTimeInput
                    name="end_time"
                    value={requestFormData?.leave_registration?.end_time || ''}
                    onChange={handleTimeChange}
                    minDateTime={requestFormData?.leave_registration?.start_time || dayjs().startOf('day')}
                    error={!!errors?.end_time}
                    helperText={errors?.end_time || ''}
                />
            </Stack>
            <Stack direction="row" alignItems="center" spacing={2}>
                <Typography sx={{ minWidth: 120, fontSize: '1.4rem' }}>Thời gian nghỉ: (*)</Typography>
                <Select
                    fullWidth
                    name="hoursText"
                    value={requestFormData?.leave_registration?.hoursText || ''}
                    onChange={handleChange}
                    size="medium"
                    sx={{ fontSize: '1.4rem' }}
                    error={!!errors?.hoursText}
                    disabled={
                        !requestFormData?.leave_registration?.start_time ||
                        !requestFormData?.leave_registration?.end_time
                    }
                >
                    {hourOptions.map((option) => (
                        <MenuItem key={option} value={option} sx={{ fontSize: '1.4rem' }}>
                            {option}
                        </MenuItem>
                    ))}
                </Select>
            </Stack>
            <Stack direction="row" alignItems="center" spacing={2}>
                <Typography sx={{ minWidth: 120, fontSize: '1.4rem' }}>Người bàn giao:</Typography>
                <Autocomplete
                    fullWidth
                    options={filteredUsers}
                    getOptionLabel={(option) => `${option.name} - ${option.position}`}
                    value={handoverUser}
                    onChange={handleHandoverUserChange}
                    renderOption={(props, option) => (
                        <li {...props} key={option.id}>
                            <Stack direction="column" spacing={0.5}>
                                <Typography sx={{ fontSize: '1.2rem' }}>
                                    {option.name} ({option.position})
                                </Typography>
                            </Stack>
                        </li>
                    )}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            size="medium"
                            inputProps={{
                                ...params.inputProps,
                                style: { fontSize: '1.4rem' },
                            }}
                        />
                    )}
                    sx={{
                        '& .MuiAutocomplete-option': {
                            fontSize: '1.4rem',
                            padding: '12px 16px',
                            '&:hover': {
                                backgroundColor: '#f5f5f5',
                            },
                        },
                    }}
                    noOptionsText={`Không có đồng nghiệp nào trong phòng ban ${userInfo?.department}`}
                />
            </Stack>
            <Stack direction="row" alignItems="center" spacing={2}>
                <Typography sx={{ minWidth: 120, fontSize: '1.4rem' }}>Số ngày phép đã dùng</Typography>
                <TextField
                    fullWidth
                    name="usedLeaveHours"
                    value={leaveDay?.usedLeaveDay || 0}
                    size="medium"
                    disabled
                    inputProps={{ style: { fontSize: '1.4rem' } }}
                />
            </Stack>
            <Stack direction="row" alignItems="center" spacing={2}>
                <Typography sx={{ minWidth: 120, fontSize: '1.4rem' }}>Số ngày phép còn lại</Typography>
                <TextField
                    fullWidth
                    name="hasLeaveHours"
                    value={leaveDay?.hasAnnualLeaveDay || 0}
                    disabled
                    size="medium"
                    inputProps={{ style: { fontSize: '1.4rem' } }}
                />
            </Stack>
        </Stack>
    );
}

export default LeaveRequestForm;
