import {
    CheckCircle2,
    CircleCheckBig,
    Clock,
    Loader2,
    MailCheck,
    PlusCircle,
    XCircle,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import { format } from 'date-fns';

function Progress() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const loading = useSelector((state: any) => state.requestDetail.loading);
    const error = useSelector((state: any) => state.requestDetail.error);

    const formatDateTime = (dateString: any) => {
        if (!dateString) return '';
        try {
            return format(new Date(dateString), 'HH:mm:ss dd-MM-yyyy');
        } catch (err) {
            console.error('Invalid date format:', err);
            return '';
        }
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'created':
                return <PlusCircle className="size-5 text-primary" aria-hidden="true" />;
            case 'approved':
                return <CheckCircle2 className="size-5 text-success" aria-hidden="true" />;
            case 'rejected':
                return <XCircle className="size-5 text-destructive" aria-hidden="true" />;
            case 'received':
                return <MailCheck className="size-5 text-info" aria-hidden="true" />;
            case 'completed':
                return <CircleCheckBig className="size-5 text-purple-600" aria-hidden="true" />;
            case 'pending':
                return <Clock className="size-5 text-warning" aria-hidden="true" />;
            case 'cancelled':
                return <XCircle className="size-5 text-destructive" aria-hidden="true" />;
            default:
                return <Clock className="size-5 text-slate-400" aria-hidden="true" />;
        }
    };

    const buildActivities = () => {
        const activities: any[] = [];

        if (!requestDetail?.requestor) return activities;

        try {
            // Add creation activity
            activities.push({
                id: 'creation',
                status: 'created',
                title: `${requestDetail.requestor.name || 'Unknown'} (${
                    requestDetail.requestor.department || 'Unknown'
                })`,
                action: 'đã tạo yêu cầu vào lúc',
                timestamp: formatDateTime(requestDetail.createAt),
                sortDate: new Date(requestDetail.createAt),
            });

            // Add approver activities - chỉ hiển thị khi có trạng thái approved/rejected
            requestDetail.approvers?.forEach((approver: any) => {
                if (!approver) return;

                // Chỉ thêm activity nếu approver đã có action (approved hoặc rejected)
                if (approver.status === 'approved' || approver.status === 'rejected') {
                    activities.push({
                        id: approver.id || `approver-${activities.length + 1}`,
                        status: approver.status,
                        title: `${approver.approver?.name || 'Unknown'} (Bước ${approver.step || '?'})`,
                        action: `${approver.status === 'approved' ? 'đã chấp nhận' : 'đã từ chối'} yêu cầu vào lúc`,
                        timestamp: formatDateTime(approver.approved_at),
                        sortDate: new Date(approver.approved_at),
                        note: approver.note || '',
                    });
                }
            });

            // Add cancellation activity - Sửa lại logic này
            if (requestDetail.requestStatus?.isCanceled && requestDetail.requestStatus?.canceledByUser) {
                activities.push({
                    id: 'cancelled',
                    status: 'cancelled',
                    title: `${requestDetail.requestStatus.canceledByUser.name || 'Unknown'} (${
                        requestDetail.requestor.department || 'Unknown'
                    })`,
                    action: 'đã hủy yêu cầu vào lúc',
                    timestamp: formatDateTime(requestDetail.requestStatus.canceled_at),
                    sortDate: new Date(requestDetail.requestStatus.canceled_at),
                    note: requestDetail.requestStatus.cancel_reason || '',
                });
            }

            // Add receiver activity if request is received
            if (requestDetail.isReceived && requestDetail.receiver) {
                activities.push({
                    id: 'received',
                    status: 'received',
                    title: `${requestDetail.receiver.name || 'Unknown'} (${
                        requestDetail.receiver.department || 'Unknown'
                    })`,
                    action: 'đã tiếp nhận yêu cầu vào lúc',
                    timestamp: formatDateTime(requestDetail.received_at),
                    sortDate: new Date(requestDetail.received_at),
                });
            }

            // Add completer activity if request is completed
            if (requestDetail.isCompleted) {
                const completionDate = requestDetail.completed_at || requestDetail.updateAt;

                if (requestDetail.completer) {
                    // Case 1: Completer exists
                    activities.push({
                        id: 'completion',
                        status: 'completed',
                        title: `${requestDetail.completer.name || 'Unknown'} (${
                            requestDetail.completer.department || 'Unknown'
                        })`,
                        action: 'đã đánh dấu hoàn thành yêu cầu vào lúc',
                        timestamp: formatDateTime(completionDate),
                        sortDate: new Date(completionDate),
                    });
                } else {
                    // Case 2: Completer is null but request is completed
                    activities.push({
                        id: 'completion',
                        status: 'completed',
                        title: 'Hệ thống',
                        action: 'đã tự động đánh dấu hoàn thành yêu cầu vào lúc',
                        timestamp: formatDateTime(completionDate),
                        sortDate: new Date(completionDate),
                    });
                }
            }

            // Sắp xếp activities theo thời gian (từ cũ đến mới)
            activities.sort((a, b) => a.sortDate.getTime() - b.sortDate.getTime());
        } catch (err) {
            console.error('Error building activities:', err);
        }

        return activities;
    };

    if (loading) {
        return (
            <div className="rounded-lg bg-card p-6">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="size-6 animate-spin text-primary" aria-hidden="true" />
                    <span className="text-sm text-muted-foreground">Đang tải thông tin...</span>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="rounded-lg bg-card p-6">
                <p className="text-sm text-destructive">Có lỗi xảy ra: {error}</p>
            </div>
        );
    }

    if (!requestDetail) {
        return (
            <div className="rounded-lg bg-card p-6">
                <p className="text-sm text-muted-foreground">Không có thông tin hoạt động</p>
            </div>
        );
    }

    return (
        <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <h3 className="mb-5 text-[15px] font-bold text-slate-800">
                LỊCH SỬ HOẠT ĐỘNG
            </h3>

            <div className="relative flex flex-col gap-5 before:absolute before:top-3 before:bottom-3 before:left-[11px] before:z-0 before:w-0.5 before:bg-slate-200">
                {buildActivities().map((activity) => (
                    <div key={activity.id} className="relative z-1 flex items-start gap-3.5">
                        <div className="flex shrink-0 rounded-full bg-card p-0.5">
                            {getStatusIcon(activity.status)}
                        </div>
                        <div className="flex-1 rounded-lg border border-slate-100 bg-slate-50 p-3">
                            <p className="mb-1 text-[13.5px] font-bold text-slate-900">
                                {activity.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs text-slate-600">{activity.action}</span>
                                {activity.timestamp && (
                                    <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-600">
                                        {activity.timestamp}
                                    </span>
                                )}
                            </div>
                            {activity.note && (
                                <p className="mt-2 text-xs italic text-slate-500">
                                    {activity.status === 'cancelled' ? 'Lý do hủy: ' : 'Ghi chú: '}
                                    {activity.note}
                                </p>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default Progress;
