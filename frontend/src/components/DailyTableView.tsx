import { Briefcase, Check, Clock, Palmtree, Star, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

export type DailyAttendanceStatus =
  | 'present'
  | 'absent'
  | 'leave'
  | 'confirmed'
  | 'work_confirm';

export interface PendingRequestBadge {
  requestId: number;
  type: 'LEAVE' | 'OT' | 'WORK_CONFIRM' | 'MEAL_CUT';
  label: string;
  reason: string;
  leaveType?: string;
  pendingApprovers: string[];
}

export interface DailyAttendanceRecord {
  stt?: number;
  employeeCode: string;
  machineUserId: number | string;
  employeeName: string;
  machineName?: string;
  departmentName: string;
  isWorker?: boolean;
  isSupport?: boolean;
  originalDepartment?: string;
  supportDepartment?: string | null;
  plannedShiftLabel?: string;
  checkIn?: string;
  checkOut?: string;
  punchCount: number;
  punchTimes: string[];
  status: DailyAttendanceStatus | (string & {});
  statusCode?: string;
  approvedOtHours?: number;
  requestNote?: string;
  pendingRequests?: PendingRequestBadge[];
}

export interface DailyTableViewProps {
  date: string;
  records: DailyAttendanceRecord[];
  isLoading: boolean;
  onOpenModal: (
    empName: string,
    empCode: string,
    date: string,
    punchTimes: string[],
  ) => void;
}

function formatDateVn(dStr: string): string {
  if (!dStr) return '';
  const parts = dStr.split('-');
  if (parts.length !== 3) return dStr;
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
}

function renderStatus(record: DailyAttendanceRecord) {
  if (record.status === 'present') {
    return (
      <Badge
        variant="outline"
        className="border-emerald-200 bg-success-soft font-semibold text-success"
      >
        <Check aria-hidden="true" /> Đã chấm
      </Badge>
    );
  }
  if (record.status === 'work_confirm') {
    return (
      <Badge
        variant="outline"
        className="border-blue-200 bg-blue-100 font-semibold text-blue-700"
      >
        <Briefcase aria-hidden="true" /> Công tác ({record.statusCode})
      </Badge>
    );
  }
  if (record.status === 'leave') {
    return (
      <Badge
        variant="outline"
        className="border-amber-200 bg-warning-soft font-semibold text-warning"
      >
        <Palmtree aria-hidden="true" /> Phép ({record.statusCode})
      </Badge>
    );
  }
  if (record.status === 'confirmed') {
    return (
      <Badge
        variant="outline"
        className="border-sky-200 bg-info-soft font-semibold text-info"
      >
        <Star aria-hidden="true" /> Bù công (1)
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-red-200 bg-danger-soft font-semibold text-destructive"
    >
      <X aria-hidden="true" /> Chưa chấm
    </Badge>
  );
}

export default function DailyTableView({
  date,
  records,
  isLoading,
  onOpenModal,
}: DailyTableViewProps) {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b px-6 py-4 [.border-b]:pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <CardTitle className="text-lg font-bold text-foreground">
            Danh sách chấm công ngày {formatDateVn(date)}
          </CardTitle>
          <Badge variant="secondary" className="bg-accent font-bold text-primary">
            {records.length} nhân sự
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-success" aria-hidden="true" />
            Đã chấm (1)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Badge
              variant="outline"
              className="rounded-sm border-blue-200 bg-blue-100 px-1.5 py-0 text-[11px] font-bold text-blue-700"
            >
              CT/HN/TX
            </Badge>
            Công tác / Từ xa
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Badge
              variant="outline"
              className="rounded-sm border-amber-200 bg-warning-soft px-1.5 py-0 text-[11px] font-bold text-warning"
            >
              P/Ro/Ô
            </Badge>
            Nghỉ / Chế độ
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Badge
              variant="outline"
              className="rounded-sm border-sky-200 bg-info-soft px-1.5 py-0 text-[11px] font-bold text-info"
            >
              1
            </Badge>
            Bù công
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-destructive" aria-hidden="true" />
            Chưa chấm
          </span>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[50px] px-4 py-3 text-center font-semibold text-muted-foreground">
                STT
              </TableHead>
              <TableHead className="w-[100px] px-4 py-3 font-semibold text-muted-foreground">
                Mã NV
              </TableHead>
              <TableHead className="w-[90px] px-4 py-3 font-semibold text-muted-foreground">
                Mã Máy
              </TableHead>
              <TableHead className="px-4 py-3 font-semibold text-muted-foreground">
                Họ và Tên
              </TableHead>
              <TableHead className="px-4 py-3 font-semibold text-muted-foreground">
                Phòng Ban
              </TableHead>
              <TableHead className="w-[105px] px-4 py-3 font-semibold text-muted-foreground">
                Giờ Vào Đầu
              </TableHead>
              <TableHead className="w-[105px] px-4 py-3 font-semibold text-muted-foreground">
                Giờ Ra Cuối
              </TableHead>
              <TableHead className="w-[80px] px-4 py-3 text-center font-semibold text-muted-foreground">
                Số Lần
              </TableHead>
              <TableHead className="w-[130px] px-4 py-3 text-center font-semibold text-muted-foreground">
                Trạng Thái
              </TableHead>
              <TableHead className="min-w-[150px] px-4 py-3 font-semibold text-muted-foreground">
                Ghi Chú Đơn Từ
              </TableHead>
              <TableHead className="w-[95px] px-4 py-3 text-center font-semibold text-muted-foreground">
                Hành Động
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={11} className="py-8 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-full max-w-md space-y-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="mx-auto h-4 w-4/5" />
                    </div>
                    <span className="text-sm text-muted-foreground">
                      Đang tải dữ liệu chấm công ngày...
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            ) : records.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={11} className="py-8 text-center text-muted-foreground">
                  Không tìm thấy nhân viên phù hợp với bộ lọc.
                </TableCell>
              </TableRow>
            ) : (
              records.map((r, idx) => (
                <TableRow key={`${r.machineUserId}-${idx}`} className="hover:bg-muted/70">
                  <TableCell className="px-4 py-3.5 text-center font-medium text-muted-foreground">
                    {idx + 1}
                  </TableCell>
                  <TableCell className="px-4 py-3.5 font-semibold text-foreground">
                    {r.employeeCode}
                  </TableCell>
                  <TableCell className="px-4 py-3.5">
                    <code className="font-mono text-xs text-foreground">{r.machineUserId}</code>
                  </TableCell>
                  <TableCell className="px-4 py-3.5 font-semibold text-foreground">
                    {r.employeeName}
                  </TableCell>
                  <TableCell className="px-4 py-3.5 text-[13px] text-muted-foreground">
                    {r.departmentName}
                  </TableCell>
                  <TableCell className="px-4 py-3.5 font-semibold text-primary">
                    {r.checkIn || '--:--'}
                  </TableCell>
                  <TableCell className="px-4 py-3.5 font-semibold text-primary">
                    {r.checkOut || '--:--'}
                  </TableCell>
                  <TableCell className="px-4 py-3.5 text-center">
                    <Badge
                      variant="secondary"
                      className={cn(
                        'font-bold',
                        r.punchCount > 0
                          ? 'bg-accent text-primary'
                          : 'bg-secondary text-muted-foreground/70',
                      )}
                    >
                      {r.punchCount}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-4 py-3.5 text-center">
                    <div className="flex flex-col items-center gap-1">
                      {renderStatus(r)}
                      {(r.approvedOtHours ?? 0) > 0 && (
                        <Badge
                          variant="outline"
                          className="border-violet-200 bg-violet-100 px-1.5 py-0 text-[11px] font-semibold text-violet-700"
                        >
                          +{r.approvedOtHours}h OT
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="px-4 py-3.5 whitespace-normal">
                    <div className="flex flex-col gap-1">
                      {r.requestNote ? (
                        <span className="text-[13px] font-medium text-foreground">
                          {r.requestNote}
                        </span>
                      ) : !r.pendingRequests?.length ? (
                        <span className="text-xs text-muted-foreground/70">--</span>
                      ) : null}
                      {r.pendingRequests && r.pendingRequests.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {r.pendingRequests.map((pr) => (
                            <Badge
                              key={pr.requestId}
                              variant="outline"
                              className="border-amber-300 bg-amber-50 px-1.5 py-0 text-[11px] font-semibold text-amber-800"
                              title={`Đơn #${pr.requestId} đang chờ duyệt${pr.pendingApprovers?.length ? ` (${pr.pendingApprovers.join(', ')})` : ''}${pr.reason ? `: ${pr.reason}` : ''}`}
                            >
                              <Clock className="mr-1 inline size-3" aria-hidden="true" />
                              Chờ duyệt: {pr.label} (#{pr.requestId})
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="px-4 py-3.5 text-center">
                    {r.punchCount > 0 ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="xs"
                        className="bg-accent font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                        onClick={() =>
                          onOpenModal(r.employeeName, r.employeeCode, date, r.punchTimes)
                        }
                      >
                        Chi tiết
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground/70">-</span>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
