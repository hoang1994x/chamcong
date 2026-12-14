import { useState, useEffect, useRef, useMemo } from 'react';
import {
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    MailWarning,
    Plus,
    SlidersHorizontal,
    XCircle,
} from 'lucide-react';
import { format, isSameDay } from 'date-fns';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Pagination, PaginationContent, PaginationItem } from '@/components/ui/pagination';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import AddRequestForm from '../../Form/AddRequestForm';
import { useElementWidth } from '../../../hooks/useElementWidth';
import { clearRequestFormData, clearErrors } from '../../../redux/slice/requestFormDataSlice';
import { setPage } from '../../../redux/slice/requestSlice';
import LoadingPage from '../LoadingPage';
import ExportReport from '../Button/ExportReport';
import StationeryItems from '../Button/StationeryItems';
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

const isApproverDeadlineExpired = (approver: any) => {
    if (!approver?.deadline) return false;

    return new Date(approver.deadline) < new Date();
};

const isRequestOverdue = (request: any, userId: any, activeRequestTypeId: any) => {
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
    const [isMobile, setIsMobile] = useState(() =>
        typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false,
    );

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const mql = window.matchMedia('(max-width: 639px)');
        const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
        setIsMobile(mql.matches);
        mql.addEventListener('change', onChange);
        return () => mql.removeEventListener('change', onChange);
    }, []);

    const navigate = useNavigate();
    const [tab, setTab] = useState(0);
    const [openForm, setOpenForm] = useState(false);
    const [openFilter, setOpenFilter] = useState(false);
    const dispatch = useDispatch();
    const reduxOriginalData = useSelector((state: any) => state.request.originalData);
    const reduxLoading = useSelector((state: any) => state.request.loading);
    const totalPages = useSelector((state: any) => state.request.totalPages);
    const total = useSelector((state: any) => state.request.total);
    const page = useSelector((state: any) => state.request.page);
    const requestTypeId = useSelector((state: any) => state.requestId.requestTypeId);
    const requestId = useSelector((state: any) => state.requestId.requestId);
    const user = useSelector((state: any) => state.user.userInfo);
    const pageSize = useSelector((state: any) => state.request.pageSize);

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
        const nextOpen = !openForm;
        setOpenForm(nextOpen);
        if (!openForm) {
            dispatch(clearRequestFormData());
            dispatch(clearErrors());
        }
    };

    // đóng mở bộ lọc
    const handleToggleFilter = () => {
        setOpenFilter((prev) => !prev);
    };

    // Thêm hàm getStatusConfig để xử lý style và label theo requestStatus
    const getStatusConfig = (status: string, requestStatus: any) => {
        if (requestStatus?.isBlocked) {
            return {
                label: 'Đã khóa',
                className: 'bg-slate-100 text-slate-600 border-slate-200',
            };
        }
        if (requestStatus?.isCanceled || status === 'canceled') {
            return {
                label: 'Đã hủy',
                className: 'bg-slate-100 text-slate-500 border-slate-200',
            };
        }
        switch (status) {
            case 'approved':
                return {
                    label: 'Chấp nhận',
                    className: 'bg-success-soft text-success border-success/20',
                };
            case 'rejected':
                return {
                    label: 'Từ chối',
                    className: 'bg-danger-soft text-destructive border-destructive/20',
                };
            case 'pending':
            default:
                return {
                    label: 'Chờ duyệt',
                    className: 'bg-warning-soft text-warning border-warning/20',
                };
        }
    };

    // Hàm tạo badge icon cho trạng thái approver
    const getApproverBadgeIcon = (status: string) => {
        switch (status) {
            case 'approved':
                return (
                    <CheckCircle2
                        className="size-3.5 rounded-full bg-background text-emerald-600"
                        aria-hidden="true"
                    />
                );
            case 'rejected':
                return (
                    <XCircle
                        className="size-3.5 rounded-full bg-background text-destructive"
                        aria-hidden="true"
                    />
                );
            default:
                return null;
        }
    };

    // Hàm lấy trạng thái tiếp nhận - Cập nhật để bỏ icon và hiển thị cho cả trường hợp
    const getReceiveStatus = (request: any) => {
        if (!request.isReceived) {
            return {
                icon: <MailWarning className="size-4 text-warning" aria-hidden="true" />,
                label: 'Chưa tiếp nhận',
                colorClass: 'text-warning',
            };
        }
        return {
            icon: null, // Bỏ icon
            label: 'Đã tiếp nhận',
            colorClass: 'text-success',
        };
    };

    // Hàm nhóm requests theo ngày
    const groupRequestsByDate = (items: any[]) => {
        const groups: { date: Date; requests: any[] }[] = [];
        let currentDate: Date | null = null;
        let currentGroup: any[] = [];

        items.forEach((request) => {
            const requestDate = new Date(request.createAt);

            if (!currentDate || !isSameDay(currentDate, requestDate)) {
                // Nếu có group trước đó, push vào groups
                if (currentGroup.length > 0 && currentDate) {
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
        if (currentGroup.length > 0 && currentDate) {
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
        <div className="sticky top-0 z-10 flex items-center gap-2 border-y border-border bg-muted px-5 py-2">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            <span className="text-xs font-bold tracking-wide text-foreground/80">
                Ngày {format(date, 'dd/MM/yyyy')}
            </span>
        </div>
    );

    const containerRef = useRef<HTMLDivElement | null>(null);
    const containerWidth = useElementWidth(containerRef);

    // Định nghĩa ngưỡng hiển thị
    const showCreator = containerWidth > 700;
    const showApprovers = containerWidth > 900;
    const showId = containerWidth > 1100;
    const showExportButton = containerWidth > 600; // Ngưỡng cho nút xuất báo cáo

    // Đếm số lượng cho từng tab
    const tabCounts: Record<string, number> = {
        'Tất cả': originalData.length,
        'Đang chờ duyệt': originalData.filter((r: any) => r.status === 'pending').length,
        'Đã chấp nhận': originalData.filter((r: any) => r.status === 'approved' && r.isReceived && !r.isCompleted)
            .length,
        'Đã hoàn thành': originalData.filter((r: any) => r.status === 'approved' && r.isCompleted).length,
        'Đã từ chối': originalData.filter((r: any) => r.status === 'rejected').length,
        'Đến lượt duyệt': originalData.filter((request: any) => {
            if (request.status !== 'pending') return false;
            const nextApprover = getNextPendingApprover(getPendingApprovers(request));
            return nextApprover && nextApprover.user_id === user?.id;
        }).length,
        'Quá hạn': originalData.filter((request: any) => isRequestOverdue(request, user?.id, requestTypeId)).length,
        'Đến lượt tiếp nhận': originalData.filter((request: any) => request.status === 'approved' && !request.isReceived)
            .length,
    };

    const isWideForm =
        requestTypeId === REQUEST_TYPE_CODES.STATIONERY ||
        requestTypeId === REQUEST_TYPE_CODES.ADVANCE_CLEARANCE ||
        requestTypeId === REQUEST_TYPE_CODES.BUSINESS_ADVANCE_CLEARANCE ||
        requestTypeId === REQUEST_TYPE_CODES.OFFICE_EQUIPMENT ||
        requestTypeId === REQUEST_TYPE_CODES.DOCUMENT_EDIT ||
        requestTypeId === REQUEST_TYPE_CODES.INVOICE ||
        requestTypeId === REQUEST_TYPE_CODES.RECRUITMENT ||
        requestTypeId === REQUEST_TYPE_CODES.TRAINING;

    return (
        <div ref={containerRef} className="flex h-full flex-col overflow-auto bg-card">
            <div className="flex flex-nowrap items-center justify-between gap-2 bg-card px-3 pt-1">
                <div className="flex min-w-0 flex-1 items-center justify-between overflow-hidden">
                    <Tabs
                        value={String(tab)}
                        onValueChange={(value) => setTab(Number(value))}
                        className="min-w-0 flex-1"
                    >
                        <ScrollArea className="w-full">
                            <TabsList
                                variant="line"
                                className="h-auto w-max justify-start gap-1 rounded-none bg-transparent p-0"
                            >
                                {tabList.map((label, index) => {
                                    const count = tabCounts[label] || 0;
                                    const isSelectedTab = tab === index;
                                    return (
                                        <TabsTrigger
                                            key={label}
                                            value={String(index)}
                                            className="h-11 shrink-0 gap-1.5 rounded-none border-b-2 border-transparent px-3 py-2 text-xs font-semibold text-muted-foreground after:hidden data-[state=active]:border-b-primary data-[state=active]:bg-transparent data-[state=active]:font-bold data-[state=active]:text-primary data-[state=active]:shadow-none"
                                        >
                                            <span>{label}</span>
                                            <Badge
                                                variant="secondary"
                                                className={cn(
                                                    'h-5 min-w-5 rounded-full px-1.5 text-[11px] font-bold',
                                                    isSelectedTab
                                                        ? 'bg-accent text-primary'
                                                        : 'bg-muted text-muted-foreground',
                                                )}
                                            >
                                                {count}
                                            </Badge>
                                        </TabsTrigger>
                                    );
                                })}
                            </TabsList>
                            <ScrollBar orientation="horizontal" />
                        </ScrollArea>
                    </Tabs>

                    {/* Phân trang bên phải */}
                    <Pagination className="mx-0 ml-3 w-auto shrink-0 items-center justify-end gap-2">
                        <span className="text-xs font-semibold whitespace-nowrap text-muted-foreground">
                            {total > 0
                                ? `${(page - 1) * pageSize + 1}-${Math.min(
                                      page * pageSize,
                                      total,
                                  )} / ${total.toLocaleString('vi-VN')}`
                                : '0 bản ghi'}
                        </span>
                        <PaginationContent className="gap-1">
                            <PaginationItem>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    disabled={page <= 1}
                                    onClick={() => dispatch(setPage(page - 1) as any)}
                                    aria-label="Trang trước"
                                >
                                    <ChevronLeft className="size-4" aria-hidden="true" />
                                </Button>
                            </PaginationItem>
                            <PaginationItem>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    disabled={page >= totalPages || total === 0}
                                    onClick={() => dispatch(setPage(page + 1) as any)}
                                    aria-label="Trang tiếp"
                                >
                                    <ChevronRight className="size-4" aria-hidden="true" />
                                </Button>
                            </PaginationItem>
                        </PaginationContent>
                    </Pagination>
                </div>

                <div className="flex min-w-fit shrink-0 items-center gap-2 pb-1">
                    {showExportButton && <StationeryItems />}
                    {showExportButton && <ExportReport />}

                    {typeof requestTypeId === 'number' && requestTypeId > 0 && (
                        <Button
                            type="button"
                            onClick={handleToggleForm}
                            className="rounded-lg font-semibold whitespace-nowrap"
                        >
                            <Plus className="size-4" aria-hidden="true" />
                            {isMobile ? 'Thêm' : 'Tạo đề nghị'}
                        </Button>
                    )}
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="Mở bộ lọc nâng cao"
                        onClick={handleToggleFilter}
                        className="rounded-lg text-muted-foreground hover:text-foreground"
                    >
                        <SlidersHorizontal className="size-4" aria-hidden="true" />
                    </Button>
                </div>
            </div>

            <Separator />

            <Dialog
                open={openForm}
                onOpenChange={(nextOpen) => {
                    if (nextOpen !== openForm) {
                        handleToggleForm();
                    }
                }}
            >
                <DialogContent
                    showCloseButton={false}
                    className={cn(
                        'flex flex-col gap-0 overflow-hidden p-0',
                        isMobile
                            ? 'h-dvh max-h-dvh w-screen max-w-none rounded-none border-0'
                            : isWideForm
                            ? 'max-h-[90dvh] w-[calc(100%-2rem)] sm:max-w-[1200px]'
                            : 'max-h-[90dvh] w-[calc(100%-2rem)] sm:max-w-[900px]',
                    )}
                >
                    <DialogTitle className="sr-only">Tạo đề nghị mới</DialogTitle>
                    <AddRequestForm onClose={handleToggleForm} />
                </DialogContent>
            </Dialog>

            <Sheet open={openFilter} onOpenChange={setOpenFilter}>
                <SheetContent side="right" className="w-[260px] p-4 sm:w-[320px]">
                    <SheetTitle className="sr-only">Bộ lọc nâng cao</SheetTitle>
                    <Filter />
                </SheetContent>
            </Sheet>

            {loading ? (
                <LoadingPage />
            ) : (
                <div className="flex-1 overflow-auto">
                    {/* Render requests grouped by date */}
                    {groupedRequests.map((group) => (
                        <div key={group.date.toISOString()}>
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
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
