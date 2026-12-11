import { useSelector } from 'react-redux';
import { format } from 'date-fns';

const DetailItem = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="grid min-w-0 items-start gap-1 py-2 text-sm sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-4">
        <span className="text-muted-foreground">{label}</span>
        <span className="wrap-break-word text-foreground">{value}</span>
    </div>
);

export default function DocumentEditDetail() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);

    const documentEdit = requestDetail?.documentEditRequest || {};

    const formatDate = (dateString?: string) => {
        return dateString ? format(new Date(dateString), 'dd/MM/yyyy') : '-';
    };

    return (
        <>
            <DetailItem label="Loại yêu cầu" value={documentEdit.type || '-'} />
            <DetailItem label="Tên tài liệu" value={documentEdit.document_name || '-'} />
            <DetailItem label="Lý do chỉnh sửa/biên soạn" value={documentEdit.reason || '-'} />
            <DetailItem label="Hạn hoàn thành" value={formatDate(documentEdit.deadline)} />
        </>
    );
}
