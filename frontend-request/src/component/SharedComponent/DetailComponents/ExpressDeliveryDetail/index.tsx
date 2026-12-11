import { useSelector } from 'react-redux';
import { format } from 'date-fns';

const DetailItem = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="grid min-w-0 items-start gap-1 py-2 text-sm sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-4">
        <span className="wrap-break-word text-muted-foreground">{label}:</span>
        <span className="wrap-break-word text-foreground">{value}</span>
    </div>
);

export default function ExpressDeliveryDetail() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);

    // Safe access to express delivery data
    const expressData = requestDetail?.expressDeliveryRequest;

    // Format functions
    const formatDate = (dateString?: string) => {
        if (!dateString) return '-';
        try {
            return format(new Date(dateString), 'dd/MM/yyyy');
        } catch {
            return dateString;
        }
    };

    const getDeliveryMethodLabel = (method?: string) => {
        const methodLabels: Record<string, string> = {
            'Gửi thông thường': '📮 Gửi thông thường',
            'Gửi hỏa tốc': '⚡ Gửi hỏa tốc',
            'Gửi đảm bảo': '🛡️ Gửi đảm bảo',
            'Gửi đi nước ngoài': '🌍 Gửi đi nước ngoài',
        };
        return (method && methodLabels[method]) || method || '-';
    };

    const getItemTypeLabel = (type?: string) => {
        const typeLabels: Record<string, string> = {
            'Giấy tờ': '📄 Giấy tờ',
            'Hàng hoá không phải chất lỏng': '📦 Hàng hoá không phải chất lỏng',
            'Hàng Hoá là chất lỏng': '🧴 Hàng Hoá là chất lỏng',
        };
        return (type && typeLabels[type]) || type || '-';
    };

    const getWeightLabel = (weight?: string) => {
        const weightLabels: Record<string, string> = {
            'Dưới 1kg': '⚖️ Dưới 1kg',
            'Từ 1kg - dưới 3kg': '⚖️ Từ 1kg - dưới 3kg',
            'Từ 3kg - dưới 5kg': '⚖️ Từ 3kg - dưới 5kg',
            'Trên 5kg': '⚖️ Trên 5kg',
        };
        return (weight && weightLabels[weight]) || weight || '-';
    };

    if (!expressData) {
        return <p className="text-sm text-muted-foreground">Không có thông tin chuyển phát nhanh</p>;
    }

    return (
        <>
            <DetailItem label="Loại hàng hóa" value={getItemTypeLabel(expressData.item_type)} />

            <DetailItem label="Trọng lượng" value={getWeightLabel(expressData.item_weight)} />

            <DetailItem label="Hình thức vận chuyển" value={getDeliveryMethodLabel(expressData.delivery_method)} />

            {/* Hiển thị lý do và ngày nhận cho cả "Gửi hỏa tốc" và "Gửi đảm bảo" */}
            {['Gửi hỏa tốc', 'Gửi đảm bảo'].includes(expressData.delivery_method) && (
                <>
                    <DetailItem
                        label={`Lý do gửi ${expressData.delivery_method.toLowerCase()}`}
                        value={expressData.express_reason || '-'}
                    />
                    <DetailItem label="Ngày mong muốn nhận" value={formatDate(expressData.expected_receive_date)} />
                </>
            )}

            <DetailItem label="Đơn vị nhận" value={expressData.receiving_unit || '-'} />

            <DetailItem label="Địa chỉ nhận" value={expressData.receiving_address || '-'} />

            <DetailItem label="Tên người nhận" value={expressData.recipient_name || '-'} />

            <DetailItem label="Số điện thoại người nhận" value={expressData.recipient_phone || '-'} />

            <DetailItem label="Ngày tạo" value={formatDate(expressData.created_at)} />
        </>
    );
}
