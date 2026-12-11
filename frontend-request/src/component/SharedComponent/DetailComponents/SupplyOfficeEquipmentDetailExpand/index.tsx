import { useSelector } from 'react-redux';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function SupplyOfficeEquipmentDetailExpand() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);

    // Lấy danh sách thiết bị văn phòng
    const officeEquipmentRequest = requestDetail?.officeEquipmentRequest;

    // Format số với dấu phân cách
    const formatNumber = (value: number | string | null | undefined) => {
        if (!value || value === 0) return '0';
        return new Intl.NumberFormat('vi-VN').format(Number(value));
    };

    // Tính tổng tiền
    const calculateTotal = () => {
        if (!officeEquipmentRequest) return 0;
        return officeEquipmentRequest.reduce((total: number, item: any) => {
            return total + item.quantity * item.unit_price;
        }, 0);
    };

    if (!officeEquipmentRequest || officeEquipmentRequest.length === 0) {
        return <p className="text-sm text-muted-foreground">Không có thông tin thiết bị văn phòng</p>;
    }

    const totalAmount = calculateTotal();

    return (
        <div className="relative mt-2 flex min-h-[300px] flex-col p-4">
            <h3 className="mb-3 text-center text-sm font-bold text-foreground">
                DANH SÁCH THIẾT BỊ VĂN PHÒNG
            </h3>
            <div className="relative overflow-hidden rounded-lg border bg-card shadow-sm">
                <Table className="border-collapse [&_td]:border [&_th]:border">
                    <TableHeader>
                        <TableRow className="bg-muted/50">
                            <TableHead className="font-bold">STT</TableHead>
                            <TableHead className="font-bold">Tên thiết bị</TableHead>
                            <TableHead className="font-bold">Lý do cung ứng</TableHead>
                            <TableHead className="font-bold">Số lượng</TableHead>
                            <TableHead className="font-bold">Đơn vị</TableHead>
                            <TableHead className="text-right font-bold">Đơn giá(đ)</TableHead>
                            <TableHead className="text-right font-bold">Thành tiền(đ)</TableHead>
                            <TableHead className="font-bold">Thông tin tham khảo</TableHead>
                            <TableHead className="font-bold">Hướng dẫn XL TB cũ</TableHead>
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
                                <TableCell className="text-right">{formatNumber(item.unit_price)}</TableCell>
                                <TableCell className="text-right">
                                    {formatNumber(item.quantity * item.unit_price)}
                                </TableCell>
                                <TableCell className="whitespace-normal">{item.reference_info}</TableCell>
                                <TableCell className="whitespace-normal">{item.handling_old_equipment}</TableCell>
                            </TableRow>
                        ))}

                        {/* Dòng tổng cộng */}
                        <TableRow className="bg-muted/50">
                            <TableCell colSpan={6} className="text-right font-bold">
                                TỔNG CỘNG:
                            </TableCell>
                            <TableCell className="text-right text-base font-bold text-destructive">
                                {formatNumber(totalAmount)}
                            </TableCell>
                            <TableCell colSpan={2} />
                        </TableRow>
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
