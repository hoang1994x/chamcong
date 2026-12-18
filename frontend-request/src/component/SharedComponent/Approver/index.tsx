import { useState } from 'react';
import {
    AlertTriangle,
    CalendarCheck,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Clock,
    Hourglass,
    MessageSquare,
    XCircle,
} from 'lucide-react';
import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import LoadingPage from '../LoadingPage';

function Approver() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const loading = useSelector((state: any) => state.requestDetail.loading);
    const error = useSelector((state: any) => state.requestDetail.error);
    const [expanded, setExpanded] = useState(true);

    if (loading) {
        return <LoadingPage />;
    }
    if (error) {
        return <p className="text-sm font-medium text-destructive">Lỗi tải dữ liệu người duyệt: {error}</p>;
    }

    const approvers = Array.isArray(requestDetail?.approvers)
        ? [...requestDetail.approvers].sort((a: any, b: any) => Number(a.step || 0) - Number(b.step || 0))
        : [];

    const totalSteps = approvers.length;
    const approvedCount = approvers.filter((a: any) => a.status === 'approved').length;
    const hasRejected = approvers.some((a: any) => a.status === 'rejected');

    return (
        <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            {/* Tiêu đề & Thu phóng */}
            <div className={cn('flex items-center justify-between gap-2', expanded && 'mb-3')}>
                <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-[15px] font-bold text-slate-800">
                        TIẾN TRÌNH XÉT DUYỆT
                    </h3>
                    {totalSteps > 0 && (
                        <Badge
                            variant="outline"
                            className={cn(
                                'text-xs font-semibold',
                                hasRejected
                                    ? 'border-destructive/40 bg-danger-soft text-destructive'
                                    : approvedCount === totalSteps
                                    ? 'border-success/40 bg-success-soft text-success'
                                    : 'border-primary/40 bg-accent text-primary',
                            )}
                        >
                            {approvedCount}/{totalSteps} hoàn tất
                        </Badge>
                    )}
                </div>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setExpanded(!expanded)}
                    aria-label={expanded ? 'Thu gọn tiến trình xét duyệt' : 'Mở rộng tiến trình xét duyệt'}
                    aria-expanded={expanded}
                    className="text-slate-500"
                >
                    {expanded ? <ChevronUp className="size-4" aria-hidden="true" /> : <ChevronDown className="size-4" aria-hidden="true" />}
                </Button>
            </div>

            {expanded && (
                <div>
                    {/* Banner Tiến trình tóm tắt */}
                    <div
                        className={cn(
                            'mb-4 flex items-center justify-between rounded-lg bg-linear-to-br p-3',
                            hasRejected
                                ? 'from-red-50 to-red-100 text-red-800'
                                : approvedCount === totalSteps && totalSteps > 0
                                ? 'from-green-50 to-green-100 text-green-800'
                                : 'from-sky-50 to-sky-100 text-sky-800',
                        )}
                    >
                        <div className="flex items-center gap-2">
                            {hasRejected ? (
                                <XCircle className="size-5 shrink-0 text-red-500" aria-hidden="true" />
                            ) : approvedCount === totalSteps && totalSteps > 0 ? (
                                <CheckCircle2 className="size-5 shrink-0 text-green-500" aria-hidden="true" />
                            ) : (
                                <Clock className="size-5 shrink-0 text-sky-600" aria-hidden="true" />
                            )}
                            <span className="text-[13px] font-semibold">
                                {hasRejected
                                    ? 'Đề xuất đã bị từ chối phê duyệt'
                                    : approvedCount === totalSteps && totalSteps > 0
                                    ? 'Đề xuất đã được duyệt hoàn tất tất cả các cấp'
                                    : `Đang trong tiến trình duyệt (${approvedCount}/${totalSteps} cấp)`}
                            </span>
                        </div>
                    </div>

                    {/* Danh sách người duyệt từng cấp */}
                    <div className="flex flex-col gap-3">
                        {approvers.map((approver: any, index: number) => {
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
                                <div
                                    key={approver.id || index}
                                    className={cn(
                                        'rounded-lg border p-3 transition-all duration-200 hover:border-slate-300 hover:shadow-xs',
                                        isApproved
                                            ? 'border-green-200 bg-[#fafffb]'
                                            : isRejected
                                            ? 'border-red-200 bg-[#fff8f8]'
                                            : isOverdue
                                            ? 'border-orange-200 bg-card'
                                            : 'border-slate-200 bg-card',
                                    )}
                                >
                                    <div className="flex items-start gap-3">
                                        {/* Cột Avatar & Badge cấp */}
                                        <div className="relative shrink-0">
                                            <Avatar className="size-[42px]">
                                                <AvatarImage src={userObj.avatar} alt={userName} />
                                                <AvatarFallback
                                                    className={cn(
                                                        'text-sm font-semibold text-white',
                                                        isApproved
                                                            ? 'bg-green-500'
                                                            : isRejected
                                                            ? 'bg-red-500'
                                                            : 'bg-blue-500',
                                                    )}
                                                >
                                                    {userName.charAt(0)}
                                                </AvatarFallback>
                                            </Avatar>
                                        </div>

                                        {/* Cột Thông tin chi tiết */}
                                        <div className="min-w-0 flex-1">
                                            <div className="mb-1 flex flex-wrap items-center gap-2">
                                                <Badge
                                                    variant="secondary"
                                                    className="h-5 rounded-full bg-slate-100 px-2 text-[11px] font-bold text-slate-600"
                                                >
                                                    Cấp {approver.step}
                                                </Badge>
                                                <span className="text-sm font-semibold text-slate-900">
                                                    {userName}
                                                </span>
                                                {(userPosition || userDept) && (
                                                    <span className="text-xs text-slate-500">
                                                        ({userPosition}{userDept})
                                                    </span>
                                                )}
                                            </div>

                                            {/* Trạng thái duyệt & Thời gian */}
                                            <div className="mt-1 flex flex-wrap items-center gap-3">
                                                {isApproved && (
                                                    <div className="flex items-center gap-1 text-green-600">
                                                        <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                                                        <span className="text-xs font-semibold">
                                                            Đã duyệt{' '}
                                                            {approver.approved_at
                                                                ? `lúc ${dayjs(approver.approved_at).format('HH:mm DD/MM/YYYY')}`
                                                                : ''}
                                                        </span>
                                                    </div>
                                                )}

                                                {isRejected && (
                                                    <div className="flex items-center gap-1 text-red-600">
                                                        <XCircle className="size-4 shrink-0" aria-hidden="true" />
                                                        <span className="text-xs font-semibold">
                                                            Từ chối{' '}
                                                            {approver.approved_at
                                                                ? `lúc ${dayjs(approver.approved_at).format('HH:mm DD/MM/YYYY')}`
                                                                : ''}
                                                        </span>
                                                    </div>
                                                )}

                                                {isPending && (
                                                    <div className="flex items-center gap-1 text-sky-600">
                                                        <Hourglass className="size-3.5 shrink-0" aria-hidden="true" />
                                                        <span className="text-xs font-semibold">
                                                            Đang chờ duyệt
                                                        </span>
                                                    </div>
                                                )}

                                                {/* Hạn duyệt (Deadline) */}
                                                {approver.deadline && (
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <div
                                                                className={cn(
                                                                    'flex items-center gap-1 rounded px-2 py-0.5 text-xs',
                                                                    isOverdue
                                                                        ? 'bg-red-100 font-bold text-red-600'
                                                                        : 'bg-slate-50 font-medium text-slate-500',
                                                                )}
                                                            >
                                                                {isOverdue ? (
                                                                    <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                                                                ) : (
                                                                    <CalendarCheck className="size-3.5 shrink-0" aria-hidden="true" />
                                                                )}
                                                                <span>
                                                                    {isOverdue ? 'Quá hạn: ' : 'Hạn duyệt: '}
                                                                    {dayjs(approver.deadline).format('HH:mm DD/MM/YYYY')}
                                                                </span>
                                                            </div>
                                                        </TooltipTrigger>
                                                        <TooltipContent>
                                                            {`Thời hạn duyệt tối đa cho cấp ${approver.step}`}
                                                        </TooltipContent>
                                                    </Tooltip>
                                                )}
                                            </div>

                                            {/* Ghi chú khi phê duyệt / từ chối */}
                                            {approver.note && (
                                                <div
                                                    className={cn(
                                                        'mt-2 rounded border-l-[3px] p-2',
                                                        isRejected
                                                            ? 'border-red-500 bg-red-50'
                                                            : 'border-slate-400 bg-slate-50',
                                                    )}
                                                >
                                                    <p className="flex items-start gap-1.5 text-xs italic text-slate-700">
                                                        <MessageSquare className="mt-0.5 size-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                                                        <span>Ghi chú: {approver.note}</span>
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {approvers.length === 0 && (
                            <p className="py-4 text-center text-[13px] text-slate-400">
                                Chưa có cấp phê duyệt nào được thiết lập cho đề xuất này.
                            </p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default Approver;
