import { useSelector } from 'react-redux';
import { format } from 'date-fns';

const DetailItem = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="grid min-w-0 items-start gap-1 py-2 text-sm sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-4">
        <span className="text-muted-foreground">{label}</span>
        <span className="wrap-break-word text-foreground">{value}</span>
    </div>
);

export default function AdministrativeDetail() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);

    const administrative = requestDetail?.administrativeRequest || {};

    const formatDate = (dateString?: string) => {
        return dateString ? format(new Date(dateString), 'dd/MM/yyyy') : '-';
    };

    return (
        <>
            <DetailItem label="Số điện thoại" value={administrative.phoneNumber || '-'} />
            <DetailItem label="Mục đích" value={administrative.purpose || '-'} />
            <DetailItem label="Nội dung chi tiết" value={administrative.detailed_content || '-'} />
            <DetailItem label="Hạn mong muốn hoàn thành" value={formatDate(administrative.completion_time)} />
        </>
    );
}
