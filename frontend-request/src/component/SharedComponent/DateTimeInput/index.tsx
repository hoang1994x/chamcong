import React from 'react';
import dayjs, { Dayjs } from 'dayjs';
import 'dayjs/locale/vi';
import { Calendar as CalendarIcon, Clock, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { NativeSelect } from '@/components/ui/native-select';

export interface DateTimeInputProps {
    id?: string;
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

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

/**
 * Component chọn Ngày - Giờ - Phút chuẩn 24h (DD/MM/YYYY HH:mm) dùng shadcn Calendar + Popover.
 * Trả về chuỗi chuẩn ISO local 'YYYY-MM-DDTHH:mm' tương thích 100% với các form handler hiện có.
 */
const DateTimeInput: React.FC<DateTimeInputProps> = ({
    id,
    name,
    value,
    onChange,
    error = false,
    helperText = '',
    minDateTime,
    maxDateTime,
    disabled = false,
    placeholder = 'DD/MM/YYYY HH:mm',
    size = 'medium',
}) => {
    const [open, setOpen] = React.useState(false);

    const parsedValue = React.useMemo(() => {
        if (!value) return null;
        const d = dayjs(value);
        return d.isValid() ? d : null;
    }, [value]);

    const minDate = React.useMemo(() => {
        if (!minDateTime) return undefined;
        const d = dayjs.isDayjs(minDateTime) ? minDateTime.startOf('day') : dayjs(minDateTime).startOf('day');
        return d.isValid() ? d.toDate() : undefined;
    }, [minDateTime]);

    const maxDate = React.useMemo(() => {
        if (!maxDateTime) return undefined;
        const d = dayjs.isDayjs(maxDateTime) ? maxDateTime.endOf('day') : dayjs(maxDateTime).endOf('day');
        return d.isValid() ? d.toDate() : undefined;
    }, [maxDateTime]);

    const emitValue = (next: Dayjs | null) => {
        onChange({
            target: {
                name,
                value: next && next.isValid() ? next.format('YYYY-MM-DDTHH:mm') : '',
            },
        });
    };

    const currentHour = parsedValue ? parsedValue.format('HH') : '08';
    const currentMinute = parsedValue ? parsedValue.format('mm') : '00';

    const handleDateSelect = (selectedDate: Date | undefined) => {
        if (!selectedDate) {
            emitValue(null);
            return;
        }
        const next = dayjs(selectedDate)
            .hour(Number(currentHour))
            .minute(Number(currentMinute))
            .second(0);
        emitValue(next);
    };

    const handleTimeChange = (h: string, m: string) => {
        const base = parsedValue || dayjs();
        const next = base.hour(Number(h)).minute(Number(m)).second(0);
        emitValue(next);
    };

    return (
        <div className="w-full space-y-1">
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <Button
                        id={id}
                        type="button"
                        variant="outline"
                        disabled={disabled}
                        className={cn(
                            'w-full justify-between font-normal bg-card px-3',
                            size === 'small' ? 'h-8 text-xs' : 'h-9 text-sm',
                            !parsedValue && 'text-muted-foreground',
                            error && 'border-destructive text-destructive',
                        )}
                    >
                        <span className="flex items-center gap-2 truncate">
                            <CalendarIcon className="size-4 shrink-0 text-muted-foreground" />
                            <span>
                                {parsedValue ? parsedValue.format('DD/MM/YYYY HH:mm') : placeholder}
                            </span>
                        </span>
                        {parsedValue && !disabled && (
                            <X
                                className="size-3.5 shrink-0 text-muted-foreground hover:text-foreground"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    emitValue(null);
                                }}
                            />
                        )}
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-3 space-y-3" align="start">
                    <Calendar
                        mode="single"
                        selected={parsedValue ? parsedValue.toDate() : undefined}
                        onSelect={handleDateSelect}
                        disabled={(date) => {
                            if (minDate && date < minDate) return true;
                            if (maxDate && date > maxDate) return true;
                            return false;
                        }}
                    />
                    <div className="flex items-center gap-2 border-t pt-2.5">
                        <Clock className="size-4 text-muted-foreground shrink-0" />
                        <span className="text-xs font-medium text-muted-foreground shrink-0">Giờ:</span>
                        <div className="w-20">
                            <NativeSelect
                                aria-label="Giờ"
                                value={currentHour}
                                onChange={(e) => handleTimeChange(e.target.value, currentMinute)}
                                className="h-8 text-xs"
                            >
                                {HOURS.map((h) => (
                                    <option key={h} value={h}>
                                        {h}h
                                    </option>
                                ))}
                            </NativeSelect>
                        </div>
                        <span className="text-muted-foreground font-semibold">:</span>
                        <div className="w-20">
                            <NativeSelect
                                aria-label="Phút"
                                value={currentMinute}
                                onChange={(e) => handleTimeChange(currentHour, e.target.value)}
                                className="h-8 text-xs"
                            >
                                {MINUTES.map((m) => (
                                    <option key={m} value={m}>
                                        {m}p
                                    </option>
                                ))}
                            </NativeSelect>
                        </div>
                        <Button
                            type="button"
                            size="sm"
                            className="ml-auto h-8 px-2.5 text-xs"
                            onClick={() => setOpen(false)}
                        >
                            Xong
                        </Button>
                    </div>
                </PopoverContent>
            </Popover>
            {helperText && (
                <p className={cn('text-xs', error ? 'text-destructive' : 'text-muted-foreground')}>
                    {helperText}
                </p>
            )}
        </div>
    );
};

export default DateTimeInput;
