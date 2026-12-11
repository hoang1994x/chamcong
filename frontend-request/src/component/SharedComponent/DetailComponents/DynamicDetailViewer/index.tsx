import { useSelector } from 'react-redux';
import { format } from 'date-fns';
import DetailItem from '../common/DetailItem';

const formatKeyToLabel = (key: string) => {
    return key
        .replace(/_/g, ' ')
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, (str) => str.toUpperCase())
        .trim();
};

const formatDateIfPossible = (val: unknown) => {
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
    let formData: Record<string, unknown> = {};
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

    const fieldMap: Record<string, string> = {};
    if (Array.isArray(schema?.fields)) {
        schema.fields.forEach((f: any) => {
            const key = f.name || f.key;
            if (key) {
                fieldMap[key] = f.label || key;
            }
        });
    }

    const entries = Object.entries(formData);

    if (entries.length === 0) {
        return (
            <div className="my-2 rounded-lg border border-dashed border-border bg-muted/40 p-4">
                <p className="text-sm italic text-muted-foreground">
                    Không có thông tin chi tiết bổ sung cho đề xuất này.
                </p>
            </div>
        );
    }

    return (
        <div className="divide-y divide-border py-1">
            {entries.map(([key, value]) => {
                const label = fieldMap[key] || formatKeyToLabel(key);
                const displayVal = formatDateIfPossible(value);
                const formattedValue =
                    displayVal !== undefined && displayVal !== null && displayVal !== '' ? String(displayVal) : '-';

                return <DetailItem key={key} label={label} value={formattedValue} fontWeight={500} />;
            })}
        </div>
    );
}
