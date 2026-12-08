import { Tabs, Tab, Box, Typography, Stack, Avatar, Chip, AvatarGroup, Dialog, Divider, Badge } from '@mui/material';
import { useState, useEffect, useRef, useMemo } from 'react';
import AddIcon from '@mui/icons-material/Add';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import MarkAsUnreadIcon from '@mui/icons-material/MarkAsUnread';
import Button from '@mui/material/Button';
import { format, isSameDay } from 'date-fns';
import AddRequestForm from '../../Form/AddRequestForm';
import { useSelector, useDispatch } from 'react-redux';
import { fetchRequests } from '../../../redux/slice/requestSlice';
import { useNavigate } from 'react-router-dom';
import { useElementWidth } from '../../../hooks/useElementWidth';
import { clearRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';
import { setRequestData } from '../../../redux/slice/requestSlice';
import LoadingPage from '../LoadingPage';
import useMediaQuery from '@mui/material/useMediaQuery';
import ExportReport from '../Button/ExportReport';
import StationeryItems from '../Button/StationeryItems';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { setPage } from '../../../redux/slice/requestSlice';
import FilterListTwoToneIcon from '@mui/icons-material/FilterListTwoTone';
import Drawer from '@mui/material/Drawer';
import Filter from '../Filter';
import { isApprovalExpiredForApprover, isApprovalLimitedRequestType } from '../../../utils/approvalDeadline';
import { REQUEST_TYPE_CODES } from '../../../constants/requestTypes.constants';
import { useFilteredRequests } from '../../../hooks/useFilteredRequests';
import { useRequestsQuery } from '../../../hooks/queries';
import RequestListItem from './RequestListItem';

const tabList = [
    'Tất cả',
    'Đến lượt duyệt',
    'Quá hạn',
    'Đang chờ duyệt',
    'Đã chấp nhận',
    'Đã hoàn thành',
    'Đã từ chối',
    'Đến lượt tiếp nhận', // Thêm tab mới
];

const getPendingApprovers = (request: any) => {
    if (!Array.isArray(request?.approvers)) return [];

    return request.approvers.filter((approver: any) => approver.status === 'pending');
};

// O(N) single-pass scan without intermediate array allocation
const getNextPendingApprover = (pendingApprovers: any[]) => {
    if (!Array.isArray(pendingApprovers) || pendingApprovers.length === 0) return null;

    let next = null;
    let minStep = Infinity;
    for (let i = 0; i < pendingApprovers.length; i++) {
        const step = Number(pendingApprovers[i].step);
        if (step < minStep) {
            minStep = step;
            next = pendingApprovers[i];
        }
    }
    return next;
};

// O(N) single-pass scan without intermediate array allocation
const getLastPendingApprover = (pendingApprovers: any[]) => {
    if (!Array.isArray(pendingApprovers) || pendingApprovers.length === 0) return null;

    let last = null;
    let maxStep = -Infinity;
    for (let i = 0; i < pendingApprovers.length; i++) {
        const step = Number(pendingApprovers[i].step);
        if (step > maxStep) {
            maxStep = step;
            last = pendingApprovers[i];
        }
    }
    return last;
};

const isApproverDeadlineExpired = (approver) => {
    if (!approver?.deadline) return false;

    return new Date(approver.deadline) < new Date();
};

const isRequestOverdue = (request, userId, activeRequestTypeId) => {
    if (request.status !== 'pending') return false;

    const pendingApprovers = getPendingApprovers(request);
    const nextApprover = getNextPendingApprover(pendingApprovers);
    const approverToCheck =
        nextApprover && nextApprover.user_id === userId ? nextApprover : getLastPendingApprover(pendingApprovers);

    if (!approverToCheck) return false;

    if (isApprovalLimitedRequestType(request?.requestType_id || activeRequestTypeId)) {
        return isApprovalExpiredForApprover(request, approverToCheck);
    }

    return isApproverDeadlineExpired(approverToCheck);
};

export default function Requests() {
    const isMobile = useMediaQuery((theme: any) => theme.breakpoints.down('sm'));

    const navigate = useNavigate();
    const [tab, setTab] = useState(0);
    const [openForm, setOpenForm] = useState(false);
    const [openFilter, setOpenFilter] = useState(false);
    const dispatch = useDispatch();
    const reduxOriginalData = useSelector((state) => state.request.originalData);
    const reduxLoading = useSelector((state) => state.request.loading);
    const totalPages = useSelector((state) => state.request.totalPages);
    const total = useSelector((state) => state.request.total);
    const page = useSelector((state) => state.request.page);
    const requestTypeId = useSelector((state) => state.requestId.requestTypeId);
    const requestId = useSelector((state) => state.requestId.requestId);
    const user = useSelector((state) => state.user.userInfo);
    const pageSize = useSelector((state) => state.request.pageSize);

    // TanStack Query v5 with 1-min stale cache and window focus refetch
    const { data: queryData, isLoading: queryLoading } = useRequestsQuery({
        requestTypeId,
        userId: user?.id,
        page,
        pageSize,
    });

    const originalData = queryData?.result || reduxOriginalData;
    const loading = queryLoading || reduxLoading;

    // O(N) pure computed filtering with search and tab without state mutation
    const requests = useFilteredRequests({
        requests: originalData,
        activeTab: tabList[tab],
        userId: user?.id,
        requestTypeId,
    });

    // Hàm để mở/đóng form
    const handleToggleForm = () => {
        setOpenForm(!openForm);
        if (!openForm) {
            dispatch(clearRequestFormData());
            dispatch(clearErrors());
        }
    };

    // đóng mở bộ lọc
    const handleToggleFilter = () => {
        setOpenFilter(!openFilter);
    };

    // Thêm hàm getStatusConfig để xử lý style và label theo requestStatus
    const getStatusConfig = (status: string, requestStatus: any) => {
        if (requestStatus?.isBlocked) {
            return {
                label: 'Đã khóa',
                bgcolor: '#F1F5F9',
                color: '#475569',
            };
        }
        if (requestStatus?.isCanceled || status === 'canceled') {
            return {
                label: 'Đã hủy',
                bgcolor: '#F1F5F9',
                color: '#64748B',
            };
        }
        switch (status) {
            case 'approved':
                return {
                    label: 'Chấp nhận',
                    bgcolor: '#DCFCE7',
                    color: '#15803D',
                };
            case 'rejected':
                return {
                    label: 'Từ chối',
                    bgcolor: '#FEE2E2',
                    color: '#B91C1C',
                };
            case 'pending':
            default:
                return {
                    label: 'Chờ duyệt',
                    bgcolor: '#FEF3C7',
                    color: '#B45309',
                };
        }
    };

    // Hàm tạo badge icon cho trạng thái approver
    const getApproverBadgeIcon = (status) => {
        switch (status) {
            case 'approved':
                return (
                    <CheckCircleIcon
                        sx={{
                            fontSize: 14,
                            color: '#4caf50',
                            bgcolor: 'white',
                            borderRadius: '50%',
                        }}
                    />
                );
            case 'rejected':
                return (
                    <CancelIcon
                        sx={{
                            fontSize: 14,
                            color: '#f44336',
                            bgcolor: 'white',
                            borderRadius: '50%',
                        }}
                    />
                );
            default:
                return null;
        }
    };

    // Hàm lấy trạng thái tiếp nhận - Cập nhật để bỏ icon và hiển thị cho cả trường hợp
    const getReceiveStatus = (request) => {
        if (!request.isReceived) {
            return {
                icon: <MarkAsUnreadIcon sx={{ fontSize: 16, color: 'warning.main' }} />,
                label: 'Chưa tiếp nhận',
                color: 'warning.main',
            };
        } else {
            return {
                icon: null, // Bỏ icon
                label: 'Đã tiếp nhận',
                color: 'success.main',
            };
        }
    };

    // Hàm nhóm requests theo ngày
    const groupRequestsByDate = (requests) => {
        const groups = [];
        let currentDate = null;
        let currentGroup = [];

        requests.forEach((request) => {
            const requestDate = new Date(request.createAt);

            if (!currentDate || !isSameDay(currentDate, requestDate)) {
                // Nếu có group trước đó, push vào groups
                if (currentGroup.length > 0) {
                    groups.push({
                        date: currentDate,
                        requests: currentGroup,
                    });
                }
                // Tạo group mới
                currentDate = requestDate;
                currentGroup = [request];
            } else {
                // Cùng ngày, thêm vào group hiện tại
                currentGroup.push(request);
            }
        });

        // Đừng quên group cuối cùng
        if (currentGroup.length > 0) {
            groups.push({
                date: currentDate,
                requests: currentGroup,
            });
        }

        return groups;
    };

    const groupedRequests = useMemo(() => {
        return groupRequestsByDate(requests);
    }, [requests]);

    // Component Date Separator
    const DateSeparator = ({ date }: { date: Date }) => (
        <Box
            sx={{
                bgcolor: '#F8FAFC',
                borderTop: '1px solid #E2E8F0',
                borderBottom: '1px solid #E2E8F0',
                py: 0.9,
                px: 2.5,
                position: 'sticky',
                top: 0,
                zIndex: 1,
                display: 'flex',
                alignItems: 'center',
                gap: 1,
            }}
        >
            <Box
                sx={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    bgcolor: '#2563EB',
                }}
            />
            <Typography
                sx={{
                    fontSize: '1.25rem',
                    fontWeight: 700,
                    color: '#334155',
                    letterSpacing: '0.02em',
                }}
            >
                Ngày {format(date, 'dd/MM/yyyy')}
            </Typography>
        </Box>
    );

    const containerRef = useRef(null);
    const containerWidth = useElementWidth(containerRef);

    // Định nghĩa ngưỡng hiển thị
    const showCreator = containerWidth > 700;
    const showApprovers = containerWidth > 900;
    const showId = containerWidth > 1100;
    const showExportButton = containerWidth > 600; // Ngưỡng cho nút xuất báo cáo

    // Đếm số lượng cho từng tab
    const tabCounts = {
        'Tất cả': originalData.length,
        'Đang chờ duyệt': originalData.filter((r) => r.status === 'pending').length,
        'Đã chấp nhận': originalData.filter((r) => r.status === 'approved' && r.isReceived && !r.isCompleted)
            .length,
        'Đã hoàn thành': originalData.filter((r) => r.status === 'approved' && r.isCompleted).length,
        'Đã từ chối': originalData.filter((r) => r.status === 'rejected').length,
        'Đến lượt duyệt': originalData.filter((request) => {
            if (request.status !== 'pending') return false;
            const nextApprover = getNextPendingApprover(getPendingApprovers(request));
            return nextApprover && nextApprover.user_id === user.id;
        }).length,
        'Quá hạn': originalData.filter((request) => isRequestOverdue(request, user.id, requestTypeId)).length,
        'Đến lượt tiếp nhận': originalData.filter((request) => request.status === 'approved' && !request.isReceived)
            .length,
    };

    return (
        <Stack
            ref={containerRef}
            sx={{
                height: '100%',
                overflow: 'auto',
                bgcolor: '#FFFFFF',
            }}
            spacing={0}
        >
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'nowrap',
                    gap: 1,
                    px: 1.5,
                    pt: 0.5,
                    bgcolor: '#FFFFFF',
                }}
            >
                <Box
                    sx={{
                        flex: 1,
                        minWidth: 0,
                        overflow: 'hidden',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                    }}
                >
                    <Tabs
                        value={tab}
                        onChange={(_e, newValue) => setTab(newValue)}
                        variant="scrollable"
                        scrollButtons="auto"
                        allowScrollButtonsMobile
                        sx={{
                            minHeight: 46,
                            '& .MuiTab-root': {
                                minHeight: 46,
                                py: 1,
                                px: 1.5,
                                fontSize: '1.3rem',
                                fontWeight: 600,
                                color: '#64748B',
                                '&.Mui-selected': {
                                    color: '#2563EB',
                                    fontWeight: 700,
                                },
                            },
                        }}
                    >
                        {tabList.map((label, index) => {
                            const count = tabCounts[label] || 0;
                            const isSelectedTab = tab === index;
                            return (
                                <Tab
                                    key={index}
                                    label={
                                        <Stack direction="row" spacing={0.8} alignItems="center">
                                            <span>{label}</span>
                                            <Box
                                                component="span"
                                                sx={{
                                                    px: 0.8,
                                                    py: 0.15,
                                                    borderRadius: '999px',
                                                    fontSize: '1.1rem',
                                                    fontWeight: 700,
                                                    bgcolor: isSelectedTab ? '#DBEAFE' : '#F1F5F9',
                                                    color: isSelectedTab ? '#1D4ED8' : '#64748B',
                                                }}
                                            >
                                                {count}
                                            </Box>
                                        </Stack>
                                    }
                                />
                            );
                        })}
                    </Tabs>
                    {/* Phân trang bên phải */}
                    <Box sx={{ ml: 2, display: 'flex', alignItems: 'center', minWidth: 170 }}>
                        <Typography sx={{ fontSize: '1.25rem', fontWeight: 600, color: '#64748B', mr: 1 }}>
                            {total > 0
                                ? `${(page - 1) * pageSize + 1}-${Math.min(
                                      page * pageSize,
                                      total,
                                  )} / ${total.toLocaleString('vi-VN')}`
                                : '0 bản ghi'}
                        </Typography>
                        <Button
                            size="small"
                            disabled={page <= 1}
                            onClick={() => dispatch(setPage(page - 1))}
                            aria-label="Trang trước"
                            sx={{ minWidth: 32, p: 0.5, borderRadius: 1.5 }}
                        >
                            <ChevronLeftIcon sx={{ fontSize: 20 }} />
                        </Button>
                        <Button
                            size="small"
                            disabled={page >= totalPages || total === 0}
                            onClick={() => dispatch(setPage(page + 1))}
                            aria-label="Trang tiếp"
                            sx={{ minWidth: 32, p: 0.5, borderRadius: 1.5 }}
                        >
                            <ChevronRightIcon sx={{ fontSize: 20 }} />
                        </Button>
                    </Box>
                </Box>

                <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                    sx={{
                        flexShrink: 0,
                        minWidth: 'fit-content',
                    }}
                >
                    {showExportButton && <StationeryItems />}
                    {showExportButton && <ExportReport />}

                    {typeof requestTypeId === 'number' && requestTypeId > 0 && (
                        <Button
                            variant="contained"
                            color="primary"
                            startIcon={<AddIcon aria-hidden="true" />}
                            onClick={handleToggleForm}
                            sx={{
                                fontSize: '1.3rem',
                                fontWeight: 600,
                                whiteSpace: 'nowrap',
                                px: 2,
                                py: 0.8,
                                borderRadius: 2,
                            }}
                        >
                            {isMobile ? 'Thêm' : 'Tạo đề nghị'}
                        </Button>
                    )}
                    <Button
                        variant="outlined"
                        aria-label="Mở bộ lọc nâng cao"
                        sx={{
                            minWidth: 'auto',
                            p: 0.8,
                            borderRadius: 2,
                            borderColor: '#E2E8F0',
                            color: '#475569',
                            '&:hover': { bgcolor: '#F8FAFC', borderColor: '#CBD5E1' },
                        }}
                        onClick={handleToggleFilter}
                    >
                        <FilterListTwoToneIcon sx={{ fontSize: 20 }} />
                    </Button>
                </Stack>
            </Box>

            <Divider sx={{ borderColor: '#E2E8F0' }} />

            <Dialog
                open={openForm}
                onClose={handleToggleForm}
                fullWidth
                fullScreen={isMobile}
                maxWidth={
                    requestTypeId === REQUEST_TYPE_CODES.STATIONERY ||
                    requestTypeId === REQUEST_TYPE_CODES.ADVANCE_CLEARANCE ||
                    requestTypeId === REQUEST_TYPE_CODES.BUSINESS_ADVANCE_CLEARANCE ||
                    requestTypeId === REQUEST_TYPE_CODES.OFFICE_EQUIPMENT ||
                    requestTypeId === REQUEST_TYPE_CODES.DOCUMENT_EDIT ||
                    requestTypeId === REQUEST_TYPE_CODES.INVOICE ||
                    requestTypeId === REQUEST_TYPE_CODES.RECRUITMENT ||
                    requestTypeId === REQUEST_TYPE_CODES.TRAINING
                        ? 'lg'
                        : 'md'
                }
                PaperProps={{
                    sx: {
                        borderRadius: isMobile ? 0 : 3,
                        overflow: 'hidden',
                        maxHeight: isMobile ? '100%' : '92vh',
                    },
                }}
            >
                <AddRequestForm onClose={handleToggleForm} />
            </Dialog>

            <Drawer anchor="right" open={openFilter} onClose={handleToggleFilter}>
                <Box sx={{ width: isMobile ? 250 : 300, p: 2 }} role="presentation">
                    <Filter />
                </Box>
            </Drawer>

            {loading ? (
                <LoadingPage />
            ) : (
                <Box overflow="auto">
                    {/* Render requests grouped by date */}
                    {groupedRequests.map((group) => (
                        <Box key={group.date.toISOString()}>
                            {/* Date Separator */}
                            <DateSeparator date={group.date} />

                            {/* Requests in this date group */}
                            {group.requests.map((request: any) => (
                                <RequestListItem
                                    key={request.id}
                                    request={request}
                                    isSelected={requestId === request.id}
                                    showCreator={showCreator}
                                    showApprovers={showApprovers}
                                    showId={showId}
                                    onSelect={(id) => navigate(`?view=detail&requestid=${id}`)}
                                    getStatusConfig={getStatusConfig}
                                    getReceiveStatus={getReceiveStatus}
                                    getApproverBadgeIcon={getApproverBadgeIcon}
                                />
                            ))}
                        </Box>
                    ))}
                </Box>
            )}
        </Stack>
    );
}
