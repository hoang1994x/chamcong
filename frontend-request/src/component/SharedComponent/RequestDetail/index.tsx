import { ChevronDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import { useSelector } from 'react-redux';
import { format } from 'date-fns';
import { useState } from 'react';
import Action from '../Action/MainAction';
import LoadingPage from '../LoadingPage';
import AttachmentsDetail from '../DetailComponents/AttachmentsDetail';
import DynamicDetailViewer from '../DetailComponents/DynamicDetailViewer';
import EquipmentChainCard from '../DetailComponents/EquipmentChainCard';
import OtherAction from '../Action/OtherAction';
import { getRequestDetailComponent, REQUEST_DETAIL_REGISTRY } from '../../../config/requestFormRegistry';

const DetailItem = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="grid min-w-0 gap-1 rounded-md px-3 py-2.5 text-sm hover:bg-muted sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-4">
        <span className="font-semibold text-muted-foreground">{label}</span>
        <span className="min-w-0 break-words font-medium text-foreground">{value}</span>
    </div>
);

function RequestDetail() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const loading = useSelector((state: any) => state.requestDetail.loading);
    const error = useSelector((state: any) => state.requestDetail.error);

    // State for popover
    const [popoverOpen, setPopoverOpen] = useState(false);

    // Loading state
    if (loading) {
        return <LoadingPage />;
    }

    if (error) {
        return (
            <p className="p-6 text-sm text-destructive" role="alert">
                Error: {error}
            </p>
        );
    }

    if (!requestDetail) {
        return <p className="p-6 text-sm text-muted-foreground">No data available</p>;
    }
    const formatDate = (dateString: any) => {
        return dateString ? format(new Date(dateString), 'dd/MM/yyyy HH:mm') : '-';
    };

    // Safe access to nested properties
    const requestorName = requestDetail?.requestor?.name || '-';
    const requestorDept = requestDetail?.requestor?.department || '-';
    const description = requestDetail?.description || '-';
    const requestTypeId = requestDetail?.requestType_id || 0;

    const status = {
        blocked: { label: 'Đã chặn', className: 'bg-slate-600 text-white' },
        canceled: { label: 'Đã huỷ', className: 'bg-slate-500 text-white' },
        approved: { label: 'Đã duyệt', className: 'bg-success-soft text-success' },
        rejected: { label: 'Từ chối', className: 'bg-danger-soft text-destructive' },
    }[requestDetail.status as string] || { label: 'Đang chờ duyệt', className: 'bg-warning-soft text-warning' };

    return (
        <Card className="w-full min-w-0 gap-0 overflow-hidden py-0 shadow-xs">
            <CardHeader className="min-w-0 gap-2 p-4 pb-0 sm:p-6 sm:pb-0">
                <div className="flex min-w-0 items-start justify-between gap-2">
                    <h2 className="min-w-0 break-words text-lg font-extrabold text-foreground">
                        {requestDetail?.requestName || '-'}
                    </h2>
                    {/* Popover for OtherAction */}
                    <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
                        <PopoverTrigger asChild>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                aria-label="Mở menu thao tác mở rộng"
                                aria-expanded={popoverOpen}
                            >
                                <ChevronDown
                                    className={popoverOpen ? 'rotate-180 transition-transform' : 'transition-transform'}
                                    aria-hidden="true"
                                />
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent align="end" className="w-auto min-w-[200px] p-2">
                            <OtherAction onClose={() => setPopoverOpen(false)} />
                        </PopoverContent>
                    </Popover>
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
                    <p>{`Người đề nghị: ${requestorName} (${requestorDept})`}</p>
                    <p className="flex items-center gap-2">
                        Trạng thái: <Badge className={status.className}>{status.label}</Badge>
                    </p>
                </div>
            </CardHeader>

            <CardContent className="min-w-0 p-4 pt-0 sm:p-6 sm:pt-0">
                {/* Content - Always visible */}
                <Separator className="my-4" />

                {/* Action Buttons - LUÔN HIỆN Action, logic ẩn/hiện chuyển sang Action/MainAction */}
                <div className="mb-6">
                    <Action />
                </div>

                {/* Chuỗi liên kết Mua sắm Thiết bị (DK Request <-> CMMS) nếu có */}
                <EquipmentChainCard requestId={requestDetail?.id} />

                {/* Details Section */}
                <h3 className="mb-4 text-base font-bold">THÔNG TIN CHI TIẾT</h3>
                <div className="min-w-0 divide-y divide-border">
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
            </CardContent>
        </Card>
    );
}

export default RequestDetail;
