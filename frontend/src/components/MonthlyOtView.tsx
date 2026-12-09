import React, { useMemo, useState } from 'react';
import { CheckCircle2, Edit3, Lock, Save, Unlock, Zap } from 'lucide-react';
import { apiPost, apiPut } from '../api';
import type { ToastType } from '../hooks/useToast';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export interface MonthlyOtDaySummary {
  date?: string;
  checkIn?: string;
  checkOut?: string;
  punchTimes?: string[];
  otHours?: number;
  sundayHours?: number;
  holidayHours?: number;
  isOtEdited?: boolean;
  otNote?: string;
}

export interface MonthlyOtEmployeeRecord {
  employeeCode: string;
  employeeName: string;
  departmentName?: string;
  isWorker?: boolean;
  totalApprovedOtHours?: number;
  totalSundayHours?: number;
  totalHolidayHours?: number;
  days?: Record<number, MonthlyOtDaySummary>;
}

export interface MonthlyOtDayMeta {
  day: number;
  date: string;
  dayOfWeek: string;
  isWeekend?: boolean;
  isHoliday?: boolean;
  holidayName?: string;
}

export interface OtLockInfo {
  isLocked?: boolean;
  lockedBy?: string | null;
  lockedAt?: string | null;
}

export interface MonthlyOtData {
  month?: string;
  daysInMonth?: number;
  daysMeta?: MonthlyOtDayMeta[];
  otLocks?: Record<string, OtLockInfo>;
}

export interface MonthlyOtViewProps {
  monthlyData?: MonthlyOtData | null;
  records?: MonthlyOtEmployeeRecord[] | null;
  isLoading?: boolean;
  onOpenModal?: (
    empName: string,
    empCode: string,
    date: string,
    punchTimes: string[],
  ) => void;
  canEditOt?: boolean;
  canLockOt?: boolean;
  canUnlockOt?: boolean;
  activeDepartment?: string;
  onRefreshMonthly?: () => void | Promise<void>;
  onNotify?: (message: string, type?: ToastType) => void;
}

interface EditTarget {
  emp: MonthlyOtEmployeeRecord;
  ds: MonthlyOtDaySummary & { date: string };
}

interface EditOtFormState {
  otHours: number | string;
  sundayHours: number | string;
  holidayHours: number | string;
  note: string;
}

export default function MonthlyOtView({
  monthlyData,
  records,
  isLoading = false,
  onOpenModal,
  canEditOt = false,
  canLockOt = false,
  canUnlockOt = false,
  activeDepartment = '',
  onRefreshMonthly,
  onNotify,
}: MonthlyOtViewProps) {
  const [onlyWithOt, setOnlyWithOt] = useState(false);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [editForm, setEditForm] = useState<EditOtFormState>({
    otHours: 0,
    sundayHours: 0,
    holidayHours: 0,
    note: '',
  });
  const [saving, setSaving] = useState(false);
  const [locking, setLocking] = useState(false);

  const daysMeta = monthlyData?.daysMeta || [];
  const otLocks = monthlyData?.otLocks || {};

  const lockKey = activeDepartment || 'ALL';
  const currentLock = otLocks[lockKey] || otLocks.ALL || { isLocked: false };
  const isMonthLocked = Boolean(currentLock?.isLocked);

  const rowsToShow = useMemo(() => {
    if (!records) return [];
    if (!onlyWithOt) return records;
    return records.filter((r) => {
      const total =
        Number(r.totalApprovedOtHours || 0) +
        Number(r.totalSundayHours || 0) +
        Number(r.totalHolidayHours || 0);
      return total > 0;
    });
  }, [records, onlyWithOt]);

  const { dayOtTotals, summaryStats } = useMemo(() => {
    const totals: Record<number, number> = {};
    daysMeta.forEach((d) => {
      totals[d.day] = 0;
    });

    let totalOt = 0;
    let totalSun = 0;
    let totalHol = 0;
    let otEmployeesCount = 0;

    rowsToShow.forEach((r) => {
      const empOt = Number(r.totalApprovedOtHours || 0);
      const empSun = Number(r.totalSundayHours || 0);
      const empHol = Number(r.totalHolidayHours || 0);
      totalOt += empOt;
      totalSun += empSun;
      totalHol += empHol;
      if (empOt + empSun + empHol > 0) otEmployeesCount++;

      daysMeta.forEach((d) => {
        const ds = r.days?.[d.day];
        if (!ds) return;
        const dayVal =
          Number(ds.otHours || 0) +
          Number(ds.sundayHours || 0) +
          Number(ds.holidayHours || 0);
        if (dayVal > 0) {
          totals[d.day] += dayVal;
        }
      });
    });

    return {
      dayOtTotals: totals,
      summaryStats: {
        totalOt: Number(totalOt.toFixed(2)),
        totalSun: Number(totalSun.toFixed(2)),
        totalHol: Number(totalHol.toFixed(2)),
        grandTotal: Number((totalOt + totalSun + totalHol).toFixed(2)),
        otEmployeesCount,
      },
    };
  }, [rowsToShow, daysMeta]);

  const isRowLocked = (deptName?: string) => {
    if (otLocks.ALL?.isLocked) return true;
    if (deptName && otLocks[deptName]?.isLocked) return true;
    return false;
  };

  const handleCellClick = (
    emp: MonthlyOtEmployeeRecord,
    ds: MonthlyOtDaySummary,
    dateStr: string,
  ) => {
    const targetDate = ds.date || dateStr;
    const rowLocked = isRowLocked(emp.departmentName);
    if (canEditOt && emp.isWorker && !rowLocked) {
      setEditTarget({ emp, ds: { ...ds, date: targetDate } });
      setEditForm({
        otHours: Number(ds.otHours || 0),
        sundayHours: Number(ds.sundayHours || 0),
        holidayHours: Number(ds.holidayHours || 0),
        note: ds.otNote || '',
      });
      return;
    }
    onOpenModal?.(emp.employeeName, emp.employeeCode, targetDate, ds.punchTimes || []);
  };

  const handleSaveOverride = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editTarget) return;
    try {
      setSaving(true);
      await apiPut('/api/v1/attendance-records/monthly-ot/override', {
        employeeCode: editTarget.emp.employeeCode,
        workDate: editTarget.ds.date,
        otHours: Number(editForm.otHours || 0),
        sundayHours: Number(editForm.sundayHours || 0),
        holidayHours: Number(editForm.holidayHours || 0),
        note: editForm.note,
      });
      onNotify?.(
        `Đã lưu giờ tăng ca ngày ${editTarget.ds.date} cho ${editTarget.emp.employeeName}`,
        'success',
      );
      setEditTarget(null);
      if (onRefreshMonthly) await onRefreshMonthly();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      onNotify?.(`Lỗi lưu giờ OT: ${message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleLock = async (lock: boolean) => {
    if (!monthlyData?.month) return;
    try {
      setLocking(true);
      await apiPost('/api/v1/attendance-records/monthly-ot/lock', {
        month: monthlyData.month,
        departmentName: lockKey,
        lock,
      });
      onNotify?.(
        lock
          ? `Đã khóa chốt bảng tăng ca tháng ${monthlyData.month} (${lockKey === 'ALL' ? 'Toàn công ty' : lockKey})`
          : `Đã mở khóa bảng tăng ca tháng ${monthlyData.month}`,
        'success',
      );
      if (onRefreshMonthly) await onRefreshMonthly();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      onNotify?.(`Lỗi cập nhật trạng thái khóa: ${message}`, 'error');
    } finally {
      setLocking(false);
    }
  };

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4.5 [.border-b]:pb-4.5">
        <div className="flex flex-wrap items-center gap-3">
          <CardTitle className="flex items-center gap-2 text-[1.1rem] font-bold text-foreground">
            <Zap className="size-[18px] text-violet-700" aria-hidden="true" />
            <span>
              Báo Cáo Tăng Ca Theo Giờ Tháng {monthlyData?.month || '--'}{' '}
              {monthlyData ? `(1 -> ${monthlyData.daysInMonth})` : ''}
            </span>
          </CardTitle>
          <Badge className="border-transparent bg-accent px-2.5 py-1 text-xs font-bold text-primary">
            {rowsToShow.length} nhân sự
          </Badge>
          <Badge
            variant="outline"
            className="border-violet-200 bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-700"
          >
            {summaryStats.otEmployeesCount} người có tăng ca · Tổng {summaryStats.grandTotal}h
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge
            variant="outline"
            className={cn(
              'px-2.5 py-1 text-xs font-semibold',
              isMonthLocked
                ? 'border-red-200 bg-danger-soft text-red-700'
                : 'border-emerald-200 bg-success-soft text-emerald-700',
            )}
          >
            {isMonthLocked ? (
              <>
                <Lock aria-hidden="true" /> ĐÃ KHÓA CHỐT
                {currentLock.lockedBy ? ` (${currentLock.lockedBy})` : ''}
              </>
            ) : (
              <>
                <CheckCircle2 aria-hidden="true" /> Đang mở (Quản đốc có thể sửa OT)
              </>
            )}
          </Badge>

          {!isMonthLocked && canLockOt && (
            <Button
              type="button"
              size="sm"
              disabled={locking || !monthlyData?.month}
              onClick={() => handleToggleLock(true)}
            >
              <Lock className="size-3.5" aria-hidden="true" />
              {locking
                ? 'Đang khóa...'
                : `Khóa chốt OT${activeDepartment ? ` (${activeDepartment})` : ''}`}
            </Button>
          )}

          {isMonthLocked && canUnlockOt && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={locking}
              onClick={() => handleToggleLock(false)}
            >
              <Unlock className="size-3.5" aria-hidden="true" />
              {locking ? 'Đang mở...' : 'Mở khóa OT'}
            </Button>
          )}
        </div>

        <div className="mt-2 flex w-full flex-wrap items-center gap-4 text-[0.82rem] text-muted-foreground">
          <div className="inline-flex items-center gap-1.5 rounded-md border border-violet-200 bg-violet-50 px-2.5 py-1">
            <Checkbox
              id="only-with-ot"
              checked={onlyWithOt}
              onCheckedChange={(checked) => setOnlyWithOt(checked === true)}
              className="border-violet-400 data-[state=checked]:border-violet-700 data-[state=checked]:bg-violet-700"
            />
            <Label
              htmlFor="only-with-ot"
              className="cursor-pointer text-[0.82rem] font-semibold text-violet-900"
            >
              Chỉ hiện nhân viên có tăng ca
            </Label>
          </div>
          <span className="flex items-center gap-1.5">
            <Badge className="min-w-[30px] justify-center rounded border-transparent bg-violet-100 px-1.5 py-0 text-xs font-bold text-violet-700">
              OT
            </Badge>
            OT ngày thường
          </span>
          <span className="flex items-center gap-1.5">
            <Badge className="min-w-[30px] justify-center rounded border-transparent bg-orange-100 px-1.5 py-0 text-xs font-bold text-orange-700">
              CN
            </Badge>
            Làm thêm Chủ Nhật
          </span>
          <span className="flex items-center gap-1.5">
            <Badge className="min-w-[30px] justify-center rounded border-transparent bg-red-100 px-1.5 py-0 text-xs font-bold text-red-600">
              Lễ
            </Badge>
            Làm thêm Lễ
          </span>
          <span className="flex items-center gap-1.5 text-xs text-violet-700">
            * Có dấu chấm = Quản đốc đã chỉnh sửa
          </span>
        </div>
      </CardHeader>

      <CardContent className="p-0 [&>[data-slot=table-container]]:max-h-[680px] [&>[data-slot=table-container]]:overflow-auto">
        <Table className="border-separate border-spacing-0 text-left text-[0.88rem]">
          <TableHeader className="[&_tr]:border-b-0">
            <TableRow className="border-b-0 hover:bg-transparent">
              <TableHead
                rowSpan={2}
                className="sticky top-0 left-0 z-30 h-auto w-[48px] min-w-[48px] border-r border-b border-slate-700 bg-slate-800 px-1.5 py-2 text-center text-xs font-semibold text-white"
              >
                STT
              </TableHead>
              <TableHead
                rowSpan={2}
                className="sticky top-0 left-[48px] z-30 h-auto w-[90px] min-w-[90px] border-r border-b border-slate-700 bg-slate-800 px-1.5 py-2 text-center text-xs font-semibold text-white"
              >
                Mã NV
              </TableHead>
              <TableHead
                rowSpan={2}
                className="sticky top-0 left-[138px] z-30 h-auto w-[170px] min-w-[170px] border-r border-b border-slate-700 bg-slate-800 px-1.5 py-2 text-center text-xs font-semibold text-white shadow-[2px_0_5px_rgba(0,0,0,0.04)]"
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
              <TableHead
                rowSpan={2}
                className="sticky top-0 z-20 h-auto min-w-[80px] border-r border-b border-slate-700 bg-violet-100 px-1.5 py-2 text-center text-xs font-semibold text-violet-800"
              >
                OT Thường
              </TableHead>
              <TableHead
                rowSpan={2}
                className="sticky top-0 z-20 h-auto min-w-[78px] border-r border-b border-slate-700 bg-orange-50 px-1.5 py-2 text-center text-xs font-semibold text-orange-700"
              >
                OT CN
              </TableHead>
              <TableHead
                rowSpan={2}
                className="sticky top-0 z-20 h-auto min-w-[78px] border-r border-b border-slate-700 bg-red-50 px-1.5 py-2 text-center text-xs font-semibold text-red-600"
              >
                OT Lễ
              </TableHead>
              <TableHead
                rowSpan={2}
                className="sticky top-0 z-20 h-auto min-w-[90px] border-r border-b border-slate-700 bg-violet-50 px-1.5 py-2 text-center text-xs font-semibold text-violet-900"
              >
                Tổng Tăng Ca
              </TableHead>
              <TableHead
                rowSpan={2}
                className="sticky top-0 z-20 h-auto min-w-[75px] border-r border-b border-slate-700 bg-slate-800 px-1.5 py-2 text-center text-xs font-semibold text-white"
              >
                Số Ngày OT
              </TableHead>
            </TableRow>
            <TableRow className="border-b-0 hover:bg-transparent">
              {daysMeta.map((d) => (
                <TableHead
                  key={d.day}
                  className={cn(
                    'sticky top-9 z-20 h-7 border-r border-b-2 border-slate-600 border-b-slate-900 px-1 py-1.5 text-center text-[0.72rem] font-semibold',
                    d.isWeekend ? 'bg-red-800 text-red-100' : 'bg-slate-700 text-slate-300',
                  )}
                >
                  {d.dayOfWeek}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow className="border-b-0 hover:bg-transparent">
                <TableCell
                  colSpan={daysMeta.length + 9}
                  className="border-b border-border py-8 text-center text-muted-foreground"
                >
                  <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                    <Skeleton className="h-4 w-56" />
                    <span>Đang tải báo cáo tăng ca theo giờ...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : rowsToShow.length === 0 ? (
              <TableRow className="border-b-0 hover:bg-transparent">
                <TableCell
                  colSpan={daysMeta.length + 9}
                  className="border-b border-border py-8 text-center text-muted-foreground"
                >
                  {onlyWithOt
                    ? 'Không có nhân sự nào phát sinh tăng ca trong tháng này.'
                    : 'Không tìm thấy dữ liệu nhân viên phù hợp.'}
                </TableCell>
              </TableRow>
            ) : (
              rowsToShow.map((emp, idx) => {
                const empOt = Number(emp.totalApprovedOtHours || 0);
                const empSun = Number(emp.totalSundayHours || 0);
                const empHol = Number(emp.totalHolidayHours || 0);
                const empGrand = Number((empOt + empSun + empHol).toFixed(2));
                const rowLocked = isRowLocked(emp.departmentName);
                const editableRow = canEditOt && emp.isWorker && !rowLocked;
                let otDaysCount = 0;

                const cells = daysMeta.map((d) => {
                  const ds = emp.days?.[d.day];
                  if (!ds) {
                    return (
                      <td
                        key={d.day}
                        className="matrix-day-cell future border-b border-border"
                      >
                        -
                      </td>
                    );
                  }

                  const dOt = Number(ds.otHours || 0);
                  const dSun = Number(ds.sundayHours || 0);
                  const dHol = Number(ds.holidayHours || 0);
                  const dTotal = Number((dOt + dSun + dHol).toFixed(2));
                  if (dTotal > 0) otDaysCount++;

                  let otCellClass = '';
                  if (dHol > 0) {
                    otCellClass = 'bg-red-100 text-red-600 font-bold';
                  } else if (dSun > 0) {
                    otCellClass = 'bg-orange-100 text-orange-700 font-bold';
                  } else if (dOt > 0) {
                    otCellClass = 'bg-violet-100 text-violet-700 font-bold';
                  }

                  const tooltipParts = [`${emp.employeeName} (${ds.date || d.date})`];
                  if (ds.checkIn || ds.checkOut) {
                    tooltipParts.push(`Vào: ${ds.checkIn || '--'} | Ra: ${ds.checkOut || '--'}`);
                  }
                  if (dOt > 0) tooltipParts.push(`OT thường: +${dOt}h`);
                  if (dSun > 0) tooltipParts.push(`Làm thêm CN: +${dSun}h`);
                  if (dHol > 0) tooltipParts.push(`Làm thêm Lễ: +${dHol}h`);
                  if (ds.isOtEdited) {
                    tooltipParts.push(`Đã chỉnh sửa${ds.otNote ? `: ${ds.otNote}` : ''}`);
                  }
                  if (editableRow) tooltipParts.push('Bấm để sửa giờ OT');

                  return (
                    <td
                      key={d.day}
                      className={cn(
                        'matrix-day-cell relative border-b border-border',
                        d.isWeekend && !otCellClass && 'weekend',
                        otCellClass,
                      )}
                      title={tooltipParts.join(' | ')}
                      onClick={() => handleCellClick(emp, ds, d.date)}
                    >
                      {dTotal > 0 ? `${dTotal}h` : '-'}
                      {ds.isOtEdited && (
                        <span
                          className="absolute top-[2px] right-[3px] size-[5px] rounded-full bg-primary"
                          aria-hidden="true"
                        />
                      )}
                    </td>
                  );
                });

                return (
                  <TableRow
                    key={`${emp.employeeCode}-${idx}`}
                    className="group border-b-0 transition-colors hover:bg-muted"
                  >
                    <TableCell className="sticky left-0 z-10 w-[48px] min-w-[48px] border-b border-border bg-card px-3 py-3 text-center text-foreground group-hover:bg-muted">
                      {idx + 1}
                    </TableCell>
                    <TableCell className="sticky left-[48px] z-10 w-[90px] min-w-[90px] border-b border-border bg-card px-3 py-3 text-foreground group-hover:bg-muted">
                      <strong>{emp.employeeCode}</strong>
                    </TableCell>
                    <TableCell className="sticky left-[138px] z-10 w-[170px] min-w-[170px] border-b border-border bg-card px-3 py-3 text-foreground shadow-[2px_0_5px_rgba(0,0,0,0.04)] group-hover:bg-muted">
                      <span>{emp.employeeName}</span>
                      {emp.isWorker && (
                        <Badge className="ml-1.5 rounded border-transparent bg-green-100 px-1.5 py-0 text-[0.68rem] font-bold text-green-700">
                          Khoán
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="border-b border-border px-3 py-3 text-[0.8rem] text-muted-foreground">
                      {emp.departmentName || '-'}
                    </TableCell>
                    {cells}
                    <TableCell className="border-b border-border bg-violet-50 px-3 py-3 text-center font-bold text-violet-700">
                      {empOt > 0 ? `${empOt}h` : '0h'}
                    </TableCell>
                    <TableCell className="border-b border-border bg-orange-50 px-3 py-3 text-center font-bold text-orange-700">
                      {empSun > 0 ? `${empSun}h` : '0h'}
                    </TableCell>
                    <TableCell className="border-b border-border bg-red-50 px-3 py-3 text-center font-bold text-red-600">
                      {empHol > 0 ? `${empHol}h` : '0h'}
                    </TableCell>
                    <TableCell className="border-b border-border bg-muted px-3 py-3 text-center font-extrabold text-violet-900">
                      {empGrand}h
                    </TableCell>
                    <TableCell className="border-b border-border bg-muted px-3 py-3 text-center font-bold text-foreground">
                      {otDaysCount}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
          {!isLoading && rowsToShow.length > 0 && (
            <TableFooter className="border-t-0 bg-violet-50 font-bold">
              <TableRow className="border-b-0 hover:bg-violet-50">
                <TableCell
                  colSpan={4}
                  className="sticky left-0 z-10 border-t-2 border-slate-300 bg-violet-50 py-3 pr-4 pl-3 text-right font-bold text-foreground"
                >
                  Tổng Giờ Tăng Ca Toàn Bộ:
                </TableCell>
                {daysMeta.map((d) => (
                  <TableCell
                    key={d.day}
                    className={cn(
                      'border-t-2 border-slate-300 bg-violet-50 px-1 py-3 text-center text-xs font-bold',
                      dayOtTotals[d.day] > 0 ? 'text-violet-800' : 'text-slate-400',
                    )}
                  >
                    {dayOtTotals[d.day] > 0 ? `${Number(dayOtTotals[d.day].toFixed(2))}h` : '-'}
                  </TableCell>
                ))}
                <TableCell className="border-t-2 border-slate-300 bg-violet-50 px-3 py-3 text-center font-bold text-violet-700">
                  {summaryStats.totalOt}h
                </TableCell>
                <TableCell className="border-t-2 border-slate-300 bg-violet-50 px-3 py-3 text-center font-bold text-orange-700">
                  {summaryStats.totalSun}h
                </TableCell>
                <TableCell className="border-t-2 border-slate-300 bg-violet-50 px-3 py-3 text-center font-bold text-red-600">
                  {summaryStats.totalHol}h
                </TableCell>
                <TableCell className="border-t-2 border-slate-300 bg-violet-50 px-3 py-3 text-center font-bold text-violet-900">
                  {summaryStats.grandTotal}h
                </TableCell>
                <TableCell className="border-t-2 border-slate-300 bg-violet-50 px-3 py-3 text-center font-bold text-foreground">
                  {summaryStats.otEmployeesCount} NV
                </TableCell>
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </CardContent>

      {/* Modal Chỉnh sửa giờ OT cho Quản đốc */}
      <Dialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[460px]">
          {editTarget && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Edit3 className="size-[18px] text-primary" aria-hidden="true" />
                  Chỉnh sửa Giờ Tăng Ca (OT)
                </DialogTitle>
                <DialogDescription>
                  {editTarget.emp.employeeCode} – {editTarget.emp.employeeName} (
                  {editTarget.emp.departmentName}) · Ngày {editTarget.ds.date}
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleSaveOverride} className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted px-3 py-2.5 text-[0.82rem]">
                  <span>
                    Quẹt thẻ thực tế: <strong>{editTarget.ds.checkIn || '--'}</strong> →{' '}
                    <strong>{editTarget.ds.checkOut || '--'}</strong>
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    className="bg-accent font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                    onClick={() => {
                      const { emp, ds } = editTarget;
                      setEditTarget(null);
                      onOpenModal?.(emp.employeeName, emp.employeeCode, ds.date, ds.punchTimes || []);
                    }}
                  >
                    Xem log quẹt
                  </Button>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="ot-normal">OT ngày thường (giờ)</Label>
                  <Input
                    id="ot-normal"
                    type="number"
                    step="0.25"
                    min="0"
                    max="24"
                    value={editForm.otHours}
                    onChange={(e) => setEditForm((f) => ({ ...f, otHours: e.target.value }))}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="ot-sunday">Làm thêm Chủ Nhật (giờ)</Label>
                    <Input
                      id="ot-sunday"
                      type="number"
                      step="0.25"
                      min="0"
                      max="24"
                      value={editForm.sundayHours}
                      onChange={(e) => setEditForm((f) => ({ ...f, sundayHours: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="ot-holiday">Làm thêm Ngày Lễ (giờ)</Label>
                    <Input
                      id="ot-holiday"
                      type="number"
                      step="0.25"
                      min="0"
                      max="24"
                      value={editForm.holidayHours}
                      onChange={(e) => setEditForm((f) => ({ ...f, holidayHours: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="ot-note">Ghi chú lý do điều chỉnh</Label>
                  <Input
                    id="ot-note"
                    type="text"
                    placeholder="Ví dụ: Tăng ca đóng hàng lô 05..."
                    value={editForm.note}
                    onChange={(e) => setEditForm((f) => ({ ...f, note: e.target.value }))}
                  />
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditTarget(null)}
                  >
                    Hủy
                  </Button>
                  <Button type="submit" size="sm" disabled={saving}>
                    <Save className="size-3.5" aria-hidden="true" />
                    {saving ? 'Đang lưu...' : 'Lưu điều chỉnh'}
                  </Button>
                </DialogFooter>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
