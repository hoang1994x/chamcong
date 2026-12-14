import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  CalendarCheck,
  CalendarClock,
  Clock,
  Plane,
  Timer,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import PageHeader from '../components/PageHeader';
import KpiCard from '../components/KpiCard';
import { useAuth } from '../context/AuthContext';
import { apiGet, thisMonthStr, todayStr } from '../api';

export interface MyDayMeta {
  day: number;
  date: string;
  dayOfWeek: string;
  holidayName?: string | null;
}

export interface MyAttendanceDayInfo {
  status?: string;
  code?: string;
  checkIn?: string | null;
  checkOut?: string | null;
  workHoursFormatted?: string | null;
  punchCount?: number | null;
  punchTimes?: string[];
  approvedOtHours?: number | null;
  requestNote?: string | null;
}

export interface MyMonthlyRecord {
  machineUserId: number | string;
  totalDaysWorked?: number;
  totalWorkHours?: number;
  averageHoursPerDay?: number;
  totalLeaveDays?: number;
  totalApprovedOtHours?: number;
  days?: Record<number | string, MyAttendanceDayInfo>;
}

export interface MyMonthlySummaryData {
  daysMeta?: MyDayMeta[];
  records?: MyMonthlyRecord[];
}

export interface MyScheduleDay {
  date: string;
  day: number;
  dayOfWeek: string;
  isWeekend: boolean;
  holidayName: string | null;
  source: 'DAILY_PLAN' | 'ASSIGNMENT' | 'DEFAULT' | 'WEEKEND' | 'HOLIDAY';
  shiftType: 'FIXED' | 'FLEXIBLE' | 'OFF' | 'HOLIDAY' | 'WEEKEND';
  shiftId: number | null;
  shiftCode: string | null;
  shiftName: string | null;
  startTime: string | null;
  endTime: string | null;
  breakStart: string | null;
  breakEnd: string | null;
  breakMinutes: number;
  workHours: number | null;
  supportDepartment: string | null;
  adminHours: number;
  note: string | null;
  updatedBy: string | null;
}

export interface MyScheduleResponse {
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  startDate: string;
  endDate: string;
  days: MyScheduleDay[];
}

export interface UseMyMonthlyState {
  loading: boolean;
  error: string;
  data: MyMonthlySummaryData | null;
  record: MyMonthlyRecord | null;
}

export interface UseMyMonthlyResult extends UseMyMonthlyState {
  reload: () => Promise<void>;
}

const STATUS_STYLES: Record<string, string> = {
  present: 'border-emerald-200 bg-success-soft text-emerald-800',
  absent: 'border-red-200 bg-danger-soft text-red-800',
  leave: 'border-amber-200 bg-warning-soft text-amber-800',
  leave_half: 'border-amber-200 bg-warning-soft text-amber-800',
  work_confirm: 'border-green-200 bg-green-50 text-green-800',
  weekend: 'border-border bg-secondary text-muted-foreground',
};

const LEGEND: Array<{ dotClass: string; label: string }> = [
  { dotClass: 'bg-emerald-500', label: 'Đi làm' },
  { dotClass: 'bg-red-500', label: 'Vắng' },
  { dotClass: 'bg-amber-500', label: 'Nghỉ phép' },
  { dotClass: 'bg-sky-500', label: 'Phân ca riêng' },
  { dotClass: 'bg-violet-500', label: 'Ca linh hoạt' },
  { dotClass: 'bg-slate-300', label: 'Nghỉ / Lễ' },
];

const WEEKDAY_HEADERS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-border pb-2 last:border-b-0 last:pb-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold break-words tabular-nums text-foreground">{value}</dd>
    </div>
  );
}

export function getShiftChipClass(s?: MyScheduleDay | null): string {
  if (!s) return 'bg-muted text-muted-foreground';
  if (s.shiftType === 'OFF') return 'bg-amber-100 text-amber-800 border border-amber-300';
  if (s.shiftType === 'HOLIDAY') return 'bg-rose-100 text-rose-700';
  if (s.shiftType === 'WEEKEND') return 'bg-slate-200/80 text-slate-600';
  if (s.shiftType === 'FLEXIBLE') return 'bg-violet-100 text-violet-800 border border-violet-300';
  if (s.source === 'DAILY_PLAN') return 'bg-sky-100 text-sky-800 border border-sky-300';
  return 'bg-background/80 text-foreground/80 border border-border/70';
}

export function formatShiftTimeRange(s?: MyScheduleDay | null): string {
  if (!s) return '--';
  if (s.shiftType === 'OFF' || s.shiftType === 'WEEKEND' || s.shiftType === 'HOLIDAY') {
    return 'Nghỉ';
  }
  if (s.startTime && s.endTime) {
    return `${s.startTime.slice(0, 5)} – ${s.endTime.slice(0, 5)}`;
  }
  return '--';
}

/** Lấy bản ghi công tháng của 1 nhân viên (dùng chung cho Dashboard nhân viên) */
export function useMyMonthly(month: string): UseMyMonthlyResult {
  const { user } = useAuth();
  const [state, setState] = useState<UseMyMonthlyState>({
    loading: true,
    error: '',
    data: null,
    record: null,
  });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const data = await apiGet<MyMonthlySummaryData>(
        `/api/v1/attendance-records/monthly-summary?month=${month}`,
      );
      const record =
        (data?.records || []).find(
          (r) => Number(r.machineUserId) === Number(user?.machineUserId),
        ) || null;
      setState({ loading: false, error: '', data, record });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setState({ loading: false, error: msg, data: null, record: null });
    }
  }, [month, user?.machineUserId]);

  useEffect(() => {
    void load();
  }, [load]);

  return { ...state, reload: load };
}

/** Lấy lịch phân ca cá nhân của nhân viên đang đăng nhập */
export function useMySchedule(params: { month?: string; startDate?: string; endDate?: string }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<MyScheduleResponse | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (params.startDate && params.endDate) {
        qs.set('startDate', params.startDate);
        qs.set('endDate', params.endDate);
      } else if (params.month) {
        qs.set('month', params.month);
      }
      const res = await apiGet<MyScheduleResponse>(`/api/v1/settings/my-schedule?${qs.toString()}`);
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [params.month, params.startDate, params.endDate]);

  useEffect(() => {
    void load();
  }, [load]);

  return { loading, data, reload: load };
}

export default function MyAttendancePage() {
  const { user } = useAuth();
  const [month, setMonth] = useState<string>(() => thisMonthStr());
  const { loading, error, data, record } = useMyMonthly(month);
  const { loading: scheduleLoading, data: scheduleData } = useMySchedule({ month });

  const today = todayStr();
  const tomorrow = useMemo(() => {
    const d = new Date(`${today}T00:00:00`);
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  }, [today]);

  // Luôn tải riêng lịch 2 ngày hôm nay & ngày mai để hiện banner đầu trang kể cả khi xem tháng khác
  const { data: todayRangeSchedule } = useMySchedule({ startDate: today, endDate: tomorrow });
  const todayShift = todayRangeSchedule?.days?.find((d) => d.date === today) || null;
  const tomorrowShift = todayRangeSchedule?.days?.find((d) => d.date === tomorrow) || null;

  const [selectedDate, setSelectedDate] = useState<string>(() => todayStr());
  const [scheduleFilter, setScheduleFilter] = useState<'all' | 'upcoming7' | 'planned'>('all');

  const scheduleByDate = useMemo(() => {
    const map = new Map<string, MyScheduleDay>();
    for (const d of scheduleData?.days || []) {
      map.set(d.date, d);
    }
    return map;
  }, [scheduleData]);

  // Xây dựng danh sách ngày trong tháng (ưu tiên daysMeta từ bảng công, fallback từ scheduleData)
  const days: MyDayMeta[] = useMemo(() => {
    if (data?.daysMeta && data.daysMeta.length > 0) return data.daysMeta;
    return (scheduleData?.days || []).map((d) => ({
      day: d.day,
      date: d.date,
      dayOfWeek: d.dayOfWeek,
      holidayName: d.holidayName,
    }));
  }, [data?.daysMeta, scheduleData?.days]);

  // Ô trống đầu tháng để lịch bắt đầu từ Thứ 2
  const leadingBlanks = useMemo(() => {
    if (!days.length) return 0;
    const first = new Date(`${days[0].date}T00:00:00`).getDay(); // 0 = CN
    return (first + 6) % 7;
  }, [days]);

  const selectedDayMeta = useMemo(
    () => days.find((d) => d.date === selectedDate) || null,
    [days, selectedDate],
  );
  const detail = selectedDayMeta && record ? record.days?.[selectedDayMeta.day] : null;
  const selectedShift = selectedDate ? scheduleByDate.get(selectedDate) || null : null;

  const filteredScheduleList = useMemo(() => {
    const list = scheduleData?.days || [];
    if (scheduleFilter === 'planned') {
      return list.filter((d) => d.source === 'DAILY_PLAN' || !!d.supportDepartment);
    }
    if (scheduleFilter === 'upcoming7') {
      const end7 = new Date(`${today}T00:00:00`);
      end7.setDate(end7.getDate() + 6);
      const end7Str = end7.toISOString().slice(0, 10);
      return list.filter((d) => d.date >= today && d.date <= end7Str);
    }
    return list;
  }, [scheduleData?.days, scheduleFilter, today]);

  const dailyPlanCount = useMemo(
    () => (scheduleData?.days || []).filter((d) => d.source === 'DAILY_PLAN').length,
    [scheduleData?.days],
  );

  return (
    <div className="flex min-w-0 flex-col gap-4 pb-[env(safe-area-inset-bottom)]">
      <PageHeader
        title="Công & Lịch ca của tôi"
        subtitle={`${user?.employeeName || '--'} • ${user?.employeeCode || '--'} • ${user?.departmentName || '--'}`}
        actions={
          <Input
            type="month"
            aria-label="Chọn tháng xem công và lịch ca"
            className="w-full bg-card sm:w-52"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        }
      />

      {error && (
        <Alert
          variant="destructive"
          className="border-destructive/30 border-l-4 border-l-destructive bg-danger-soft text-destructive"
        >
          <AlertCircle className="size-4" aria-hidden="true" />
          <AlertDescription className="text-destructive">
            Lỗi tải dữ liệu công: {error}
          </AlertDescription>
        </Alert>
      )}

      {/* Banner Lịch ca Hôm nay & Ngày mai — công nhân / nhân viên mở app thấy ngay */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {[
          { title: 'Ca làm việc HÔM NAY', dateStr: today, shift: todayShift, accent: 'border-l-primary' },
          { title: 'Ca làm việc NGÀY MAI', dateStr: tomorrow, shift: tomorrowShift, accent: 'border-l-sky-500' },
        ].map((box) => (
          <Card key={box.title} className={cn('border-l-4 py-3.5', box.accent)}>
            <CardContent className="flex items-start justify-between gap-3 px-4">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <CalendarClock className="size-3.5 text-primary" />
                  <span>{box.title}</span>
                  <span className="font-mono">({box.dateStr})</span>
                </div>
                {box.shift ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-foreground">
                        {box.shift.shiftName || 'Ca hành chính'}
                      </span>
                      <Badge className={cn('text-[11px] font-semibold', getShiftChipClass(box.shift))}>
                        {formatShiftTimeRange(box.shift)}
                      </Badge>
                      {box.shift.source === 'DAILY_PLAN' && (
                        <Badge variant="outline" className="text-[10px] border-sky-300 text-sky-700">
                          Đã phân ca
                        </Badge>
                      )}
                    </div>
                    {box.shift.supportDepartment && (
                      <div className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                        <ArrowRightLeft className="size-3" />
                        Điều động hỗ trợ: <b>{box.shift.supportDepartment}</b>
                      </div>
                    )}
                    {box.shift.note && (
                      <p className="text-xs text-muted-foreground">Ghi chú: {box.shift.note}</p>
                    )}
                  </>
                ) : (
                  <div className="text-sm text-muted-foreground">Đang tải lịch ca...</div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Ngày công"
          value={record?.totalDaysWorked ?? '--'}
          hint={`Tháng ${month}`}
          icon={CalendarCheck}
          tone="blue"
        />
        <KpiCard
          label="Tổng giờ làm"
          value={record ? `${record.totalWorkHours}h` : '--'}
          hint={`TB ${record?.averageHoursPerDay ?? 0}h/ngày`}
          icon={Clock}
          tone="green"
        />
        <KpiCard
          label="Ngày nghỉ phép"
          value={record?.totalLeaveDays ?? '--'}
          hint="Theo đơn đã duyệt"
          icon={Plane}
          tone="orange"
        />
        <KpiCard
          label="Ngày có phân ca riêng"
          value={dailyPlanCount}
          hint={record ? `OT duyệt: ${record.totalApprovedOtHours ?? 0}h` : `Tháng ${month}`}
          icon={Timer}
          tone="teal"
        />
      </div>

      <Tabs defaultValue="calendar" className="space-y-4">
        <TabsList>
          <TabsTrigger value="calendar" className="gap-1.5">
            <CalendarCheck className="size-4" />
            Lịch chấm công & Phân ca
          </TabsTrigger>
          <TabsTrigger value="schedule" className="gap-1.5">
            <CalendarClock className="size-4" />
            Bảng Lịch đi ca chi tiết ({scheduleData?.days?.length || 0} ngày)
          </TabsTrigger>
        </TabsList>

        {/* ===================== TAB 1: LỊCH THÁNG (CA + CHẤM CÔNG) ===================== */}
        <TabsContent value="calendar">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card className="gap-4 py-5">
              <CardHeader className="px-4 sm:px-6">
                <CardTitle className="text-base font-semibold">
                  Lịch phân ca & chấm công tháng {month}
                </CardTitle>
              </CardHeader>

              <CardContent className="px-4 sm:px-6">
                {loading && scheduleLoading ? (
                  <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
                    <div className="w-full max-w-xs space-y-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="mx-auto h-4 w-3/4" />
                    </div>
                    <span>Đang tải...</span>
                  </div>
                ) : days.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
                    Chưa có dữ liệu lịch cho tháng {month}.
                  </div>
                ) : (
                  <>
                    <div className="mb-4 grid grid-cols-7 gap-1 sm:gap-1.5">
                      {WEEKDAY_HEADERS.map((d) => (
                        <div
                          key={d}
                          className="py-1 text-center text-xs font-bold text-muted-foreground"
                        >
                          {d}
                        </div>
                      ))}
                      {Array.from({ length: leadingBlanks }).map((_, i) => (
                        <div key={`b${i}`} className="min-h-[68px] sm:min-h-[74px]" aria-hidden="true" />
                      ))}
                      {days.map((d) => {
                        const info = record?.days?.[d.day];
                        const shift = scheduleByDate.get(d.date);
                        const statusClass =
                          STATUS_STYLES[info?.status || ''] ||
                          (shift?.shiftType === 'OFF'
                            ? 'border-amber-200 bg-amber-50/50 text-foreground'
                            : shift?.isWeekend
                              ? 'border-border bg-secondary/60 text-muted-foreground'
                              : 'border-border bg-card text-foreground');
                        const isToday = d.date === today;
                        const isSelected = selectedDate === d.date;

                        return (
                          <button
                            key={d.date}
                            type="button"
                            onClick={() => setSelectedDate(d.date)}
                            title={
                              [
                                shift ? `${shift.shiftName} (${formatShiftTimeRange(shift)})` : '',
                                shift?.supportDepartment ? `Hỗ trợ: ${shift.supportDepartment}` : '',
                                d.holidayName || '',
                              ]
                                .filter(Boolean)
                                .join(' • ') || undefined
                            }
                            aria-pressed={isSelected}
                            className={cn(
                              'relative flex min-h-[68px] cursor-pointer flex-col items-center justify-between rounded-md border px-0.5 py-1 text-center transition-all hover:border-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-[74px] sm:px-1',
                              statusClass,
                              isToday && 'ring-2 ring-primary/70',
                              isSelected && 'outline-2 outline-emerald-600',
                            )}
                          >
                            <div className="flex w-full items-center justify-between px-0.5">
                              <span className="text-[11px] leading-none font-semibold sm:text-xs">
                                {d.day}
                              </span>
                              {shift?.supportDepartment && (
                                <span
                                  className="size-1.5 rounded-full bg-amber-500"
                                  title={`Hỗ trợ: ${shift.supportDepartment}`}
                                />
                              )}
                            </div>

                            {shift && (
                              <span
                                className={cn(
                                  'max-w-full truncate rounded px-1 py-0.5 text-[9px] leading-none font-semibold sm:text-[10px]',
                                  getShiftChipClass(shift),
                                )}
                              >
                                {shift.shiftCode || shift.shiftName}
                              </span>
                            )}

                            <div className="flex items-center gap-1 leading-none">
                              {info?.code && (
                                <span className="text-[10px] font-bold">{info.code}</span>
                              )}
                              {info?.checkIn && (
                                <span className="hidden text-[9px] text-muted-foreground tabular-nums sm:inline">
                                  {info.checkIn.slice(0, 5)}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
                      {LEGEND.map((item) => (
                        <span key={item.label} className="inline-flex items-center gap-1.5">
                          <span
                            className={cn('inline-block size-2.5 rounded-[2px]', item.dotClass)}
                            aria-hidden="true"
                          />
                          {item.label}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="gap-4 py-5">
              <CardHeader className="px-4 sm:px-6">
                <CardTitle className="text-base font-semibold">
                  Chi tiết lịch ca & chấm công {selectedDate ? `(${selectedDate})` : ''}
                </CardTitle>
              </CardHeader>

              <CardContent className="space-y-4 px-4 sm:px-6">
                {!selectedDayMeta && !selectedShift ? (
                  <div className="rounded-lg border border-dashed border-border bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
                    Chọn một ngày trên lịch để xem ca làm việc và chi tiết chấm công.
                  </div>
                ) : (
                  <>
                    {/* Phần 1: Lịch phân ca */}
                    <div className="rounded-lg border bg-muted/20 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-primary">
                          1. Lịch phân ca được giao
                        </span>
                        {selectedShift && (
                          <Badge className={cn('text-[11px]', getShiftChipClass(selectedShift))}>
                            {selectedShift.source === 'DAILY_PLAN'
                              ? 'Phân ca từng ngày'
                              : selectedShift.source === 'ASSIGNMENT'
                                ? 'Theo phân ca định kỳ'
                                : selectedShift.source === 'HOLIDAY'
                                  ? 'Ngày lễ'
                                  : selectedShift.source === 'WEEKEND'
                                    ? 'Cuối tuần'
                                    : 'Ca mặc định'}
                          </Badge>
                        )}
                      </div>
                      {selectedShift ? (
                        <dl className="flex flex-col gap-2 text-sm">
                          <DetailRow
                            label="Ca làm việc"
                            value={`${selectedShift.shiftName || '--'} ${selectedShift.shiftCode ? `(${selectedShift.shiftCode})` : ''}`}
                          />
                          <DetailRow label="Khung giờ" value={formatShiftTimeRange(selectedShift)} />
                          {selectedShift.breakStart && selectedShift.breakEnd && (
                            <DetailRow
                              label="Nghỉ giữa ca"
                              value={`${selectedShift.breakStart.slice(0, 5)} – ${selectedShift.breakEnd.slice(0, 5)}`}
                            />
                          )}
                          {selectedShift.breakMinutes > 0 && (
                            <DetailRow label="Phút nghỉ giữa ca" value={`${selectedShift.breakMinutes} phút`} />
                          )}
                          {selectedShift.supportDepartment && (
                            <DetailRow
                              label="Điều động hỗ trợ"
                              value={
                                <span className="text-amber-700">{selectedShift.supportDepartment}</span>
                              }
                            />
                          )}
                          {selectedShift.adminHours > 0 && (
                            <DetailRow label="Giờ hành chính ghi nhận" value={`${selectedShift.adminHours}h`} />
                          )}
                          {selectedShift.note && (
                            <DetailRow label="Ghi chú từ quản lý" value={selectedShift.note} />
                          )}
                          {selectedShift.updatedBy && (
                            <DetailRow label="Người phân ca" value={selectedShift.updatedBy} />
                          )}
                        </dl>
                      ) : (
                        <p className="text-xs text-muted-foreground">Không có thông tin ca cho ngày này.</p>
                      )}
                    </div>

                    {/* Phần 2: Chấm công thực tế */}
                    <div className="rounded-lg border p-3.5 space-y-2.5">
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        2. Dữ liệu chấm công thực tế
                      </span>
                      {detail ? (
                        <dl className="flex flex-col gap-2 text-sm">
                          <DetailRow
                            label="Ngày"
                            value={`${selectedDayMeta?.date} (${selectedDayMeta?.dayOfWeek})`}
                          />
                          <DetailRow label="Ký hiệu công" value={detail.code || '--'} />
                          <DetailRow label="Giờ vào" value={detail.checkIn || '--'} />
                          <DetailRow label="Giờ ra" value={detail.checkOut || '--'} />
                          <DetailRow label="Số giờ" value={detail.workHoursFormatted || '--'} />
                          <DetailRow label="Số lần quẹt" value={detail.punchCount ?? 0} />
                          {(detail.punchTimes?.length ?? 0) > 0 && (
                            <DetailRow label="Các lần quẹt" value={detail.punchTimes?.join(', ')} />
                          )}
                          {(detail.approvedOtHours ?? 0) > 0 && (
                            <DetailRow label="OT duyệt" value={`${detail.approvedOtHours}h`} />
                          )}
                          {detail.requestNote && <DetailRow label="Ghi chú đơn" value={detail.requestNote} />}
                        </dl>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Chưa có dữ liệu quẹt vân tay / GPS cho ngày này.
                        </p>
                      )}
                    </div>
                  </>
                )}

                <p className="text-xs leading-relaxed text-muted-foreground">
                  Quên chấm công / cần đổi ca hoặc bù công? Vui lòng tạo đơn trên{' '}
                  <strong className="font-semibold text-foreground">App Request</strong> hoặc báo Tổ trưởng / Quản lý bộ phận.
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ===================== TAB 2: BẢNG LỊCH ĐI CA CHI TIẾT ===================== */}
        <TabsContent value="schedule">
          <Card className="py-5">
            <CardHeader className="px-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base font-semibold">
                  Lịch đi ca chi tiết tháng {month}
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Tự động cập nhật ngay khi Quản lý / Tổ trưởng / Nhân sự xếp ca tại mục Phân ca hàng ngày.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant={scheduleFilter === 'all' ? 'default' : 'outline'}
                  onClick={() => setScheduleFilter('all')}
                >
                  Cả tháng
                </Button>
                <Button
                  size="sm"
                  variant={scheduleFilter === 'upcoming7' ? 'default' : 'outline'}
                  onClick={() => setScheduleFilter('upcoming7')}
                >
                  7 ngày tới
                </Button>
                <Button
                  size="sm"
                  variant={scheduleFilter === 'planned' ? 'default' : 'outline'}
                  onClick={() => setScheduleFilter('planned')}
                >
                  Phân ca riêng ({dailyPlanCount})
                </Button>
              </div>
            </CardHeader>
            <CardContent className="px-4 sm:px-6">
              {scheduleLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : filteredScheduleList.length === 0 ? (
                <div className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                  Không có ngày nào phù hợp bộ lọc.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-md border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 text-xs text-muted-foreground">
                      <tr>
                        <th className="p-2.5 text-left font-medium">Ngày</th>
                        <th className="p-2.5 text-left font-medium">Ca làm việc</th>
                        <th className="p-2.5 text-left font-medium">Khung giờ</th>
                        <th className="p-2.5 text-left font-medium">Điều động hỗ trợ</th>
                        <th className="p-2.5 text-left font-medium">Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {filteredScheduleList.map((d) => {
                        const isToday = d.date === today;
                        return (
                          <tr
                            key={d.date}
                            className={cn(
                              'hover:bg-muted/30',
                              isToday && 'bg-primary/5 font-medium',
                              d.shiftType === 'OFF' && 'bg-amber-50/40',
                            )}
                          >
                            <td className="p-2.5 whitespace-nowrap">
                              <span className="font-mono text-xs">{d.date}</span>{' '}
                              <Badge variant="outline" className="text-[10px] ml-1">
                                {d.dayOfWeek}
                              </Badge>
                              {isToday && (
                                <Badge className="ml-1 text-[10px]">Hôm nay</Badge>
                              )}
                            </td>
                            <td className="p-2.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge className={cn('text-[11px]', getShiftChipClass(d))}>
                                  {d.shiftCode || '--'}
                                </Badge>
                                <span>{d.shiftName || '--'}</span>
                              </div>
                            </td>
                            <td className="p-2.5 whitespace-nowrap tabular-nums text-xs font-medium">
                              {formatShiftTimeRange(d)}
                            </td>
                            <td className="p-2.5 text-xs">
                              {d.supportDepartment ? (
                                <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800">
                                  {d.supportDepartment}
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                            <td className="p-2.5 text-xs text-muted-foreground">
                              {d.note || (d.source === 'DAILY_PLAN' ? 'Đã phân ca' : '—')}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
