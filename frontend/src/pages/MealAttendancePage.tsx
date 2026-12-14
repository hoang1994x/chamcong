import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BadgeDollarSign,
  CalendarOff,
  CheckCircle2,
  Download,
  Plus,
  Receipt,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Users,
  Utensils,
  Wallet,
} from 'lucide-react';
import { apiDelete, apiGet, apiPost, apiPut, thisMonthStr, todayStr } from '../api';
import KpiCard from '../components/KpiCard';
import PageHeader from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import useToast from '../hooks/useToast';
import { useOrgFilter } from '../hooks/useOrgFilter';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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

type MealTabKey = 'matrix' | 'cost' | 'regimes';

interface MealSymbolOption {
  value: string;
  label: string;
  desc: string;
}

interface SymbolStyleConfig {
  cellClass: string;
  badgeClass: string;
  selectTextClass: string;
}

interface MealDayMeta {
  day: number;
  weekday?: string;
  isSunday?: boolean;
  [key: string]: unknown;
}

interface MealEmployeeRecord {
  stt?: number;
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  days: Record<number, string>;
  mealCount: number;
  totalLeaveCount: number;
  tsDsCount: number;
  sickCount: number;
  stopWorkCount: number;
  otherLeaveCount: number;
  cutMealCount: number;
  [key: string]: unknown;
}

interface MealGuestRow {
  label: string;
  days: Record<number, string | number>;
  total: number;
  [key: string]: unknown;
}

interface MealSettings {
  unitPrice: number;
  vatPercent: number;
}

interface MealCostSummary {
  dkpMeals: number;
  guestMeals: number;
  totalMeals: number;
  unitPrice: number;
  vatPercent: number;
  dkpSubtotal: number;
  guestSubtotal: number;
  totalSubtotal: number;
  vatAmount: number;
  totalPayment: number;
  amountInWords?: string;
  [key: string]: unknown;
}

interface MealReportData {
  daysInMonth?: number;
  daysMeta?: MealDayMeta[];
  departments?: string[];
  records?: MealEmployeeRecord[];
  guestRows?: MealGuestRow[];
  dailyTotals?: Record<number, number>;
  grandTotalMeals?: number;
  settings?: MealSettings;
  costSummary?: MealCostSummary;
  [key: string]: unknown;
}

interface CutRegimeRecord {
  id: number | string;
  employeeCode: string;
  employeeName?: string;
  departmentName?: string;
  reason: string;
  startDate: string;
  endDate: string;
  note?: string;
}

interface CutRegimeFormState {
  employeeCode: string;
  reason: string;
  startDate: string;
  endDate: string;
  note: string;
}

interface SyncResponse {
  message?: string;
  [key: string]: unknown;
}

const ALL_DEPTS_VALUE = '__all__';

const MEAL_SYMBOLS: MealSymbolOption[] = [
  { value: '', label: '—', desc: 'Chưa chấm' },
  { value: '1', label: '1', desc: 'Có ăn trưa' },
  { value: 'CC', label: 'CC', desc: 'Cắt cơm' },
  { value: 'CĐ', label: 'CĐ', desc: 'Chế độ cắt cơm' },
  { value: 'N', label: 'N', desc: 'Nghỉ khác' },
  { value: 'TS', label: 'TS', desc: 'Nghỉ thai sản' },
  { value: 'DS', label: 'DS', desc: 'Nghỉ dưỡng sức' },
  { value: 'Ô', label: 'Ô', desc: 'Nghỉ ốm' },
  { value: 'NG', label: 'NG', desc: 'Ngừng việc' },
  { value: 'C', label: 'C', desc: 'Công tác' },
];

const SYMBOL_STYLE: Record<string, SymbolStyleConfig> = {
  '1': {
    cellClass: 'bg-green-100 text-green-900 font-bold',
    badgeClass: 'bg-green-100 text-green-900 border-green-200',
    selectTextClass: 'font-bold text-green-900',
  },
  CC: {
    cellClass: 'bg-amber-100 text-amber-900 font-bold',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
    selectTextClass: 'font-bold text-amber-900',
  },
  CĐ: {
    cellClass: 'bg-blue-100 text-blue-900 font-bold',
    badgeClass: 'bg-blue-100 text-blue-900 border-blue-200',
    selectTextClass: 'font-bold text-blue-900',
  },
  N: {
    cellClass: 'bg-slate-100 text-slate-700 font-semibold',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    selectTextClass: 'font-semibold text-slate-700',
  },
  TS: {
    cellClass: 'bg-pink-100 text-pink-900 font-bold',
    badgeClass: 'bg-pink-100 text-pink-900 border-pink-200',
    selectTextClass: 'font-bold text-pink-900',
  },
  DS: {
    cellClass: 'bg-purple-100 text-purple-900 font-semibold',
    badgeClass: 'bg-purple-100 text-purple-900 border-purple-200',
    selectTextClass: 'font-semibold text-purple-900',
  },
  Ô: {
    cellClass: 'bg-red-100 text-red-900 font-semibold',
    badgeClass: 'bg-red-100 text-red-900 border-red-200',
    selectTextClass: 'font-semibold text-red-900',
  },
  NG: {
    cellClass: 'bg-red-200 text-red-900 font-bold',
    badgeClass: 'bg-red-200 text-red-900 border-red-300',
    selectTextClass: 'font-bold text-red-900',
  },
  C: {
    cellClass: 'bg-sky-100 text-sky-900 font-bold',
    badgeClass: 'bg-sky-100 text-sky-900 border-sky-200',
    selectTextClass: 'font-bold text-sky-900',
  },
};

const MATRIX_HEAD_BASE =
  'sticky top-0 z-20 h-auto border-b border-border bg-muted px-2 py-2 text-xs font-semibold text-muted-foreground';

const STICKY_LEFT_HEAD_BASE =
  'sticky top-0 z-30 h-auto border-b border-border bg-muted py-2 text-xs font-semibold text-muted-foreground';

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function recalculateReportTotals(next: MealReportData): MealReportData {
  const daysInMonth = next.daysInMonth || (next.daysMeta?.length ?? 31);
  const dailyTotals: Record<number, number> = {};
  for (let d = 1; d <= daysInMonth; d++) dailyTotals[d] = 0;

  let dkpMeals = 0;
  const records: MealEmployeeRecord[] = (next.records || []).map((rec) => {
    let mealCount = 0;
    let tsDsCount = 0;
    let sickCount = 0;
    let stopWorkCount = 0;
    let otherLeaveCount = 0;
    let cutMealCount = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const up = String(rec.days?.[d] || '').trim().toUpperCase();
      if (up === '1') {
        mealCount += 1;
        dailyTotals[d] += 1;
        dkpMeals += 1;
      } else if (up === 'TS' || up === 'DS') tsDsCount += 1;
      else if (up === 'Ô' || up === 'O') sickCount += 1;
      else if (up === 'NG') stopWorkCount += 1;
      else if (up === 'N') otherLeaveCount += 1;
      else if (up === 'CC') cutMealCount += 1;
    }

    return {
      ...rec,
      mealCount,
      tsDsCount,
      sickCount,
      stopWorkCount,
      otherLeaveCount,
      cutMealCount,
      totalLeaveCount: tsDsCount + sickCount + stopWorkCount + otherLeaveCount,
    };
  });

  let guestMeals = 0;
  const guestRows: MealGuestRow[] = (next.guestRows || []).map((g) => {
    let sum = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const v = Number(g.days?.[d] || 0);
      if (!Number.isNaN(v) && v > 0) {
        sum += v;
        dailyTotals[d] += v;
        guestMeals += v;
      }
    }
    return { ...g, total: sum };
  });

  const grandTotalMeals = dkpMeals + guestMeals;
  const unitPrice = Number(next.settings?.unitPrice ?? next.costSummary?.unitPrice ?? 30000);
  const vatPercent = Number(next.settings?.vatPercent ?? next.costSummary?.vatPercent ?? 8);
  const dkpSubtotal = dkpMeals * unitPrice;
  const guestSubtotal = guestMeals * unitPrice;
  const totalSubtotal = dkpSubtotal + guestSubtotal;
  const vatAmount = Math.round((totalSubtotal * vatPercent) / 100);
  const totalPayment = totalSubtotal + vatAmount;

  return {
    ...next,
    records,
    guestRows,
    dailyTotals,
    grandTotalMeals,
    costSummary: {
      ...(next.costSummary || ({} as Partial<MealCostSummary>)),
      dkpMeals,
      guestMeals,
      totalMeals: grandTotalMeals,
      unitPrice,
      vatPercent,
      dkpSubtotal,
      guestSubtotal,
      totalSubtotal,
      vatAmount,
      totalPayment,
    },
  };
}

function fmtVnd(n: number | string | null | undefined): string {
  return Number(n || 0).toLocaleString('vi-VN');
}

export default function MealAttendancePage() {
  const { user, hasPermission, getScopedDepartments } = useAuth();
  const scopedDepts = getScopedDepartments('meal_attendance');
  const scopeDeptSet = useMemo(
    () =>
      Array.isArray(scopedDepts)
        ? new Set(scopedDepts.map((d) => String(d || '').trim().toLowerCase()))
        : null,
    [scopedDepts],
  );
  const singleScopeDept =
    Array.isArray(scopedDepts) && scopedDepts.length === 1 ? scopedDepts[0] : null;
  const { showToast } = useToast();
  const {
    companies,
    selectedCompany,
    setSelectedCompany,
    matchesCompany,
    filterDepartments,
    isDeptInCompany,
  } = useOrgFilter();
  const canViewMatrix = hasPermission?.('meal_attendance.matrix', 'view') ?? true;
  const canViewCost = hasPermission?.('meal_attendance.cost', 'view') ?? true;
  const canViewRegimes = hasPermission?.('meal_attendance.regimes', 'view') ?? true;
  const visibleMealTabs = useMemo<MealTabKey[]>(() => {
    const t: MealTabKey[] = [];
    if (canViewMatrix) t.push('matrix');
    if (canViewCost) t.push('cost');
    if (canViewRegimes) t.push('regimes');
    return t.length > 0 ? t : ['matrix'];
  }, [canViewMatrix, canViewCost, canViewRegimes]);

  const canEdit =
    hasPermission?.('meal_attendance', 'edit') ||
    hasPermission?.('meal_attendance', 'create') ||
    user?.role === 'admin' ||
    user?.role === 'hr';

  const [monthValue, setMonthValue] = useState<string>(thisMonthStr());
  const [year, month] = useMemo<[number, number]>(() => {
    const [y, m] = monthValue.split('-').map(Number);
    return [y || new Date().getFullYear(), m || new Date().getMonth() + 1];
  }, [monthValue]);

  const [activeTab, setActiveTab] = useState<MealTabKey>('matrix');
  useEffect(() => {
    if (!visibleMealTabs.includes(activeTab)) {
      setActiveTab(visibleMealTabs[0]);
    }
  }, [visibleMealTabs, activeTab]);

  const [departmentFilter, setDepartmentFilter] = useState<string>(singleScopeDept || '');
  useEffect(() => {
    if (singleScopeDept) setDepartmentFilter(singleScopeDept);
  }, [singleScopeDept]);

  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [report, setReport] = useState<MealReportData | null>(null);

  // Settings form
  const [unitPrice, setUnitPrice] = useState<number>(30000);
  const [vatPercent, setVatPercent] = useState<number>(8);
  const [savingSettings, setSavingSettings] = useState<boolean>(false);

  // Cut regimes
  const [regimes, setRegimes] = useState<CutRegimeRecord[]>([]);
  const [regimeForm, setRegimeForm] = useState<CutRegimeFormState>({
    employeeCode: '',
    reason: '',
    startDate: todayStr(),
    endDate: todayStr(),
    note: '',
  });
  const [savingRegime, setSavingRegime] = useState<boolean>(false);

  const loadReport = useCallback(async () => {
    try {
      setLoading(true);
      const q = new URLSearchParams({ year: String(year), month: String(month) });
      if (departmentFilter) q.set('department', departmentFilter);
      const res = await apiGet<MealReportData>(`/api/v1/meal/report?${q.toString()}`);
      setReport(res);
      if (res?.settings) {
        setUnitPrice(res.settings.unitPrice);
        setVatPercent(res.settings.vatPercent);
      }
    } catch (err: unknown) {
      showToast(`Lỗi tải báo công ăn: ${getErrorMessage(err)}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [year, month, departmentFilter, showToast]);

  const loadRegimes = useCallback(async () => {
    try {
      const res = await apiGet<CutRegimeRecord[] | null>('/api/v1/meal/cut-regimes');
      setRegimes(res || []);
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  useEffect(() => {
    void loadRegimes();
  }, [loadRegimes]);

  const availableDepartments = useMemo<string[]>(() => {
    const base =
      Array.isArray(scopedDepts) && scopedDepts.length > 0
        ? scopedDepts
        : report?.departments || [];
    return singleScopeDept ? base : filterDepartments(base);
  }, [scopedDepts, report?.departments, singleScopeDept, filterDepartments]);

  const cleanDepartments = useMemo(
    () => availableDepartments.filter((d) => Boolean(d && d.trim() !== '')),
    [availableDepartments],
  );

  const departmentOptions = useMemo(
    () =>
      departmentFilter && !cleanDepartments.includes(departmentFilter)
        ? [departmentFilter, ...cleanDepartments]
        : cleanDepartments,
    [departmentFilter, cleanDepartments],
  );

  const departmentSelectValue = departmentFilter
    ? departmentFilter
    : singleScopeDept
      ? undefined
      : ALL_DEPTS_VALUE;

  const filteredRecords = useMemo<MealEmployeeRecord[]>(() => {
    let list = report?.records || [];
    if (!singleScopeDept && selectedCompany) {
      list = list.filter((r) => matchesCompany(r.departmentName));
    }
    if (scopeDeptSet) {
      list = list.filter((r) => {
        const dept = String(r.departmentName || '').trim().toLowerCase();
        const isSelf = user?.employeeCode && r.employeeCode === user.employeeCode;
        return scopeDeptSet.has(dept) || isSelf;
      });
    }
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.employeeCode.toLowerCase().includes(q) ||
        r.employeeName.toLowerCase().includes(q) ||
        r.departmentName.toLowerCase().includes(q),
    );
  }, [report?.records, search, scopeDeptSet, user?.employeeCode]);

  const handleCellChange = async (employeeCode: string, day: number, symbol: string) => {
    if (!canEdit) return;
    const prevReport = report;
    const normalized = String(symbol || '').trim().toUpperCase();

    setReport((curr) => {
      if (!curr) return curr;
      const records = (curr.records || []).map((r) =>
        r.employeeCode === employeeCode
          ? { ...r, days: { ...r.days, [day]: normalized } }
          : r,
      );
      return recalculateReportTotals({ ...curr, records });
    });

    try {
      await apiPut('/api/v1/meal/cell', {
        year,
        month,
        employeeCode,
        day,
        symbol: normalized,
        updatedBy: user?.employeeCode || user?.username || 'USER',
      });
    } catch (err: unknown) {
      setReport(prevReport);
      showToast(`Lỗi lưu ô: ${getErrorMessage(err)}`, 'error');
    }
  };

  const handleExtraCellChange = async (
    rowType: string,
    label: string,
    day: number,
    value: string,
  ) => {
    if (!canEdit) return;
    const prevReport = report;
    const nextVal = String(value ?? '').trim();

    if (rowType === 'GUEST') {
      setReport((curr) => {
        if (!curr) return curr;
        const guestRows = (curr.guestRows || []).map((g) =>
          g.label === label ? { ...g, days: { ...g.days, [day]: nextVal } } : g,
        );
        return recalculateReportTotals({ ...curr, guestRows });
      });
    }

    try {
      await apiPut('/api/v1/meal/extra-row', {
        year,
        month,
        rowType,
        label,
        day,
        value: nextVal,
      });
    } catch (err: unknown) {
      setReport(prevReport);
      showToast(`Lỗi lưu dòng ngoài biên chế: ${getErrorMessage(err)}`, 'error');
    }
  };

  const handleSyncFromAttendance = async (overwriteManual = false) => {
    if (!canEdit) return;
    try {
      setSyncing(true);
      const res = await apiPost<SyncResponse>('/api/v1/meal/sync-from-attendance', {
        year,
        month,
        overwriteManual,
      });
      showToast(res?.message || 'Đồng bộ công ăn thành công!', 'success');
      await loadReport();
    } catch (err: unknown) {
      showToast(`Lỗi đồng bộ: ${getErrorMessage(err)}`, 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canEdit) return;
    try {
      setSavingSettings(true);
      await apiPut('/api/v1/meal/settings', {
        year,
        month,
        unitPrice: Number(unitPrice),
        vatPercent: Number(vatPercent),
      });
      showToast('Đã lưu đơn giá suất ăn & VAT!', 'success');
      await loadReport();
    } catch (err: unknown) {
      showToast(`Lỗi lưu đơn giá: ${getErrorMessage(err)}`, 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveRegime = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canEdit) return;
    try {
      setSavingRegime(true);
      await apiPost('/api/v1/meal/cut-regimes', regimeForm);
      showToast('Đã lưu chế độ cắt cơm!', 'success');
      setRegimeForm({
        employeeCode: '',
        reason: '',
        startDate: todayStr(),
        endDate: todayStr(),
        note: '',
      });
      await loadRegimes();
      await loadReport();
    } catch (err: unknown) {
      showToast(`Lỗi lưu chế độ cắt cơm: ${getErrorMessage(err)}`, 'error');
    } finally {
      setSavingRegime(false);
    }
  };

  const handleDeleteRegime = async (id: number | string) => {
    if (!canEdit) return;
    try {
      await apiDelete(`/api/v1/meal/cut-regimes/${id}`);
      showToast('Đã xóa chế độ cắt cơm!', 'success');
      await loadRegimes();
      await loadReport();
    } catch (err: unknown) {
      showToast(`Lỗi xóa: ${getErrorMessage(err)}`, 'error');
    }
  };

  const today = todayStr();
  const activeRegimes = regimes.filter((r) => r.endDate >= today);
  const expiredRegimes = regimes.filter((r) => r.endDate < today);

  const exportUrl = `/api/v1/meal/export?year=${year}&month=${month}${
    departmentFilter ? `&department=${encodeURIComponent(departmentFilter)}` : ''
  }`;

  const cost = report?.costSummary;
  const daysMeta = report?.daysMeta || [];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        title="Báo công ăn & Tiền ăn trưa"
        subtitle={`Tháng ${String(month).padStart(2, '0')}/${year} • Đồng bộ từ Bảng chấm công, Đơn xin cắt cơm & Chế độ CĐ`}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Input
              type="month"
              className="w-[205px] bg-card"
              value={monthValue}
              onChange={(e) => setMonthValue(e.target.value)}
              aria-label="Chọn tháng báo công ăn"
            />
            {canEdit && (
              <Button
                type="button"
                size="sm"
                onClick={() => handleSyncFromAttendance(false)}
                disabled={syncing}
                title="Tự động điền từ Bảng chấm công, Đơn xin cắt cơm & Chế độ CĐ (giữ nguyên ô đã sửa tay)"
              >
                <RefreshCw
                  className={cn('size-3.5', syncing && 'animate-spin')}
                  aria-hidden="true"
                />
                <span>{syncing ? 'Đang đồng bộ...' : 'Đồng bộ từ Chấm công'}</span>
              </Button>
            )}
            <Button asChild variant="outline" size="sm" className="bg-card">
              <a href={exportUrl} download>
                <Download className="size-3.5" aria-hidden="true" />
                <span>Xuất Excel</span>
              </a>
            </Button>
          </div>
        }
      />

      {/* KPI Summary Strip (Data-Dense Dashboard) */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
        <KpiCard
          label="Tổng suất ăn tháng"
          value={fmtVnd(cost?.totalMeals || 0)}
          hint={`DKP: ${fmtVnd(cost?.dkpMeals || 0)} • Khách/TV: ${fmtVnd(cost?.guestMeals || 0)}`}
          icon={Utensils}
          tone="blue"
        />
        <KpiCard
          label="Nhân sự báo ăn"
          value={report?.records?.length ?? 0}
          hint={`${report?.departments?.length || 0} phòng ban`}
          icon={Users}
          tone="green"
        />
        <KpiCard
          label="Đơn giá / VAT"
          value={`${fmtVnd(cost?.unitPrice || unitPrice)}đ`}
          hint={`Thuế GTGT: ${cost?.vatPercent ?? vatPercent}%`}
          icon={BadgeDollarSign}
          tone="orange"
        />
        <KpiCard
          label="Tổng thanh toán (có VAT)"
          value={`${fmtVnd(cost?.totalPayment || 0)}đ`}
          hint={`Tiền hàng: ${fmtVnd(cost?.totalSubtotal || 0)}đ`}
          icon={Wallet}
          tone="teal"
        />
      </div>

      {/* Standard Navigation Tabs matching app design system */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as MealTabKey)}
        className="w-full gap-4"
      >
        <TabsList
          variant="line"
          className="h-auto w-full max-w-full justify-start gap-2 overflow-x-auto overflow-y-hidden rounded-none border-b-2 border-border bg-transparent p-0"
        >
          {canViewMatrix && (
            <TabsTrigger
              value="matrix"
              className="flex-none gap-2 rounded-t-[10px] rounded-b-none px-5 py-3 text-[0.92rem] font-semibold text-muted-foreground hover:bg-primary/5 hover:text-primary after:bottom-0 after:h-[3px] after:bg-primary group-data-[variant=line]/tabs-list:data-[state=active]:bg-card group-data-[variant=line]/tabs-list:data-[state=active]:text-primary"
            >
              <Utensils className="size-4" aria-hidden="true" />
              <span>Bảng công ăn tháng</span>
            </TabsTrigger>
          )}
          {canViewCost && (
            <TabsTrigger
              value="cost"
              className="flex-none gap-2 rounded-t-[10px] rounded-b-none px-5 py-3 text-[0.92rem] font-semibold text-muted-foreground hover:bg-primary/5 hover:text-primary after:bottom-0 after:h-[3px] after:bg-primary group-data-[variant=line]/tabs-list:data-[state=active]:bg-card group-data-[variant=line]/tabs-list:data-[state=active]:text-primary"
            >
              <Receipt className="size-4" aria-hidden="true" />
              <span>Bảng kê tiền ăn &amp; Đơn giá</span>
            </TabsTrigger>
          )}
          {canViewRegimes && (
            <TabsTrigger
              value="regimes"
              className="flex-none gap-2 rounded-t-[10px] rounded-b-none px-5 py-3 text-[0.92rem] font-semibold text-muted-foreground hover:bg-primary/5 hover:text-primary after:bottom-0 after:h-[3px] after:bg-primary group-data-[variant=line]/tabs-list:data-[state=active]:bg-card group-data-[variant=line]/tabs-list:data-[state=active]:text-primary"
            >
              <CalendarOff className="size-4" aria-hidden="true" />
              <span>Chế độ cắt cơm ({activeRegimes.length})</span>
            </TabsTrigger>
          )}
        </TabsList>

        {/* TAB 1: MATRIX */}
        {canViewMatrix && (
          <TabsContent value="matrix">
            <Card className="gap-4 py-4">
              <CardContent className="px-[18px]">
                <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {!singleScopeDept && companies.length > 0 && (
                      <Select
                        value={selectedCompany || '__all_companies__'}
                        onValueChange={(val) => {
                          const next = val === '__all_companies__' ? '' : val;
                          setSelectedCompany(next);
                          if (next && departmentFilter && !isDeptInCompany(next, departmentFilter)) {
                            setDepartmentFilter('');
                          }
                        }}
                      >
                        <SelectTrigger
                          className="w-[195px] bg-muted/50"
                          aria-label="Lọc theo công ty"
                        >
                          <SelectValue placeholder="Tất cả công ty" />
                        </SelectTrigger>
                        <SelectContent position="popper">
                          <SelectItem value="__all_companies__">Tất cả công ty</SelectItem>
                          {companies.map((c) => (
                            <SelectItem key={c.code} value={c.code}>
                              {c.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}

                    <Select
                      value={departmentSelectValue}
                      onValueChange={(val) =>
                        setDepartmentFilter(val === ALL_DEPTS_VALUE ? '' : val)
                      }
                      disabled={Boolean(singleScopeDept)}
                    >
                      <SelectTrigger
                        className="w-[215px] bg-muted/50"
                        aria-label="Lọc theo phòng ban"
                      >
                        <SelectValue
                          placeholder={`Tất cả phòng ban (${availableDepartments.length})`}
                        />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        {!singleScopeDept && (
                          <SelectItem value={ALL_DEPTS_VALUE}>
                            Tất cả phòng ban ({availableDepartments.length})
                          </SelectItem>
                        )}
                        {departmentOptions.map((d) => (
                          <SelectItem key={d} value={d}>
                            {d}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <Input
                        type="text"
                        className="w-[230px] bg-muted/50 pl-9"
                        placeholder="Tìm mã NV, họ tên..."
                        aria-label="Tìm mã NV, họ tên"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Compact Symbol Legend */}
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {MEAL_SYMBOLS.filter((s) => s.value).map((s) => (
                      <Badge
                        key={s.value}
                        variant="outline"
                        className={cn(
                          'rounded-md px-2 py-0.5 text-xs font-semibold',
                          SYMBOL_STYLE[s.value]?.badgeClass ||
                            'border-slate-200 bg-slate-100 text-slate-700',
                        )}
                      >
                        {s.label}: {s.desc}
                      </Badge>
                    ))}
                  </div>
                </div>

                {loading ? (
                  <div className="flex flex-col items-center gap-3 rounded-md border border-dashed border-border bg-muted/40 px-4 py-8 text-center">
                    <div className="w-full max-w-md space-y-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="mx-auto h-4 w-4/5" />
                    </div>
                    <span className="text-sm text-muted-foreground">
                      Đang tải bảng công ăn...
                    </span>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-md border border-border [&_[data-slot=table-container]]:max-h-[66vh] [&_[data-slot=table-container]]:overflow-auto">
                    <Table className="w-full border-separate border-spacing-0 text-xs">
                      <TableHeader className="[&_tr]:border-b-0">
                        <TableRow className="border-b-0 hover:bg-transparent">
                          <TableHead
                            className={cn(
                              STICKY_LEFT_HEAD_BASE,
                              'left-0 w-[40px] min-w-[40px] max-w-[40px] border-r border-border px-1.5 text-center',
                            )}
                          >
                            STT
                          </TableHead>
                          <TableHead
                            className={cn(
                              STICKY_LEFT_HEAD_BASE,
                              'left-[40px] w-[64px] min-w-[64px] max-w-[64px] border-r border-border px-1.5',
                            )}
                          >
                            Mã NV
                          </TableHead>
                          <TableHead
                            className={cn(
                              STICKY_LEFT_HEAD_BASE,
                              'left-[104px] min-w-[170px] border-r-2 border-slate-300 px-2.5 text-left',
                            )}
                          >
                            Họ và tên
                          </TableHead>
                          <TableHead
                            className={cn(
                              MATRIX_HEAD_BASE,
                              'min-w-[100px] px-2.5 text-left',
                            )}
                          >
                            Phòng ban
                          </TableHead>
                          {daysMeta.map((d) => (
                            <TableHead
                              key={d.day}
                              className={cn(
                                MATRIX_HEAD_BASE,
                                'min-w-[42px] px-1 py-1.5 text-center tabular-nums',
                                d.isSunday && 'bg-weekend-soft text-weekend',
                              )}
                            >
                              <div>{d.day}</div>
                              <div className="text-[11px] font-medium opacity-85">
                                {d.weekday}
                              </div>
                            </TableHead>
                          ))}
                          <TableHead
                            className={cn(
                              MATRIX_HEAD_BASE,
                              'min-w-[62px] bg-green-100 text-center text-green-900',
                            )}
                          >
                            Công ăn
                          </TableHead>
                          <TableHead
                            className={cn(MATRIX_HEAD_BASE, 'min-w-[52px] text-center')}
                          >
                            Nghỉ
                          </TableHead>
                          <TableHead
                            className={cn(MATRIX_HEAD_BASE, 'min-w-[54px] text-center')}
                          >
                            TS/DS
                          </TableHead>
                          <TableHead
                            className={cn(MATRIX_HEAD_BASE, 'min-w-[46px] text-center')}
                          >
                            Ốm
                          </TableHead>
                          <TableHead
                            className={cn(MATRIX_HEAD_BASE, 'min-w-[46px] text-center')}
                          >
                            NG
                          </TableHead>
                          <TableHead
                            className={cn(MATRIX_HEAD_BASE, 'min-w-[50px] text-center')}
                          >
                            Khác
                          </TableHead>
                          <TableHead
                            className={cn(
                              MATRIX_HEAD_BASE,
                              'min-w-[48px] bg-amber-100 text-center text-amber-900',
                            )}
                          >
                            CC
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody className="[&_td]:border-b [&_td]:border-border/70 [&_tr:last-child_td]:border-b-0">
                        {filteredRecords.map((r) => (
                          <TableRow key={r.employeeCode} className="group border-b-0">
                            <TableCell className="sticky left-0 z-10 w-[40px] min-w-[40px] max-w-[40px] border-r border-border bg-card px-1.5 py-2 text-center tabular-nums group-hover:bg-muted">
                              {r.stt}
                            </TableCell>
                            <TableCell className="sticky left-[40px] z-10 w-[64px] min-w-[64px] max-w-[64px] truncate border-r border-border bg-card px-1.5 py-2 font-semibold tabular-nums group-hover:bg-muted">
                              {r.employeeCode}
                            </TableCell>
                            <TableCell className="sticky left-[104px] z-10 min-w-[170px] border-r-2 border-slate-300 bg-card px-2.5 py-2 font-medium whitespace-nowrap group-hover:bg-muted">
                              {r.employeeName}
                            </TableCell>
                            <TableCell className="px-2.5 py-2 whitespace-nowrap text-slate-600">
                              {r.departmentName}
                            </TableCell>
                            {daysMeta.map((d) => {
                              const val = r.days[d.day] || '';
                              const st = SYMBOL_STYLE[val];
                              return (
                                <TableCell
                                  key={d.day}
                                  className={cn(
                                    'p-0.5 text-center',
                                    st?.cellClass || (d.isSunday ? 'bg-weekend-soft' : ''),
                                  )}
                                >
                                  {canEdit ? (
                                    <NativeSelect
                                      value={val}
                                      onChange={(e) =>
                                        handleCellChange(
                                          r.employeeCode,
                                          d.day,
                                          e.target.value,
                                        )
                                      }
                                      aria-label={`${r.employeeName} ngày ${d.day}`}
                                      className={cn(
                                        'h-7 w-full cursor-pointer rounded-sm border-0 bg-transparent px-0 pr-0 text-center text-xs shadow-none [text-align-last:center] focus-visible:ring-2 [&+svg]:hidden',
                                        st
                                          ? st.selectTextClass
                                          : 'font-medium text-muted-foreground',
                                      )}
                                    >
                                      {MEAL_SYMBOLS.map((opt) => (
                                        <option
                                          key={opt.value}
                                          value={opt.value}
                                          className="bg-card font-normal text-foreground"
                                        >
                                          {opt.label}
                                        </option>
                                      ))}
                                    </NativeSelect>
                                  ) : (
                                    <span className={cn('text-xs', st?.selectTextClass)}>
                                      {val}
                                    </span>
                                  )}
                                </TableCell>
                              );
                            })}
                            <TableCell className="bg-green-50 px-2 py-2 text-center font-bold text-green-900 tabular-nums">
                              {r.mealCount}
                            </TableCell>
                            <TableCell className="px-2 py-2 text-center tabular-nums">
                              {r.totalLeaveCount}
                            </TableCell>
                            <TableCell className="px-2 py-2 text-center tabular-nums">
                              {r.tsDsCount}
                            </TableCell>
                            <TableCell className="px-2 py-2 text-center tabular-nums">
                              {r.sickCount}
                            </TableCell>
                            <TableCell className="px-2 py-2 text-center tabular-nums">
                              {r.stopWorkCount}
                            </TableCell>
                            <TableCell className="px-2 py-2 text-center tabular-nums">
                              {r.otherLeaveCount}
                            </TableCell>
                            <TableCell className="bg-amber-50 px-2 py-2 text-center font-bold text-amber-900 tabular-nums">
                              {r.cutMealCount}
                            </TableCell>
                          </TableRow>
                        ))}

                        {/* Dòng ngoài biên chế: Thời vụ, Sinh viên, Khách */}
                        {(report?.guestRows || []).map((g) => (
                          <TableRow
                            key={g.label}
                            className="border-b-0 bg-muted hover:bg-muted"
                          >
                            <TableCell className="sticky left-0 z-10 w-[40px] min-w-[40px] max-w-[40px] border-r border-border bg-muted px-1.5 py-2" />
                            <TableCell className="sticky left-[40px] z-10 w-[64px] min-w-[64px] max-w-[64px] border-r border-border bg-muted px-1.5 py-2" />
                            <TableCell className="sticky left-[104px] z-10 min-w-[170px] border-r-2 border-slate-300 bg-muted px-2.5 py-2 font-bold italic">
                              {g.label}
                            </TableCell>
                            <TableCell className="px-2.5 py-2 text-muted-foreground">
                              Ngoài BC
                            </TableCell>
                            {daysMeta.map((d) => (
                              <TableCell key={d.day} className="p-0.5 text-center">
                                {canEdit ? (
                                  <Input
                                    key={`${monthValue}-${departmentFilter}-${d.day}`}
                                    type="number"
                                    min={0}
                                    defaultValue={g.days[d.day] || ''}
                                    aria-label={`${g.label} ngày ${d.day}`}
                                    onBlur={(e) => {
                                      if (
                                        String(e.target.value) !==
                                        String(g.days[d.day] || '')
                                      ) {
                                        void handleExtraCellChange(
                                          'GUEST',
                                          g.label,
                                          d.day,
                                          e.target.value,
                                        );
                                      }
                                    }}
                                    className="mx-auto h-6 w-9 [appearance:textfield] rounded bg-card px-0.5 py-0.5 text-center text-xs tabular-nums shadow-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                  />
                                ) : (
                                  g.days[d.day] || ''
                                )}
                              </TableCell>
                            ))}
                            <TableCell className="px-2 py-2 text-center font-bold tabular-nums">
                              {g.total}
                            </TableCell>
                            <TableCell colSpan={6} />
                          </TableRow>
                        ))}

                        {/* Dòng TỔNG */}
                        <TableRow className="border-b-0 bg-green-100 font-bold hover:bg-green-100">
                          <TableCell
                            colSpan={3}
                            className="sticky left-0 z-10 border-r-2 border-green-300 bg-green-100 py-2 pr-3 text-right text-green-900"
                          >
                            TỔNG SUẤT ĂN TRONG NGÀY
                          </TableCell>
                          <TableCell className="bg-green-100 py-2" />
                          {daysMeta.map((d) => (
                            <TableCell
                              key={d.day}
                              className="px-1 py-2 text-center text-green-900 tabular-nums"
                            >
                              {report?.dailyTotals?.[d.day] || 0}
                            </TableCell>
                          ))}
                          <TableCell className="px-2 py-2 text-center text-sm font-bold text-green-900 tabular-nums">
                            {report?.grandTotalMeals || 0}
                          </TableCell>
                          <TableCell colSpan={6} />
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* TAB 2: COST & SETTINGS */}
        {canViewCost && (
          <TabsContent value="cost">
            <div className="grid grid-cols-[repeat(auto-fit,minmax(340px,1fr))] items-start gap-5">
              <Card className="gap-4">
                <CardHeader>
                  <CardTitle className="text-base font-semibold">
                    Cài đặt đơn giá suất ăn (Tháng {month}/{year})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSaveSettings} className="flex flex-col gap-3.5">
                    <div className="grid gap-1.5">
                      <Label htmlFor="meal-unit-price">Đơn giá mỗi suất ăn (VNĐ)</Label>
                      <Input
                        id="meal-unit-price"
                        type="number"
                        min={0}
                        step={1000}
                        required
                        disabled={!canEdit}
                        className="bg-muted/50"
                        value={unitPrice}
                        onChange={(e) => setUnitPrice(Number(e.target.value))}
                      />
                      <small className="text-xs text-muted-foreground">
                        Có thể cài thủ công theo từng tháng (VD: 25.000đ hoặc 30.000đ).
                      </small>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="meal-vat-percent">Thuế GTGT (VAT %)</Label>
                      <Input
                        id="meal-vat-percent"
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        required
                        disabled={!canEdit}
                        className="bg-muted/50"
                        value={vatPercent}
                        onChange={(e) => setVatPercent(Number(e.target.value))}
                      />
                    </div>
                    {canEdit && (
                      <Button type="submit" disabled={savingSettings}>
                        <Save className="size-4" aria-hidden="true" />
                        <span>{savingSettings ? 'Đang lưu...' : 'Lưu đơn giá tháng'}</span>
                      </Button>
                    )}
                  </form>
                </CardContent>
              </Card>

              <Card className="gap-4">
                <CardHeader>
                  <CardTitle className="text-base font-semibold">
                    BẢNG KÊ CHI TIẾT TIỀN ĂN THÁNG {String(month).padStart(2, '0')} NĂM{' '}
                    {year}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {cost ? (
                    <div className="overflow-x-auto rounded-md border border-border">
                      <Table>
                        <TableHeader className="bg-muted/60">
                          <TableRow className="hover:bg-transparent">
                            <TableHead>Đơn vị / Nhóm</TableHead>
                            <TableHead>Đơn vị tính</TableHead>
                            <TableHead className="text-right">Số suất ăn trưa</TableHead>
                            <TableHead className="text-right">Đơn giá (đ)</TableHead>
                            <TableHead className="text-right">Thành tiền (đ)</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          <TableRow>
                            <TableCell className="whitespace-normal">
                              <strong>DKP</strong> (Nhân viên chính thức)
                            </TableCell>
                            <TableCell>Suất</TableCell>
                            <TableCell className="text-right font-semibold tabular-nums">
                              {fmtVnd(cost.dkpMeals)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {fmtVnd(cost.unitPrice)}
                            </TableCell>
                            <TableCell className="text-right font-semibold tabular-nums">
                              {fmtVnd(cost.dkpSubtotal)}
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="whitespace-normal">
                              Khách / Sinh viên / Thời vụ
                            </TableCell>
                            <TableCell>Suất</TableCell>
                            <TableCell className="text-right font-semibold tabular-nums">
                              {fmtVnd(cost.guestMeals)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {fmtVnd(cost.unitPrice)}
                            </TableCell>
                            <TableCell className="text-right font-semibold tabular-nums">
                              {fmtVnd(cost.guestSubtotal)}
                            </TableCell>
                          </TableRow>
                          <TableRow className="bg-muted/60 font-bold hover:bg-muted/60">
                            <TableCell colSpan={2}>Tổng tiền hàng</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {fmtVnd(cost.totalMeals)}
                            </TableCell>
                            <TableCell />
                            <TableCell className="text-right tabular-nums">
                              {fmtVnd(cost.totalSubtotal)}
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell colSpan={4}>
                              Thuế GTGT (VAT {cost.vatPercent}%)
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {fmtVnd(cost.vatAmount)}
                            </TableCell>
                          </TableRow>
                          <TableRow className="bg-green-100 text-[0.98rem] font-extrabold text-green-900 hover:bg-green-100">
                            <TableCell colSpan={4}>TỔNG THANH TOÁN</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {fmtVnd(cost.totalPayment)} đ
                            </TableCell>
                          </TableRow>
                          <TableRow className="bg-muted/50 hover:bg-muted/50">
                            <TableCell
                              colSpan={5}
                              className="whitespace-normal text-slate-700 italic"
                            >
                              <strong>Bằng chữ:</strong> {cost.amountInWords}
                            </TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </div>
                  ) : (
                    <div className="rounded-md border border-dashed border-border bg-muted/40 px-4 py-6 text-center text-sm text-muted-foreground">
                      Chưa có dữ liệu bảng kê
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        )}

        {/* TAB 3: CUT REGIMES */}
        {canViewRegimes && (
          <TabsContent value="regimes">
            <div className="grid grid-cols-[repeat(auto-fit,minmax(340px,1fr))] items-start gap-5">
              {canEdit && (
                <Card className="gap-4">
                  <CardHeader>
                    <CardTitle className="text-base font-semibold">
                      Thêm nhân viên hưởng chế độ cắt cơm (CĐ)
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleSaveRegime} className="flex flex-col gap-3">
                      <div className="grid gap-1.5">
                        <Label htmlFor="regime-employee-code">Mã nhân viên</Label>
                        <Input
                          id="regime-employee-code"
                          type="text"
                          required
                          list="meal-employee-options"
                          placeholder="Nhập hoặc chọn mã NV (VD: 0733)"
                          className="bg-muted/50"
                          value={regimeForm.employeeCode}
                          onChange={(e) =>
                            setRegimeForm({ ...regimeForm, employeeCode: e.target.value })
                          }
                        />
                        <datalist id="meal-employee-options">
                          {(report?.records || []).map((emp) => (
                            <option key={emp.employeeCode} value={emp.employeeCode}>
                              {emp.employeeName} — {emp.departmentName}
                            </option>
                          ))}
                        </datalist>
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor="regime-reason">Lý do được cắt cơm</Label>
                        <Input
                          id="regime-reason"
                          type="text"
                          required
                          placeholder="VD: Giai đoạn thai sản / Chế độ con nhỏ"
                          className="bg-muted/50"
                          value={regimeForm.reason}
                          onChange={(e) =>
                            setRegimeForm({ ...regimeForm, reason: e.target.value })
                          }
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="grid gap-1.5">
                          <Label htmlFor="regime-start-date">Từ ngày</Label>
                          <Input
                            id="regime-start-date"
                            type="date"
                            required
                            className="bg-muted/50"
                            value={regimeForm.startDate}
                            onChange={(e) =>
                              setRegimeForm({ ...regimeForm, startDate: e.target.value })
                            }
                          />
                        </div>
                        <div className="grid gap-1.5">
                          <Label htmlFor="regime-end-date">Đến ngày</Label>
                          <Input
                            id="regime-end-date"
                            type="date"
                            required
                            className="bg-muted/50"
                            value={regimeForm.endDate}
                            onChange={(e) =>
                              setRegimeForm({ ...regimeForm, endDate: e.target.value })
                            }
                          />
                        </div>
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor="regime-note">Ghi chú</Label>
                        <Input
                          id="regime-note"
                          type="text"
                          placeholder="VD: Nghỉ thai sản từ..."
                          className="bg-muted/50"
                          value={regimeForm.note}
                          onChange={(e) =>
                            setRegimeForm({ ...regimeForm, note: e.target.value })
                          }
                        />
                      </div>
                      <Button type="submit" disabled={savingRegime}>
                        <Plus className="size-4" aria-hidden="true" />
                        <span>
                          {savingRegime ? 'Đang lưu...' : 'Thêm chế độ cắt cơm'}
                        </span>
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              )}

              <Card className="gap-4">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base font-semibold">
                    <CheckCircle2
                      className="size-[17px] text-emerald-600"
                      aria-hidden="true"
                    />
                    <span>Đang hưởng chế độ cắt cơm ({activeRegimes.length})</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-5">
                  <div className="overflow-x-auto rounded-md border border-border">
                    <Table>
                      <TableHeader className="bg-muted/60">
                        <TableRow className="hover:bg-transparent">
                          <TableHead>Mã NV</TableHead>
                          <TableHead>Họ tên</TableHead>
                          <TableHead>Bộ phận</TableHead>
                          <TableHead>Lý do</TableHead>
                          <TableHead>Từ ngày</TableHead>
                          <TableHead>Đến ngày</TableHead>
                          <TableHead>Ghi chú</TableHead>
                          {canEdit && <TableHead className="w-12" />}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {activeRegimes.length === 0 ? (
                          <TableRow className="hover:bg-transparent">
                            <TableCell
                              colSpan={canEdit ? 8 : 7}
                              className="py-6 text-center text-muted-foreground"
                            >
                              Không có nhân viên nào đang hưởng chế độ cắt cơm.
                            </TableCell>
                          </TableRow>
                        ) : (
                          activeRegimes.map((rg) => (
                            <TableRow key={rg.id}>
                              <TableCell className="font-semibold tabular-nums">
                                {rg.employeeCode}
                              </TableCell>
                              <TableCell className="whitespace-normal">
                                {rg.employeeName || '—'}
                              </TableCell>
                              <TableCell className="whitespace-normal">
                                {rg.departmentName || '—'}
                              </TableCell>
                              <TableCell className="whitespace-normal">
                                {rg.reason}
                              </TableCell>
                              <TableCell className="whitespace-nowrap tabular-nums">
                                {rg.startDate}
                              </TableCell>
                              <TableCell className="whitespace-nowrap tabular-nums">
                                {rg.endDate}
                              </TableCell>
                              <TableCell className="whitespace-normal">
                                {rg.note}
                              </TableCell>
                              {canEdit && (
                                <TableCell>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="icon-sm"
                                    className="text-destructive hover:bg-danger-soft hover:text-destructive"
                                    onClick={() => handleDeleteRegime(rg.id)}
                                    title="Xóa chế độ cắt cơm"
                                    aria-label={`Xóa chế độ cắt cơm ${rg.employeeCode}`}
                                  >
                                    <Trash2 className="size-3.5" aria-hidden="true" />
                                  </Button>
                                </TableCell>
                              )}
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>

                  {expiredRegimes.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="text-base font-semibold text-muted-foreground">
                        Đã hết thời gian hưởng ({expiredRegimes.length})
                      </h3>
                      <div className="overflow-x-auto rounded-md border border-border">
                        <Table className="opacity-85">
                          <TableHeader className="bg-muted/60">
                            <TableRow className="hover:bg-transparent">
                              <TableHead>Mã NV</TableHead>
                              <TableHead>Họ tên</TableHead>
                              <TableHead>Bộ phận</TableHead>
                              <TableHead>Lý do</TableHead>
                              <TableHead>Từ ngày</TableHead>
                              <TableHead>Đến ngày</TableHead>
                              {canEdit && <TableHead className="w-12" />}
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {expiredRegimes.map((rg) => (
                              <TableRow key={rg.id}>
                                <TableCell className="tabular-nums">
                                  {rg.employeeCode}
                                </TableCell>
                                <TableCell className="whitespace-normal">
                                  {rg.employeeName || '—'}
                                </TableCell>
                                <TableCell className="whitespace-normal">
                                  {rg.departmentName || '—'}
                                </TableCell>
                                <TableCell className="whitespace-normal">
                                  {rg.reason}
                                </TableCell>
                                <TableCell className="whitespace-nowrap tabular-nums">
                                  {rg.startDate}
                                </TableCell>
                                <TableCell className="whitespace-nowrap tabular-nums">
                                  {rg.endDate}
                                </TableCell>
                                {canEdit && (
                                  <TableCell>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="icon-sm"
                                      className="text-destructive hover:bg-danger-soft hover:text-destructive"
                                      onClick={() => handleDeleteRegime(rg.id)}
                                      title="Xóa"
                                      aria-label={`Xóa chế độ cắt cơm ${rg.employeeCode}`}
                                    >
                                      <Trash2 className="size-3.5" aria-hidden="true" />
                                    </Button>
                                  </TableCell>
                                )}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
