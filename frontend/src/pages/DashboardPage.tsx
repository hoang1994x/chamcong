import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Cake,
  CalendarCheck,
  CheckCircle2,
  Clock,
  DollarSign,
  Fingerprint,
  Gift,
  Plane,
  Settings,
  Timer,
  TrendingUp,
  UserCheck,
  UserMinus,
  UserX,
  Users,
  Wallet,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import KpiCard from '../components/KpiCard';
import { useAuth } from '../context/AuthContext';
import { apiGet, formatDateTime, thisMonthStr, todayStr } from '../api';
import {
  formatShiftTimeRange,
  getShiftChipClass,
  useMyMonthly,
  useMySchedule,
} from './MyAttendancePage';
import { formatVND } from '../utils/format';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const ATTENDED = ['present', 'confirmed', 'work_confirm'] as const;

type StatusTone = 'green' | 'red' | 'orange';
type StatusRow = [label: string, value: ReactNode, tone?: StatusTone];
type NoticeTone = 'neutral' | 'info' | 'warn' | 'danger';
type AdminDashboardTab = 'system' | 'company' | 'personal';

interface DailyAttendanceRecord {
  machineUserId?: number | string;
  employeeCode?: string;
  employeeName?: string;
  departmentName?: string;
  isSupport?: boolean;
  status?: string;
  statusCode?: string;
  punchCount?: number;
  checkIn?: string;
  requestNote?: string;
  [key: string]: any;
}

interface DailySummaryResponse {
  records?: DailyAttendanceRecord[];
  [key: string]: any;
}

interface DailyState {
  loading: boolean;
  data: DailySummaryResponse | null;
  error: string;
}

interface DeviceStatusInfo {
  online?: boolean;
  message?: string;
  [key: string]: any;
}

interface RealtimeSyncStatus {
  enabled?: boolean;
  connected?: boolean;
  received?: number;
  inserted?: number;
  lastConnectedAt?: string | number | null;
  lastEventAt?: string | number | null;
  lastError?: string | null;
  [key: string]: any;
}

interface DailyFullSyncStatus {
  syncTime?: string;
  lastSuccessAt?: string | number | null;
  lastError?: string | null;
  [key: string]: any;
}

interface DeviceStatusState {
  device?: DeviceStatusInfo;
  realtime?: RealtimeSyncStatus;
  daily?: DailyFullSyncStatus;
}

interface MyMonthlyDayInfo {
  checkIn?: string;
  checkOut?: string;
  punchCount?: number;
  code?: string;
  status?: string;
  [key: string]: any;
}

interface MyMonthlyDayMeta {
  day: number | string;
  date: string;
  dayOfWeek?: string;
  [key: string]: any;
}

interface MyMonthlyRecord {
  machineUserId?: number | string;
  totalDaysWorked?: number | string;
  totalWorkHours?: number | string;
  averageHoursPerDay?: number | string;
  totalLeaveDays?: number | string;
  totalApprovedOtHours?: number | string;
  days?: Record<string | number, MyMonthlyDayInfo | undefined>;
  [key: string]: any;
}

interface MyMonthlySummaryResponse {
  daysMeta?: MyMonthlyDayMeta[];
  records?: MyMonthlyRecord[];
  [key: string]: any;
}

interface MyMonthlyHookResult {
  loading: boolean;
  error: string;
  data: MyMonthlySummaryResponse | null;
  record: MyMonthlyRecord | null;
}

interface RecentDayRow extends MyMonthlyDayMeta {
  info?: MyMonthlyDayInfo;
}

interface DepartmentAttendanceRow {
  departmentName: string;
  total: number;
  attended: number;
  machineUserId: string;
}

interface PayrollDepartmentStat {
  department: string;
  count: number;
  gross: number;
  chiPhiDN: number;
  thucLinh?: number;
  [key: string]: any;
}

interface PayrollEarner {
  machineUserId?: number | string;
  employeeCode?: string;
  employeeName?: string;
  departmentName?: string;
  gross?: number;
  thucLinh?: number;
  [key: string]: any;
}

interface PayrollAbsentee {
  machineUserId?: number | string;
  employeeCode?: string;
  employeeName?: string;
  departmentName?: string;
  congNghiPhep?: number;
  congKhongLuong?: number;
  leaveDays?: number;
  [key: string]: any;
}

interface PayrollBirthday {
  employeeCode: string;
  employeeName?: string;
  birthDate?: string;
  birthDay?: number | string;
  positionName?: string;
  departmentName?: string;
  [key: string]: any;
}

interface PayrollAnalyticsResponse {
  departmentStats?: PayrollDepartmentStat[];
  topEarners?: PayrollEarner[];
  topAbsentees?: PayrollAbsentee[];
  birthdays?: PayrollBirthday[];
  [key: string]: any;
}

interface PersonColumn<T> {
  key: string;
  label: ReactNode;
  render?: (row: T) => ReactNode;
  headClassName?: string;
  cellClassName?: string;
}

interface PersonTableProps<T extends Record<string, any>> {
  rows: T[];
  empty: ReactNode;
  columns: PersonColumn<T>[];
}

interface TeamDashboardProps {
  scopeDepartments?: string[];
  showDevice?: boolean;
  showDeptBreakdown?: boolean;
}

const STATUS_TONE_CLASS: Record<StatusTone, string> = {
  green: 'text-success',
  red: 'text-destructive',
  orange: 'text-warning',
};

const NOTICE_TONE_CLASS: Record<NoticeTone, string> = {
  neutral: 'border-border border-l-slate-400 bg-muted text-foreground',
  info: 'border-info/30 border-l-info bg-info-soft text-foreground',
  warn: 'border-warning/30 border-l-warning bg-warning-soft text-foreground',
  danger: 'border-destructive/30 border-l-destructive bg-danger-soft text-foreground',
};

function getErrorMessage(err: unknown, fallback = 'Đã xảy ra lỗi'): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'string' && err) return err;
  return fallback;
}

function useDaily(date: string): DailyState {
  const [state, setState] = useState<DailyState>({ loading: true, data: null, error: '' });
  useEffect(() => {
    let alive = true;
    apiGet<DailySummaryResponse>(`/api/v1/attendance-records/daily-summary?date=${date}`)
      .then((data) => {
        if (alive) setState({ loading: false, data, error: '' });
      })
      .catch((err: unknown) => {
        if (alive) setState({ loading: false, data: null, error: getErrorMessage(err) });
      });
    return () => {
      alive = false;
    };
  }, [date]);
  return state;
}

function useDeviceStatus(): DeviceStatusState {
  const [status, setStatus] = useState<DeviceStatusState>({});
  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      apiGet<DeviceStatusInfo>('/api/v1/devices/status'),
      apiGet<RealtimeSyncStatus>('/api/v1/devices/realtime-sync/status'),
      apiGet<DailyFullSyncStatus>('/api/v1/devices/daily-full-sync/status'),
    ]).then(([device, realtime, daily]) => {
      if (!alive) return;
      setStatus({
        device: device.status === 'fulfilled' ? device.value : undefined,
        realtime: realtime.status === 'fulfilled' ? realtime.value : undefined,
        daily: daily.status === 'fulfilled' ? daily.value : undefined,
      });
    });
    return () => {
      alive = false;
    };
  }, []);
  return status;
}

function StatusList({ rows }: { rows: StatusRow[] }) {
  return (
    <dl className="flex flex-col gap-3">
      {rows.map(([label, value, tone]) => (
        <div
          key={label}
          className="flex items-center justify-between gap-3 border-b border-dashed border-border pb-2 text-sm last:border-b-0 last:pb-0"
        >
          <dt className="text-muted-foreground">{label}</dt>
          <dd
            className={cn(
              'text-right font-semibold text-foreground tabular-nums',
              tone && STATUS_TONE_CLASS[tone],
            )}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function NoticeCard({
  tone = 'neutral',
  title,
  children,
}: {
  tone?: NoticeTone;
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <Alert className={cn('border-l-4 px-3.5 py-3', NOTICE_TONE_CLASS[tone])}>
      <AlertTitle className="line-clamp-none text-[0.85rem] font-semibold text-foreground">
        {title}
      </AlertTitle>
      <AlertDescription className="block text-[0.82rem] leading-relaxed text-foreground/85">
        {children}
      </AlertDescription>
    </Alert>
  );
}

function RateBar({ percent, title }: { percent: number; title?: string }) {
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div className="flex min-w-[90px] items-center gap-2" title={title}>
      <Progress value={clamped} className="h-2 flex-1 bg-slate-200 dark:bg-secondary" />
      <span className="w-9 shrink-0 text-right text-xs font-semibold text-foreground tabular-nums">
        {percent}%
      </span>
    </div>
  );
}

function PersonTable<T extends Record<string, any>>({
  rows,
  empty,
  columns,
}: PersonTableProps<T>) {
  if (!rows.length) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
        {empty}
      </div>
    );
  }

  return (
    <Table className="text-[0.85rem]">
      <TableHeader className="bg-muted [&_tr]:border-border">
        <TableRow className="hover:bg-transparent">
          {columns.map((c) => (
            <TableHead
              key={c.key}
              className={cn('h-9 px-2.5 font-semibold text-muted-foreground', c.headClassName)}
            >
              {c.label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r, i) => (
          <TableRow
            key={`${String(r.machineUserId ?? r.date ?? r.employeeCode ?? '')}-${i}`}
            className="border-border/60"
          >
            {columns.map((c) => (
              <TableCell key={c.key} className={cn('px-2.5 py-2', c.cellClassName)}>
                {c.render ? c.render(r) : (r[c.key] as ReactNode)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

// ---------------------------------------------------------------------------
// Nhân viên
// ---------------------------------------------------------------------------
function EmployeeDashboard() {
  const { user } = useAuth();
  const month = thisMonthStr();
  const { record, data, loading } = useMyMonthly(month) as unknown as MyMonthlyHookResult;
  const today = todayStr();
  const next6 = useMemo(() => {
    const d = new Date(`${today}T00:00:00`);
    d.setDate(d.getDate() + 6);
    return d.toISOString().slice(0, 10);
  }, [today]);
  const { data: upcomingSchedule, loading: scheduleLoading } = useMySchedule({
    startDate: today,
    endDate: next6,
  });
  const todayShift = upcomingSchedule?.days?.find((d) => d.date === today) || null;
  const todayMeta = data?.daysMeta?.find((d) => d.date === today);
  const todayInfo = todayMeta && record ? record.days?.[todayMeta.day] : null;

  const recentDays = useMemo<RecentDayRow[]>(() => {
    if (!record || !data?.daysMeta) return [];
    return data.daysMeta
      .filter((d) => d.date <= today)
      .slice(-7)
      .reverse()
      .map((d) => ({ ...d, info: record.days?.[d.day] }));
  }, [record, data, today]);

  const lateOrMissing = recentDays.filter((d) => d.info?.punchCount === 1).length;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Ngày công tháng này"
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

      {/* Lịch đi ca 7 ngày tới */}
      <Card className="gap-3 py-4">
        <CardHeader className="flex flex-row items-center justify-between px-5">
          <div>
            <CardTitle className="text-base font-semibold">Lịch đi ca 7 ngày tới</CardTitle>
            <p className="text-xs text-muted-foreground">
              Cập nhật trực tiếp từ phân công ca của Quản lý / Tổ trưởng / Nhân sự
            </p>
          </div>
          <Link
            to="/cong-cua-toi"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            Xem cả tháng <ArrowRight className="size-3.5" />
          </Link>
        </CardHeader>
        <CardContent className="px-5">
          {scheduleLoading ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-7">
              {Array.from({ length: 7 }).map((_, i) => (
                <Skeleton key={i} className="h-20 w-full rounded-md" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              {(upcomingSchedule?.days || []).map((d) => {
                const isToday = d.date === today;
                return (
                  <div
                    key={d.date}
                    className={cn(
                      'rounded-lg border p-2.5 flex flex-col justify-between gap-1.5',
                      isToday ? 'border-primary bg-primary/5 ring-1 ring-primary/30' : 'bg-card',
                    )}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">
                        {d.dayOfWeek} {d.date.slice(8)}/{d.date.slice(5, 7)}
                      </span>
                      {isToday && (
                        <Badge className="h-4 px-1 text-[9px]">Hôm nay</Badge>
                      )}
                    </div>
                    <Badge className={cn('w-fit text-[10px] font-semibold', getShiftChipClass(d))}>
                      {d.shiftName || d.shiftCode || '--'}
                    </Badge>
                    <div className="text-[11px] tabular-nums text-muted-foreground">
                      {formatShiftTimeRange(d)}
                    </div>
                    {d.supportDepartment && (
                      <div className="truncate text-[10px] font-medium text-amber-700" title={`Hỗ trợ: ${d.supportDepartment}`}>
                        Hỗ trợ: {d.supportDepartment}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="gap-4 py-5">
          <CardHeader className="px-5">
            <CardTitle className="text-base font-semibold">Hôm nay ({today})</CardTitle>
          </CardHeader>
          <CardContent className="px-5">
            {loading ? (
              <div className="space-y-3" aria-label="Đang tải...">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            ) : (
              <StatusList
                rows={[
                  [
                    'Ca phân công',
                    todayShift
                      ? `${todayShift.shiftName || todayShift.shiftCode} (${formatShiftTimeRange(todayShift)})`
                      : '--',
                  ],
                  ...(todayShift?.supportDepartment
                    ? ([['Điều động hỗ trợ', todayShift.supportDepartment, 'orange']] as StatusRow[])
                    : []),
                  ['Giờ vào', todayInfo?.checkIn || 'Chưa chấm', todayInfo?.checkIn ? 'green' : 'red'],
                  ['Giờ ra', todayInfo?.checkOut || '--'],
                  ['Số lần quẹt', todayInfo?.punchCount ?? 0],
                  ['Trạng thái', todayInfo?.code || '--'],
                ]}
              />
            )}
          </CardContent>
        </Card>

        <Card className="gap-4 py-5">
          <CardHeader className="px-5">
            <CardTitle className="text-base font-semibold">7 ngày gần đây</CardTitle>
          </CardHeader>
          <CardContent className="px-5">
            <PersonTable<RecentDayRow>
              rows={recentDays}
              empty="Chưa có dữ liệu"
              columns={[
                {
                  key: 'date',
                  label: 'Ngày',
                  render: (r) => `${r.dayOfWeek} ${r.date.slice(8)}/${r.date.slice(5, 7)}`,
                },
                {
                  key: 'in',
                  label: 'Vào',
                  cellClassName: 'tabular-nums',
                  render: (r) => r.info?.checkIn?.slice(0, 5) || '--',
                },
                {
                  key: 'out',
                  label: 'Ra',
                  cellClassName: 'tabular-nums',
                  render: (r) => r.info?.checkOut?.slice(0, 5) || '--',
                },
                { key: 'code', label: 'Công', render: (r) => r.info?.code || '' },
              ]}
            />
          </CardContent>
        </Card>

        <Card className="gap-4 py-5">
          <CardHeader className="px-5">
            <CardTitle className="text-base font-semibold">Thông báo</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5 px-5">
            {lateOrMissing > 0 && (
              <NoticeCard tone="warn" title="Thiếu giờ chấm">
                Có {lateOrMissing} ngày gần đây chỉ quẹt 1 lần. Tạo đơn bù công trên App Request
                nếu cần.
              </NoticeCard>
            )}
            <NoticeCard tone="info" title="Đơn từ">
              Tạo đơn nghỉ phép / OT / bù công trên App Request.{' '}
              <Link
                to="/don-tu"
                className="font-medium text-primary underline underline-offset-2 hover:text-primary/80"
              >
                Xem đơn đã duyệt
              </Link>
            </NoticeCard>
            <NoticeCard tone="neutral" title={`Xin chào ${user?.employeeName || ''}`}>
              Xem lịch công chi tiết tại{' '}
              <Link
                to="/cong-cua-toi"
                className="font-medium text-primary underline underline-offset-2 hover:text-primary/80"
              >
                Công & Lịch ca của tôi
              </Link>
              .
            </NoticeCard>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Quản lý / HR / Ban giám đốc (cùng khung, khác phạm vi)
// ---------------------------------------------------------------------------
function TeamDashboard({
  scopeDepartments,
  showDevice = false,
  showDeptBreakdown = false,
}: TeamDashboardProps) {
  const today = todayStr();
  const { data, loading, error } = useDaily(today);
  const device = useDeviceStatus();

  const scopeDeptSet = useMemo(() => {
    if (!Array.isArray(scopeDepartments) || scopeDepartments.length === 0) return null;
    return new Set(scopeDepartments.map((d) => String(d || '').trim().toLowerCase()));
  }, [scopeDepartments]);

  const records = useMemo(() => {
    const all = data?.records || [];
    return scopeDeptSet
      ? all.filter(
          (r) => !r.isSupport && scopeDeptSet.has(String(r.departmentName || '').trim().toLowerCase()),
        )
      : all;
  }, [data, scopeDeptSet]);

  const attended = records.filter((r) => Boolean(r.status && ATTENDED.includes(r.status as (typeof ATTENDED)[number])));
  const leave = records.filter((r) => r.status === 'leave');
  const absent = records.filter((r) => r.status === 'absent');
  const missingOut = records.filter((r) => r.punchCount === 1);
  const rate = records.length ? Math.round((attended.length / records.length) * 100) : 0;

  const deptRows = useMemo<DepartmentAttendanceRow[]>(() => {
    const map = new Map<string, DepartmentAttendanceRow>();
    for (const r of records) {
      const deptName = r.departmentName || '';
      const cur = map.get(deptName) || {
        departmentName: deptName,
        total: 0,
        attended: 0,
        machineUserId: deptName,
      };
      cur.total += 1;
      if (r.status && ATTENDED.includes(r.status as (typeof ATTENDED)[number])) {
        cur.attended += 1;
      }
      map.set(deptName, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.departmentName.localeCompare(b.departmentName));
  }, [records]);

  return (
    <div className="flex flex-col gap-5">
      {error && (
        <Alert
          variant="destructive"
          className="border-destructive/30 border-l-4 border-l-destructive bg-danger-soft text-destructive"
        >
          <AlertTriangle aria-hidden="true" />
          <AlertDescription className="text-destructive">
            Lỗi tải dữ liệu: {error}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label={scopeDeptSet ? 'Nhân sự phòng' : 'Tổng nhân sự'}
          value={loading ? '--' : records.length}
          hint={scopeDeptSet ? scopeDepartments?.join(', ') : 'Toàn công ty'}
          icon={Users}
          tone="blue"
        />
        <KpiCard
          label="Có mặt hôm nay"
          value={loading ? '--' : attended.length}
          hint={`Tỷ lệ ${rate}%`}
          icon={CheckCircle2}
          tone="green"
        />
        <KpiCard
          label="Vắng chưa có đơn"
          value={loading ? '--' : absent.length}
          hint={`${leave.length} nghỉ phép có đơn`}
          icon={UserX}
          tone="red"
        />
        <KpiCard
          label="Thiếu giờ ra / quẹt 1 lần"
          value={loading ? '--' : missingOut.length}
          hint="Cần kiểm tra cuối ngày"
          icon={AlertTriangle}
          tone="orange"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="gap-4 py-5">
          <CardHeader className="px-5">
            <CardTitle className="text-base font-semibold">Tình hình hôm nay</CardTitle>
          </CardHeader>
          <CardContent className="px-5">
            <div className="mb-4 flex items-baseline gap-2 text-primary">
              <span className="text-[2rem] leading-[1.1] font-extrabold tabular-nums">
                {rate}%
              </span>
              <span className="text-base font-semibold text-muted-foreground">có mặt</span>
            </div>
            <StatusList
              rows={[
                ['Có mặt', attended.length],
                ['Nghỉ phép (có đơn)', leave.length, 'orange'],
                ['Vắng', absent.length, 'red'],
                ['Quẹt 1 lần', missingOut.length, 'orange'],
              ]}
            />
          </CardContent>
        </Card>

        {showDevice ? (
          <Card className="gap-4 py-5">
            <CardHeader className="px-5">
              <CardTitle className="text-base font-semibold">Máy chấm công &amp; đồng bộ</CardTitle>
            </CardHeader>
            <CardContent className="px-5">
              <StatusList
                rows={[
                  [
                    'Máy chấm công',
                    device.device?.online ? 'Đang kết nối' : 'Mất kết nối',
                    device.device?.online ? 'green' : 'red',
                  ],
                  [
                    'Đồng bộ realtime',
                    device.realtime?.connected
                      ? 'Đang chạy'
                      : device.realtime?.enabled
                        ? 'Đang kết nối lại'
                        : 'Tắt',
                    device.realtime?.connected ? 'green' : 'orange',
                  ],
                  ['Sự kiện gần nhất', formatDateTime(device.realtime?.lastEventAt)],
                  ['Đồng bộ full gần nhất', formatDateTime(device.daily?.lastSuccessAt)],
                ]}
              />
              <p className="mt-3 flex items-center gap-1.5 text-xs leading-relaxed text-muted-foreground">
                {device.device?.online ? (
                  <Wifi size={14} className="text-success" aria-hidden="true" />
                ) : (
                  <WifiOff size={14} className="text-destructive" aria-hidden="true" />
                )}
                <span>Trạng thái kết nối máy chấm công</span>
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card className="gap-4 py-5">
            <CardHeader className="px-5">
              <CardTitle className="text-base font-semibold">Vắng mặt hôm nay</CardTitle>
            </CardHeader>
            <CardContent className="px-5">
              <PersonTable<DailyAttendanceRecord>
                rows={absent.slice(0, 8)}
                empty="Không có ai vắng hôm nay"
                columns={[
                  { key: 'employeeCode', label: 'Mã NV' },
                  { key: 'employeeName', label: 'Họ tên' },
                ]}
              />
            </CardContent>
          </Card>
        )}

        <Card className="gap-4 py-5">
          <CardHeader className="px-5">
            <CardTitle className="text-base font-semibold">Thông báo</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5 px-5">
            {device.device && !device.device.online && showDevice && (
              <NoticeCard tone="danger" title="Mất kết nối máy chấm công!">
                {device.device.message || 'Kiểm tra mạng / nguồn máy chấm công.'}
              </NoticeCard>
            )}
            {missingOut.length > 0 && (
              <NoticeCard tone="warn" title="Quẹt thiếu">
                {missingOut.length} nhân sự mới quẹt 1 lần hôm nay.
              </NoticeCard>
            )}
            {absent.length > 0 && (
              <NoticeCard tone="info" title="Vắng mặt">
                {absent.length} nhân sự chưa chấm công và chưa có đơn.
              </NoticeCard>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="gap-4 py-5">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 px-5">
            <CardTitle className="text-base font-semibold">Nhân sự quẹt thiếu hôm nay</CardTitle>
            <Button asChild variant="outline" size="sm">
              <Link to="/cham-cong">Xem bảng công</Link>
            </Button>
          </CardHeader>
          <CardContent className="px-5">
            <PersonTable<DailyAttendanceRecord>
              rows={missingOut.slice(0, 10)}
              empty="Không có trường hợp nào"
              columns={[
                { key: 'employeeName', label: 'Họ tên' },
                { key: 'departmentName', label: 'Phòng ban' },
                { key: 'checkIn', label: 'Giờ quẹt', cellClassName: 'tabular-nums' },
              ]}
            />
          </CardContent>
        </Card>

        {showDeptBreakdown ? (
          <Card className="gap-4 py-5">
            <CardHeader className="px-5">
              <CardTitle className="text-base font-semibold">
                Tỷ lệ có mặt theo phòng ban
              </CardTitle>
            </CardHeader>
            <CardContent className="px-5">
              <PersonTable<DepartmentAttendanceRow>
                rows={deptRows}
                empty="Chưa có dữ liệu"
                columns={[
                  { key: 'departmentName', label: 'Phòng ban' },
                  {
                    key: 'att',
                    label: 'Có mặt',
                    cellClassName: 'tabular-nums',
                    render: (r) => `${r.attended}/${r.total}`,
                  },
                  {
                    key: 'rate',
                    label: 'Tỷ lệ',
                    render: (r) => {
                      const p = r.total ? Math.round((r.attended / r.total) * 100) : 0;
                      return <RateBar percent={p} />;
                    },
                  },
                ]}
              />
            </CardContent>
          </Card>
        ) : (
          <Card className="gap-4 py-5">
            <CardHeader className="px-5">
              <CardTitle className="text-base font-semibold">Nghỉ phép hôm nay</CardTitle>
            </CardHeader>
            <CardContent className="px-5">
              <PersonTable<DailyAttendanceRecord>
                rows={leave}
                empty="Không có ai nghỉ phép"
                columns={[
                  { key: 'employeeName', label: 'Họ tên' },
                  { key: 'statusCode', label: 'Loại' },
                  { key: 'requestNote', label: 'Ghi chú' },
                ]}
              />
            </CardContent>
          </Card>
        )}
      </div>

      {showDeptBreakdown && <PayrollAnalyticsSection />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Báo cáo Phân tích Lương & Chi phí (Từ Cham_cong_va_Tinh_luong.html)
// ---------------------------------------------------------------------------
function PayrollAnalyticsSection() {
  const [targetMonth, setTargetMonth] = useState<string>(() => thisMonthStr());
  const [state, setState] = useState<{
    loading: boolean;
    data: PayrollAnalyticsResponse | null;
    error: string;
  }>({ loading: true, data: null, error: '' });
  const { loading, data, error } = state;

  useEffect(() => {
    let alive = true;
    apiGet<PayrollAnalyticsResponse>(`/api/v1/payroll/analytics?month=${targetMonth}`)
      .then((res) => {
        if (alive) {
          setState({ loading: false, data: res, error: '' });
        }
      })
      .catch((err: unknown) => {
        if (alive) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: getErrorMessage(err, 'Không thể tải phân tích lương'),
          }));
        }
      });
    return () => {
      alive = false;
    };
  }, [targetMonth]);

  const handleMonthChange = (nextMonth: string) => {
    setTargetMonth(nextMonth);
    setState((prev) => ({ ...prev, loading: true }));
  };

  const totalGross = useMemo(() => {
    return data?.departmentStats?.reduce((s, d) => s + (d.gross || 0), 0) || 0;
  }, [data]);

  const totalChiPhi = useMemo(() => {
    return data?.departmentStats?.reduce((s, d) => s + (d.chiPhiDN || 0), 0) || 0;
  }, [data]);

  const totalThucLinh = useMemo(() => {
    return data?.departmentStats?.reduce((s, d) => s + (d.thucLinh || 0), 0) || 0;
  }, [data]);

  return (
    <section className="mt-4 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-heading text-xl font-bold text-foreground">
            <BarChart3 size={20} className="text-primary" aria-hidden="true" />
            <span>Phân tích Quỹ lương &amp; Chi phí Doanh nghiệp ({targetMonth})</span>
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Cơ cấu chi phí bảo hiểm, thuế TNCN, top thu nhập và chế độ phúc lợi nhân sự
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Input
            type="month"
            value={targetMonth}
            onChange={(e) => handleMonthChange(e.target.value)}
            aria-label="Chọn tháng phân tích lương"
            className="h-8 w-auto bg-card px-3 text-sm"
          />
          <Button asChild variant="outline" size="sm">
            <Link to="/bang-luong">
              <span>Bảng lương</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/bao-cao-thue">
              <span>Quyết toán thuế</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {loading && (
        <Card className="py-6">
          <CardContent className="flex flex-col items-center gap-3 text-center text-sm text-muted-foreground">
            <div className="w-full max-w-md space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="mx-auto h-4 w-3/4" />
            </div>
            <span>Đang tổng hợp báo cáo phân tích...</span>
          </CardContent>
        </Card>
      )}

      {error && (
        <Alert
          variant="destructive"
          className="border-destructive/30 border-l-4 border-l-destructive bg-danger-soft text-destructive"
        >
          <AlertTriangle aria-hidden="true" />
          <AlertDescription className="text-destructive">{error}</AlertDescription>
        </Alert>
      )}

      {!loading && data && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Tổng quỹ Gross tháng"
              value={formatVND(totalGross)}
              hint={`Thực lĩnh: ${formatVND(totalThucLinh)}`}
              icon={Wallet}
              tone="blue"
            />
            <KpiCard
              label="Chi phí DN phải trả"
              value={formatVND(totalChiPhi)}
              hint="Gross + BH DN 23.5%"
              icon={DollarSign}
              tone="green"
            />
            <KpiCard
              label="Top nhân sự nghỉ"
              value={data.topAbsentees?.length || 0}
              hint="Có nghỉ phép hoặc không lương"
              icon={UserMinus}
              tone="orange"
            />
            <KpiCard
              label="Sinh nhật tháng này"
              value={`${data.birthdays?.length || 0} nhân sự`}
              hint={`Tháng ${targetMonth.slice(5)}`}
              icon={Gift}
              tone="teal"
            />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Cơ cấu chi phí theo phòng ban */}
            <Card className="gap-4 py-5">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 px-5">
                <CardTitle className="text-base font-semibold">
                  Quỹ lương &amp; Chi phí theo Phòng ban
                </CardTitle>
                <span className="text-xs font-medium text-muted-foreground">
                  {data.departmentStats?.length || 0} đơn vị
                </span>
              </CardHeader>
              <CardContent className="px-5">
                <Table className="text-[0.85rem]">
                  <TableHeader className="bg-muted [&_tr]:border-border">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="h-9 px-2.5 font-semibold text-muted-foreground">
                        Phòng ban
                      </TableHead>
                      <TableHead className="h-9 px-2.5 text-center font-semibold text-muted-foreground">
                        NS
                      </TableHead>
                      <TableHead className="h-9 px-2.5 text-right font-semibold text-muted-foreground">
                        Tổng Gross
                      </TableHead>
                      <TableHead className="h-9 px-2.5 text-right font-semibold text-muted-foreground">
                        Chi phí DN
                      </TableHead>
                      <TableHead className="h-9 min-w-[90px] px-2.5 font-semibold text-muted-foreground">
                        Tỷ trọng
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.departmentStats?.map((d) => {
                      const pct = totalChiPhi ? Math.round((d.chiPhiDN / totalChiPhi) * 100) : 0;
                      return (
                        <TableRow key={d.department} className="border-border/60">
                          <TableCell className="px-2.5 py-2 font-semibold">{d.department}</TableCell>
                          <TableCell className="px-2.5 py-2 text-center tabular-nums">
                            {d.count}
                          </TableCell>
                          <TableCell className="px-2.5 py-2 text-right tabular-nums">
                            {formatVND(d.gross)}
                          </TableCell>
                          <TableCell className="px-2.5 py-2 text-right font-semibold text-success tabular-nums">
                            {formatVND(d.chiPhiDN)}
                          </TableCell>
                          <TableCell className="px-2.5 py-2">
                            <RateBar percent={pct} title={`${pct}% chi phí DN`} />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Cột phải: Top thu nhập & Top nghỉ việc */}
            <div className="flex flex-col gap-4">
              {/* Top 5 Thu nhập Gross cao nhất */}
              <Card className="gap-4 py-5">
                <CardHeader className="px-5">
                  <CardTitle className="flex items-center gap-1.5 text-base font-semibold">
                    <TrendingUp size={16} className="text-success" aria-hidden="true" />
                    <span>Top 5 Thu nhập Gross cao nhất</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-5">
                  <PersonTable<PayrollEarner>
                    rows={data.topEarners || []}
                    empty="Không có dữ liệu"
                    columns={[
                      { key: 'employeeCode', label: 'Mã' },
                      {
                        key: 'employeeName',
                        label: 'Họ tên',
                        render: (r) => <strong>{r.employeeName}</strong>,
                      },
                      { key: 'departmentName', label: 'Phòng ban' },
                      {
                        key: 'gross',
                        label: 'Gross',
                        cellClassName: 'tabular-nums',
                        render: (r) => formatVND(r.gross),
                      },
                      {
                        key: 'thucLinh',
                        label: 'Thực lĩnh',
                        cellClassName: 'tabular-nums',
                        render: (r) => (
                          <span className="font-semibold text-success">
                            {formatVND(r.thucLinh)}
                          </span>
                        ),
                      },
                    ]}
                  />
                </CardContent>
              </Card>

              {/* Top nghỉ nhiều nhất */}
              <Card className="gap-4 py-5">
                <CardHeader className="px-5">
                  <CardTitle className="flex items-center gap-1.5 text-base font-semibold">
                    <UserMinus size={16} className="text-warning" aria-hidden="true" />
                    <span>Top nhân sự nghỉ nhiều nhất tháng</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-5">
                  <PersonTable<PayrollAbsentee>
                    rows={data.topAbsentees || []}
                    empty="Không có nhân sự nghỉ nhiều trong tháng"
                    columns={[
                      { key: 'employeeCode', label: 'Mã' },
                      { key: 'employeeName', label: 'Họ tên' },
                      { key: 'departmentName', label: 'Phòng ban' },
                      {
                        key: 'congNghiPhep',
                        label: 'Phép',
                        cellClassName: 'tabular-nums',
                        render: (r) => `${r.congNghiPhep}d`,
                      },
                      {
                        key: 'congKhongLuong',
                        label: 'K.Lương',
                        cellClassName: 'tabular-nums',
                        render: (r) => (
                          <span
                            className={cn(
                              (r.congKhongLuong ?? 0) >= 14 && 'font-semibold text-destructive',
                            )}
                          >
                            {r.congKhongLuong}d
                          </span>
                        ),
                      },
                      {
                        key: 'leaveDays',
                        label: 'Tổng nghỉ',
                        cellClassName: 'tabular-nums',
                        render: (r) => <strong>{r.leaveDays} ngày</strong>,
                      },
                    ]}
                  />
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Hàng sinh nhật nhân viên trong tháng */}
          <Card className="gap-4 py-5">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 px-5">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Gift size={18} className="text-pink-500" aria-hidden="true" />
                <span>Sinh nhật nhân viên trong tháng {targetMonth.slice(5)}</span>
              </CardTitle>
              <Badge
                variant="outline"
                className="border-pink-200 bg-pink-50 font-semibold text-pink-600"
              >
                {data.birthdays?.length || 0} thành viên
              </Badge>
            </CardHeader>
            <CardContent className="px-5">
              {!data.birthdays || data.birthdays.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
                  Không có nhân sự nào sinh nhật trong tháng {targetMonth.slice(5)}
                </div>
              ) : (
                <Table className="text-[0.85rem]">
                  <TableHeader className="bg-muted [&_tr]:border-border">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="h-9 w-[120px] px-2.5 font-semibold text-muted-foreground">
                        Ngày sinh
                      </TableHead>
                      <TableHead className="h-9 px-2.5 font-semibold text-muted-foreground">
                        Mã NV
                      </TableHead>
                      <TableHead className="h-9 px-2.5 font-semibold text-muted-foreground">
                        Họ và tên
                      </TableHead>
                      <TableHead className="h-9 px-2.5 font-semibold text-muted-foreground">
                        Chức vụ
                      </TableHead>
                      <TableHead className="h-9 px-2.5 font-semibold text-muted-foreground">
                        Phòng ban
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.birthdays.map((b) => (
                      <TableRow key={b.employeeCode} className="border-border/60">
                        <TableCell className="px-2.5 py-2">
                          <Badge
                            variant="outline"
                            className="gap-1.5 rounded-md border-pink-200 bg-pink-50 px-2 py-0.5 text-xs font-semibold text-pink-600"
                          >
                            <Cake aria-hidden="true" />
                            <span>{b.birthDate || `${b.birthDay}/${targetMonth.slice(5)}`}</span>
                          </Badge>
                        </TableCell>
                        <TableCell className="px-2.5 py-2">
                          <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">
                            {b.employeeCode}
                          </code>
                        </TableCell>
                        <TableCell className="px-2.5 py-2">
                          <strong>{b.employeeName}</strong>
                        </TableCell>
                        <TableCell className="px-2.5 py-2">{b.positionName || '--'}</TableCell>
                        <TableCell className="px-2.5 py-2">
                          {b.departmentName || 'Chưa phân bổ'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------
function AdminDashboard() {
  const device = useDeviceStatus();
  const realtime = device.realtime || {};

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Máy chấm công"
          value={device.device?.online ? 'Online' : 'Offline'}
          hint={device.device?.message || ''}
          icon={Fingerprint}
          tone={device.device?.online ? 'green' : 'red'}
        />
        <KpiCard
          label="Realtime nhận"
          value={realtime.received ?? '--'}
          hint={`Ghi mới ${realtime.inserted ?? 0}`}
          icon={Wifi}
          tone="blue"
        />
        <KpiCard
          label="Đồng bộ full"
          value={device.daily?.syncTime || '--'}
          hint={`Gần nhất: ${formatDateTime(device.daily?.lastSuccessAt)}`}
          icon={Clock}
          tone="teal"
        />
        <KpiCard
          label="Lỗi gần nhất"
          value={realtime.lastError || device.daily?.lastError ? 'Có' : 'Không'}
          hint={realtime.lastError || device.daily?.lastError || 'Hệ thống ổn định'}
          icon={AlertTriangle}
          tone="orange"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="gap-4 py-5">
          <CardHeader className="px-5">
            <CardTitle className="text-base font-semibold">Đồng bộ realtime</CardTitle>
          </CardHeader>
          <CardContent className="px-5">
            <StatusList
              rows={[
                ['Bật', realtime.enabled ? 'Có' : 'Không'],
                [
                  'Đang kết nối',
                  realtime.connected ? 'Có' : 'Không',
                  realtime.connected ? 'green' : 'red',
                ],
                ['Kết nối gần nhất', formatDateTime(realtime.lastConnectedAt)],
                ['Sự kiện gần nhất', formatDateTime(realtime.lastEventAt)],
              ]}
            />
          </CardContent>
        </Card>

        <Card className="gap-4 py-5">
          <CardHeader className="px-5">
            <CardTitle className="text-base font-semibold">Việc cần làm</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5 px-5">
            <NoticeCard tone="info" title="Xác thực HRM (JWT Cookie)">
              Hệ thống đang sử dụng đăng nhập chính thống và phân quyền theo vai trò tài khoản HRM.
            </NoticeCard>
            <NoticeCard tone="info" title="Phân quyền & Cấu hình">
              Mọi thiết lập cấu hình và phân quyền hệ thống được quản lý tập trung tại mục Cài đặt
              hệ thống.
            </NoticeCard>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function AdminComprehensiveDashboard() {
  const [activeTab, setActiveTab] = useState<AdminDashboardTab>('system');

  return (
    <Tabs
      value={activeTab}
      onValueChange={(value) => setActiveTab(value as AdminDashboardTab)}
      className="gap-4"
    >
      <TabsList className="h-auto w-fit max-w-full flex-wrap justify-start gap-1.5 rounded-lg border border-border bg-secondary p-1">
        <TabsTrigger
          value="system"
          className="flex-none gap-1.5 px-3 py-1.5 text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground sm:text-sm dark:data-[state=active]:bg-primary dark:data-[state=active]:text-primary-foreground"
        >
          <Settings size={15} aria-hidden="true" />
          <span>Trạng thái Máy &amp; Kết nối</span>
        </TabsTrigger>
        <TabsTrigger
          value="company"
          className="flex-none gap-1.5 px-3 py-1.5 text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground sm:text-sm dark:data-[state=active]:bg-primary dark:data-[state=active]:text-primary-foreground"
        >
          <BarChart3 size={15} aria-hidden="true" />
          <span>Tổng quan Vận hành &amp; Quỹ lương</span>
        </TabsTrigger>
        <TabsTrigger
          value="personal"
          className="flex-none gap-1.5 px-3 py-1.5 text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground sm:text-sm dark:data-[state=active]:bg-primary dark:data-[state=active]:text-primary-foreground"
        >
          <UserCheck size={15} aria-hidden="true" />
          <span>Chấm công cá nhân</span>
        </TabsTrigger>
      </TabsList>

      <TabsContent value="system">
        <AdminDashboard />
      </TabsContent>
      <TabsContent value="company">
        <TeamDashboard showDevice showDeptBreakdown />
      </TabsContent>
      <TabsContent value="personal">
        <EmployeeDashboard />
      </TabsContent>
    </Tabs>
  );
}

export default function DashboardPage() {
  const { user, getAllowedDepartments } = useAuth();
  const role = user?.role;
  const managerDepts = getAllowedDepartments();

  const subtitleMap: Record<string, string> = {
    employee: 'Theo dõi công và giờ làm của bạn',
    manager: `Tình hình chấm công phòng ${managerDepts.join(', ') || user?.departmentName || ''}`,
    hr: 'Tình hình chấm công toàn công ty và trạng thái đồng bộ',
    director: 'Tổng hợp chấm công toàn công ty',
    admin: 'Trung tâm quản trị & kiểm tra toàn diện hệ thống',
  };
  const subtitle = role ? subtitleMap[role] : undefined;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader title="Tổng quan" subtitle={subtitle} />
      {role === 'employee' && <EmployeeDashboard />}
      {role === 'manager' && (
        <TeamDashboard
          scopeDepartments={managerDepts}
          showDeptBreakdown={managerDepts.length > 1}
        />
      )}
      {role === 'hr' && <TeamDashboard showDevice showDeptBreakdown />}
      {role === 'director' && <TeamDashboard showDeptBreakdown />}
      {role === 'admin' && <AdminComprehensiveDashboard />}
    </div>
  );
}
