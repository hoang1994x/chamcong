import { useState } from 'react';
import { MenuItem, ListItemIcon, ListItemText, Dialog, DialogContent } from '@mui/material';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import ConfirmForm from '../../../Form/ConfirmForm';
import { useSelector, useDispatch } from 'react-redux';
import { fetchRequestDetail } from '../../../../redux/slice/requestDetailSlice';
import { fetchRequests } from '../../../../redux/slice/requestSlice';
import { markCompleted } from '../../../../services/requestService';
import { hasPermission } from '../../../../utils/rbac';

function MarkCompleted({ onClose }) {
    const dispatch = useDispatch();
    const [open, setOpen] = useState(false);
    const user = useSelector((state) => state.user.userInfo);
    const requestId = useSelector((state) => state.requestId.requestId);
    const requestDetail = useSelector((state) => state.requestDetail.requestDetailvalue);
    const page = useSelector((state) => state.request.page);
    const pageSize = useSelector((state) => state.request.pageSize);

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
            <MenuItem
                onClick={handleComplete}
                sx={{
                    py: 1.5,
                    px: 2,
                    '&:hover': {
                        backgroundColor: 'success.light',
                        color: 'success.contrastText',
                    },
                }}
            >
                <ListItemIcon sx={{ color: 'inherit' }}>
                    <DoneAllIcon />
                </ListItemIcon>
                <ListItemText
                    primary="Đánh dấu hoàn thành"
                    primaryTypographyProps={{
                        fontSize: '14px',
                        fontWeight: 500,
                    }}
                />
            </MenuItem>

            <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
                <DialogContent>
                    <ConfirmForm question={question} onCancel={handleClose} onSubmit={handleSubmitConfirm} />
                </DialogContent>
            </Dialog>
        </>
    );
}

export default MarkCompleted;
