import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import EditSupplyStationery from '../../../Form/EditSupplyStationery';

export default function SupplyStationeryDetailExpand() {
    const [openDialog, setOpenDialog] = useState(false);
    const handleOpenDialog = () => {
        setOpenDialog(true);
    };
    const handleCloseDialog = () => {
        setOpenDialog(false);
    };
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const userInfo = useSelector((state: any) => state.user.userInfo);

    // Lấy danh sách văn phòng phẩm
    const supplyStationery = requestDetail?.supplyStationery;
    const isSuperUser =
        Array.isArray(userInfo?.roles) &&
        (userInfo.roles.includes('ADMIN') ||
            userInfo.roles.includes('BGD') ||
            userInfo.roles.includes('SPECIALIST_ADMIN') ||
            userInfo.roles.includes('SPECIALIST_HR'));
    const requestDeptName = (
        requestDetail?.requestType?.despartmentName ||
        requestDetail?.requestType?.department?.name ||
        'Tổ chức'
    ).trim();
    const canEditStationery =
        isSuperUser ||
        (userInfo?.department || '').trim() === requestDeptName ||
        userInfo?.department === 'HC' ||
        (requestDetail?.status === 'pending' && userInfo?.id === requestDetail?.requestor_id);

    if (!supplyStationery || supplyStationery.length === 0) {
        return <p className="text-sm text-muted-foreground">Không có thông tin văn phòng phẩm</p>;
    }

    return (
        <div className="relative mt-2 flex min-h-[300px] flex-col p-4">
            <h3 className="mb-3 text-center text-sm font-bold text-foreground">DANH SÁCH VĂN PHÒNG PHẨM</h3>
            <div className="relative overflow-hidden rounded-lg border bg-card shadow-sm">
                <Table className="border-collapse [&_td]:border [&_th]:border">
                    <TableHeader>
                        <TableRow className="bg-muted/50">
                            <TableHead className="font-bold">STT</TableHead>
                            <TableHead className="font-bold">Mã hàng</TableHead>
                            <TableHead className="font-bold">Tên hàng</TableHead>
                            <TableHead className="font-bold">Số lượng</TableHead>
                            <TableHead className="font-bold">Đơn vị</TableHead>
                            <TableHead className="font-bold">Mục đích sử dụng</TableHead>
                            <TableHead className="font-bold">Ghi chú</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {supplyStationery.map((item: any, idx: number) => (
                            <TableRow key={item.id}>
                                <TableCell>{idx + 1}</TableCell>
                                <TableCell>{item.product_code}</TableCell>
                                <TableCell className="whitespace-normal">{item.product_name}</TableCell>
                                <TableCell>{item.quantity}</TableCell>
                                <TableCell>{item.unit}</TableCell>
                                <TableCell className="whitespace-normal">{item.usage_purpose}</TableCell>
                                <TableCell className="whitespace-normal">{item.note}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>

            {/* Floating Action Button ở góc phải dưới của component */}
            {canEditStationery ? (
                <Button
                    type="button"
                    size="icon"
                    onClick={handleOpenDialog}
                    aria-label="Chỉnh sửa danh sách văn phòng phẩm"
                    className="absolute right-6 bottom-6 z-10 size-12 rounded-full shadow-lg transition-transform hover:scale-110"
                >
                    <Pencil className="size-5" />
                </Button>
            ) : null}

            <Dialog open={openDialog} onOpenChange={(open) => !open && handleCloseDialog()}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
                    <DialogTitle className="sr-only">Chỉnh sửa danh sách văn phòng phẩm</DialogTitle>
                    <EditSupplyStationery onClose={handleCloseDialog} />
                </DialogContent>
            </Dialog>
        </div>
    );
}
