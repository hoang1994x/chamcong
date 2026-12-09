import { useId } from 'react';
import dayjs, { type Dayjs } from 'dayjs';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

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

const LOCAL_FORMAT = 'YYYY-MM-DDTHH:mm';

function formatLocal(value: string | Dayjs | null | undefined, boundary?: 'start' | 'end') {
    if (!value) return '';
    const time = dayjs(value);
    if (!time.isValid()) return '';
    if (boundary === 'start') return time.startOf('day').format(LOCAL_FORMAT);
    if (boundary === 'end') return time.endOf('day').format(LOCAL_FORMAT);
    return time.format(LOCAL_FORMAT);
}

export default function DateTimeInput({
    id,
    name,
    value,
    onChange,
    error = false,
    helperText,
    minDateTime,
    maxDateTime,
    disabled = false,
    placeholder,
    size = 'medium',
}: DateTimeInputProps) {
    const helperId = useId();

    return (
        <div className="grid w-full min-w-0 gap-1">
            <Input
                id={id}
                type="datetime-local"
                name={name}
                value={formatLocal(value)}
                min={formatLocal(minDateTime, 'start') || undefined}
                max={formatLocal(maxDateTime, 'end') || undefined}
                disabled={disabled}
                placeholder={placeholder}
                aria-invalid={error || undefined}
                aria-describedby={helperText ? helperId : undefined}
                className={cn('min-w-0', size === 'small' && 'h-8')}
                onChange={(event) => onChange({ target: { name, value: event.currentTarget.value } })}
            />
            {helperText && (
                <p id={helperId} className={cn('text-xs', error ? 'text-destructive' : 'text-muted-foreground')}>
                    {helperText}
                </p>
            )}
        </div>
    );
}
