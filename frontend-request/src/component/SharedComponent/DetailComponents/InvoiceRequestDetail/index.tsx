import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import InvoiceRequestDetailExpand from '../InvoiceRequestDetailExpand';

const DetailItem = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="grid min-w-0 items-start gap-1 py-2 text-sm sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-4">
        <span className="wrap-break-word text-muted-foreground">{label}:</span>
        <span className="wrap-break-word text-foreground">{value}</span>
    </div>
);

export default function InvoiceRequestDetail() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const [openExpand, setOpenExpand] = useState(false);

    const invoiceRequest = requestDetail?.invoiceRequest;

    if (!invoiceRequest || invoiceRequest.length === 0) {
        return <p className="text-sm text-muted-foreground">Thông tin xuất hóa đơn</p>;
    }

    const handleExpand = () => {
        setOpenExpand(true);
    };

    const handleCloseExpand = () => {
        setOpenExpand(false);
    };

    return (
        <div className="relative mt-2 flex flex-col">
            <DetailItem label="Tên khách hàng" value={invoiceRequest.customer_name || '-'} />
            <DetailItem label="Địa chỉ" value={invoiceRequest.customer_address || '-'} />
            <DetailItem label="Mã số thuế" value={invoiceRequest.customer_tax_code || '-'} />
            <h3 className="mb-2 mt-2 text-sm font-bold text-foreground">
                DANH SÁCH HÀNG HÓA XUẤT HÓA ĐƠN
            </h3>
            <div className="relative overflow-hidden rounded-lg border bg-card shadow-sm">
                <Table className="border-collapse [&_td]:border [&_th]:border">
                    <TableHeader>
                        <TableRow className="bg-muted/50">
                            <TableHead className="font-bold">Mặt hàng</TableHead>
                            <TableHead className="font-bold">Số lượng</TableHead>
                            <TableHead className="font-bold">Đơn giá(Chưa VAT)</TableHead>
                            <TableHead className="font-bold">Ghi chú</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {invoiceRequest.items?.map((item: any) => (
                            <TableRow key={item.id}>
                                <TableCell className="whitespace-normal">{item.product_name}</TableCell>
                                <TableCell>
                                    {Number(item.quantity).toLocaleString('vi-VN', {
                                        minimumFractionDigits: 0,
                                        maximumFractionDigits: 3,
                                    })}
                                </TableCell>
                                <TableCell>
                                    {Number(item.unit_price).toLocaleString('vi-VN', {
                                        minimumFractionDigits: 0,
                                        maximumFractionDigits: 3,
                                    })}
                                </TableCell>
                                <TableCell className="whitespace-normal">{item.note}</TableCell>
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
                    aria-label="Mở rộng danh sách hàng hóa xuất hóa đơn"
                    className="absolute right-2 bottom-2 z-10 size-8 border-primary bg-background text-primary shadow-sm hover:bg-accent"
                >
                    <Maximize2 className="size-4" />
                </Button>
            </div>
            <Dialog open={openExpand} onOpenChange={(open) => !open && handleCloseExpand()}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
                    <DialogTitle className="sr-only">DANH SÁCH HÀNG HÓA XUẤT HÓA ĐƠN</DialogTitle>
                    <InvoiceRequestDetailExpand />
                </DialogContent>
            </Dialog>
        </div>
    );
}
