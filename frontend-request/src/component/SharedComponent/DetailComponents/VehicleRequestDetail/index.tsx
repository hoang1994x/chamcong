import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import VehicleRequestDetailExpand from '../VehicleRequestDetailExpand';

const DetailItem = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="grid min-w-0 items-start gap-1 py-2 text-sm sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-4">
        <span className="wrap-break-word text-muted-foreground">{label}:</span>
        <span className="wrap-break-word text-foreground">{value}</span>
    </div>
);

export default function VehicleRequestDetail() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const [openExpand, setOpenExpand] = useState(false);

    const vehicleRequest = requestDetail?.vehicleRequest;

    if (!vehicleRequest) {
        return <p className="text-sm text-muted-foreground">Không có thông tin</p>;
    }

    const handleExpand = () => {
        setOpenExpand(true);
    };

    const handleCloseExpand = () => {
        setOpenExpand(false);
    };

    // Hàm format datetime
    const formatDateTime = (dateTimeString?: string) => {
        if (!dateTimeString) return '-';
        try {
            const date = new Date(dateTimeString);
            return date.toLocaleString('vi-VN', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
            });
        } catch {
            return dateTimeString;
        }
    };

    return (
        <div className="relative flex flex-col">
            <DetailItem label="Lý do" value={vehicleRequest.reason || '-'} />
            <DetailItem label="Tuyến đường" value={vehicleRequest.route || '-'} />
            <DetailItem label="Số km" value={vehicleRequest.estimated_km + ' km'} />
            <DetailItem label="Địa điểm đón" value={vehicleRequest.pickup_location} />
            <DetailItem label="Địa điểm trả" value={vehicleRequest.dropoff_location} />
            <DetailItem label="Thời gian khởi hành" value={formatDateTime(vehicleRequest.departure_time)} />
            <DetailItem label="Thời gian về" value={formatDateTime(vehicleRequest.return_time)} />
            <DetailItem label="Loại tài xế" value={vehicleRequest.driver_option || '-'} />
            <DetailItem label="Số người tham gia" value={vehicleRequest.participant_count || '-'} />

            {/* Danh sách di chuyển */}
            <h3 className="mb-2 mt-4 text-sm font-bold text-foreground">
                DANH SÁCH ĐĂNG KÝ ({vehicleRequest.passengers?.length || 0} người)
            </h3>

            <div className="relative overflow-hidden rounded-lg border bg-card shadow-sm">
                <Table className="border-collapse [&_td]:border [&_th]:border">
                    <TableHeader>
                        <TableRow className="bg-muted/50">
                            <TableHead className="font-bold">Họ Và Tên</TableHead>
                            <TableHead className="font-bold">Bộ phận</TableHead>
                            <TableHead className="font-bold">Ghi chú</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {vehicleRequest.passengers?.map((passenger: any) => (
                            <TableRow key={passenger.id}>
                                <TableCell className="whitespace-normal">{passenger.full_name}</TableCell>
                                <TableCell className="whitespace-normal">{passenger.department || '-'}</TableCell>
                                <TableCell className="whitespace-normal">{passenger.notes || '-'}</TableCell>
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
                    aria-label="Mở rộng danh sách đăng ký xe"
                    className="absolute right-2 bottom-2 z-10 size-8 border-primary bg-background text-primary shadow-sm hover:bg-accent"
                >
                    <Maximize2 className="size-4" />
                </Button>
            </div>

            <Dialog open={openExpand} onOpenChange={(open) => !open && handleCloseExpand()}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
                    <DialogTitle className="sr-only">
                        Danh sách người tham gia xe ({vehicleRequest.passengers?.length || 0} người)
                    </DialogTitle>
                    <VehicleRequestDetailExpand />
                </DialogContent>
            </Dialog>
        </div>
    );
}
