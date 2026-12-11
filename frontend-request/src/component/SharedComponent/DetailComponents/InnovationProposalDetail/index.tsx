import { useSelector } from 'react-redux';

const DetailItem = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="grid min-w-0 items-start gap-1 py-2 text-sm sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4">
        <span className="text-muted-foreground">{label}</span>
        <span className="wrap-break-word text-foreground">{value || '-'}</span>
    </div>
);

const getDetails = (requestDetail: any) => {
    return (
        requestDetail?.InnovationProposal ||
        requestDetail?.innovationProposal ||
        requestDetail?.innovation_proposal ||
        requestDetail?.details ||
        {}
    );
};

export default function InnovationProposalDetail() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const innovation = getDetails(requestDetail);

    return (
        <>
            <DetailItem label="Tên sáng kiến" value={innovation.innovation_name} />
            <DetailItem label="Người thực hiện" value={innovation.implementer} />
            <DetailItem label="Thời gian thực hiện" value={innovation.implementation_time} />
            <DetailItem label="Chi phí dự kiến" value={innovation.expected_cost} />
            <DetailItem label="Hiệu quả dự kiến" value={innovation.expected_benefit} />
            <DetailItem label="Nội dung chi tiết" value={innovation.description} />
        </>
    );
}
