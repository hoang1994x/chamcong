import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import EditInvoice from '../../../Form/EditInvoice';

export default function InvoiceRequestDetailExpand() {
    const [openDialog, setOpenDialog] = useState(false);
    const handleOpenDialog = () => {
        setOpenDialog(true);
    };
    const handleCloseDialog = () => {
        setOpenDialog(false);
    };
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const userInfo = useSelector((state: any) => state.user.userInfo);

    // Lấy danh sách hàng hóa hóa đơn
    const invoiceRequest = requestDetail?.invoiceRequest?.items;

    if (!invoiceRequest || invoiceRequest.length === 0) {
        return <p className="text-sm text-muted-foreground">Thông tin xuất hóa đơn</p>;
    }

    // Hàm tính thành tiền cho từng dòng
    const calcAmount = (item: any) => {
        const quantity = Number(item.quantity) || 0;
        const unit_price = Number(item.unit_price) || 0;
        const tax_rate = Number(item.tax_rate) || 0;
        return quantity * unit_price * (1 + tax_rate / 100);
    };

    // Tổng giá trị
    const totalAmount = invoiceRequest.reduce((sum: number, item: any) => sum + calcAmount(item), 0);

    // Hàm tính thành tiền cho từng dòng
    const calcAmountWithoutTax = (item: any) => {
        const quantity = Number(item.quantity) || 0;
        const unit_price = Number(item.unit_price) || 0;
        return quantity * unit_price;
    };
    const totalAmountWithoutTax = invoiceRequest.reduce(
        (sum: number, item: any) => sum + calcAmountWithoutTax(item),
        0,
    );

    return (
        <div className="relative mt-2 flex min-h-[300px] flex-col p-2">
            <h3 className="mb-3 text-center text-sm font-bold text-foreground">
                DANH SÁCH HÀNG HÓA XUẤT HÓA ĐƠN
            </h3>
            <div className="relative overflow-hidden rounded-lg border bg-card shadow-sm">
                <Table className="border-collapse [&_td]:border [&_th]:border">
                    <TableHeader>
                        <TableRow className="bg-muted/50">
                            <TableHead className="font-bold">STT</TableHead>
                            <TableHead className="font-bold">Mã hàng</TableHead>
                            <TableHead className="font-bold">Tên hàng</TableHead>
                            <TableHead className="font-bold">Số lượng</TableHead>
                            <TableHead className="font-bold">Đơn vị tính</TableHead>
                            <TableHead className="font-bold">Đơn giá(Chưa VAT)</TableHead>
                            <TableHead className="font-bold">Thuế suất(%)</TableHead>
                            <TableHead className="font-bold">Thành tiền</TableHead>
                            <TableHead className="font-bold">Ghi chú</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {invoiceRequest.map((item: any, idx: number) => (
                            <TableRow key={item.id}>
                                <TableCell>{idx + 1}</TableCell>
                                <TableCell>{item.product_code}</TableCell>
                                <TableCell className="whitespace-normal">{item.product_name}</TableCell>
                                <TableCell>
                                    {Number(item.quantity).toLocaleString('vi-VN', {
                                        minimumFractionDigits: 0,
                                        maximumFractionDigits: 3,
                                    })}
                                </TableCell>
                                <TableCell>{item.unit}</TableCell>
                                <TableCell>
                                    {Number(item.unit_price).toLocaleString('vi-VN', {
                                        minimumFractionDigits: 0,
                                        maximumFractionDigits: 3,
                                    })}
                                </TableCell>
                                <TableCell>
                                    {Number(item.tax_rate).toLocaleString('vi-VN', {
                                        minimumFractionDigits: 0,
                                        maximumFractionDigits: 3,
                                    })}
                                </TableCell>
                                <TableCell>
                                    {calcAmount(item).toLocaleString('vi-VN', {
                                        minimumFractionDigits: 0,
                                        maximumFractionDigits: 3,
                                    })}
                                </TableCell>
                                <TableCell className="whitespace-normal">{item.note}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                    {/* Tổng giá trị */}
                    <TableFooter>
                        <TableRow>
                            <TableCell colSpan={3} className="text-right font-bold">
                                Tổng giá trị (Chưa VAT)
                            </TableCell>
                            <TableCell className="font-bold text-destructive">
                                {totalAmountWithoutTax.toLocaleString('vi-VN', {
                                    minimumFractionDigits: 0,
                                    maximumFractionDigits: 3,
                                }) + ' đ'}
                            </TableCell>
                            <TableCell />
                            <TableCell colSpan={3} className="text-right font-bold">
                                Tổng giá trị (cả VAT)
                            </TableCell>
                            <TableCell className="font-bold text-destructive">
                                {totalAmount.toLocaleString('vi-VN', {
                                    minimumFractionDigits: 0,
                                    maximumFractionDigits: 3,
                                }) + ' đ'}
                            </TableCell>
                        </TableRow>
                    </TableFooter>
                </Table>
            </div>

            {requestDetail?.status === 'pending' && userInfo?.id === requestDetail.requestor_id ? (
                <Button
                    type="button"
                    size="icon"
                    onClick={handleOpenDialog}
                    aria-label="Chỉnh sửa danh sách hàng hóa"
                    className="absolute right-6 bottom-6 z-10 size-12 rounded-full shadow-lg transition-transform hover:scale-110"
                >
                    <Pencil className="size-5" />
                </Button>
            ) : null}

            <Dialog open={openDialog} onOpenChange={(open) => !open && handleCloseDialog()}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-6xl">
                    <DialogTitle className="sr-only">Chỉnh sửa danh sách hàng hóa xuất hóa đơn</DialogTitle>
                    <EditInvoice onClose={handleCloseDialog} />
                </DialogContent>
            </Dialog>
        </div>
    );
}
