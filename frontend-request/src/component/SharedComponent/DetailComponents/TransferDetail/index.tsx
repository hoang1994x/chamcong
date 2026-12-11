import { useSelector } from 'react-redux';
import { format } from 'date-fns';
import DetailItem from '../common/DetailItem';

const getDetails = (requestDetail: any) => {
    const details = requestDetail?.transferRequest?.details;
    if (!details) return requestDetail?.transferRequest || {};
    if (typeof details === 'string') {
        try {
            return JSON.parse(details);
        } catch {
            return {};
        }
    }
    return details;
};

export default function TransferDetail() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const transfer = getDetails(requestDetail);

    const formatDate = (dateString?: string) => {
        if (!dateString) return '-';
        try {
            return format(new Date(dateString), 'dd/MM/yyyy');
        } catch {
            return dateString;
        }
    };

    return (
        <>
            <DetailItem label="Nhân viên" value={transfer.employee_name || '-'} />
            <DetailItem label="Ngày vào làm" value={formatDate(transfer.joined_date)} />
            <DetailItem label="Chức danh hiện tại" value={transfer.current_position || '-'} />
            <DetailItem label="Phòng/ban hiện tại" value={transfer.from_department || '-'} />
            <DetailItem label="Chức danh điều chuyển" value={transfer.transfer_position || '-'} />
            <DetailItem label="Thời gian điều chuyển" value={formatDate(transfer.transfer_time)} />
            <DetailItem label="Lý do điều chuyển" value={transfer.transfer_reason || '-'} />
        </>
    );
}
