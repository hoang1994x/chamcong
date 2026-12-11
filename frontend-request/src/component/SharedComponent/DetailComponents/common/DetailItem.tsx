import React from 'react';
import { cn } from '@/lib/utils';

const MUI_COLOR_MAP: Record<string, string> = {
    'text.primary': 'var(--foreground)',
    'text.secondary': 'var(--muted-foreground)',
    'primary.main': 'var(--primary)',
    'error.main': 'var(--destructive)',
    'success.main': 'var(--success)',
    'warning.main': 'var(--warning)',
    'info.main': 'var(--info)',
};

export interface DetailItemProps {
    label: string;
    value?: React.ReactNode;
    color?: string;
    fontWeight?: number | string;
    className?: string;
    valueClassName?: string;
}

export const DetailItem: React.FC<DetailItemProps> = React.memo(({
    label,
    value,
    color,
    fontWeight,
    className,
    valueClassName,
}) => {
    const resolvedColor = color ? MUI_COLOR_MAP[color] || color : undefined;

    return (
        <div
            className={cn(
                'grid min-w-0 gap-1 rounded-md px-3 py-2.5 text-sm transition-colors hover:bg-muted/60 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-4',
                className
            )}
        >
            <span className="wrap-break-word font-medium text-muted-foreground">
                {label}:
            </span>
            <div
                className={cn('min-w-0 wrap-break-word text-foreground', valueClassName)}
                style={{
                    ...(resolvedColor ? { color: resolvedColor } : {}),
                    ...(fontWeight !== undefined ? { fontWeight } : {}),
                }}
            >
                {value !== undefined && value !== null && value !== '' ? value : '-'}
            </div>
        </div>
    );
});

DetailItem.displayName = 'DetailItem';

export default DetailItem;
