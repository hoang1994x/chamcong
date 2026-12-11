import { useSelector } from 'react-redux';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';

const DetailItem = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="grid min-w-0 items-start gap-1 py-2 text-sm sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-4">
        <span className="text-muted-foreground">{label}</span>
        <span className="wrap-break-word text-foreground">{value}</span>
    </div>
);

const DetailItemWithChips = ({ label, value }: { label: string; value: string }) => (
    <div className="grid min-w-0 items-start gap-1 py-2 text-sm sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-4">
        <span className="text-muted-foreground">{label}</span>
        <div className="flex flex-wrap gap-1.5">
            {value.split(', ').map((item, index) => (
                <Badge
                    key={index}
                    variant="secondary"
                    className="bg-info-soft text-info"
                >
                    {item.trim()}
                </Badge>
            ))}
        </div>
    </div>
);

export default function MeetingRoomRequestDetail() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);

    const formatDate = (dateString?: string) => {
        return dateString ? format(new Date(dateString), 'dd/MM/yyyy') : '-';
    };

    const formatTime = (timeString?: string) => {
        if (!timeString) return '-';
        return timeString.slice(0, 5); // "20:00:00" -> "20:00"
    };

    // Safe access to meeting room request properties
    const meetingRoom = requestDetail?.meetingRoomRequest;
    const usageDate = meetingRoom?.usage_date;
    const startTime = meetingRoom?.start_time;
    const endTime = meetingRoom?.end_time;
    const location = meetingRoom?.location || '-';
    const roomName = meetingRoom?.room_name || '-';
    const purpose = meetingRoom?.purpose || '-';
    const participantCount = meetingRoom?.participant_count || 0;
    const equipmentRequirements = meetingRoom?.equipment_requirements || '';
    const additionalNotes = meetingRoom?.additional_notes || '-';

    return (
        <>
            <DetailItem label="Ngày sử dụng:" value={formatDate(usageDate)} />
            <DetailItem label="Thời gian bắt đầu:" value={formatTime(startTime)} />
            <DetailItem label="Thời gian kết thúc:" value={formatTime(endTime)} />
            <DetailItem label="Vị trí:" value={location} />
            <DetailItem label="Tên phòng:" value={roomName} />
            <DetailItem label="Mục đích:" value={purpose} />
            <DetailItem label="Số người tham gia:" value={`${participantCount} người`} />
            {equipmentRequirements && <DetailItemWithChips label="Yêu cầu thiết bị:" value={equipmentRequirements} />}
            <DetailItem label="Ghi chú thêm:" value={additionalNotes} />
        </>
    );
}
