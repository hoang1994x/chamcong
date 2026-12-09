import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AlertCircle, CalendarCheck, Clock, Plane, Timer } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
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
  { dotClass: 'bg-emerald-600', label: 'Công tác' },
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

export default function MyAttendancePage() {
  const { user } = useAuth();
  const [month, setMonth] = useState<string>(() => thisMonthStr());
  const { loading, error, data, record } = useMyMonthly(month);
  const [selectedDay, setSelectedDay] = useState<MyDayMeta | null>(null);

  const today = todayStr();
  const days = useMemo(() => data?.daysMeta ?? [], [data?.daysMeta]);

  // Ô trống đầu tháng để lịch bắt đầu từ Thứ 2
  const leadingBlanks = useMemo(() => {
    if (!days.length) return 0;
    const first = new Date(`${days[0].date}T00:00:00`).getDay(); // 0 = CN
    return (first + 6) % 7;
  }, [days]);

  const detail = selectedDay && record ? record.days?.[selectedDay.day] : null;

  return (
    <div className="flex min-w-0 flex-col gap-4 pb-[env(safe-area-inset-bottom)]">
      <PageHeader
        title="Công của tôi"
        subtitle={`${user?.employeeName || '--'} • ${user?.employeeCode || '--'} • ${user?.departmentName || '--'}`}
        actions={
          <Input
            type="month"
            aria-label="Chọn tháng xem công"
            className="w-full bg-card sm:w-44"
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
            Lỗi tải dữ liệu: {error}
          </AlertDescription>
        </Alert>
      )}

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
          label="Giờ OT được duyệt"
          value={record ? `${record.totalApprovedOtHours}h` : '--'}
          hint="Theo đơn OT"
          icon={Timer}
          tone="teal"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="gap-4 py-5">
          <CardHeader className="px-4 sm:px-6">
            <CardTitle className="text-base font-semibold">
              Lịch chấm công tháng {month}
            </CardTitle>
          </CardHeader>

          <CardContent className="px-4 sm:px-6">
            {loading ? (
              <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
                <div className="w-full max-w-xs space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="mx-auto h-4 w-3/4" />
                </div>
                <span>Đang tải...</span>
              </div>
            ) : !record ? (
              <div className="rounded-lg border border-dashed border-border bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
                Không tìm thấy dữ liệu chấm công của bạn (mã chấm công {user?.machineUserId}).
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
                    <div key={`b${i}`} className="min-h-[54px] sm:min-h-[58px]" aria-hidden="true" />
                  ))}
                  {days.map((d) => {
                    const info = record.days?.[d.day];
                    const statusClass =
                      STATUS_STYLES[info?.status || ''] ||
                      'border-border bg-muted text-foreground';
                    const isToday = d.date === today;
                    const isSelected = selectedDay?.day === d.day;

                    return (
                      <button
                        key={d.day}
                        type="button"
                        onClick={() => setSelectedDay(d)}
                        title={d.holidayName || undefined}
                        aria-pressed={isSelected}
                        aria-label={`Ngày ${d.day} (${d.date})${info?.code ? `, ký hiệu ${info.code}` : ''}`}
                        className={cn(
                          'flex min-h-[54px] cursor-pointer flex-col items-center justify-between rounded-md border px-0.5 py-1.5 text-center transition-all hover:border-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-[58px] sm:px-1',
                          statusClass,
                          isToday && 'ring-1 ring-primary/60',
                          isSelected && 'outline-2 outline-emerald-600',
                        )}
                      >
                        <span className="text-[11px] leading-none font-semibold sm:text-xs">
                          {d.day}
                        </span>
                        <span className="text-[11px] leading-none font-bold">
                          {info?.code || ''}
                        </span>
                        {info?.checkIn && (
                          <span className="text-[10px] leading-none text-muted-foreground tabular-nums">
                            {info.checkIn.slice(0, 5)}
                          </span>
                        )}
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
            <CardTitle className="text-base font-semibold">Chi tiết ngày</CardTitle>
          </CardHeader>

          <CardContent className="px-4 sm:px-6">
            {!detail || !selectedDay ? (
              <div className="rounded-lg border border-dashed border-border bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
                Chọn một ngày trên lịch để xem chi tiết.
              </div>
            ) : (
              <dl className="flex flex-col gap-2.5 text-sm">
                <DetailRow label="Ngày" value={`${selectedDay.date} (${selectedDay.dayOfWeek})`} />
                <DetailRow label="Ký hiệu" value={detail.code || '--'} />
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
                {detail.requestNote && <DetailRow label="Ghi chú" value={detail.requestNote} />}
              </dl>
            )}

            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              Quên chấm công / cần bù công? Vui lòng tạo đơn trên{' '}
              <strong className="font-semibold text-foreground">App Request</strong>. Đơn sau khi
              duyệt sẽ tự cập nhật vào bảng công.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
