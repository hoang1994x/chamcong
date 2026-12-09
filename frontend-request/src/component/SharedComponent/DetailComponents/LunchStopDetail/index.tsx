import { useSelector } from 'react-redux';
import { format } from 'date-fns';

const DetailItem = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="grid min-w-0 items-start gap-1 py-2 text-sm sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-4">
        <span className="text-muted-foreground">{label}</span>
        <span className="wrap-break-word text-foreground">{value}</span>
    </div>
);

export default function LunchStopDetail() {
    const requestDetail = useSelector((state) => state.requestDetail.requestDetailvalue);

    const formatDate = (dateString) => {
        return dateString ? format(new Date(dateString), 'dd/MM/yyyy') : '-';
    };

    // Safe access to nested properties;
    const leaveStart = requestDetail?.lunchStopRequest?.from_date;
    const leaveEnd = requestDetail?.lunchStopRequest?.to_date;
    const leaveReason = requestDetail?.lunchStopRequest?.reason || '-';

    return (
        <>
            <DetailItem label="Từ ngày" value={formatDate(leaveStart)} />
            <DetailItem label="Đến ngày" value={formatDate(leaveEnd)} />
            <DetailItem label="Lý do" value={leaveReason} />
        </>
    );
}
