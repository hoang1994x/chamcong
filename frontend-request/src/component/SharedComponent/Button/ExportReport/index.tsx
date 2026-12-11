import { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { useSelector } from 'react-redux';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import ExportReportForm from '../../../Form/ExportReportForm';
import { hasPermission } from '../../../../utils/rbac';

function ExportReport() {
    const [isOpenExportForm, setIsOpenExportForm] = useState(false);
    const user = useSelector((state: any) => state.user.userInfo);
    const requestTypeId = useSelector((state: any) => state.requestId.requestTypeId);
    const department = useSelector((state: any) => state.requestId.department);

    // Kiểm tra quyền xuất báo cáo RBAC: Phải có quyền report:export
    if (!hasPermission(user, 'report:export')) {
        return null;
    }

    // Nếu không phải Admin/BGD thì phải cùng phòng ban quản lý loại đề xuất
    const isSuperUser = Array.isArray(user?.roles) && (user.roles.includes('ADMIN') || user.roles.includes('BGD'));
    if (!isSuperUser && department !== user?.department) {
        return null;
    }

    if (typeof requestTypeId !== 'number' || requestTypeId <= 0) {
        return null;
    }

    const handleExportReport = () => {
        setIsOpenExportForm(true);
    };

    const handleCloseDialog = () => {
        setIsOpenExportForm(false);
    };

    return (
        <>
            <Button
                type="button"
                variant="outline"
                onClick={handleExportReport}
                className="rounded-lg border-primary/40 text-xs font-medium whitespace-nowrap text-primary hover:bg-primary/5 hover:text-primary"
            >
                <BarChart3 className="size-4" aria-hidden="true" />
                <span className="sm:hidden">Báo cáo</span>
                <span className="hidden sm:inline">Xuất báo cáo</span>
            </Button>

            <Dialog open={isOpenExportForm} onOpenChange={setIsOpenExportForm}>
                <DialogContent
                    showCloseButton={false}
                    aria-describedby={undefined}
                    className="max-h-[95dvh] overflow-y-auto p-0 sm:max-w-[600px]"
                >
                    <DialogTitle className="sr-only">Xuất báo cáo</DialogTitle>
                    <ExportReportForm onClose={handleCloseDialog} />
                </DialogContent>
            </Dialog>
        </>
    );
}

export default ExportReport;
