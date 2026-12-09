import { useCallback, useEffect, useMemo, useState } from 'react';
import { Briefcase, Factory, RefreshCw, Search } from 'lucide-react';
import { apiGet, apiPost } from '../api';
import useToast from '../hooks/useToast';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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

export interface PayrollWorker {
  employeeCode: string;
  employeeName: string;
  departmentName?: string | null;
  positionName?: string | null;
  isWorker: boolean;
  skillGradeCode?: string | null;
  skillMultiplier?: number | null;
  customPieceworkHourlyRate?: number | null;
}

export interface PieceworkRate {
  departmentName: string;
  baseHourlyRate?: number | null;
  supportSkillMultiplier?: number | null;
  description?: string | null;
}

export type SalaryModeFilter = 'all' | 'sp' | 'hc';

export interface Props {}

const ALL_OPTION = '__all__';

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'object' && err !== null && 'message' in err) {
    return String((err as { message?: unknown }).message ?? '');
  }
  return String(err);
}

/** Tab cấu hình chế độ tính lương (Khoán SP / Hành chính) theo từng nhân sự. */
export default function SalaryModeTab(_props: Props) {
  const { showToast } = useToast();
  const [workers, setWorkers] = useState<PayrollWorker[]>([]);
  const [deptRates, setDeptRates] = useState<PieceworkRate[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingCode, setSavingCode] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [modeFilter, setModeFilter] = useState<SalaryModeFilter>('all');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [wRes, rRes] = await Promise.all([
        apiGet<PayrollWorker[]>('/api/v1/payroll/workers'),
        apiGet<PieceworkRate[]>('/api/v1/payroll/piecework-rates'),
      ]);
      setWorkers(Array.isArray(wRes) ? wRes : []);
      setDeptRates(Array.isArray(rRes) ? rRes : []);
    } catch (err) {
      showToast(`Lỗi tải danh sách nhân sự: ${getErrorMessage(err)}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const departments = useMemo(() => {
    const set = new Set<string>();
    workers.forEach((w) => {
      if (w.departmentName) set.add(w.departmentName);
    });
    return Array.from(set).sort();
  }, [workers]);

  const roles = useMemo(() => {
    const set = new Set<string>();
    workers.forEach((w) => {
      if (w.positionName) set.add(w.positionName);
    });
    return Array.from(set).sort();
  }, [workers]);

  const rateMap = useMemo(() => {
    const map: Record<string, number> = {};
    deptRates.forEach((r) => {
      if (r.departmentName) {
        map[r.departmentName] = Number(r.baseHourlyRate || 0);
      }
    });
    return map;
  }, [deptRates]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workers.filter((w) => {
      if (deptFilter && w.departmentName !== deptFilter) return false;
      if (roleFilter && (w.positionName || '') !== roleFilter) return false;
      if (modeFilter === 'sp' && !w.isWorker) return false;
      if (modeFilter === 'hc' && w.isWorker) return false;
      if (q) {
        const matchName = (w.employeeName || '').toLowerCase().includes(q);
        const matchCode = (w.employeeCode || '').toLowerCase().includes(q);
        if (!matchName && !matchCode) return false;
      }
      return true;
    });
  }, [workers, deptFilter, roleFilter, modeFilter, search]);

  const spCount = useMemo(() => workers.filter((w) => w.isWorker).length, [workers]);
  const hcCount = workers.length - spCount;

  const handleToggleMode = async (worker: PayrollWorker, isWorkerTarget: boolean) => {
    if (Boolean(worker.isWorker) === isWorkerTarget) return;
    try {
      setSavingCode(worker.employeeCode);
      await apiPost('/api/v1/payroll/workers', {
        employeeCode: worker.employeeCode,
        isWorker: isWorkerTarget,
        skillGradeCode: worker.skillGradeCode || undefined,
        customPieceworkHourlyRate: worker.customPieceworkHourlyRate || undefined,
      });
      setWorkers((prev) =>
        prev.map((w) =>
          w.employeeCode === worker.employeeCode ? { ...w, isWorker: isWorkerTarget } : w,
        ),
      );
      showToast(
        `Đã chuyển ${worker.employeeName} (${worker.employeeCode}) sang ${
          isWorkerTarget ? 'Lương Khoán SP' : 'Lương Hành Chính (HC)'
        }`,
        'success',
      );
    } catch (err) {
      showToast(`Lỗi cập nhật: ${getErrorMessage(err)}`, 'error');
    } finally {
      setSavingCode(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="secondary" className="gap-1.5 bg-accent px-2.5 py-1 text-accent-foreground">
            Tổng: {workers.length}
          </Badge>
          <Badge variant="secondary" className="gap-1.5 bg-success-soft px-2.5 py-1 text-success">
            <Factory aria-hidden="true" />
            Khoán SP: {spCount}
          </Badge>
          <Badge variant="secondary" className="gap-1.5 bg-secondary px-2.5 py-1 text-muted-foreground">
            <Briefcase aria-hidden="true" />
            Hành chính (HC): {hcCount}
          </Badge>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={loadData}
          disabled={loading}
          className="bg-card"
        >
          <RefreshCw
            className={cn('size-3.5', loading && 'animate-spin')}
            aria-hidden="true"
          />
          Làm mới
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="text"
            aria-label="Tìm theo tên hoặc mã NV"
            placeholder="Tìm theo tên hoặc mã NV..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-card pl-9"
          />
        </div>

        <Select
          value={deptFilter || ALL_OPTION}
          onValueChange={(val) => setDeptFilter(val === ALL_OPTION ? '' : val)}
        >
          <SelectTrigger
            aria-label="Lọc theo bộ phận"
            className="w-full min-w-[160px] bg-card sm:w-auto"
          >
            <SelectValue placeholder="Tất cả bộ phận" />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value={ALL_OPTION}>Tất cả bộ phận</SelectItem>
            {departments.map((d) => (
              <SelectItem key={d} value={d}>
                {d}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={roleFilter || ALL_OPTION}
          onValueChange={(val) => setRoleFilter(val === ALL_OPTION ? '' : val)}
        >
          <SelectTrigger
            aria-label="Lọc theo vai trò"
            className="w-full min-w-[150px] bg-card sm:w-auto"
          >
            <SelectValue placeholder="Tất cả vai trò" />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value={ALL_OPTION}>Tất cả vai trò</SelectItem>
            {roles.map((r) => (
              <SelectItem key={r} value={r}>
                {r}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={modeFilter}
          onValueChange={(val) => setModeFilter(val as SalaryModeFilter)}
        >
          <SelectTrigger
            aria-label="Lọc theo chế độ tính lương"
            className="w-full min-w-[170px] bg-card sm:w-auto"
          >
            <SelectValue placeholder="Tất cả chế độ" />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value="all">Tất cả chế độ</SelectItem>
            <SelectItem value="sp">Đang tính: Khoán SP</SelectItem>
            <SelectItem value="hc">Đang tính: Hành chính</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card className="gap-0 overflow-hidden py-0">
        <div className="max-h-[560px] overflow-y-auto">
          <Table>
            <TableHeader className="bg-muted">
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-12 px-4 py-3 text-center font-semibold text-muted-foreground">
                  STT
                </TableHead>
                <TableHead className="px-4 py-3 font-semibold text-muted-foreground">
                  Mã NV
                </TableHead>
                <TableHead className="px-4 py-3 font-semibold text-muted-foreground">
                  Họ và tên
                </TableHead>
                <TableHead className="px-4 py-3 font-semibold text-muted-foreground">
                  Bộ phận
                </TableHead>
                <TableHead className="px-4 py-3 text-center font-semibold text-muted-foreground">
                  Vai trò (HRM)
                </TableHead>
                <TableHead className="px-4 py-3 text-center font-semibold text-muted-foreground">
                  Đơn giá xưởng
                </TableHead>
                <TableHead className="w-[250px] px-4 py-3 text-center font-semibold text-muted-foreground">
                  Chế độ tính lương
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && workers.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-full max-w-md space-y-2 px-4">
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="mx-auto h-4 w-3/4" />
                      </div>
                      <span>Đang tải danh sách nhân sự...</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    Không có nhân sự phù hợp bộ lọc
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((w, idx) => {
                  const isBusy = savingCode === w.employeeCode;
                  const deptRate = w.departmentName ? (rateMap[w.departmentName] ?? 0) : 0;
                  return (
                    <TableRow key={w.employeeCode}>
                      <TableCell className="px-4 py-3 text-center tabular-nums">
                        {idx + 1}
                      </TableCell>
                      <TableCell className="px-4 py-3 font-semibold">
                        {w.employeeCode}
                      </TableCell>
                      <TableCell className="px-4 py-3">{w.employeeName}</TableCell>
                      <TableCell className="px-4 py-3">{w.departmentName || '—'}</TableCell>
                      <TableCell className="px-4 py-3 text-center">
                        <Badge variant="secondary">{w.positionName || '—'}</Badge>
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center text-xs text-muted-foreground tabular-nums">
                        {deptRate > 0 ? `${deptRate.toLocaleString('vi-VN')} đ/h` : '0 đ/h'}
                      </TableCell>
                      <TableCell className="px-4 py-3 text-center">
                        <div
                          role="group"
                          aria-label={`Chế độ tính lương của ${w.employeeName}`}
                          className={cn(
                            'inline-flex items-center gap-1 rounded-lg border border-border bg-secondary p-1',
                            isBusy && 'cursor-wait',
                          )}
                        >
                          <Button
                            type="button"
                            size="sm"
                            variant={w.isWorker ? 'default' : 'ghost'}
                            disabled={isBusy}
                            aria-pressed={Boolean(w.isWorker)}
                            onClick={() => handleToggleMode(w, true)}
                            className={cn(
                              'h-7 rounded-md text-xs font-bold',
                              w.isWorker
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
                            )}
                          >
                            <Factory className="size-3.5" aria-hidden="true" />
                            Khoán SP
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant={!w.isWorker ? 'default' : 'ghost'}
                            disabled={isBusy}
                            aria-pressed={!w.isWorker}
                            onClick={() => handleToggleMode(w, false)}
                            className={cn(
                              'h-7 rounded-md text-xs font-bold',
                              !w.isWorker
                                ? 'bg-blue-600 text-white hover:bg-blue-700'
                                : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
                            )}
                          >
                            <Briefcase className="size-3.5" aria-hidden="true" />
                            Hành chính
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
