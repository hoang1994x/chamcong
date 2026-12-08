import React from 'react';
import { Box, Stack, Typography, Avatar, Chip, AvatarGroup, Badge } from '@mui/material';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import { format } from 'date-fns';

export interface RequestListItemProps {
    request: any;
    isSelected: boolean;
    showCreator: boolean;
    showApprovers: boolean;
    showId: boolean;
    onSelect: (id: string | number) => void;
    getStatusConfig: (status: string, requestStatus: any) => { label: string; bgcolor: string; color: string };
    getReceiveStatus: (request: any) => { label: string; icon: React.ReactNode };
    getApproverBadgeIcon: (status: string) => React.ReactNode;
}

export const RequestListItem: React.FC<RequestListItemProps> = React.memo(({
    request,
    isSelected,
    showCreator,
    showApprovers,
    showId,
    onSelect,
    getStatusConfig,
    getReceiveStatus,
    getApproverBadgeIcon,
}) => {
    const dueDate =
        request.paymentRequest?.due_date || request.advanceMoneyRequest?.due_date
            ? new Date(request.paymentRequest?.due_date || request.advanceMoneyRequest?.due_date)
            : null;

    let dueDateColor = 'primary.main';
    if (request.requestStatus?.isCanceled || request.status === 'canceled') {
        dueDateColor = 'grey.900';
    } else if (dueDate && dueDate < new Date() && !request.isCompleted) {
        dueDateColor = 'error.main';
    }

    const statusConfig = getStatusConfig(request.status, request.requestStatus);
    const receiveStatus = getReceiveStatus(request);

    return (
        <Box
            id={String(request.id)}
            onClick={() => onSelect(request.id)}
            sx={{
                display: 'flex',
                alignItems: 'center',
                py: 1.6,
                px: 2.2,
                borderBottom: '1px solid #F1F5F9',
                borderLeft: isSelected ? '3.5px solid #2563EB' : '3.5px solid transparent',
                transition: 'all 0.16s ease',
                '&:hover': {
                    bgcolor: isSelected ? '#EFF6FF' : '#F8FAFC',
                },
                cursor: 'pointer',
                backgroundColor: isSelected ? '#EFF6FF' : '#FFFFFF',
                minHeight: 62,
            }}
        >
            {/* Tên đề xuất */}
            <Box
                sx={{
                    flex: 2,
                    minWidth: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                }}
            >
                <Stack direction="row" alignItems="center" spacing={1}>
                    <Typography
                        sx={{
                            fontWeight: isSelected ? 700 : 600,
                            fontSize: '1.4rem',
                            color: isSelected ? '#1D4ED8' : '#0F172A',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            maxWidth: '900px',
                            lineHeight: 1.35,
                            wordBreak: 'break-word',
                        }}
                    >
                        {request.requestName}
                    </Typography>
                    {/* Completion Status Icon */}
                    {request.isCompleted && (
                        <TaskAltIcon
                            sx={{
                                fontSize: 16,
                                color: 'info.main',
                                flexShrink: 0,
                            }}
                            titleAccess="Đã hoàn thành"
                        />
                    )}
                    {/* Receive Status Icon */}
                    {request.status === 'approved' && !request.isReceived && (
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                flexShrink: 0,
                            }}
                            title={receiveStatus.label}
                        >
                            {receiveStatus.icon}
                        </Box>
                    )}
                </Stack>
            </Box>

            {/* Hạn thanh toán dưới tên đề xuất */}
            {showCreator && dueDate && (
                <Typography
                    pr={3}
                    pl={3}
                    sx={{
                        fontSize: 13,
                        color: dueDateColor,
                        fontWeight: 600,
                        mt: 0.5,
                    }}
                >
                    {format(dueDate, 'dd/MM/yyyy')}
                </Typography>
            )}

            {/* Người tạo */}
            {showCreator && (
                <Box
                    sx={{
                        minWidth: 180,
                        display: 'flex',
                        alignItems: 'left',
                        justifyContent: 'left',
                    }}
                >
                    <Stack direction="row" spacing={0.5} alignItems="center">
                        <Avatar
                            src={request.requestor?.avatar}
                            sx={{ width: 24, height: 24 }}
                        />
                        <Typography sx={{ fontSize: 13, lineHeight: 1.2 }}>
                            {request.requestor?.name || '-'}
                        </Typography>
                    </Stack>
                </Box>
            )}

            {/* Trạng thái */}
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 2 }}>
                <Chip
                    label={statusConfig.label}
                    size="small"
                    sx={{
                        minWidth: 90,
                        fontSize: 12,
                        bgcolor: statusConfig.bgcolor,
                        color: statusConfig.color,
                        fontWeight: 600,
                        height: 24,
                    }}
                />
            </Box>

            {/* Người phê duyệt */}
            {showApprovers && (
                <Box
                    sx={{
                        minWidth: 100,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <AvatarGroup
                        max={3}
                        sx={{
                            '& .MuiAvatar-root': { width: 24, height: 24, fontSize: 12 },
                        }}
                    >
                        {Array.isArray(request.approvers) &&
                            request.approvers.map((approver: any) => (
                                <Badge
                                    key={approver.id}
                                    overlap="circular"
                                    anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                                    badgeContent={getApproverBadgeIcon(approver.status)}
                                >
                                    <Avatar
                                        src={approver?.approver?.avatar}
                                        alt={approver?.approver?.name || ''}
                                        sx={{
                                            bgcolor:
                                                approver.status === 'pending'
                                                    ? '#e0e0e0'
                                                    : approver.status === 'approved'
                                                    ? '#e8f5e9'
                                                    : '#ffebee',
                                        }}
                                    >
                                        {approver?.approver?.name
                                            ? approver.approver.name.charAt(0)
                                            : ''}
                                    </Avatar>
                                </Badge>
                            ))}
                    </AvatarGroup>
                </Box>
            )}

            {/* ID & Completion/Receive status chips */}
            {showId && (
                <Box
                    sx={{
                        ml: 2,
                        minWidth: 250,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                    }}
                >
                    <Stack direction="row" spacing={1} alignItems="center">
                        <Chip
                            label={request.isCompleted ? 'Hoàn thành' : 'Chưa hoàn thành'}
                            size="small"
                            variant="outlined"
                            sx={{
                                fontSize: 10,
                                color: request.isCompleted ? 'info.main' : 'grey.600',
                                borderColor: request.isCompleted ? 'info.main' : 'grey.400',
                                height: 24,
                            }}
                        />

                        <Chip
                            label={request.isReceived ? 'Đã tiếp nhận' : 'Chưa tiếp nhận'}
                            size="small"
                            variant="outlined"
                            sx={{
                                fontSize: 10,
                                color: request.isReceived ? 'success.main' : 'warning.main',
                                borderColor: request.isReceived ? 'success.main' : 'warning.main',
                                height: 24,
                                ...(request.isReceived
                                    ? {}
                                    : {
                                          animation: 'pulse 2s infinite',
                                          '@keyframes pulse': {
                                              '0%': { opacity: 1 },
                                              '50%': { opacity: 0.6 },
                                              '100%': { opacity: 1 },
                                          },
                                      }),
                            }}
                        />

                        <Typography
                            sx={{
                                fontSize: 12,
                                color: 'text.secondary',
                                minWidth: 40,
                                textAlign: 'right',
                            }}
                        >
                            #{request.id}
                        </Typography>
                    </Stack>
                </Box>
            )}
        </Box>
    );
});

export default RequestListItem;
