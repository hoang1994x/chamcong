import { Package } from 'lucide-react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { REQUEST_TYPE_CODES } from '../../../../constants/requestTypes.constants';
import { hasPermission } from '../../../../utils/rbac';

function StationeryItems() {
    const navigate = useNavigate();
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
            type="button"
            variant="outline"
            onClick={handleGotoItems}
            className="rounded-lg border-primary/40 text-xs font-medium whitespace-nowrap text-primary hover:bg-primary/5 hover:text-primary"
        >
            <Package className="size-4" aria-hidden="true" />
            <span className="sm:hidden">Danh mục</span>
            <span className="hidden sm:inline">Danh mục hàng hoá</span>
        </Button>
    );
}

export default StationeryItems;
