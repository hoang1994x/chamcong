import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { format } from 'date-fns';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export interface StatusConfig {
    label: string;
    className: string;
}

export interface ReceiveStatus {
    label: string;
    icon: React.ReactNode;
    colorClass?: string;
}

export interface RequestListItemProps {
    request: any;
    isSelected: boolean;
    showCreator: boolean;
    showApprovers: boolean;
    showId: boolean;
    onSelect: (id: string | number) => void;
    getStatusConfig: (status: string, requestStatus: any) => StatusConfig;
    getReceiveStatus: (request: any) => ReceiveStatus;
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

    let dueDateColorClass = 'text-primary';
    if (request.requestStatus?.isCanceled || request.status === 'canceled') {
        dueDateColorClass = 'text-foreground';
    } else if (dueDate && dueDate < new Date() && !request.isCompleted) {
        dueDateColorClass = 'text-destructive';
    }

    const statusConfig = getStatusConfig(request.status, request.requestStatus);
    const receiveStatus = getReceiveStatus(request);

    return (
        <div
            id={String(request.id)}
            role="button"
            tabIndex={0}
            onClick={() => onSelect(request.id)}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(request.id);
                }
            }}
            className={cn(
                'flex min-h-[62px] cursor-pointer items-center border-b border-border/60 border-l-[3.5px] px-4 py-3 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                isSelected
                    ? 'border-l-primary bg-accent/60 hover:bg-accent/70'
                    : 'border-l-transparent bg-card hover:bg-muted',
            )}
        >
            {/* Tên đề xuất */}
            <div className="flex min-w-0 flex-[2] flex-col justify-center">
                <div className="flex items-center gap-2">
                    <span
                        className={cn(
                            'max-w-[900px] text-sm leading-[1.35] break-words',
                            isSelected ? 'font-bold text-primary' : 'font-semibold text-foreground',
                        )}
                    >
                        {request.requestName}
                    </span>
                    {/* Completion Status Icon */}
                    {request.isCompleted && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <span
                                    className="inline-flex shrink-0 items-center text-info"
                                    aria-label="Đã hoàn thành"
                                >
                                    <CheckCircle2 className="size-4" aria-hidden="true" />
                                </span>
                            </TooltipTrigger>
                            <TooltipContent>Đã hoàn thành</TooltipContent>
                        </Tooltip>
                    )}
                    {/* Receive Status Icon */}
                    {request.status === 'approved' && !request.isReceived && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <span className="inline-flex shrink-0 items-center">
                                    {receiveStatus.icon}
                                </span>
                            </TooltipTrigger>
                            <TooltipContent>{receiveStatus.label}</TooltipContent>
                        </Tooltip>
                    )}
                </div>
            </div>

            {/* Hạn thanh toán dưới tên đề xuất */}
            {showCreator && dueDate && (
                <span className={cn('shrink-0 px-6 text-xs font-semibold', dueDateColorClass)}>
                    {format(dueDate, 'dd/MM/yyyy')}
                </span>
            )}

            {/* Người tạo */}
            {showCreator && (
                <div className="flex min-w-[180px] items-center gap-1.5">
                    <Avatar size="sm">
                        <AvatarImage src={request.requestor?.avatar} alt={request.requestor?.name || ''} />
                        <AvatarFallback className="text-[11px]">
                            {(request.requestor?.name || '-').charAt(0).toUpperCase()}
                        </AvatarFallback>
                    </Avatar>
                    <span className="text-xs leading-tight text-foreground">
                        {request.requestor?.name || '-'}
                    </span>
                </div>
            )}

            {/* Trạng thái */}
            <div className="mx-4 flex items-center justify-center">
                <Badge
                    variant="secondary"
                    className={cn('h-6 min-w-[90px] justify-center font-semibold', statusConfig.className)}
                >
                    {statusConfig.label}
                </Badge>
            </div>

            {/* Người phê duyệt */}
            {showApprovers && (
                <div className="flex min-w-[100px] items-center justify-center">
                    <div className="flex -space-x-1.5">
                        {Array.isArray(request.approvers) &&
                            request.approvers.slice(0, 3).map((approver: any) => (
                                <div key={approver.id} className="relative inline-flex">
                                    <Avatar
                                        size="sm"
                                        className={cn(
                                            'ring-2 ring-background',
                                            approver.status === 'pending' && 'bg-slate-200',
                                            approver.status === 'approved' && 'bg-emerald-50',
                                            approver.status !== 'pending' &&
                                                approver.status !== 'approved' &&
                                                'bg-rose-50',
                                        )}
                                    >
                                        <AvatarImage
                                            src={approver?.approver?.avatar}
                                            alt={approver?.approver?.name || ''}
                                        />
                                        <AvatarFallback className="bg-transparent text-[11px] font-medium">
                                            {approver?.approver?.name ? approver.approver.name.charAt(0) : ''}
                                        </AvatarFallback>
                                    </Avatar>
                                    {getApproverBadgeIcon(approver.status) && (
                                        <span className="absolute -right-0.5 -bottom-0.5 z-10 inline-flex items-center justify-center rounded-full bg-background">
                                            {getApproverBadgeIcon(approver.status)}
                                        </span>
                                    )}
                                </div>
                            ))}
                        {Array.isArray(request.approvers) && request.approvers.length > 3 && (
                            <div className="relative flex size-6 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground ring-2 ring-background">
                                +{request.approvers.length - 3}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ID & Completion/Receive status chips */}
            {showId && (
                <div className="ml-4 flex min-w-[250px] items-center justify-end gap-2">
                    <Badge
                        variant="outline"
                        className={cn(
                            'h-6 text-[11px] font-medium',
                            request.isCompleted
                                ? 'border-info text-info'
                                : 'border-border text-muted-foreground',
                        )}
                    >
                        {request.isCompleted ? 'Hoàn thành' : 'Chưa hoàn thành'}
                    </Badge>

                    <Badge
                        variant="outline"
                        className={cn(
                            'h-6 text-[11px] font-medium',
                            request.isReceived
                                ? 'border-success text-success'
                                : 'animate-pulse border-warning text-warning',
                        )}
                    >
                        {request.isReceived ? 'Đã tiếp nhận' : 'Chưa tiếp nhận'}
                    </Badge>

                    <span className="min-w-[40px] text-right text-xs text-muted-foreground">
                        #{request.id}
                    </span>
                </div>
            )}
        </div>
    );
});

export default RequestListItem;
