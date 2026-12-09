import { useSelector } from 'react-redux';
import { format } from 'date-fns';
import { formatWorkingTime } from '../../../../utils/timeCalculator';

const DetailItem = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="grid min-w-0 items-start gap-1 py-2 text-sm sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-4">
        <span className="text-muted-foreground">{label}</span>
        <span className="wrap-break-word text-foreground">{value}</span>
    </div>
);

export default function TaskConfirmDetail() {
    const requestDetail = useSelector((state) => state.requestDetail.requestDetailvalue);

    const formatDate = (dateString) => {
        return dateString ? format(new Date(dateString), 'dd/MM/yyyy HH:mm') : '-';
    };

    // Safe access to nested properties;
    const leaveStart = requestDetail?.taskRegistration?.start_time;
    const leaveEnd = requestDetail?.taskRegistration?.end_time;
    const leaveHours = requestDetail?.taskRegistration?.hours || 0;
    const leaveReason = requestDetail?.taskRegistration?.reason || '-';

    return (
        <>
            <DetailItem label="Thời gian bắt đầu" value={formatDate(leaveStart)} />
            <DetailItem label="Thời gian kết thúc" value={formatDate(leaveEnd)} />
            <DetailItem label="Số giờ xác nhận" value={formatWorkingTime(leaveHours)} />
            <DetailItem label="Lý do xác nhận" value={leaveReason} />
        </>
    );
}
