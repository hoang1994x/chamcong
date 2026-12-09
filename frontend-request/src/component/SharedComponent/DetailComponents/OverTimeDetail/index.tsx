import { useSelector } from 'react-redux';
import { format } from 'date-fns';

const DetailItem = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="grid min-w-0 items-start gap-1 py-2 text-sm sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-4">
        <span className="text-muted-foreground">{label}</span>
        <span className="wrap-break-word text-foreground">{value}</span>
    </div>
);

export default function OverTimeRequestDetail() {
    const requestDetail = useSelector((state) => state.requestDetail.requestDetailvalue);

    const formatDate = (dateString) => {
        return dateString ? format(new Date(dateString), 'dd/MM/yyyy HH:mm') : '-';
    };

    // Safe access to nested properties;
    const startTime = requestDetail?.overtimeRegistration?.start_time;
    const endTime = requestDetail?.overtimeRegistration?.end_time;
    const overTimeHours = requestDetail?.overtimeRegistration?.hours || 0;
    const overTimeReason = requestDetail?.overtimeRegistration?.reason || '-';

    return (
        <>
            <DetailItem label="Thời gian bắt đầu:" value={formatDate(startTime)} />
            <DetailItem label="Thời gian kết thúc:" value={formatDate(endTime)} />
            <DetailItem label="Số giờ làm thêm:" value={`${overTimeHours} giờ`} />
            <DetailItem label="Nội dung công việc:" value={overTimeReason} />
        </>
    );
}
