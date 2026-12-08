import React from 'react';
import dayjs, { Dayjs } from 'dayjs';
import 'dayjs/locale/vi';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';

export interface DateTimeInputProps {
    name: string;
    value: string | null | undefined;
    onChange: (event: { target: { name: string; value: string } }) => void;
    error?: boolean;
    helperText?: string;
    minDateTime?: string | Dayjs;
    maxDateTime?: string | Dayjs;
    disabled?: boolean;
    placeholder?: string;
    size?: 'small' | 'medium';
}

/**
 * Component chọn Ngày - Giờ - Phút chuẩn 24h (DD/MM/YYYY HH:mm)
 * Hiển thị đầy đủ Lịch Ngày/Tháng/Năm, đủ 24 giờ (00..23) và đủ 60 phút (00..59).
 * Trả về chuỗi chuẩn ISO local 'YYYY-MM-DDTHH:mm' tương thích 100% với các form handler hiện có.
 */
const DateTimeInput: React.FC<DateTimeInputProps> = ({
    name,
    value,
    onChange,
    error = false,
    helperText = '',
    minDateTime,
    maxDateTime,
    disabled = false,
    size = 'medium',
}) => {
    const parsedValue = React.useMemo(() => {
        if (!value) return null;
        const d = dayjs(value);
        return d.isValid() ? d : null;
    }, [value]);

    const parsedMin = React.useMemo(() => {
        if (!minDateTime) return undefined;
        // Chỉ giới hạn theo đầu ngày (00:00) để người dùng luôn thấy đủ 24 giờ (00..23) và 60 phút (00..59)
        const d = dayjs.isDayjs(minDateTime) ? minDateTime.startOf('day') : dayjs(minDateTime).startOf('day');
        return d.isValid() ? d : undefined;
    }, [minDateTime]);

    const parsedMax = React.useMemo(() => {
        if (!maxDateTime) return undefined;
        const d = dayjs.isDayjs(maxDateTime) ? maxDateTime.endOf('day') : dayjs(maxDateTime).endOf('day');
        return d.isValid() ? d : undefined;
    }, [maxDateTime]);

    const handlePickerChange = (newValue: Dayjs | null) => {
        if (!newValue || !newValue.isValid()) {
            onChange({
                target: {
                    name,
                    value: '',
                },
            });
            return;
        }
        onChange({
            target: {
                name,
                value: newValue.format('YYYY-MM-DDTHH:mm'),
            },
        });
    };

    return (
        <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="vi">
            <DateTimePicker
                value={parsedValue}
                onChange={handlePickerChange}
                ampm={false}
                format="DD/MM/YYYY HH:mm"
                views={['year', 'month', 'day', 'hours', 'minutes']}
                timeSteps={{ hours: 1, minutes: 1 }}
                minDateTime={parsedMin}
                maxDateTime={parsedMax}
                disabled={disabled}
                slotProps={{
                    textField: {
                        fullWidth: true,
                        name,
                        size,
                        error,
                        helperText,
                        placeholder: 'DD/MM/YYYY HH:mm',
                        sx: {
                            '& .MuiInputBase-input': {
                                fontSize: '1.4rem',
                            },
                        },
                    },
                    actionBar: {
                        actions: ['clear', 'today', 'accept'],
                    },
                    popper: {
                        sx: {
                            '& .MuiPaper-root': {
                                borderRadius: 3,
                                boxShadow: '0 12px 32px rgba(15, 23, 42, 0.16)',
                                border: '1px solid #E2E8F0',
                            },
                            '& .MuiMultiSectionDigitalClockSection-root': {
                                width: 68,
                                maxHeight: 260,
                                overflowY: 'auto',
                            },
                            '& .MuiMultiSectionDigitalClockSection-item': {
                                fontSize: '1.35rem',
                                fontWeight: 600,
                                borderRadius: 1.5,
                                my: 0.3,
                                mx: 0.5,
                            },
                        },
                    },
                }}
            />
        </LocalizationProvider>
    );
};

export default DateTimeInput;
