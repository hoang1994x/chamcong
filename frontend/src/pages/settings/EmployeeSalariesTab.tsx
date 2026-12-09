import { useMemo, useState } from 'react';
import { Calculator, Edit2, Receipt, Search, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { cn } from '@/lib/utils';
import KpiCard from '../../components/KpiCard';
import { formatVND } from '../../utils/format';
import type { EmployeeSalaryRecord } from './types';

export interface EmployeeSalariesTabProps {
  salaries: EmployeeSalaryRecord[];
  loadingSalaries: boolean;
  gtNPT: number;
  onEditEmployee: (employee: EmployeeSalaryRecord) => void;
}

export default function EmployeeSalariesTab({
  salaries,
  loadingSalaries,
  gtNPT,
  onEditEmployee,
}: EmployeeSalariesTabProps) {
  const [salarySearch, setSalarySearch] = useState('');
  const [salaryDeptFilter, setSalaryDeptFilter] = useState('');

  const unitDependentDeduction = gtNPT || 6200000;

  const departments = useMemo(
    () =>
      Array.from(
        new Set(
          salaries
            .map((s) => s.departmentName)
            .filter((d): d is string => Boolean(d)),
        ),
      ).sort(),
    [salaries],
  );

  const filteredSalaries = useMemo(() => {
    let list = salaries;
    if (salaryDeptFilter) {
      list = list.filter((s) => s.departmentName === salaryDeptFilter);
    }
    if (salarySearch.trim()) {
      const q = salarySearch.trim().toLowerCase();
      list = list.filter(
        (s) =>
          s.employeeName?.toLowerCase().includes(q) ||
          s.employeeCode?.toLowerCase().includes(q) ||
          s.mst?.toLowerCase().includes(q) ||
          s.cccd?.toLowerCase().includes(q),
      );
    }
    return list;
  }, [salaries, salaryDeptFilter, salarySearch]);

  const totalDependents = useMemo(
    () => salaries.reduce((sum, r) => sum + (Number(r.soNPT) || 0), 0),
    [salaries],
  );

  const registeredMstCount = useMemo(
    () => salaries.filter((r) => Boolean(r.mst)).length,
    [salaries],
  );

  return (
    <div className="flex flex-col gap-5">
      <Card className="border-l-4 border-l-info py-4">
        <CardContent className="px-5">
          <h3 className="flex items-center gap-2 text-lg font-bold text-foreground">
            <Users className="size-5 shrink-0 text-info" aria-hidden="true" />
            <span>Quản lý Người phụ thuộc (NPT), Mã số thuế &amp; Lương nhân sự</span>
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Thiết lập số người phụ thuộc được giảm trừ thuế, mã số thuế TNCN và mức lương cơ
            bản/phụ cấp của từng nhân viên
          </p>
        </CardContent>
      </Card>

      {/* KPI Tóm tắt Người phụ thuộc */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
        <KpiCard
          label="TỔNG NHÂN SỰ"
          value={`${salaries.length} người`}
          hint="Toàn bộ công ty DKPharma"
          icon={Users}
          tone="indigo"
        />
        <KpiCard
          label="TỔNG NGƯỜI PHỤ THUỘC (NPT)"
          value={`${totalDependents} người`}
          hint="Đã đăng ký giảm trừ gia cảnh"
          icon={Users}
          tone="blue"
        />
        <KpiCard
          label="GIẢM TRỪ NPT MỖI THÁNG"
          value={formatVND(totalDependents * unitDependentDeduction)}
          hint={`Mức ${formatVND(unitDependentDeduction)}/người`}
          icon={Calculator}
          tone="green"
        />
        <KpiCard
          label="ĐÃ CÓ MÃ SỐ THUẾ (MST)"
          value={`${registeredMstCount} / ${salaries.length}`}
          hint="Đăng ký MST cá nhân"
          icon={Receipt}
          tone="teal"
        />
      </div>

      {/* Toolbar tìm kiếm & lọc */}
      <Card className="py-3.5">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 px-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-[260px]">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="text"
                aria-label="Tìm theo tên, mã NV, MST, CCCD"
                className="pl-9"
                placeholder="Tìm theo tên, mã NV, MST, CCCD..."
                value={salarySearch}
                onChange={(e) => setSalarySearch(e.target.value)}
              />
            </div>

            <Select
              value={salaryDeptFilter || '__all__'}
              onValueChange={(value) => setSalaryDeptFilter(value === '__all__' ? '' : value)}
            >
              <SelectTrigger className="w-full sm:w-[200px]" aria-label="Lọc theo phòng ban">
                <SelectValue placeholder="-- Tất cả phòng ban --" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">-- Tất cả phòng ban --</SelectItem>
                {departments.map((dept) => (
                  <SelectItem key={dept} value={dept}>
                    {dept}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="text-sm text-muted-foreground">
            Hiển thị <strong className="font-semibold text-foreground">{filteredSalaries.length}</strong> /{' '}
            {salaries.length} nhân sự
          </div>
        </CardContent>
      </Card>

      {/* Bảng danh sách nhân viên */}
      <Card className="overflow-hidden py-0">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/60 hover:bg-muted/60">
              <TableHead className="w-[50px] text-center">STT</TableHead>
              <TableHead className="w-[80px]">Mã NV</TableHead>
              <TableHead>Họ và tên</TableHead>
              <TableHead>Phòng ban</TableHead>
              <TableHead className="w-[130px]">Mã số thuế (MST)</TableHead>
              <TableHead className="w-[120px] text-center">Số NPT</TableHead>
              <TableHead className="text-right">Giảm trừ NPT/tháng</TableHead>
              <TableHead className="text-right">Lương cơ bản</TableHead>
              <TableHead className="text-right">Lương đóng BH</TableHead>
              <TableHead className="w-[90px] text-center">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loadingSalaries ? (
              Array.from({ length: 5 }).map((_, rowIdx) => (
                <TableRow key={rowIdx}>
                  <TableCell colSpan={10}>
                    <Skeleton className="h-5 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : filteredSalaries.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="py-8 text-center text-muted-foreground">
                  Không tìm thấy nhân sự phù hợp
                </TableCell>
              </TableRow>
            ) : (
              filteredSalaries.map((s, idx) => {
                const npt = Number(s.soNPT) || 0;
                const giamTruNPT = npt * unitDependentDeduction;
                return (
                  <TableRow key={s.employeeCode}>
                    <TableCell className="text-center text-muted-foreground tabular-nums">
                      {idx + 1}
                    </TableCell>
                    <TableCell>
                      <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                        {s.employeeCode}
                      </code>
                    </TableCell>
                    <TableCell className="font-semibold text-foreground">
                      {s.employeeName}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {s.departmentName || 'Chưa phân bổ'}
                    </TableCell>
                    <TableCell>
                      {s.mst ? (
                        <span className="font-semibold text-foreground tabular-nums">{s.mst}</span>
                      ) : (
                        <span className="text-muted-foreground italic">Chưa đăng ký</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge
                        variant="secondary"
                        className={cn(
                          'px-2.5 py-0.5 font-bold',
                          npt > 0
                            ? 'bg-success-soft text-success'
                            : 'bg-secondary text-muted-foreground',
                        )}
                      >
                        {npt} người
                      </Badge>
                    </TableCell>
                    <TableCell
                      className={cn(
                        'text-right font-semibold tabular-nums',
                        npt > 0 ? 'text-success' : 'text-muted-foreground',
                      )}
                    >
                      {formatVND(giamTruNPT)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatVND(s.luongCB)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatVND(s.luongBH)}
                    </TableCell>
                    <TableCell className="text-center">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => onEditEmployee({ ...s })}
                      >
                        <Edit2 className="size-3" aria-hidden="true" />
                        <span>Sửa</span>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
