import { useSelector } from 'react-redux';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function VehicleRequestDetailExpand() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const vehicleRequest = requestDetail?.vehicleRequest;

    if (!vehicleRequest) {
        return <p className="text-sm text-muted-foreground">Không có thông tin xe</p>;
    }

    return (
        <div className="relative flex flex-col p-4">
            <h3 className="mb-4 text-center text-base font-bold text-primary">
                Danh sách người tham gia xe ({vehicleRequest.passengers?.length || 0} người)
            </h3>

            <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
                <Table className="border-collapse [&_td]:border [&_th]:border">
                    <TableHeader>
                        <TableRow className="bg-muted/70">
                            <TableHead className="font-bold">STT</TableHead>
                            <TableHead className="font-bold">Họ và tên</TableHead>
                            <TableHead className="font-bold">Bộ phận</TableHead>
                            <TableHead className="font-bold">Số điện thoại</TableHead>
                            <TableHead className="font-bold">ghi chú</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {vehicleRequest.passengers?.map((passenger: any, index: number) => (
                            <TableRow key={passenger.id} className="even:bg-muted/30">
                                <TableCell className="text-center">{index + 1}</TableCell>
                                <TableCell className="whitespace-normal">{passenger.full_name}</TableCell>
                                <TableCell className="whitespace-normal">{passenger.department || '-'}</TableCell>
                                <TableCell>{passenger.phone || '-'}</TableCell>
                                <TableCell className="whitespace-normal">{passenger.notes || '-'}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
