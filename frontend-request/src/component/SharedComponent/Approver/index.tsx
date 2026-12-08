import React, { useState } from 'react';
import {
    Box,
    Typography,
    Avatar,
    Stack,
    IconButton,
    Chip,
    Tooltip,
    Paper,
    Collapse,
} from '@mui/material';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import HourglassTopIcon from '@mui/icons-material/HourglassTop';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import LoadingPage from '../LoadingPage';

function Approver() {
    const requestDetail = useSelector((state) => state.requestDetail.requestDetailvalue);
    const loading = useSelector((state) => state.requestDetail.loading);
    const error = useSelector((state) => state.requestDetail.error);
    const [expanded, setExpanded] = useState(true);

    if (loading) {
        return <LoadingPage />;
    }
    if (error) {
        return <Typography color="error">Lỗi tải dữ liệu người duyệt: {error}</Typography>;
    }

    const approvers = Array.isArray(requestDetail?.approvers)
        ? [...requestDetail.approvers].sort((a, b) => Number(a.step || 0) - Number(b.step || 0))
        : [];

    const totalSteps = approvers.length;
    const approvedCount = approvers.filter((a) => a.status === 'approved').length;
    const hasRejected = approvers.some((a) => a.status === 'rejected');

    return (
        <Box sx={{ bgcolor: 'background.paper', p: 2.5, borderRadius: 2, boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
            {/* Tiêu đề & Thu phóng */}
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                <Stack direction="row" spacing={1.5} alignItems="center">
                    <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#1e293b' }}>
                        TIẾN TRÌNH XÉT DUYỆT
                    </Typography>
                    {totalSteps > 0 && (
                        <Chip
                            label={`${approvedCount}/${totalSteps} hoàn tất`}
                            size="small"
                            color={hasRejected ? 'error' : approvedCount === totalSteps ? 'success' : 'primary'}
                            variant="outlined"
                            sx={{ fontWeight: 600, fontSize: '1.1rem' }}
                        />
                    )}
                </Stack>
                <IconButton size="small" onClick={() => setExpanded(!expanded)} sx={{ color: '#64748b' }}>
                    {expanded ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                </IconButton>
            </Stack>

            <Collapse in={expanded} timeout="auto">
                {/* Banner Tiến trình tóm tắt */}
                <Box
                    sx={{
                        background: hasRejected
                            ? 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)'
                            : approvedCount === totalSteps && totalSteps > 0
                            ? 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)'
                            : 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
                        p: 1.5,
                        borderRadius: 1.5,
                        mb: 2,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                    }}
                >
                    <Stack direction="row" spacing={1} alignItems="center">
                        {hasRejected ? (
                            <CancelIcon sx={{ color: '#ef4444', fontSize: 20 }} />
                        ) : approvedCount === totalSteps && totalSteps > 0 ? (
                            <CheckCircleIcon sx={{ color: '#22c55e', fontSize: 20 }} />
                        ) : (
                            <AccessTimeIcon sx={{ color: '#0284c7', fontSize: 20 }} />
                        )}
                        <Typography
                            sx={{
                                fontSize: '1.3rem',
                                fontWeight: 600,
                                color: hasRejected ? '#991b1b' : approvedCount === totalSteps && totalSteps > 0 ? '#166534' : '#0369a1',
                            }}
                        >
                            {hasRejected
                                ? 'Đề xuất đã bị từ chối phê duyệt'
                                : approvedCount === totalSteps && totalSteps > 0
                                ? 'Đề xuất đã được duyệt hoàn tất tất cả các cấp'
                                : `Đang trong tiến trình duyệt (${approvedCount}/${totalSteps} cấp)`}
                        </Typography>
                    </Stack>
                </Box>

                {/* Danh sách người duyệt từng cấp */}
                <Stack spacing={2}>
                    {approvers.map((approver, index) => {
                        const isApproved = approver.status === 'approved';
                        const isRejected = approver.status === 'rejected';
                        const isPending = !isApproved && !isRejected;

                        const isOverdue =
                            isPending && approver.deadline && dayjs().isAfter(dayjs(approver.deadline));

                        const userObj = approver.approver || {};
                        const userName = userObj.name || `Người duyệt cấp ${approver.step}`;
                        const userPosition = userObj.position ? `${userObj.position}` : '';
                        const userDept = userObj.department ? ` • ${userObj.department}` : '';

                        return (
                            <Paper
                                key={approver.id || index}
                                elevation={0}
                                sx={{
                                    p: 1.5,
                                    borderRadius: 1.5,
                                    border: '1px solid',
                                    borderColor: isApproved
                                        ? '#bbf7d0'
                                        : isRejected
                                        ? '#fecaca'
                                        : isOverdue
                                        ? '#fed7aa'
                                        : '#e2e8f0',
                                    bgcolor: isApproved
                                        ? '#fafffb'
                                        : isRejected
                                        ? '#fff8f8'
                                        : '#ffffff',
                                    transition: 'all 0.2s ease',
                                    '&:hover': {
                                        borderColor: '#cbd5e1',
                                        boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
                                    },
                                }}
                            >
                                <Stack direction="row" spacing={1.5} alignItems="flex-start">
                                    {/* Cột Avatar & Badge cấp */}
                                    <Box sx={{ position: 'relative' }}>
                                        <Avatar
                                            src={userObj.avatar}
                                            sx={{
                                                width: 42,
                                                height: 42,
                                                fontSize: '1.4rem',
                                                bgcolor: isApproved ? '#22c55e' : isRejected ? '#ef4444' : '#3b82f6',
                                                color: '#fff',
                                            }}
                                        >
                                            {userName.charAt(0)}
                                        </Avatar>
                                    </Box>

                                    {/* Cột Thông tin chi tiết */}
                                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                        <Stack direction="row" alignItems="center" spacing={1} sx={{ flexWrap: 'wrap', mb: 0.5 }}>
                                            <Chip
                                                label={`Cấp ${approver.step}`}
                                                size="small"
                                                sx={{
                                                    height: 20,
                                                    fontSize: '1.1rem',
                                                    fontWeight: 700,
                                                    bgcolor: '#f1f5f9',
                                                    color: '#475569',
                                                }}
                                            />
                                            <Typography sx={{ fontSize: '1.4rem', fontWeight: 600, color: '#0f172a' }}>
                                                {userName}
                                            </Typography>
                                            {(userPosition || userDept) && (
                                                <Typography sx={{ fontSize: '1.2rem', color: '#64748b' }}>
                                                    ({userPosition}{userDept})
                                                </Typography>
                                            )}
                                        </Stack>

                                        {/* Trạng thái duyệt & Thời gian */}
                                        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flexWrap: 'wrap', mt: 0.5 }}>
                                            {isApproved && (
                                                <Stack direction="row" spacing={0.5} alignItems="center" sx={{ color: '#16a34a' }}>
                                                    <CheckCircleIcon sx={{ fontSize: 16 }} />
                                                    <Typography sx={{ fontSize: '1.2rem', fontWeight: 600 }}>
                                                        Đã duyệt {approver.approved_at ? `lúc ${dayjs(approver.approved_at).format('HH:mm DD/MM/YYYY')}` : ''}
                                                    </Typography>
                                                </Stack>
                                            )}

                                            {isRejected && (
                                                <Stack direction="row" spacing={0.5} alignItems="center" sx={{ color: '#dc2626' }}>
                                                    <CancelIcon sx={{ fontSize: 16 }} />
                                                    <Typography sx={{ fontSize: '1.2rem', fontWeight: 600 }}>
                                                        Từ chối {approver.approved_at ? `lúc ${dayjs(approver.approved_at).format('HH:mm DD/MM/YYYY')}` : ''}
                                                    </Typography>
                                                </Stack>
                                            )}

                                            {isPending && (
                                                <Stack direction="row" spacing={0.5} alignItems="center" sx={{ color: '#0284c7' }}>
                                                    <HourglassTopIcon sx={{ fontSize: 15 }} />
                                                    <Typography sx={{ fontSize: '1.2rem', fontWeight: 600 }}>
                                                        Đang chờ duyệt
                                                    </Typography>
                                                </Stack>
                                            )}

                                            {/* Hạn duyệt (Deadline) */}
                                            {approver.deadline && (
                                                <Tooltip title={`Thời hạn duyệt tối đa cho cấp ${approver.step}`}>
                                                    <Stack
                                                        direction="row"
                                                        spacing={0.5}
                                                        alignItems="center"
                                                        sx={{
                                                            color: isOverdue ? '#dc2626' : '#64748b',
                                                            bgcolor: isOverdue ? '#fee2e2' : '#f8fafc',
                                                            px: 1,
                                                            py: 0.2,
                                                            borderRadius: 1,
                                                        }}
                                                    >
                                                        {isOverdue ? (
                                                            <WarningAmberIcon sx={{ fontSize: 14 }} />
                                                        ) : (
                                                            <EventAvailableIcon sx={{ fontSize: 14 }} />
                                                        )}
                                                        <Typography sx={{ fontSize: '1.15rem', fontWeight: isOverdue ? 700 : 500 }}>
                                                            {isOverdue ? 'Quá hạn: ' : 'Hạn duyệt: '}
                                                            {dayjs(approver.deadline).format('HH:mm DD/MM/YYYY')}
                                                        </Typography>
                                                    </Stack>
                                                </Tooltip>
                                            )}
                                        </Stack>

                                        {/* Ghi chú khi phê duyệt / từ chối */}
                                        {approver.note && (
                                            <Box
                                                sx={{
                                                    mt: 1,
                                                    p: 1,
                                                    bgcolor: isRejected ? '#fef2f2' : '#f8fafc',
                                                    borderRadius: 1,
                                                    borderLeft: '3px solid',
                                                    borderColor: isRejected ? '#ef4444' : '#94a3b8',
                                                }}
                                            >
                                                <Typography sx={{ fontSize: '1.2rem', color: '#334155', fontStyle: 'italic' }}>
                                                    💬 Ghi chú: {approver.note}
                                                </Typography>
                                            </Box>
                                        )}
                                    </Box>
                                </Stack>
                            </Paper>
                        );
                    })}

                    {approvers.length === 0 && (
                        <Typography sx={{ fontSize: '1.3rem', color: '#94a3b8', textAlign: 'center', py: 2 }}>
                            Chưa có cấp phê duyệt nào được thiết lập cho đề xuất này.
                        </Typography>
                    )}
                </Stack>
            </Collapse>
        </Box>
    );
}

export default Approver;
