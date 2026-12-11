import { useEffect } from 'react';
import { GitFork } from 'lucide-react';
import { useSelector, useDispatch } from 'react-redux';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { setRequestFormData } from '../../../redux/slice/requestFormDataSlice';
import { fetchRequestApprovers } from '../../../redux/slice/requestApproverSlice';

function RequestApprovers() {
    const dispatch = useDispatch();
    const requestFormData = useSelector((state: any) => state.requestFormData.value);
    const requestTypeId = useSelector((state: any) => state.requestId.requestTypeId);
    const user = useSelector((state: any) => state.user.userInfo);
    const requestApprovers = useSelector((state: any) => state.requestApprover.approverData || []);

    useEffect(() => {
        if (requestTypeId && user?.id) {
            dispatch(fetchRequestApprovers({ requestTypeId, userId: user.id }) as any);
        }
    }, [requestTypeId, user?.id, dispatch]);

    useEffect(() => {
        if (requestApprovers.length > 0) {
            const approversData = requestApprovers.map((approver: any) => ({
                user_id: approver.id || '',
                step: approver.level,
            }));

            approversData.sort((a: any, b: any) => a.step - b.step);

            dispatch(
                setRequestFormData({
                    ...requestFormData,
                    approvers: approversData,
                }),
            );
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [requestApprovers, dispatch]);

    if (!Array.isArray(requestApprovers) || requestApprovers.length === 0) {
        return null;
    }

    return (
        <div className="rounded-xl border border-border bg-muted/70 p-4">
            <div className="mb-3 flex items-center gap-2">
                <GitFork className="size-4.5 text-info" aria-hidden="true" />
                <h4 className="text-sm font-bold text-foreground">
                    Trình tự các cấp phê duyệt ({requestApprovers.length} cấp)
                </h4>
            </div>

            <div className="flex flex-col gap-2.5">
                {requestApprovers.map((approver: any) => (
                    <div
                        key={approver.level}
                        className="flex items-center gap-3 rounded-lg border border-border/70 bg-card p-3"
                    >
                        <Badge
                            variant="secondary"
                            className="min-w-[62px] justify-center bg-info-soft font-bold text-info"
                        >
                            Cấp {approver.level}
                        </Badge>
                        <Avatar className="size-8">
                            <AvatarImage src={approver.avatar} alt={approver.name} />
                            <AvatarFallback className="bg-info text-xs font-bold text-white">
                                {approver.name?.charAt(0)}
                            </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-foreground">{approver.name}</p>
                            <p className="truncate text-xs text-muted-foreground">
                                {approver.position} • {approver.department}
                            </p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default RequestApprovers;
