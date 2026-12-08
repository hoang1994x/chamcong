import { Button } from '@mui/material';
import InventoryIcon from '@mui/icons-material/Inventory';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import useMediaQuery from '@mui/material/useMediaQuery';
import { REQUEST_TYPE_CODES } from '../../../../constants/requestTypes.constants';
import { hasPermission } from '../../../../utils/rbac';

function StationeryItems() {
    const navigate = useNavigate();
    const isMobile = useMediaQuery((theme: any) => theme.breakpoints.down('sm'));
    const requestTypeId = useSelector((state: any) => state.requestId?.requestTypeId);
    const currentDepartment = useSelector((state: any) => state.requestId?.department);
    const user = useSelector((state: any) => state.user?.userInfo);

    const isSuperUser =
        hasPermission(user, 'request_type:manage') ||
        (Array.isArray(user?.roles) &&
            (user.roles.includes('ADMIN') ||
                user.roles.includes('BGD') ||
                user.roles.includes('SPECIALIST_ADMIN') ||
                user.roles.includes('SPECIALIST_HR')));

    const userDept = (user?.department || '').trim();
    const targetDept = (currentDepartment || 'Tổ chức').trim();

    // Hiển thị nút khi đang ở Đề nghị cung ứng VPP và user là Quản trị / Chuyên viên HC-NS / Cùng phòng ban phụ trách loại đề nghị này
    if (
        Number(requestTypeId) !== REQUEST_TYPE_CODES.STATIONERY ||
        (!isSuperUser && userDept !== targetDept && userDept !== 'HC' && userDept !== 'Tổ chức')
    ) {
        return null;
    }

    const handleGotoItems = () => {
        navigate('/items');
    };

    return (
        <Button
            variant="outlined"
            color="primary"
            startIcon={<InventoryIcon />}
            onClick={handleGotoItems}
            sx={{
                fontSize: 12,
                textTransform: 'none',
                whiteSpace: 'nowrap',
                minWidth: 'auto',
            }}
        >
            {isMobile ? 'Danh mục' : 'Danh mục hàng hoá'}
        </Button>
    );
}

export default StationeryItems;
