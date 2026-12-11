import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import TrainingRequestDetailExpand from '../TrainingRequestDetailExpand';

const DetailItem = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="grid min-w-0 items-start gap-1 py-2 text-sm sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-4">
        <span className="wrap-break-word text-muted-foreground">{label}:</span>
        <span className="wrap-break-word text-foreground">{value}</span>
    </div>
);

export default function TrainingRequestDetail() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const [openExpand, setOpenExpand] = useState(false);

    const trainingRequest = requestDetail?.trainingRequest;

    if (!trainingRequest) {
        return <p className="text-sm text-muted-foreground">Không có thông tin đào tạo</p>;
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
            <DetailItem label="Tên khóa học" value={trainingRequest.course_name || '-'} />
            <DetailItem label="Đơn vị đào tạo" value={trainingRequest.training_provider || '-'} />
            <DetailItem label="Thời gian bắt đầu" value={formatDateTime(trainingRequest.start_time)} />
            <DetailItem label="Thời gian kết thúc" value={formatDateTime(trainingRequest.end_time)} />
            <DetailItem
                label="Số buổi học"
                value={trainingRequest.session_count ? `${trainingRequest.session_count} buổi` : '-'}
            />
            <DetailItem
                label="Ngân sách"
                value={trainingRequest.budget ? `${Number(trainingRequest.budget).toLocaleString('vi-VN')} VNĐ` : '-'}
            />

            <DetailItem label="Hình thức đào tạo" value={trainingRequest.training_mode || '-'} />
            <DetailItem label="Hình thức đào tạo" value={trainingRequest.training_location_type || '-'} />
            <DetailItem label="Loại giảng viên" value={trainingRequest.trainer_type || '-'} />

            {trainingRequest.necessity && <DetailItem label="Tính cần thiết" value={trainingRequest.necessity} />}

            {trainingRequest.training_goal && (
                <DetailItem label="Mục tiêu đào tạo" value={trainingRequest.training_goal} />
            )}

            {/* Danh sách người tham gia */}
            <h3 className="mb-2 mt-4 text-sm font-bold text-foreground">
                DANH SÁCH NGƯỜI THAM GIA ĐÀO TẠO ({trainingRequest.participants?.length || 0} người)
            </h3>

            <div className="relative overflow-hidden rounded-lg border bg-card shadow-sm">
                <Table className="border-collapse [&_td]:border [&_th]:border">
                    <TableHeader>
                        <TableRow className="bg-muted/50">
                            <TableHead className="font-bold">Mã NV</TableHead>
                            <TableHead className="font-bold">Họ tên</TableHead>
                            <TableHead className="font-bold">Bộ phận</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {trainingRequest.participants?.map((participant: any) => (
                            <TableRow key={participant.id}>
                                <TableCell>{participant.employee_code}</TableCell>
                                <TableCell className="whitespace-normal">{participant.employee_name}</TableCell>
                                <TableCell className="whitespace-normal">{participant.department || '-'}</TableCell>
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
                    aria-label="Mở rộng danh sách người tham gia đào tạo"
                    className="absolute right-2 bottom-2 z-10 size-8 border-primary bg-background text-primary shadow-sm hover:bg-accent"
                >
                    <Maximize2 className="size-4" />
                </Button>
            </div>

            <Dialog open={openExpand} onOpenChange={(open) => !open && handleCloseExpand()}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
                    <DialogTitle className="sr-only">
                        Danh sách người tham gia đào tạo ({trainingRequest.participants?.length || 0} người)
                    </DialogTitle>
                    <TrainingRequestDetailExpand />
                </DialogContent>
            </Dialog>
        </div>
    );
}
