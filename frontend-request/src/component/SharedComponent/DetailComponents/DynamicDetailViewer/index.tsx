import { Stack, Typography, Box } from '@mui/material';
import { useSelector } from 'react-redux';
import { format } from 'date-fns';

const DetailItem = ({ label, value }) => (
    <Stack direction="row" spacing={2} sx={{ py: 1 }}>
        <Typography
            sx={{
                minWidth: 160,
                color: 'text.secondary',
                fontSize: '1.4rem',
            }}
        >
            {label}:
        </Typography>
        <Typography sx={{ fontSize: '1.4rem', fontWeight: 500 }}>
            {value !== undefined && value !== null && value !== '' ? String(value) : '-'}
        </Typography>
    </Stack>
);

const formatKeyToLabel = (key) => {
    return key
        .replace(/_/g, ' ')
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, (str) => str.toUpperCase())
        .trim();
};

const formatDateIfPossible = (val) => {
    if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val)) {
        try {
            return format(new Date(val), 'dd/MM/yyyy');
        } catch {
            return val;
        }
    }
    return val;
};

export default function DynamicDetailViewer({ requestDetail: propDetail }: { requestDetail?: any }) {
    const reduxDetail = useSelector((state: any) => state.requestDetail?.requestDetailvalue);
    const requestDetail = propDetail || reduxDetail;

    const rawFormData = requestDetail?.formData || requestDetail?.form_data;
    let formData = {};
    if (typeof rawFormData === 'string') {
        try {
            formData = JSON.parse(rawFormData);
        } catch {
            formData = { 'Nội dung': rawFormData };
        }
    } else if (rawFormData && typeof rawFormData === 'object') {
        formData = rawFormData;
    }

    // Lấy schema từ requestType nếu có
    let schema = requestDetail?.requestType?.form_schema;
    if (typeof schema === 'string') {
        try {
            schema = JSON.parse(schema);
        } catch {
            schema = null;
        }
    }

    const fieldMap = {};
    if (Array.isArray(schema?.fields)) {
        schema.fields.forEach((f) => {
            const key = f.name || f.key;
            if (key) {
                fieldMap[key] = f.label || key;
            }
        });
    }

    const entries = Object.entries(formData);

    if (entries.length === 0) {
        return (
            <Box
                sx={{
                    p: 2,
                    my: 1,
                    borderRadius: 1,
                    backgroundColor: '#fafafa',
                    border: '1px dashed #e0e0e0',
                }}
            >
                <Typography sx={{ fontSize: '1.3rem', color: 'text.secondary', fontStyle: 'italic' }}>
                    Không có thông tin chi tiết bổ sung cho đề xuất này.
                </Typography>
            </Box>
        );
    }

    return (
        <Stack spacing={0.5} sx={{ py: 1 }}>
            {entries.map(([key, value]) => {
                const label = fieldMap[key] || formatKeyToLabel(key);
                const displayVal = formatDateIfPossible(value);

                return <DetailItem key={key} label={label} value={displayVal} />;
            })}
        </Stack>
    );
}
