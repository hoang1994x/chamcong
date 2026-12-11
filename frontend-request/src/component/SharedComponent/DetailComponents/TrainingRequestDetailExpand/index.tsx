import { useSelector } from 'react-redux';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function TrainingRequestDetailExpand() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const trainingRequest = requestDetail?.trainingRequest;

    if (!trainingRequest) {
        return <p className="text-sm text-muted-foreground">Không có thông tin đào tạo</p>;
    }

    return (
        <div className="relative flex flex-col p-4">
            <h3 className="mb-4 text-center text-base font-bold text-primary">
                Danh sách người tham gia đào tạo ({trainingRequest.participants?.length || 0} người)
            </h3>

            <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
                <Table className="border-collapse [&_td]:border [&_th]:border">
                    <TableHeader>
                        <TableRow className="bg-muted/70">
                            <TableHead className="font-bold">STT</TableHead>
                            <TableHead className="font-bold">Mã nhân viên</TableHead>
                            <TableHead className="font-bold">Họ và tên</TableHead>
                            <TableHead className="font-bold">Chức vụ</TableHead>
                            <TableHead className="font-bold">Bộ phận</TableHead>
                            <TableHead className="font-bold">Số điện thoại</TableHead>
                            <TableHead className="font-bold">Email</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {trainingRequest.participants?.map((participant: any, index: number) => (
                            <TableRow key={participant.id} className="even:bg-muted/30">
                                <TableCell className="text-center">{index + 1}</TableCell>
                                <TableCell className="font-bold text-primary">{participant.employee_code}</TableCell>
                                <TableCell className="whitespace-normal">{participant.employee_name}</TableCell>
                                <TableCell className="whitespace-normal">{participant.position}</TableCell>
                                <TableCell className="whitespace-normal">{participant.department || '-'}</TableCell>
                                <TableCell>{participant.phone_number || '-'}</TableCell>
                                <TableCell>{participant.email || '-'}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
