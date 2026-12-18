import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import {
  ATTENDANCE_ERROR_RULES,
  ATTENDANCE_SYMBOL_GROUPS,
} from '../constants/attendanceSymbols';

export interface MonthlyDayMeta {
  day: number;
  date: string;
  dayOfWeek: string;
  isWeekend: boolean;
  isHoliday?: boolean;
  holidayName?: string;
}

export type MonthlyDayStatus =
  | 'present'
  | 'absent'
  | 'weekend'
  | 'future'
  | 'leave'
  | 'leave_half'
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

export interface MonthlyEmployeeDaySummary {
  status: MonthlyDayStatus | (string & {});
  date?: string;
  code: string;
  checkIn?: string;
  checkOut?: string;
  punchCount: number;
  punchTimes: string[];
  workHours?: number;
  pendingRequests?: PendingRequestBadge[];
  workHoursFormatted?: string;
  approvedOtHours?: number;
  requestNote?: string;
  attendanceError?: string;
}

export interface MonthlyAttendanceRecord {
  stt?: number;
  employeeCode: string;
  machineUserId: number | string;
  employeeName: string;
  departmentName: string;
  isWorker?: boolean;
  isSupportRow?: boolean;
  originalDepartment?: string;
  supportDates?: number[];
  days: Record<number, MonthlyEmployeeDaySummary>;
  totalDaysWorked: number;
  totalLeaveDays: number;
  totalApprovedOtHours: number;
  totalPunches: number;
}

export interface MonthlySummaryData {
  month: string;
  daysInMonth: number;
  daysMeta: MonthlyDayMeta[];
}

export interface MonthlyMatrixViewProps {
  monthlyData?: MonthlySummaryData | null;
  records: MonthlyAttendanceRecord[];
  isLoading: boolean;
  onOpenModal: (
    empName: string,
    empCode: string,
    date: string,
    punchTimes: string[],
  ) => void;
}

function buildDayTooltip(
  dayMeta: MonthlyDayMeta,
  ds: MonthlyEmployeeDaySummary,
): string {
  let tooltip = `${dayMeta.date}: `;
  if (ds.punchCount > 0) {
    tooltip += `Vào ${ds.checkIn || '--'}, Ra ${ds.checkOut || '--'} (${ds.punchCount} lần quẹt)`;
  } else if (ds.status === 'work_confirm') {
    tooltip += `Công tác / Làm việc: ${ds.code}`;
  } else if (ds.status === 'leave' || ds.status === 'leave_half') {
    tooltip += `Nghỉ / Chế độ: ${ds.code}`;
  } else if (ds.status === 'weekend') {
    tooltip += ds.code === 'NL' ? 'Nghỉ lễ (NL)' : 'Nghỉ cuối tuần';
  } else if (ds.status === 'future') {
    tooltip += 'Chưa tới';
  } else {
    tooltip += 'Vắng mặt không đề nghị (V)';
  }

  if (ds.requestNote) {
    tooltip += ` | Đơn duyệt: ${ds.requestNote}`;
  }
  if (ds.approvedOtHours) {
    tooltip += ` | Tăng ca duyệt: ${ds.approvedOtHours}h`;
  }
  if (ds.attendanceError) {
    tooltip += ` | ⚠ ${ds.attendanceError}`;
  }
  if (ds.pendingRequests && ds.pendingRequests.length > 0) {
    const pText = ds.pendingRequests
      .map(
        (pr) =>
          `⏳ Chờ duyệt ${pr.label} (#${pr.requestId}${pr.pendingApprovers?.length ? ` - chờ ${pr.pendingApprovers.join(', ')}` : ''}${pr.reason ? `: ${pr.reason}` : ''})`,
      )
      .join(' ; ');
    tooltip += ` | ${pText}`;
  }
  return tooltip;
}

const STICKY_HEAD_BASE =
  'sticky top-0 z-30 h-auto border-r border-b border-slate-700 bg-slate-800 px-1.5 py-2 text-center text-xs font-semibold text-white';

const SUMMARY_HEAD_BASE =
  'sticky top-0 z-20 h-auto min-w-[80px] border-r border-b border-slate-700 bg-slate-800 px-1.5 py-2 text-center text-xs font-semibold text-white';

export default function MonthlyMatrixView({
  monthlyData,
  records,
  isLoading,
  onOpenModal,
}: MonthlyMatrixViewProps) {
  const [showSymbolModal, setShowSymbolModal] = useState(false);
  const daysMeta = monthlyData?.daysMeta ?? [];

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b px-6 py-4 [.border-b]:pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <CardTitle className="text-lg font-bold text-foreground">
            Bảng chấm công tổng hợp tháng {monthlyData?.month || '--'}{' '}
            {monthlyData ? `(1 -> ${monthlyData.daysInMonth})` : ''}
          </CardTitle>
          <Badge variant="secondary" className="bg-accent font-bold text-primary">
            {records.length} nhân sự
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Badge
              variant="outline"
              className="rounded-sm border-emerald-200 bg-success-soft px-1.5 py-0 text-[11px] font-bold text-success"
            >
              1
            </Badge>
            Đủ công
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Badge
              variant="outline"
              className="rounded-sm border-emerald-200 bg-success-soft px-1.5 py-0 text-[11px] font-bold text-success"
            >
              0.5
            </Badge>
            Nửa công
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
              P / 1/2P
            </Badge>
            Phép
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Badge
              variant="outline"
              className="rounded-sm border-green-200 bg-green-100 px-1.5 py-0 text-[11px] font-bold text-green-700"
            >
              NL
            </Badge>
            Lễ
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Badge
              variant="outline"
              className="rounded-sm border-slate-300 bg-slate-200 px-1.5 py-0 text-[11px] font-bold text-slate-600"
            >
              Ro
            </Badge>
            Không lương
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Badge
              variant="outline"
              className="rounded-sm border-amber-200 bg-warning-soft px-1.5 py-0 text-[11px] font-bold text-amber-800"
            >
              Ô / TS / CĐ / NB
            </Badge>
            Chế độ &amp; BHXH
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Badge
              variant="outline"
              className="rounded-sm border-red-200 bg-danger-soft px-1.5 py-0 text-[11px] font-bold text-destructive"
            >
              V
            </Badge>
            Vắng không đơn
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Badge
              variant="outline"
              className="rounded-sm border-rose-200 bg-weekend-soft px-1.5 py-0 text-[11px] font-bold text-weekend"
            >
              CN
            </Badge>
            Chủ nhật
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-full bg-amber-500 ring-2 ring-amber-200" />
            Có đơn chờ duyệt
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowSymbolModal(true)}
            title="Xem đầy đủ bảng ký hiệu chuẩn và 3 lỗi chấm công"
          >
            <BookOpen className="size-3.5" aria-hidden="true" />
            <span>Quy định ký hiệu</span>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-0 [&_[data-slot=table-container]]:max-h-[680px] [&_[data-slot=table-container]]:overflow-auto">
        <Table className="border-separate border-spacing-0">
          <TableHeader className="[&_tr]:border-b-0">
            {/* Header Row 1: Day numbers */}
            <TableRow className="border-b-0 hover:bg-transparent">
              <TableHead rowSpan={2} className={cn(STICKY_HEAD_BASE, 'left-0 w-12 min-w-12 max-w-12')}>
                STT
              </TableHead>
              <TableHead
                rowSpan={2}
                className={cn(STICKY_HEAD_BASE, 'left-12 w-[90px] min-w-[90px] max-w-[90px]')}
              >
                Mã NV
              </TableHead>
              <TableHead
                rowSpan={2}
                className={cn(STICKY_HEAD_BASE, 'left-[138px] w-[170px] min-w-[170px]')}
              >
                Họ và Tên
              </TableHead>
              <TableHead
                rowSpan={2}
                className="sticky top-0 z-20 h-auto min-w-[130px] border-r border-b border-slate-700 bg-slate-800 px-1.5 py-2 text-center text-xs font-semibold text-white"
              >
                Phòng Ban
              </TableHead>
              {daysMeta.map((d) => (
                <TableHead
                  key={d.day}
                  className={cn(
                    'sticky top-0 z-20 h-9 min-w-[38px] border-r border-b border-slate-700 px-1.5 py-2 text-center text-xs font-semibold',
                    d.isWeekend ? 'bg-red-800 text-red-100' : 'bg-slate-800 text-white',
                  )}
                >
                  {d.day}
                </TableHead>
              ))}
              <TableHead rowSpan={2} className={SUMMARY_HEAD_BASE}>
                Tổng Công
              </TableHead>
              <TableHead rowSpan={2} className={SUMMARY_HEAD_BASE}>
                Nghỉ Phép
              </TableHead>
              <TableHead rowSpan={2} className={SUMMARY_HEAD_BASE}>
                Tăng Ca OT
              </TableHead>
              <TableHead rowSpan={2} className={cn(SUMMARY_HEAD_BASE, 'border-r-0')}>
                Tổng Quẹt
              </TableHead>
            </TableRow>
            {/* Header Row 2: Day of Week (T2..CN) */}
            <TableRow className="border-b-0 hover:bg-transparent">
              {daysMeta.map((d) => (
                <TableHead
                  key={d.day}
                  className={cn(
                    'sticky top-9 z-20 h-7 border-r border-slate-600 border-b-2 border-b-slate-900 px-1 py-1 text-center text-[11px] font-semibold',
                    d.isWeekend ? 'bg-red-800 text-red-100' : 'bg-slate-700 text-slate-300',
                  )}
                >
                  {d.dayOfWeek}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className="[&_td]:border-b [&_td]:border-border [&_tr:last-child_td]:border-b-0">
            {isLoading ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={daysMeta.length + 8} className="py-8 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-full max-w-md space-y-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="mx-auto h-4 w-4/5" />
                    </div>
                    <span className="text-sm text-muted-foreground">
                      Đang tính toán bảng công tháng và đối soát đơn từ...
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            ) : records.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell
                  colSpan={daysMeta.length + 8}
                  className="py-8 text-center text-muted-foreground"
                >
                  Không tìm thấy nhân viên phù hợp.
                </TableCell>
              </TableRow>
            ) : (
              records.map((r, idx) => (
                <TableRow
                  key={`${r.machineUserId}-${idx}`}
                  className="group border-b-0 hover:bg-muted/70"
                >
                  <TableCell className="sticky left-0 z-10 w-12 min-w-12 max-w-12 bg-card px-2 py-3 text-center font-medium text-muted-foreground group-hover:bg-muted">
                    {idx + 1}
                  </TableCell>
                  <TableCell className="sticky left-12 z-10 w-[90px] min-w-[90px] max-w-[90px] truncate bg-card px-3 py-3 font-semibold text-foreground group-hover:bg-muted">
                    {r.employeeCode}
                  </TableCell>
                  <TableCell className="sticky left-[138px] z-10 w-[170px] min-w-[170px] bg-card px-3 py-3 font-semibold text-foreground shadow-[2px_0_5px_rgba(0,0,0,0.04)] group-hover:bg-muted">
                    {r.employeeName}
                  </TableCell>
                  <TableCell className="px-3 py-3 text-[13px] text-muted-foreground">
                    {r.departmentName}
                  </TableCell>
                  {daysMeta.map((d) => {
                    const ds: MonthlyEmployeeDaySummary = r.days?.[d.day] ?? {
                      status: 'absent',
                      code: '-',
                      punchCount: 0,
                      punchTimes: [],
                    };

                    let cellClass = ds.status;
                    if (ds.approvedOtHours) cellClass += ' has-ot';
                    if (ds.attendanceError) cellClass += ' has-att-error';

                    const tooltip = buildDayTooltip(d, ds);

                    const hasPending = Boolean(ds.pendingRequests && ds.pendingRequests.length > 0);

                    return (
                      <td
                        key={d.day}
                        className={`matrix-day-cell relative ${cellClass}`}
                        title={tooltip}
                        onClick={() => {
                          if (ds.punchCount > 0) {
                            onOpenModal(r.employeeName, r.employeeCode, d.date, ds.punchTimes);
                          }
                        }}
                      >
                        {ds.code}
                        {hasPending && (
                          <span
                            className="pointer-events-none absolute top-0.5 right-0.5 size-2 rounded-full bg-amber-500 ring-1 ring-white"
                            aria-label="Có đơn đang chờ duyệt"
                          />
                        )}
                      </td>
                    );
                  })}
                  <TableCell className="bg-muted px-3 py-3 text-center font-bold text-primary">
                    {r.totalDaysWorked}
                  </TableCell>
                  <TableCell className="bg-amber-50 px-3 py-3 text-center font-bold text-warning">
                    {r.totalLeaveDays > 0 ? `${r.totalLeaveDays}d` : '-'}
                  </TableCell>
                  <TableCell className="bg-violet-50 px-3 py-3 text-center font-bold text-violet-700">
                    {r.totalApprovedOtHours > 0 ? `${r.totalApprovedOtHours}h` : '-'}
                  </TableCell>
                  <TableCell className="bg-muted px-3 py-3 text-center font-bold text-foreground">
                    {r.totalPunches}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>

      <Dialog open={showSymbolModal} onOpenChange={setShowSymbolModal}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-[760px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
              <BookOpen className="size-[18px]" aria-hidden="true" />
              <span>Quy định Ký hiệu &amp; Lỗi chấm công Công ty</span>
            </DialogTitle>
            <DialogDescription className="sr-only">
              Bảng tra cứu quy chuẩn ký hiệu chấm công và các lỗi chấm công của công ty
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4 pt-1">
            {ATTENDANCE_SYMBOL_GROUPS.map((grp) => (
              <div key={grp.title}>
                <h4 className="mb-2 text-sm font-bold text-foreground">{grp.title}</h4>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-2">
                  {grp.items.map((item) => (
                    <div
                      key={item.code}
                      className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted px-2.5 py-1.5 text-[13px]"
                    >
                      <span>{item.label}</span>
                      <span className="whitespace-nowrap font-bold text-teal-700">
                        {item.code}
                        {item.halfCode ? ` / ${item.halfCode}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            <div className="rounded-lg border border-red-200 bg-danger-soft px-3.5 py-3">
              <h4 className="mb-1.5 text-sm font-bold text-red-800">
                Các lỗi chấm công (Viền đỏ trên ô ngày công)
              </h4>
              <ul className="m-0 flex list-disc flex-col gap-1 pl-4 text-[13px] text-red-900">
                {ATTENDANCE_ERROR_RULES.map((rule) => (
                  <li key={rule.code}>
                    <strong className="font-semibold">{rule.title}:</strong> {rule.description}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
