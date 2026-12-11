import { useSelector } from 'react-redux';
import { format } from 'date-fns';

const DetailItem = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="grid min-w-0 items-start gap-1 py-2 text-sm sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-4">
        <span className="wrap-break-word text-muted-foreground">{label}:</span>
        <span className="wrap-break-word text-foreground">{value}</span>
    </div>
);

export default function NotarizationRequestDetail() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);

    const docData = requestDetail?.notarizationRequest;

    const formatDate = (dateString?: string) => {
        if (!dateString) return '-';
        try {
            return format(new Date(dateString), 'dd/MM/yyyy');
        } catch {
            return dateString;
        }
    };

    if (!docData) {
        return <p className="text-sm text-muted-foreground">Không có thông tin văn bản công chứng, sao y</p>;
    }

    return (
        <div className="flex flex-col gap-1.5">
            <DetailItem label="Loại đề nghị" value={docData.document_type || '-'} />
            <DetailItem label="Tên văn bản/Tóm tắt nội dung" value={docData.document_name || '-'} />
            <DetailItem label="Số công văn" value={docData.official_number || '-'} />
            <DetailItem label="Số bản sao" value={docData.copies || '-'} />
            <DetailItem label="Thời gian cần" value={formatDate(docData.required_time)} />
            <DetailItem label="Mục đích sử dụng" value={docData.purpose || '-'} />
            <DetailItem label="Yêu cầu khác" value={docData.other_requirements || '-'} />
        </div>
    );
}
