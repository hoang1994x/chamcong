import { useState } from 'react';
import { CircleX } from 'lucide-react';
import { useSelector, useDispatch } from 'react-redux';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import ConfirmForm from '../../../Form/ConfirmForm';
import { fetchRequestDetail } from '../../../../redux/slice/requestDetailSlice';
import { fetchRequests } from '../../../../redux/slice/requestSlice';
import { markCanceled } from '../../../../services/requestService';
import { hasPermission } from '../../../../utils/rbac';

interface MarkCancelProps {
    onClose?: () => void;
}

function MarkCancel({ onClose }: MarkCancelProps) {
    const dispatch = useDispatch<any>();
    const [open, setOpen] = useState(false);
    const user = useSelector((state: any) => state.user.userInfo);
    const requestId = useSelector((state: any) => state.requestId.requestId);
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const page = useSelector((state: any) => state.request.page);
    const pageSize = useSelector((state: any) => state.request.pageSize);

    // Kiểm tra đã bị huỷ chưa
    const isCanceled = requestDetail?.requestStatus?.isCanceled;

    // Kiểm tra đã có ai duyệt chưa (tức là có approver nào approved_at khác null)
    const isAnyApproved = Array.isArray(requestDetail?.approvers) && requestDetail.approvers.some((a: any) => a.approved_at);

    const isOwner = user?.id === requestDetail?.requestor?.id;
    const isSuperUser = Array.isArray(user?.roles) && (user.roles.includes('ADMIN') || user.roles.includes('BGD'));

    // Phân quyền RBAC: Được hủy khi có quyền request:cancel và (là Admin/BGD hoặc (là chính chủ và chưa ai duyệt))
    const hasPermissionToCancel =
        !isCanceled &&
        hasPermission(user, 'request:cancel') &&
        (isSuperUser || (!isAnyApproved && isOwner));

    const handleComplete = () => {
        setOpen(true);
    };

    const handleClose = () => setOpen(false);

    const handleSubmitConfirm = async () => {
        try {
            const payload = {
                request_id: requestId,
                user_id: user.id,
            };
            await markCanceled(payload);
            dispatch(fetchRequestDetail(requestId));
            dispatch(
                fetchRequests({
                    requestTypeId: requestDetail.requestType_id,
                    user_id: user.id,
                    page,
                    pageSize,
                }),
            );
            handleClose();
            if (onClose) onClose(); // Close popover after action
        } catch (error) {
            console.error('Error updating status:', error);
        }
    };

    const question = 'Bạn có chắc chắn muốn xác nhận huỷ yêu cầu này?';

    // Don't render if user doesn't have permission
    if (!hasPermissionToCancel) {
        return null;
    }

    return (
        <>
            <button
                type="button"
                onClick={handleComplete}
                className="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive hover:text-destructive-foreground"
            >
                <CircleX className="size-4 shrink-0" aria-hidden="true" />
                <span>Đánh dấu huỷ</span>
            </button>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent showCloseButton={false} aria-describedby={undefined} className="sm:max-w-[540px]">
                    <DialogTitle className="sr-only">Xác nhận huỷ yêu cầu</DialogTitle>
                    <ConfirmForm question={question} onCancel={handleClose} onSubmit={handleSubmitConfirm} />
                </DialogContent>
            </Dialog>
        </>
    );
}

export default MarkCancel;
