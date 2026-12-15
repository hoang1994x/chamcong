import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lightbulb,
  Repeat,
  Save,
  Trash2,
} from 'lucide-react';
import ShiftRotationDialog from './attendance/ShiftRotationDialog';
import PageHeader from '../components/PageHeader';
import useToast from '../hooks/useToast';
import { useOrgFilter } from '../hooks/useOrgFilter';
import { apiDelete, apiGet, apiPost, thisMonthStr } from '../api';
import { useAuth } from '../context/AuthContext';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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

interface Props {
  embedded?: boolean;
}

type ShiftType = 'FIXED' | 'FLEXIBLE' | 'OFF';

interface DayMeta {
  day: number;
  date: string;
  dow: string;
  isSunday: boolean;
}

interface EmployeeRecord {
  employeeCode?: string;
  MaNhanVien?: string;
  employeeName?: string;
  TenNhanVien?: string;
  departmentName?: string;
  TenPhongBan?: string;
  [key: string]: unknown;
}

interface ShiftRecord {
  id: number | string;
  code?: string;
  name?: string;
  startTime?: string;
  endTime?: string;
  [key: string]: unknown;
}

interface DailyPlanRecord {
  id?: number | string;
  employeeCode: string;
  workDate: string;
  shiftType: ShiftType | (string & {});
  shiftId?: number | string | null;
  customStartTime?: string | null;
  customEndTime?: string | null;
  customBreakMinutes?: number | null;
  supportDepartment?: string | null;
  adminHours?: number | null;
  note?: string | null;
  [key: string]: unknown;
}

interface PlanFormState {
  workDate: string;
  endDate: string;
  employeeCode: string;
  employeeName: string;
  shiftType: ShiftType;
  shiftId: string;
  customStartTime: string;
  customEndTime: string;
  customBreakMinutes: number;
  supportDepartment: string;
  adminHours: number;
  note: string;
  existingPlanId: number | string | null;
}

const ALL_DEPTS_VALUE = '__all__';
const OWN_DEPT_VALUE = '__own__';

const SHIFT_MODE_OPTIONS: ReadonlyArray<{ id: ShiftType; label: string }> = [
  { id: 'FIXED', label: 'Ca chuẩn' },
  { id: 'FLEXIBLE', label: 'Ca linh hoạt (Tự nhập giờ)' },
  { id: 'OFF', label: 'Nghỉ phân ca' },
];

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function getEmployeeCode(emp: EmployeeRecord): string {
  return String(emp.employeeCode || emp.MaNhanVien || '').trim();
}

function getEmployeeName(emp: EmployeeRecord): string {
  return String(emp.employeeName || emp.TenNhanVien || '').trim();
}

function getEmployeeDept(emp: EmployeeRecord): string {
  return String(emp.departmentName || emp.TenPhongBan || '').trim();
}

function getDaysInMonthArray(monthStr: string): DayMeta[] {
  const [y, m] = monthStr.split('-').map(Number);
  if (!y || !m) return [];
  const daysCount = new Date(y, m, 0).getDate();
  const dowLabels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const arr: DayMeta[] = [];
  for (let d = 1; d <= daysCount; d++) {
    const date = `${monthStr}-${String(d).padStart(2, '0')}`;
    const dt = new Date(y, m - 1, d);
    arr.push({
      day: d,
      date,
      dow: dowLabels[dt.getDay()],
      isSunday: dt.getDay() === 0,
    });
  }
  return arr;
}

function getCellAppearance(
  plan: DailyPlanRecord | undefined,
  isSunday: boolean,
  shiftMap: Map<number, ShiftRecord>,
): { label: string; cellClass: string; labelClass: string } {
  if (!plan) {
    return {
      label: '',
      cellClass: isSunday ? 'bg-weekend-soft/70' : 'bg-card',
      labelClass: '',
    };
  }
  if (plan.shiftType === 'OFF') {
    return {
      label: 'Nghỉ',
      cellClass: 'bg-muted',
      labelClass: 'text-muted-foreground',
    };
  }
  if (plan.shiftType === 'FLEXIBLE') {
    return {
      label: `${plan.customStartTime}-${plan.customEndTime}`,
      cellClass: 'bg-info-soft/70',
      labelClass: 'text-info',
    };
  }
  const sObj = shiftMap.get(Number(plan.shiftId));
  return {
    label: sObj?.code || 'Ca',
    cellClass: 'bg-success-soft',
    labelClass: 'text-success',
  };
}

export default function DailyShiftPlanPage({ embedded = false }: Props) {
  const { user, hasPermission } = useAuth();
  const role: string = user?.role || 'employee';
  const isManager = role === 'manager';
  const managerDept: string = user?.departmentName || '';
  const canEditPlan =
    hasPermission('daily_shift_plan', 'edit') ||
    hasPermission('daily_shift_plan', 'create') ||
    hasPermission('settings.assignments', 'edit') ||
    hasPermission('settings.assignments', 'create');
  const { showToast } = useToast();
  const {
    companies,
    selectedCompany,
    setSelectedCompany,
    matchesCompany,
    filterDepartments,
    isDeptInCompany,
  } = useOrgFilter();

  const [month, setMonth] = useState<string>(() => thisMonthStr());
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [shifts, setShifts] = useState<ShiftRecord[]>([]);
  const [plans, setPlans] = useState<DailyPlanRecord[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [selectedDept, setSelectedDept] = useState<string>(() => (isManager ? managerDept : ''));
  const [searchText, setSearchText] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  // Modal state cho 1 ô (1 nhân sự - 1 ngày) hoặc gán hàng loạt
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [rotationOpen, setRotationOpen] = useState<boolean>(false);
  const [batchMode, setBatchMode] = useState<boolean>(false);
  const [selectedEmpCodes, setSelectedEmpCodes] = useState<string[]>([]);
  const [form, setForm] = useState<PlanFormState>({
    workDate: '',
    endDate: '',
    employeeCode: '',
    employeeName: '',
    shiftType: 'FIXED',
    shiftId: '',
    customStartTime: '12:00',
    customEndTime: '19:00',
    customBreakMinutes: 0,
    supportDepartment: '',
    adminHours: 0,
    note: '',
    existingPlanId: null,
  });

  const daysList = useMemo(() => getDaysInMonthArray(month), [month]);

  useEffect(() => {
    if (isManager && managerDept) {
      setSelectedDept(managerDept);
    }
  }, [isManager, managerDept]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const days = getDaysInMonthArray(month);
      const startDate = `${month}-01`;
      const endDate = `${month}-${String(days.length).padStart(2, '0')}`;

      const [empRes, shiftRes, planRes] = (await Promise.all([
        apiGet('/api/v1/employees?status=active'),
        apiGet('/api/v1/settings/shifts'),
        apiGet(
          `/api/v1/settings/daily-plans?startDate=${startDate}&endDate=${endDate}${
            selectedDept ? `&department=${encodeURIComponent(selectedDept)}` : ''
          }`,
        ),
      ])) as [
        EmployeeRecord[] | { records?: EmployeeRecord[] } | null,
        ShiftRecord[] | null,
        DailyPlanRecord[] | null,
      ];

      const empList = Array.isArray(empRes) ? empRes : empRes?.records || [];
      setEmployees(empList);
      setShifts(Array.isArray(shiftRes) ? shiftRes : []);
      setPlans(Array.isArray(planRes) ? planRes : []);

      const deptSet = new Set<string>();
      empList.forEach((e) => {
        const d = getEmployeeDept(e);
        if (d) deptSet.add(d);
      });
      const sortedDepts = Array.from(deptSet).sort();
      setDepartments(sortedDepts);

      if (!selectedDept && sortedDepts.length > 0 && !isManager) {
        setSelectedDept(sortedDepts[0]);
      }
    } catch (err: unknown) {
      showToast(`Lỗi tải dữ liệu phân ca: ${getErrorMessage(err)}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [month, selectedDept, isManager, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const planMap = useMemo(() => {
    const map = new Map<string, DailyPlanRecord>();
    plans.forEach((p) => {
      map.set(`${p.employeeCode}_${p.workDate}`, p);
    });
    return map;
  }, [plans]);

  const filteredEmployees = useMemo(() => {
    const activeDept = isManager ? managerDept : selectedDept;
    const q = searchText.toLowerCase().trim();
    return employees.filter((e) => {
      const code = getEmployeeCode(e);
      const name = getEmployeeName(e);
      const dept = getEmployeeDept(e);
      if (!isManager && !matchesCompany(dept)) return false;
      const matchDept = !activeDept || dept === activeDept;
      const matchQ = !q || code.toLowerCase().includes(q) || name.toLowerCase().includes(q);
      return matchDept && matchQ;
    });
  }, [employees, isManager, managerDept, selectedDept, searchText, matchesCompany]);

  const shiftMap = useMemo(() => {
    const m = new Map<number, ShiftRecord>();
    shifts.forEach((s) => m.set(Number(s.id), s));
    return m;
  }, [shifts]);

  const deptSelectOptions = useMemo(() => {
    if (isManager && managerDept && !departments.includes(managerDept)) {
      return [managerDept, ...departments];
    }
    return isManager ? departments : filterDepartments(departments);
  }, [departments, isManager, managerDept, filterDepartments]);

  const supportDeptOptions = useMemo(() => {
    if (form.supportDepartment && !departments.includes(form.supportDepartment)) {
      return [form.supportDepartment, ...departments];
    }
    return departments;
  }, [departments, form.supportDepartment]);

  const openCellModal = (emp: EmployeeRecord, dayMeta: DayMeta) => {
    if (!canEditPlan) {
      showToast('Bạn đang ở chế độ Chỉ xem lịch phân ca (không có quyền chỉnh sửa).', 'warning');
      return;
    }
    const empCode = getEmployeeCode(emp);
    const empName = getEmployeeName(emp);
    const existing = planMap.get(`${empCode}_${dayMeta.date}`);
    const rawType = existing?.shiftType;
    const shiftType: ShiftType =
      rawType === 'FLEXIBLE' ? 'FLEXIBLE' : rawType === 'OFF' ? 'OFF' : 'FIXED';
    setBatchMode(false);
    setForm({
      workDate: dayMeta.date,
      endDate: dayMeta.date,
      employeeCode: empCode,
      employeeName: empName,
      shiftType,
      shiftId: existing?.shiftId
        ? String(existing.shiftId)
        : (() => {
            const hc =
              shifts.find(
                (s) =>
                  String(s.code || '').toUpperCase() === 'HC' ||
                  String(s.name || '').toLowerCase().includes('hành chính'),
              ) || shifts[0];
            return hc?.id ? String(hc.id) : '';
          })(),
      customStartTime: existing?.customStartTime || '12:00',
      customEndTime: existing?.customEndTime || '19:00',
      customBreakMinutes: existing?.customBreakMinutes ?? 0,
      supportDepartment: existing?.supportDepartment || '',
      adminHours: existing?.adminHours ?? 0,
      note: existing?.note || '',
      existingPlanId: existing?.id ?? null,
    });
    setModalOpen(true);
  };

  const openBatchModal = () => {
    if (selectedEmpCodes.length === 0) {
      showToast('Vui lòng tick chọn ít nhất 1 nhân sự để phân ca hàng loạt!', 'warning');
      return;
    }
    setBatchMode(true);
    setForm({
      workDate: `${month}-01`,
      endDate: `${month}-${String(daysList.length).padStart(2, '0')}`,
      employeeCode: '',
      employeeName: `${selectedEmpCodes.length} nhân sự đã chọn`,
      shiftType: 'FIXED',
      shiftId: (() => {
        const hc =
          shifts.find(
            (s) =>
              String(s.code || '').toUpperCase() === 'HC' ||
              String(s.name || '').toLowerCase().includes('hành chính'),
          ) || shifts[0];
        return hc?.id ? String(hc.id) : '';
      })(),
      customStartTime: '12:00',
      customEndTime: '19:00',
      customBreakMinutes: 0,
      supportDepartment: '',
      adminHours: 0,
      note: '',
      existingPlanId: null,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      setLoading(true);
      const basePayload = {
        shiftType: form.shiftType,
        shiftId: form.shiftType === 'FIXED' && form.shiftId ? Number(form.shiftId) : null,
        customStartTime: form.shiftType === 'FLEXIBLE' ? form.customStartTime : null,
        customEndTime: form.shiftType === 'FLEXIBLE' ? form.customEndTime : null,
        customBreakMinutes:
          form.shiftType === 'FLEXIBLE' ? Number(form.customBreakMinutes || 0) : 0,
        supportDepartment: form.supportDepartment || null,
        adminHours: Number(form.adminHours || 0),
        note: form.note || null,
      };

      if (!batchMode) {
        await apiPost('/api/v1/settings/daily-plans', {
          ...basePayload,
          workDate: form.workDate,
          employeeCode: form.employeeCode,
        });
        showToast(`Đã lưu phân ca ngày ${form.workDate} cho ${form.employeeName}!`, 'success');
      } else {
        const start = new Date(`${form.workDate}T00:00:00`);
        const end = new Date(`${form.endDate}T00:00:00`);
        if (end < start) {
          showToast('Ngày kết thúc phải >= ngày bắt đầu!', 'error');
          setLoading(false);
          return;
        }
        const items: Array<Record<string, unknown>> = [];
        for (let dt = new Date(start); dt <= end; dt.setDate(dt.getDate() + 1)) {
          const dStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
            dt.getDate(),
          ).padStart(2, '0')}`;
          for (const empCode of selectedEmpCodes) {
            items.push({
              ...basePayload,
              workDate: dStr,
              employeeCode: empCode,
            });
          }
        }
        await apiPost('/api/v1/settings/daily-plans/batch', { items });
        showToast(
          `Đã phân ca hàng loạt ${items.length} lượt (${selectedEmpCodes.length} nhân sự)!`,
          'success',
        );
      }

      setModalOpen(false);
      void loadData();
    } catch (err: unknown) {
      showToast(`Lỗi lưu phân ca: ${getErrorMessage(err)}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePlan = async () => {
    if (!form.existingPlanId) return;
    try {
      setLoading(true);
      await apiDelete(`/api/v1/settings/daily-plans/${form.existingPlanId}`);
      showToast('Đã xóa phân ca ngày, quay về nhận diện ca mặc định.', 'info');
      setModalOpen(false);
      void loadData();
    } catch (err: unknown) {
      showToast(`Lỗi xóa: ${getErrorMessage(err)}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedEmpCodes.length === filteredEmployees.length) {
      setSelectedEmpCodes([]);
    } else {
      setSelectedEmpCodes(filteredEmployees.map((e) => getEmployeeCode(e)));
    }
  };

  const toggleEmp = (code: string) => {
    setSelectedEmpCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const changeMonth = (delta: number) => {
    const [y, m] = month.split('-').map(Number);
    if (!y || !m) return;
    const dt = new Date(y, m - 1 + delta, 1);
    setMonth(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`);
  };

  const activeDeptValue = isManager ? managerDept : selectedDept;
  const allFilteredSelected =
    filteredEmployees.length > 0 && selectedEmpCodes.length === filteredEmployees.length;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {!embedded && (
        <PageHeader
          title="Phân ca linh hoạt & Điều động bộ phận"
          subtitle={
            isManager
              ? `Quản đốc / Trưởng bộ phận: Cài đặt ca cố định hoặc ca linh hoạt theo giờ, điều động hỗ trợ và set giờ Hành chính cho nhân sự ${managerDept}`
              : 'Lập lịch phân ca từng người từng ngày, ca linh hoạt tùy chỉnh giờ, điều động hỗ trợ giữa các bộ phận & thiết lập giờ Hành chính'
          }
        />
      )}

      {/* Thanh công cụ lọc & thao tác */}
      <Card className="py-3.5">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 px-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => changeMonth(-1)}
                aria-label="Tháng trước"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </Button>
              <Input
                type="month"
                className="h-8 w-[205px]"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                aria-label="Chọn tháng phân ca"
              />
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => changeMonth(1)}
                aria-label="Tháng sau"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            </div>

            {!isManager && companies.length > 0 && (
              <Select
                value={selectedCompany || '__all_companies__'}
                onValueChange={(val) => {
                  const next = val === '__all_companies__' ? '' : val;
                  setSelectedCompany(next);
                  if (next && selectedDept && !isDeptInCompany(next, selectedDept)) {
                    setSelectedDept('');
                  }
                }}
              >
                <SelectTrigger size="sm" className="w-[185px]" aria-label="Lọc theo công ty">
                  <SelectValue placeholder="-- Tất cả công ty --" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all_companies__">-- Tất cả công ty --</SelectItem>
                  {companies.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Select
              value={activeDeptValue || (isManager ? undefined : ALL_DEPTS_VALUE)}
              disabled={isManager}
              onValueChange={(val) => setSelectedDept(val === ALL_DEPTS_VALUE ? '' : val)}
            >
              <SelectTrigger
                size="sm"
                className="w-[195px]"
                aria-label="Lọc theo bộ phận"
              >
                <SelectValue
                  placeholder={isManager ? managerDept || '-- Bộ phận --' : '-- Tất cả bộ phận --'}
                />
              </SelectTrigger>
              <SelectContent>
                {!isManager && (
                  <SelectItem value={ALL_DEPTS_VALUE}>-- Tất cả bộ phận --</SelectItem>
                )}
                {deptSelectOptions.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Input
              type="text"
              className="h-8 w-[210px]"
              placeholder="Tìm mã NV / họ tên..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              aria-label="Tìm mã nhân viên hoặc họ tên"
            />
          </div>

          {canEditPlan ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="border-primary/40 text-primary hover:bg-primary/5"
                onClick={() => {
                  if (selectedEmpCodes.length === 0) {
                    showToast('Vui lòng tick chọn ít nhất 1 nhân sự (VD: 2 nhân viên xoay ca) rồi bấm Xoay ca nhanh!', 'warning');
                    return;
                  }
                  setRotationOpen(true);
                }}
              >
                <Repeat className="size-4" aria-hidden="true" />
                <span>Xoay ca nhanh ({selectedEmpCodes.length})</span>
              </Button>
              <Button type="button" size="sm" onClick={openBatchModal}>
                <CheckSquare className="size-4" aria-hidden="true" />
                <span>Phân ca hàng loạt ({selectedEmpCodes.length})</span>
              </Button>
            </div>
          ) : (
            <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800 text-xs">
              Chế độ Chỉ xem (Read-only)
            </Badge>
          )}
        </CardContent>
      </Card>

      {/* Chú thích */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 text-foreground">
          <Lightbulb className="size-3.5 shrink-0 text-warning" aria-hidden="true" />
          <strong>Bấm trực tiếp vào từng ô ngày</strong> để set:
        </span>
        <span>
          • <strong className="text-info">Ca mẫu / Ca linh hoạt (VD 12:00-19:00)</strong>
        </span>
        <span>
          • <strong className="text-warning">Hỗ trợ bộ phận khác</strong> (tính giá &amp; hệ số bộ phận hỗ trợ)
        </span>
        <span>
          • <strong className="text-teal-700">Giờ HC</strong> (trừ khỏi giờ Lương Sản phẩm)
        </span>
      </div>

      {/* Bảng lưới ma trận Nhân sự x Ngày */}
      <Card className="gap-0 overflow-hidden py-0">
        <CardContent className="p-0 [&_[data-slot=table-container]]:max-h-[68vh] [&_[data-slot=table-container]]:overflow-auto">
          <Table className="border-separate border-spacing-0 text-xs">
            <TableHeader className="[&_tr]:border-b-0">
              <TableRow className="border-b-0 hover:bg-transparent">
                <TableHead className="sticky top-0 left-0 z-30 h-auto w-9 min-w-9 max-w-9 border-b border-border bg-muted px-0 py-2.5 text-center [&:has([role=checkbox])]:pr-0">
                  <Checkbox
                    checked={allFilteredSelected}
                    onCheckedChange={toggleSelectAll}
                    aria-label="Chọn tất cả nhân sự"
                  />
                </TableHead>
                <TableHead className="sticky top-0 left-9 z-30 h-auto min-w-[170px] border-b border-border bg-muted px-3 py-2.5 text-left font-semibold text-foreground shadow-[2px_0_5px_rgba(0,0,0,0.04)]">
                  Nhân sự ({filteredEmployees.length})
                </TableHead>
                {daysList.map((d) => (
                  <TableHead
                    key={d.date}
                    className={cn(
                      'sticky top-0 z-20 h-auto min-w-[72px] border-b border-l border-border px-1.5 py-2 text-center font-semibold',
                      d.isSunday ? 'bg-weekend-soft text-weekend' : 'bg-muted text-foreground',
                    )}
                  >
                    <div>{d.day}</div>
                    <div className="text-[11px] font-medium">{d.dow}</div>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody className="[&_tr:last-child_td]:border-b-0">
              {loading && filteredEmployees.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={daysList.length + 2} className="py-8 text-center">
                    <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-4/5" />
                      <span className="text-xs text-muted-foreground">
                        Đang tải lịch phân ca...
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : filteredEmployees.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={daysList.length + 2}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Không có nhân sự phù hợp bộ lọc.
                  </TableCell>
                </TableRow>
              ) : (
                filteredEmployees.map((emp) => {
                  const empCode = getEmployeeCode(emp);
                  const empName = getEmployeeName(emp);
                  const empDept = getEmployeeDept(emp);
                  const checked = selectedEmpCodes.includes(empCode);

                  return (
                    <TableRow
                      key={empCode}
                      className="group border-b-0 hover:bg-muted/60"
                    >
                      <TableCell className="sticky left-0 z-10 w-9 min-w-9 max-w-9 border-b border-border bg-card px-0 text-center group-hover:bg-muted [&:has([role=checkbox])]:pr-0">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => toggleEmp(empCode)}
                          aria-label={`Chọn nhân sự ${empName}`}
                        />
                      </TableCell>
                      <TableCell className="sticky left-9 z-10 min-w-[170px] border-b border-border bg-card px-3 py-2 shadow-[2px_0_5px_rgba(0,0,0,0.04)] group-hover:bg-muted">
                        <div className="font-bold text-foreground">{empName}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {empCode} • {empDept}
                        </div>
                      </TableCell>
                      {daysList.map((d) => {
                        const plan = planMap.get(`${empCode}_${d.date}`);
                        const appearance = getCellAppearance(plan, d.isSunday, shiftMap);

                        return (
                          <td
                            key={d.date}
                            onClick={() => openCellModal(emp, d)}
                            className={cn(
                              'cursor-pointer border-b border-l border-border p-1 text-center align-middle transition-colors hover:brightness-95',
                              appearance.cellClass,
                            )}
                            title="Bấm để cài đặt ca / hỗ trợ / giờ HC"
                          >
                            {plan ? (
                              <div className="flex flex-col items-center gap-0.5">
                                <span
                                  className={cn('text-[11px] font-bold', appearance.labelClass)}
                                >
                                  {appearance.label}
                                </span>
                                {plan.supportDepartment && (
                                  <Badge
                                    variant="outline"
                                    className="h-auto rounded border-warning/30 bg-warning-soft px-1 py-0 text-[10px] leading-tight font-bold text-warning"
                                  >
                                    HT:{plan.supportDepartment}
                                  </Badge>
                                )}
                                {Number(plan.adminHours) > 0 && (
                                  <Badge
                                    variant="outline"
                                    className="h-auto rounded border-teal-300 bg-teal-100 px-1 py-0 text-[10px] leading-tight font-bold text-teal-700"
                                  >
                                    HC:{plan.adminHours}h
                                  </Badge>
                                )}
                              </div>
                            ) : (
                              <span className="text-[11px] text-muted-foreground/50">+</span>
                            )}
                          </td>
                        );
                      })}
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Modal thiết lập phân ca / linh hoạt / hỗ trợ / giờ HC */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Clock className="size-[18px] text-primary" aria-hidden="true" />
              <span>
                {batchMode ? 'Phân ca & Điều động hàng loạt' : `Phân ca ngày ${form.workDate}`}
              </span>
            </DialogTitle>
            <DialogDescription className="sr-only">
              Thiết lập ca làm việc, điều động hỗ trợ bộ phận và giờ hành chính
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="flex flex-col gap-3.5">
            <div className="rounded-lg border border-border bg-muted px-3 py-2.5 text-sm">
              <strong>Đối tượng:</strong> {form.employeeName}{' '}
              {!batchMode && (
                <span className="text-muted-foreground">({form.employeeCode})</span>
              )}
            </div>

            {batchMode && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="plan-start-date">Từ ngày</Label>
                  <Input
                    id="plan-start-date"
                    type="date"
                    value={form.workDate}
                    onChange={(e) => setForm({ ...form, workDate: e.target.value })}
                    required
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="plan-end-date">Đến ngày</Label>
                  <Input
                    id="plan-end-date"
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    required
                  />
                </div>
              </div>
            )}

            {/* Chế độ ca */}
            <div className="grid gap-1.5">
              <Label>Chế độ ca làm việc</Label>
              <div className="flex flex-wrap gap-2">
                {SHIFT_MODE_OPTIONS.map((opt) => (
                  <Button
                    key={opt.id}
                    type="button"
                    size="sm"
                    variant={form.shiftType === opt.id ? 'default' : 'outline'}
                    onClick={() => setForm({ ...form, shiftType: opt.id })}
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>
            </div>

            {form.shiftType === 'FIXED' && (
              <div className="grid gap-1.5">
                <Label htmlFor="plan-shift-id">Chọn ca làm việc</Label>
                <Select
                  value={form.shiftId || undefined}
                  onValueChange={(val) => setForm({ ...form, shiftId: val })}
                >
                  <SelectTrigger id="plan-shift-id" className="w-full">
                    <SelectValue placeholder="-- Chọn ca làm việc --" />
                  </SelectTrigger>
                  <SelectContent>
                    {shifts.map((s) => (
                      <SelectItem key={String(s.id)} value={String(s.id)}>
                        {s.name} ({s.startTime} - {s.endTime})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {form.shiftType === 'FLEXIBLE' && (
              <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-info/20 bg-info-soft/60 p-3 sm:grid-cols-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="plan-start-time" className="text-xs">
                    Giờ vào
                  </Label>
                  <Input
                    id="plan-start-time"
                    type="time"
                    className="bg-card"
                    value={form.customStartTime}
                    onChange={(e) => setForm({ ...form, customStartTime: e.target.value })}
                    required
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="plan-end-time" className="text-xs">
                    Giờ về
                  </Label>
                  <Input
                    id="plan-end-time"
                    type="time"
                    className="bg-card"
                    value={form.customEndTime}
                    onChange={(e) => setForm({ ...form, customEndTime: e.target.value })}
                    required
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="plan-break-mins" className="text-xs">
                    Nghỉ giữa ca (phút)
                  </Label>
                  <Input
                    id="plan-break-mins"
                    type="number"
                    min={0}
                    max={240}
                    className="bg-card"
                    value={form.customBreakMinutes}
                    onChange={(e) =>
                      setForm({ ...form, customBreakMinutes: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
            )}

            {/* Hỗ trợ bộ phận khác & Giờ Hành chính */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="plan-support-dept">Đi hỗ trợ bộ phận khác</Label>
                <Select
                  value={form.supportDepartment || OWN_DEPT_VALUE}
                  onValueChange={(val) =>
                    setForm({
                      ...form,
                      supportDepartment: val === OWN_DEPT_VALUE ? '' : val,
                    })
                  }
                >
                  <SelectTrigger id="plan-support-dept" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={OWN_DEPT_VALUE}>-- Làm tại bộ phận gốc --</SelectItem>
                    {supportDeptOptions.map((d) => (
                      <SelectItem key={d} value={d}>
                        Hỗ trợ: {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="plan-admin-hours">Giờ Hành chính (HC) set ngày này</Label>
                <Input
                  id="plan-admin-hours"
                  type="number"
                  step="0.25"
                  min={0}
                  max={24}
                  value={form.adminHours}
                  onChange={(e) => setForm({ ...form, adminHours: Number(e.target.value) })}
                />
                <p className="text-[11px] text-muted-foreground">
                  Giờ SP = Tổng giờ máy chấm công - Giờ HC
                </p>
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="plan-note">Ghi chú</Label>
              <Input
                id="plan-note"
                type="text"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="VD: Hỗ trợ đóng gói PX2, họp an toàn 2h..."
              />
            </div>

            <DialogFooter className="mt-2 sm:justify-between">
              {!batchMode && form.existingPlanId ? (
                <Button
                  type="button"
                  variant="outline"
                  className="border-destructive/30 text-destructive hover:bg-danger-soft hover:text-destructive"
                  onClick={handleDeletePlan}
                  disabled={loading}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  <span>Xóa phân ca ngày này</span>
                </Button>
              ) : (
                <div />
              )}
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Đóng
                </Button>
                <Button type="submit" disabled={loading}>
                  <Save className="size-4" aria-hidden="true" />
                  <span>Lưu phân ca</span>
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ShiftRotationDialog
        open={rotationOpen}
        onOpenChange={setRotationOpen}
        month={month}
        daysCount={daysList.length}
        selectedEmployees={selectedEmpCodes.map((code) => {
          const emp = employees.find((e) => String(e.employeeCode || e.MaNhanVien || '') === code);
          return {
            code,
            name: String(emp?.employeeName || emp?.TenNhanVien || code),
            dept: String(emp?.departmentName || emp?.TenPhongBan || ''),
          };
        })}
        shifts={shifts}
        onApplied={loadData}
        showToast={showToast}
      />
    </div>
  );
}
