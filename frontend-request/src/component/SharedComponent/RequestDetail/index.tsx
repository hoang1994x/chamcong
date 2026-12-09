import { Popover } from '@mui/material';
import { ChevronDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useSelector } from 'react-redux';
import { format } from 'date-fns';
import { useState } from 'react';
import Action from '../Action/MainAction';
import LoadingPage from '../LoadingPage';
import AttachmentsDetail from '../DetailComponents/AttachmentsDetail';
import DynamicDetailViewer from '../DetailComponents/DynamicDetailViewer';
import OtherAction from '../Action/OtherAction';
import { getRequestDetailComponent, REQUEST_DETAIL_REGISTRY } from '../../../config/requestFormRegistry';

const DetailItem = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="grid min-w-0 gap-1 rounded-md px-3 py-2.5 text-sm hover:bg-muted sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-4">
        <span className="font-semibold text-muted-foreground">{label}</span>
        <span className="wrap-break-word font-medium text-foreground">{value}</span>
    </div>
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

    if (error) {
        return <p className="p-6 text-sm text-destructive" role="alert">Error: {error}</p>;
    }

    if (!requestDetail) {
        return <p className="p-6 text-sm text-muted-foreground">No data available</p>;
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
    const status = {
        blocked: { label: 'Đã chặn', className: 'bg-slate-600 text-white' },
        canceled: { label: 'Đã huỷ', className: 'bg-slate-500 text-white' },
        approved: { label: 'Đã duyệt', className: 'bg-success-soft text-success' },
        rejected: { label: 'Từ chối', className: 'bg-danger-soft text-destructive' },
    }[requestDetail.status] || { label: 'Đang chờ duyệt', className: 'bg-warning-soft text-warning' };

    return (
        <section className="rounded-xl border border-border bg-card p-4 shadow-xs sm:p-6">
            <header className="grid gap-2">
                <div className="flex items-start justify-between gap-2">
                    <h2 className="min-w-0 wrap-break-word text-lg font-extrabold text-foreground">{requestDetail?.requestName || '-'}</h2>
                    <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={handleMoreClick}
                        aria-label="Mở menu thao tác mở rộng"
                        aria-expanded={open}
                        aria-describedby={id}
                    >
                        <ChevronDown className={open ? 'rotate-180 transition-transform' : 'transition-transform'} aria-hidden="true" />
                    </Button>
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
                    <p>{`Người đề nghị: ${requestorName} (${requestorDept})`}</p>
                    <p className="flex items-center gap-2">Trạng thái: <Badge className={status.className}>{status.label}</Badge></p>
                </div>
            </header>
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
            <Separator className="my-4" />

            {/* Action Buttons - LUÔN HIỆN Action, logic ẩn/hiện chuyển sang Action/MainAction */}
            <div className="mb-6">
                <Action />
            </div>

            {/* Details Section */}
            <h3 className="mb-4 text-base font-bold">THÔNG TIN CHI TIẾT</h3>
            <div className="divide-y divide-border">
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
            </div>
        </section>
    );
}

export default RequestDetail;
