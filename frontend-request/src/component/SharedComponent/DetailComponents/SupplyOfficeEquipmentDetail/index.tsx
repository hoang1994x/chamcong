import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import SupplyOfficeEquipmentDetailExpand from '../SupplyOfficeEquipmentDetailExpand';

export default function SupplyOfficeEquipmentDetail() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const [openExpand, setOpenExpand] = useState(false);

    // Lấy danh sách thiết bị văn phòng
    const officeEquipmentRequest = requestDetail?.officeEquipmentRequest;

    if (!officeEquipmentRequest || officeEquipmentRequest.length === 0) {
        return <p className="text-sm text-muted-foreground">Không có thông tin thiết bị văn phòng</p>;
    }

    const handleExpand = () => setOpenExpand(true);
    const handleCloseExpand = () => setOpenExpand(false);

    return (
        <div className="relative mt-2 flex flex-col">
            <h3 className="mb-2 text-sm font-bold text-foreground">DANH SÁCH THIẾT BỊ VĂN PHÒNG</h3>
            <div className="relative overflow-hidden rounded-lg border bg-card shadow-sm">
                <Table className="border-collapse [&_td]:border [&_th]:border">
                    <TableHeader>
                        <TableRow className="bg-muted/50">
                            <TableHead className="font-bold">STT</TableHead>
                            <TableHead className="font-bold">Tên thiết bị</TableHead>
                            <TableHead className="font-bold">Lý do cung ứng</TableHead>
                            <TableHead className="font-bold">Số lượng</TableHead>
                            <TableHead className="font-bold">Đơn vị</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {officeEquipmentRequest.map((item: any, idx: number) => (
                            <TableRow key={item.id}>
                                <TableCell>{idx + 1}</TableCell>
                                <TableCell className="whitespace-normal">{item.name}</TableCell>
                                <TableCell className="whitespace-normal">{item.reason}</TableCell>
                                <TableCell>{item.quantity}</TableCell>
                                <TableCell>{item.unit}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
                {/* Nút mở rộng ở góc dưới phải */}
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={handleExpand}
                    aria-label="Mở rộng danh sách thiết bị văn phòng"
                    className="absolute right-2 bottom-2 z-10 size-8 border-primary bg-background text-primary shadow-sm hover:bg-accent"
                >
                    <Maximize2 className="size-4" />
                </Button>
            </div>
            <Dialog open={openExpand} onOpenChange={(open) => !open && handleCloseExpand()}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
                    <DialogTitle className="sr-only">DANH SÁCH THIẾT BỊ VĂN PHÒNG</DialogTitle>
                    <SupplyOfficeEquipmentDetailExpand />
                </DialogContent>
            </Dialog>
        </div>
    );
}
