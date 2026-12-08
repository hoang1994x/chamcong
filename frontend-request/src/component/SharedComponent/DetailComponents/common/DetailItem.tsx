import React from 'react';
import { Stack, Typography } from '@mui/material';

export interface DetailItemProps {
    label: string;
    value?: React.ReactNode;
    color?: string;
    fontWeight?: number | string;
}

export const DetailItem: React.FC<DetailItemProps> = React.memo(({
    label,
    value,
    color,
    fontWeight,
}) => (
    <Stack direction="row" spacing={2} sx={{ py: 1 }}>
        <Typography
            sx={{
                minWidth: 120,
                maxWidth: 200,
                color: 'text.secondary',
                fontSize: '1.4rem',
                wordWrap: 'break-word',
                whiteSpace: 'normal',
                flexShrink: 1,
            }}
        >
            {label}:
        </Typography>
        <Typography
            sx={{
                fontSize: '1.4rem',
                flex: 1,
                wordWrap: 'break-word',
                color: color || 'text.primary',
                fontWeight: fontWeight || 400,
            }}
        >
            {value !== undefined && value !== null && value !== '' ? value : '-'}
        </Typography>
    </Stack>
));

export default DetailItem;
