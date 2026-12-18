import { Badge } from '@/components/ui/badge';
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

export interface MonthlyHoursDayMeta {
  day: number;
  date: string;
  dayOfWeek: string;
  isWeekend: boolean;
  isHoliday?: boolean;
  holidayName?: string;
}

export type MonthlyHoursDayStatus =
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

export interface MonthlyHoursDaySummary {
  status: MonthlyHoursDayStatus | (string & {});
  date?: string;
  code?: string;
  checkIn?: string;
  checkOut?: string;
  punchCount?: number;
  punchTimes?: string[];
  workHours?: number;
  regularHours?: number;
  otHours?: number;
  approvedOtHours?: number;
  workHoursFormatted?: string;
  requestNote?: string;
  pendingRequests?: PendingRequestBadge[];
}

export interface MonthlyHoursRecord {
  stt?: number;
  employeeCode: string;
  machineUserId: number | string;
  employeeName: string;
  departmentName: string;
  isWorker?: boolean;
  isSupportRow?: boolean;
  originalDepartment?: string;
  days: Record<number, MonthlyHoursDaySummary>;
  totalWorkHours: number;
  totalApprovedOtHours: number;
  totalSundayHours?: number;
  totalHolidayHours?: number;
  totalAdminHours?: number;
  totalPieceworkHours?: number;
  totalDaysWorked: number;
  averageHoursPerDay: number;
}

export interface MonthlyHoursSummary {
  totalCompanyWorkHours?: number;
  totalCompanyOtHours?: number;
  totalCompanyWorkDays?: number;
  averageHoursPerEmployee?: number | string;
}

export interface MonthlyHoursData {
  month: string;
  daysInMonth: number;
  daysMeta: MonthlyHoursDayMeta[];
  summary?: MonthlyHoursSummary;
}

export interface MonthlyHoursViewProps {
  monthlyData?: MonthlyHoursData | null;
  records: MonthlyHoursRecord[];
  isLoading: boolean;
  onOpenModal: (
    empName: string,
    empCode: string,
    date: string,
    punchTimes: string[],
  ) => void;
}

const DEFAULT_DAY_SUMMARY: MonthlyHoursDaySummary = {
  status: 'absent',
  workHours: 0,
  workHoursFormatted: '0h',
  punchCount: 0,
  punchTimes: [],
};

const LEGEND_ITEMS: Array<{ code: string; label: string; badgeClass: string }> = [
  {
    code: '≥8h',
    label: 'Đủ tiêu chuẩn',
    badgeClass: 'min-w-8 border-emerald-200 bg-success-soft text-success',
  },
  {
    code: 'CT',
    label: 'Công tác (8h)',
    badgeClass: 'min-w-8 border-blue-200 bg-blue-100 text-blue-700',
  },
  {
    code: '<8h',
    label: 'Thiếu giờ',
    badgeClass: 'min-w-8 border-amber-200 bg-warning-soft text-warning',
  },
  {
    code: '+OT',
    label: 'Tăng ca (Công nhân: Tự động ngoài 8h)',
    badgeClass: 'min-w-8 border-violet-200 bg-violet-100 text-violet-700',
  },
  {
    code: 'P',
    label: 'Nghỉ phép',
    badgeClass: 'min-w-8 border-amber-200 bg-warning-soft text-warning',
  },
  {
    code: 'CN',
    label: 'Chủ nhật',
    badgeClass: 'min-w-5 border-rose-200 bg-weekend-soft text-weekend',
  },
];

const STICKY_HEAD_BASE =
  'sticky top-0 z-30 h-auto border-r border-b border-slate-700 bg-slate-800 px-1.5 py-2 text-center text-xs font-semibold text-white';

const SUMMARY_HEAD_BASE =
  'sticky top-0 z-20 h-auto border-r border-b border-slate-700 px-1.5 py-2 text-center text-xs font-semibold';

const SUMMARY_BODY_CELL_BASE = 'px-3 py-3 text-center';
const SUMMARY_FOOTER_CELL_BASE =
  'border-t-2 border-t-slate-300 px-3 py-3 text-center font-extrabold';

function computeDayTotals(
  daysMeta: MonthlyHoursDayMeta[],
  records: MonthlyHoursRecord[],
): Record<number, number> {
  const totals: Record<number, number> = {};
  for (const d of daysMeta) {
    totals[d.day] = 0;
  }

  for (const r of records) {
    for (const d of daysMeta) {
      const ds = r.days?.[d.day];
      if (ds?.workHours) {
        totals[d.day] += ds.workHours;
      }
    }
  }
  return totals;
}

function resolveDayCellDisplay(ds: MonthlyHoursDaySummary): {
  cellText: string;
  cellClass: string;
  subOtText: string | null;
  otValue: number;
} {
  let cellText = '0';
  let cellClass = 'absent';
  let subOtText: string | null = null;
  const workHours = ds.workHours ?? 0;
  const punchCount = ds.punchCount ?? 0;
  const otValue = ds.otHours ?? ds.approvedOtHours ?? 0;

  if (ds.status === 'weekend') {
    if (workHours > 0) {
      cellText = `${workHours}`;
      cellClass = 'present';
      subOtText = `+${otValue || workHours}h`;
    } else {
      cellText = ds.code || 'CN';
      cellClass = 'weekend';
    }
  } else if (ds.status === 'future') {
    cellText = '-';
    cellClass = 'future';
  } else if (ds.status === 'work_confirm') {
    cellText = workHours > 0 ? `${workHours}` : ds.code || '';
    cellClass = 'work_confirm';
  } else if (ds.status === 'leave') {
    cellText = ds.code || '';
    cellClass = 'leave';
  } else if (workHours > 0) {
    if (otValue > 0 && ds.regularHours != null) {
      cellText = `${ds.regularHours}`;
      subOtText = `+${otValue}h`;
    } else {
      cellText = `${workHours}`;
    }
    cellClass = workHours >= 8 ? 'present' : 'tag-partial';
  } else if (punchCount === 1) {
    cellText = '1 lần';
    cellClass = 'tag-partial';
  }

  if (otValue > 0 && !subOtText) {
    subOtText = `+${otValue}h`;
  }

  return { cellText, cellClass, subOtText, otValue };
}

function buildHoursTooltip(
  dayMeta: MonthlyHoursDayMeta,
  ds: MonthlyHoursDaySummary,
  otValue: number,
): string {
  const workHours = ds.workHours ?? 0;
  const punchCount = ds.punchCount ?? 0;
  let tooltip = `${dayMeta.date}: `;

  if (punchCount >= 2) {
    tooltip += `Vào ${ds.checkIn || '--'}, Ra ${ds.checkOut || '--'} (Làm tròn 15p: ${workHours}h${
      otValue > 0
        ? ` [${ds.regularHours ?? Math.min(8, workHours)}h chuẩn + ${otValue}h OT]`
        : ''
    })`;
  } else if (punchCount === 1) {
    tooltip += `Vào ${ds.checkIn} (Chưa quẹt ra)`;
  } else if (ds.status === 'work_confirm') {
    tooltip += `Công tác / Xác nhận CV (${workHours}h)`;
  } else if (ds.status === 'leave') {
    tooltip += `Nghỉ phép: ${ds.code}`;
  } else {
    tooltip += '0 giờ làm';
  }

  if (ds.requestNote) {
    tooltip += ` | ${ds.requestNote}`;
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

export default function MonthlyHoursView({
  monthlyData,
  records = [],
  isLoading,
  onOpenModal,
}: MonthlyHoursViewProps) {
  const daysMeta = monthlyData?.daysMeta ?? [];
  const dayTotals = computeDayTotals(daysMeta, records);

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b px-6 py-4 [.border-b]:pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <CardTitle className="text-lg font-bold text-foreground">
            Báo Cáo Bảng Số Giờ Làm Việc Tháng {monthlyData?.month || '--'}{' '}
            {monthlyData ? `(1 -> ${monthlyData.daysInMonth})` : ''}
          </CardTitle>
          <Badge variant="secondary" className="bg-accent font-bold text-primary">
            {records.length} nhân sự
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[13px] text-muted-foreground">
          {LEGEND_ITEMS.map((item) => (
            <span key={item.code} className="inline-flex items-center gap-1.5">
              <Badge
                variant="outline"
                className={cn(
                  'h-5 justify-center rounded-sm px-1.5 py-0 text-xs font-bold',
                  item.badgeClass,
                )}
              >
                {item.code}
              </Badge>
              {item.label}
            </span>
          ))}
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
                    'sticky top-0 z-20 h-9 min-w-[44px] border-r border-b border-slate-700 px-1.5 py-2 text-center text-xs font-semibold',
                    d.isWeekend ? 'bg-red-800 text-red-100' : 'bg-slate-800 text-white',
                  )}
                >
                  {d.day}
                </TableHead>
              ))}
              <TableHead rowSpan={2} className={cn(SUMMARY_HEAD_BASE, 'min-w-[80px] bg-slate-800 text-white')}>
                Tổng Giờ
              </TableHead>
              <TableHead rowSpan={2} className={cn(SUMMARY_HEAD_BASE, 'min-w-[75px] bg-slate-800 text-white')}>
                Tăng Ca OT
              </TableHead>
              <TableHead
                rowSpan={2}
                className={cn(SUMMARY_HEAD_BASE, 'min-w-[78px] border-r-slate-300 bg-orange-50 text-orange-700')}
              >
                Làm thêm CN
              </TableHead>
              <TableHead
                rowSpan={2}
                className={cn(SUMMARY_HEAD_BASE, 'min-w-[78px] border-r-slate-300 bg-danger-soft text-red-600')}
              >
                Làm thêm Lễ
              </TableHead>
              <TableHead
                rowSpan={2}
                className={cn(SUMMARY_HEAD_BASE, 'min-w-[72px] border-r-slate-300 bg-teal-50 text-teal-700')}
              >
                Giờ HC
              </TableHead>
              <TableHead
                rowSpan={2}
                className={cn(SUMMARY_HEAD_BASE, 'min-w-[72px] border-r-slate-300 bg-success-soft text-emerald-700')}
              >
                Giờ SP
              </TableHead>
              <TableHead rowSpan={2} className={cn(SUMMARY_HEAD_BASE, 'min-w-[75px] bg-slate-800 text-white')}>
                Ngày Công
              </TableHead>
              <TableHead rowSpan={2} className={cn(SUMMARY_HEAD_BASE, 'min-w-[85px] border-r-0 bg-slate-800 text-white')}>
                Giờ TB/Ngày
              </TableHead>
            </TableRow>
            {/* Header Row 2: Day of Week (T2..CN) */}
            <TableRow className="border-b-0 hover:bg-transparent">
              {daysMeta.map((d) => (
                <TableHead
                  key={d.day}
                  className={cn(
                    'sticky top-9 z-20 h-7 min-w-[44px] border-r border-slate-600 border-b-2 border-b-slate-900 px-1 py-1 text-center text-[11px] font-semibold',
                    d.isWeekend ? 'bg-red-800 text-red-100' : 'bg-slate-700 text-slate-300',
                  )}
                >
                  {d.dayOfWeek}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className="[&_td]:border-b [&_td]:border-b-border [&_tr:last-child_td]:border-b-0">
            {isLoading ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={daysMeta.length + 12} className="py-8 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-full max-w-md space-y-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="mx-auto h-4 w-4/5" />
                    </div>
                    <span className="text-sm text-muted-foreground">
                      Đang tính toán bảng số giờ làm việc theo từng ngày...
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            ) : records.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell
                  colSpan={daysMeta.length + 12}
                  className="py-8 text-center text-muted-foreground"
                >
                  Không tìm thấy nhân viên phù hợp.
                </TableCell>
              </TableRow>
            ) : (
              <>
                {records.map((r, idx) => (
                  <TableRow
                    key={`${r.machineUserId}-${idx}`}
                    className="group border-b-0 hover:bg-muted/70"
                  >
                    <TableCell className="sticky left-0 z-10 w-12 min-w-12 max-w-12 bg-card px-2 py-3 text-center font-medium text-muted-foreground group-hover:bg-muted">
                      {idx + 1}
                    </TableCell>
                    <TableCell className="sticky left-12 z-10 w-[90px] min-w-[90px] max-w-[90px] truncate bg-card px-3 py-3 font-bold text-foreground group-hover:bg-muted">
                      {r.employeeCode}
                    </TableCell>
                    <TableCell className="sticky left-[138px] z-10 w-[170px] min-w-[170px] bg-card px-3 py-3 shadow-[2px_0_5px_rgba(0,0,0,0.04)] group-hover:bg-muted">
                      <div className="flex items-center gap-1.5">
                        <strong className="font-semibold text-foreground">{r.employeeName}</strong>
                        {r.isWorker && (
                          <Badge
                            variant="secondary"
                            className="rounded px-1.5 py-0 text-[0.65rem] font-bold bg-info-soft text-sky-700"
                            title="Công nhân: Tăng ca ngoài 8h tự động tính (Quản đốc kiểm soát, không cần làm đơn)"
                          >
                            Công nhân
                          </Badge>
                        )}
                        {r.isSupportRow && (
                          <Badge
                            variant="secondary"
                            className="rounded px-1.5 py-0 text-[0.65rem] font-bold bg-orange-100 text-orange-700"
                            title={`Nhân sự bộ phận ${r.originalDepartment} được điều động sang hỗ trợ`}
                          >
                            HT từ {r.originalDepartment}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="px-3 py-3 text-[13px] text-muted-foreground">
                      {r.departmentName}
                    </TableCell>
                    {daysMeta.map((d) => {
                      const ds = r.days?.[d.day] ?? DEFAULT_DAY_SUMMARY;
                      const workHours = ds.workHours ?? 0;
                      const punchCount = ds.punchCount ?? 0;
                      const { cellText, cellClass, subOtText, otValue } = resolveDayCellDisplay(ds);
                      const tooltip = buildHoursTooltip(d, ds, otValue);

                      const hasPending = Boolean(ds.pendingRequests && ds.pendingRequests.length > 0);

                      return (
                        <td
                          key={d.day}
                          className={cn(
                            'matrix-day-cell relative',
                            cellClass,
                            'min-w-[44px]',
                            workHours > 0 ? 'font-bold' : 'font-medium',
                            ds.status === 'leave' && 'bg-warning-soft text-warning',
                            workHours > 0 && workHours < 8 && ds.status !== 'leave' && 'bg-amber-50 text-warning',
                          )}
                          title={tooltip}
                          onClick={() => {
                            if (punchCount > 0) {
                              onOpenModal(r.employeeName, r.employeeCode, d.date, ds.punchTimes ?? []);
                            }
                          }}
                        >
                          <div>{cellText}</div>
                          {subOtText && (
                            <div className="text-[0.68rem] font-extrabold text-violet-700">
                              {subOtText}
                            </div>
                          )}
                          {hasPending && (
                            <span
                              className="pointer-events-none absolute top-0.5 right-0.5 size-2 rounded-full bg-amber-500 ring-1 ring-white"
                              aria-label="Có đơn đang chờ duyệt"
                            />
                          )}
                        </td>
                      );
                    })}
                    <TableCell className={cn(SUMMARY_BODY_CELL_BASE, 'bg-muted font-extrabold text-primary')}>
                      {r.totalWorkHours}h
                    </TableCell>
                    <TableCell className={cn(SUMMARY_BODY_CELL_BASE, 'bg-violet-50 font-bold text-violet-700')}>
                      {(r.totalApprovedOtHours ?? 0) > 0 ? `${r.totalApprovedOtHours}h` : '-'}
                    </TableCell>
                    <TableCell className={cn(SUMMARY_BODY_CELL_BASE, 'bg-orange-50 font-bold text-orange-700')}>
                      {(r.totalSundayHours ?? 0) > 0 ? `${r.totalSundayHours}h` : '-'}
                    </TableCell>
                    <TableCell className={cn(SUMMARY_BODY_CELL_BASE, 'bg-danger-soft font-bold text-red-600')}>
                      {(r.totalHolidayHours ?? 0) > 0 ? `${r.totalHolidayHours}h` : '-'}
                    </TableCell>
                    <TableCell className={cn(SUMMARY_BODY_CELL_BASE, 'bg-teal-50 font-bold text-teal-700')}>
                      {(r.totalAdminHours ?? 0) > 0 ? `${r.totalAdminHours}h` : '-'}
                    </TableCell>
                    <TableCell className={cn(SUMMARY_BODY_CELL_BASE, 'bg-success-soft font-bold text-emerald-700')}>
                      {r.isWorker ? `${r.totalPieceworkHours ?? r.totalWorkHours}h` : '-'}
                    </TableCell>
                    <TableCell className={cn(SUMMARY_BODY_CELL_BASE, 'bg-muted font-bold text-foreground')}>
                      {r.totalDaysWorked}
                    </TableCell>
                    <TableCell className={cn(SUMMARY_BODY_CELL_BASE, 'bg-muted font-semibold text-success')}>
                      {r.averageHoursPerDay}h
                    </TableCell>
                  </TableRow>
                ))}

                {/* Company Total Summary Row at bottom */}
                <TableRow className="border-b-0 bg-muted hover:bg-muted">
                  <TableCell
                    colSpan={4}
                    className="sticky left-0 z-10 border-t-2 border-t-slate-300 bg-muted px-3 py-3 text-center font-extrabold text-primary"
                  >
                    TỔNG GIỜ CÔNG TY
                  </TableCell>
                  {daysMeta.map((d) => (
                    <TableCell
                      key={d.day}
                      className={cn(
                        'border-t-2 border-t-slate-300 border-r border-r-border px-0.5 py-2 text-center text-[0.78rem] font-bold',
                        d.isWeekend ? 'bg-weekend-soft text-red-800' : 'bg-muted text-slate-800',
                      )}
                    >
                      {d.isWeekend ? 'N' : Math.round(dayTotals[d.day] * 10) / 10}
                    </TableCell>
                  ))}
                  <TableCell className={cn(SUMMARY_FOOTER_CELL_BASE, 'bg-muted text-primary')}>
                    {monthlyData?.summary?.totalCompanyWorkHours ?? '--'}h
                  </TableCell>
                  <TableCell className={cn(SUMMARY_FOOTER_CELL_BASE, 'bg-violet-50 text-violet-700')}>
                    {monthlyData?.summary?.totalCompanyOtHours ?? 0}h
                  </TableCell>
                  <TableCell className={cn(SUMMARY_FOOTER_CELL_BASE, 'bg-orange-50 text-orange-700')}>
                    --
                  </TableCell>
                  <TableCell className={cn(SUMMARY_FOOTER_CELL_BASE, 'bg-danger-soft text-red-600')}>
                    --
                  </TableCell>
                  <TableCell className={cn(SUMMARY_FOOTER_CELL_BASE, 'bg-teal-50 text-teal-700')}>
                    --
                  </TableCell>
                  <TableCell className={cn(SUMMARY_FOOTER_CELL_BASE, 'bg-success-soft text-emerald-700')}>
                    --
                  </TableCell>
                  <TableCell className={cn(SUMMARY_FOOTER_CELL_BASE, 'bg-muted text-primary')}>
                    {monthlyData?.summary?.totalCompanyWorkDays ?? '--'}
                  </TableCell>
                  <TableCell className={cn(SUMMARY_FOOTER_CELL_BASE, 'bg-muted text-success')}>
                    {monthlyData?.summary?.averageHoursPerEmployee ?? '--'}h
                  </TableCell>
                </TableRow>
              </>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
