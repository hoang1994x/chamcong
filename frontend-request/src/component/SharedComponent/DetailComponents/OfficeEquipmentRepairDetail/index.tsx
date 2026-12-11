import { useSelector } from 'react-redux';
import { format } from 'date-fns';

const DetailItem = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="grid min-w-0 items-start gap-1 py-2 text-sm sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-4">
        <span className="wrap-break-word text-muted-foreground">{label}:</span>
        <span className="wrap-break-word text-foreground">{value}</span>
    </div>
);

export default function OfficeEquipmentRepairDetail() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);

    const repairData = requestDetail?.officeEquipmentRepair;

    const formatDate = (dateString?: string) => {
        if (!dateString) return '-';
        try {
            return format(new Date(dateString), 'dd/MM/yyyy HH:mm');
        } catch {
            return dateString;
        }
    };

    if (!repairData) {
        return <p className="text-sm text-muted-foreground">Không có thông tin sửa chữa thiết bị văn phòng</p>;
    }

    return (
        <div className="flex flex-col gap-1.5">
            <DetailItem label="Tên tài sản" value={repairData.asset_name || '-'} />
            <DetailItem label="Mô tả hư hỏng" value={repairData.damage_description || '-'} />
            <DetailItem label="Vị trí hư hỏng" value={repairData.damage_location || '-'} />
            <DetailItem label="Mức độ khẩn cấp" value={repairData.urgency_level || '-'} />
            <DetailItem label="Thời gian phát hiện" value={formatDate(repairData.detected_at)} />
            <DetailItem label="Số điện thoại liên hệ" value={repairData.requester_phone || '-'} />
            <DetailItem label="Giải pháp đề xuất" value={repairData.proposed_solution || '-'} />
        </div>
    );
}
