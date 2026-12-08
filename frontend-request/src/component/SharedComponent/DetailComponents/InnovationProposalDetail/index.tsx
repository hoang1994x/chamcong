import { Stack, Typography } from '@mui/material';
import { useSelector } from 'react-redux';

const DetailItem = ({ label, value }) => (
    <Stack direction="row" spacing={2} sx={{ py: 1 }}>
        <Typography
            sx={{
                width: 140,
                color: 'text.secondary',
                fontSize: '1.4rem',
            }}
        >
            {label}
        </Typography>
        <Typography sx={{ fontSize: '1.4rem' }}>{value || '-'}</Typography>
    </Stack>
);

const getDetails = (requestDetail) => {
    return (
        requestDetail?.InnovationProposal ||
        requestDetail?.innovationProposal ||
        requestDetail?.innovation_proposal ||
        requestDetail?.details ||
        {}
    );
};

export default function InnovationProposalDetail() {
    const requestDetail = useSelector((state) => state.requestDetail.requestDetailvalue);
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
