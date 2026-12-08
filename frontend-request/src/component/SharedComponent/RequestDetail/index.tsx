import { Box, Typography, Stack, Divider, Chip, IconButton, Popover } from '@mui/material';
import { useSelector } from 'react-redux';
import { format } from 'date-fns';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { useState } from 'react';
import Action from '../Action/MainAction';
import LoadingPage from '../LoadingPage';
import AttachmentsDetail from '../DetailComponents/AttachmentsDetail';
import DynamicDetailViewer from '../DetailComponents/DynamicDetailViewer';
import OtherAction from '../Action/OtherAction';
import { getRequestDetailComponent, REQUEST_DETAIL_REGISTRY } from '../../../config/requestFormRegistry';

const DetailItem = ({ label, value }: { label: string; value: any }) => (
    <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={{ xs: 0.5, sm: 2 }}
        sx={{
            py: 1.2,
            px: 1.5,
            borderRadius: 1.5,
            '&:hover': { bgcolor: '#F8FAFC' },
        }}
    >
        <Typography
            sx={{
                minWidth: 150,
                color: '#64748B',
                fontWeight: 600,
                fontSize: '1.35rem',
            }}
        >
            {label}
        </Typography>
        <Typography sx={{ fontSize: '1.4rem', fontWeight: 500, color: '#0F172A', flex: 1 }}>
            {value}
        </Typography>
    </Stack>
);

function RequestDetail() {
    const requestDetail = useSelector((state) => state.requestDetail.requestDetailvalue);
    const loading = useSelector((state) => state.requestDetail.loading);
    const error = useSelector((state) => state.requestDetail.error);

    // State for popover
    const [anchorEl, setAnchorEl] = useState(null);

    // Loading state
    if (loading) {
        return <LoadingPage />;
    }

    // Error state
    if (error) {
        return (
            <Box sx={{ p: 3 }}>
                <Typography color="error">Error: {error}</Typography>
            </Box>
        );
    }

    // No data state
    if (!requestDetail) {
        return (
            <Box sx={{ p: 3 }}>
                <Typography>No data available</Typography>
            </Box>
        );
    }

    const formatDate = (dateString) => {
        return dateString ? format(new Date(dateString), 'dd/MM/yyyy HH:mm') : '-';
    };

    // Safe access to nested properties
    const requestorName = requestDetail?.requestor?.name || '-';
    const requestorDept = requestDetail?.requestor?.department || '-';
    const description = requestDetail?.description || '-';
    const requestTypeId = requestDetail?.requestType_id || 0;

    // Handler cho popover
    const handleMoreClick = (event) => {
        setAnchorEl(event.currentTarget);
    };

    const handleClosePopover = () => {
        setAnchorEl(null);
    };

    const open = Boolean(anchorEl);
    const id = open ? 'other-action-popover' : undefined;

    return (
        <Box
            sx={{
                bgcolor: 'background.paper',
                p: 3,
                borderRadius: 3,
                border: '1px solid #E2E8F0',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
            }}
        >
            {/* Title Section with ExpandMore Button */}
            <Box sx={{ mb: 2.5 }}>
                <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={1}>
                    <Typography
                        sx={{
                            fontSize: '1.85rem',
                            fontWeight: 800,
                            color: '#0F172A',
                            letterSpacing: '-0.015em',
                            mb: 1,
                            flex: 1,
                        }}
                    >
                        {requestDetail?.requestName || '-'}
                    </Typography>

                    <IconButton
                        onClick={handleMoreClick}
                        aria-label="Mở menu thao tác mở rộng"
                        sx={{
                            color: '#334155',
                            bgcolor: '#F8FAFC',
                            border: '1px solid #E2E8F0',
                            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
                            transition: 'all 0.25s ease-in-out',
                            '&:hover': { bgcolor: '#EFF6FF', color: '#2563EB', borderColor: '#BFDBFE' },
                        }}
                        size="small"
                        aria-describedby={id}
                    >
                        <ExpandMoreIcon sx={{ fontSize: '2rem' }} />
                    </IconButton>
                </Stack>

                <Stack direction="row" spacing={3} alignItems="center" sx={{ mb: 1 }}>
                    <Typography
                        sx={{
                            fontSize: '1.4rem',
                            color: 'text.secondary',
                        }}
                    >
                        {`Người đề nghị: ${requestorName} (${requestorDept})`}
                    </Typography>

                    <Stack direction="row" spacing={1} alignItems="center">
                        <Typography
                            sx={{
                                fontSize: '1.4rem',
                                color: 'text.secondary',
                            }}
                        >
                            Trạng thái:
                        </Typography>
                        <Chip
                            label={
                                requestDetail.status === 'blocked'
                                    ? 'Đã chặn'
                                    : requestDetail.status === 'canceled'
                                      ? 'Đã huỷ'
                                      : requestDetail.status === 'approved'
                                        ? 'Đã duyệt'
                                        : requestDetail.status === 'rejected'
                                          ? 'Từ chối'
                                          : 'Đang chờ duyệt'
                            }
                            color={
                                requestDetail.status === 'blocked'
                                    ? 'default'
                                    : requestDetail.status === 'canceled'
                                      ? 'default'
                                      : requestDetail.status === 'approved'
                                        ? 'success'
                                        : requestDetail.status === 'rejected'
                                          ? 'error'
                                          : 'warning'
                            }
                            size="small"
                            sx={{
                                fontSize: '1.2rem',
                                bgcolor:
                                    requestDetail.status === 'blocked'
                                        ? '#616161'
                                        : requestDetail.status === 'canceled'
                                          ? '#9e9e9e'
                                          : undefined,
                                color:
                                    requestDetail.status === 'blocked' || requestDetail.status === 'canceled'
                                        ? '#fff'
                                        : undefined,
                                '& .MuiChip-icon': { fontSize: '1.6rem' },
                            }}
                        />
                    </Stack>
                </Stack>
            </Box>

            {/* Popover for OtherAction */}
            <Popover
                id={id}
                open={open}
                anchorEl={anchorEl}
                onClose={handleClosePopover}
                anchorOrigin={{
                    vertical: 'bottom',
                    horizontal: 'right',
                }}
                transformOrigin={{
                    vertical: 'top',
                    horizontal: 'right',
                }}
                sx={{
                    '& .MuiPopover-paper': {
                        p: 1,
                        boxShadow: 3,
                        borderRadius: 2,
                        minWidth: 200,
                    },
                }}
            >
                <OtherAction onClose={handleClosePopover} />
            </Popover>

            {/* Content - Always visible */}
            <Divider sx={{ my: 2 }} />

            {/* Action Buttons - LUÔN HIỆN Action, logic ẩn/hiện chuyển sang Action/MainAction */}
            <Box sx={{ mb: 3 }}>
                <Action />
            </Box>

            {/* Details Section */}
            <Typography variant="h6" sx={{ mb: 2, fontSize: '1.6rem', fontWeight: 'bold' }}>
                THÔNG TIN CHI TIẾT
            </Typography>
            <Stack divider={<Divider />}>
                <DetailItem label="Tên đề nghị" value={requestDetail?.requestName || '-'} />
                <DetailItem label="Ngày đề nghị" value={formatDate(requestDetail?.createAt)} />
                <DetailItem label="Người đề nghị" value={`${requestorName} - ${requestorDept}`} />
                {(() => {
                    const DetailComponent = getRequestDetailComponent(requestTypeId);
                    const hasBuiltInDetail = Boolean(REQUEST_DETAIL_REGISTRY[Number(requestTypeId)]);
                    const rawExtra = requestDetail?.formData || requestDetail?.form_data;
                    const hasExtraFormData =
                        rawExtra &&
                        ((typeof rawExtra === 'object' && Object.keys(rawExtra).length > 0) ||
                            (typeof rawExtra === 'string' && rawExtra.trim() !== '' && rawExtra.trim() !== '{}'));
                    return (
                        <>
                            {DetailComponent ? <DetailComponent /> : null}
                            {hasBuiltInDetail && hasExtraFormData ? <DynamicDetailViewer /> : null}
                        </>
                    );
                })()}
                <DetailItem label="Mô tả" value={description} />
                <AttachmentsDetail />
            </Stack>
        </Box>
    );
}

export default RequestDetail;
