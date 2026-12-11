import { useState } from 'react';
import { CheckCheck } from 'lucide-react';
import { useSelector, useDispatch } from 'react-redux';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import ConfirmForm from '../../../Form/ConfirmForm';
import { fetchRequestDetail } from '../../../../redux/slice/requestDetailSlice';
import { fetchRequests } from '../../../../redux/slice/requestSlice';
import { markCompleted } from '../../../../services/requestService';
import { hasPermission } from '../../../../utils/rbac';

interface MarkCompletedProps {
    onClose?: () => void;
}

function MarkCompleted({ onClose }: MarkCompletedProps) {
    const dispatch = useDispatch<any>();
    const [open, setOpen] = useState(false);
    const user = useSelector((state: any) => state.user.userInfo);
    const requestId = useSelector((state: any) => state.requestId.requestId);
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const page = useSelector((state: any) => state.request.page);
    const pageSize = useSelector((state: any) => state.request.pageSize);

    // Check if request is completed
    const isCompleted = requestDetail?.isCompleted;

    const isSuperUser = Array.isArray(user?.roles) && (user.roles.includes('ADMIN') || user.roles.includes('BGD'));
    const targetDeptName = (
        requestDetail?.requestType?.despartmentName ||
        requestDetail?.requestType?.department?.name ||
        ''
    ).trim();
    const userDeptName = (user?.department || '').trim();
    // Check if user has permission to mark as completed
    const hasPermissionToComplete =
        !isCompleted &&
        requestDetail?.status === 'approved' &&
        hasPermission(user, 'request:complete') &&
        (isSuperUser || (targetDeptName && userDeptName === targetDeptName));

    const handleComplete = () => {
        setOpen(true);
    };

    const handleClose = () => setOpen(false);

    const handleSubmitConfirm = async () => {
        try {
            const payload = {
                requestId: requestId,
                completedBy: user.id,
            };
            await markCompleted(payload);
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

    const question = 'Bạn có chắc chắn muốn xác nhận hoàn thành yêu cầu này?';

    // Don't render if user doesn't have permission
    if (!hasPermissionToComplete) {
        return null;
    }

    return (
        <>
            <button
                type="button"
                onClick={handleComplete}
                className="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-success hover:text-white"
            >
                <CheckCheck className="size-4 shrink-0" aria-hidden="true" />
                <span>Đánh dấu hoàn thành</span>
            </button>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent showCloseButton={false} aria-describedby={undefined} className="sm:max-w-[540px]">
                    <DialogTitle className="sr-only">Xác nhận hoàn thành yêu cầu</DialogTitle>
                    <ConfirmForm question={question} onCancel={handleClose} onSubmit={handleSubmitConfirm} />
                </DialogContent>
            </Dialog>
        </>
    );
}

export default MarkCompleted;
