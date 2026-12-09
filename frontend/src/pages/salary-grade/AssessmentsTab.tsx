import {
  Check,
  CheckCircle2,
  Clock,
  Download,
  Edit2,
  Filter,
  Plus,
  Search,
  ShieldCheck,
  UserCheck,
  Zap,
} from 'lucide-react';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatMoney } from '../../utils/format';
import {
  ALL_FILTER_VALUE,
  type AssessmentRecord,
  type EmployeeSalary,
  type StatusCounts,
} from './types';

interface Props {
  readOnly: boolean;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  deptFilter: string;
  onDeptFilterChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  departments: string[];
  statusCounts: StatusCounts;
  filteredAssessments: AssessmentRecord[];
  unassessedSalaries: EmployeeSalary[];
  salariesCount: number;
  onOpenBatchModal: () => void;
  onExportCsv: () => void;
  onOpenNewAssessment: (emp: EmployeeSalary) => void;
  firstSalaryEmp?: EmployeeSalary;
  onQuickStatusChange: (id: number | string, status: string, empName: string) => void;
  onViewAssessment: (id: number | string) => void;
}

export function AssessmentsTab({
  readOnly,
  searchQuery,
  onSearchChange,
  deptFilter,
  onDeptFilterChange,
  statusFilter,
  onStatusFilterChange,
  departments,
  statusCounts,
  filteredAssessments,
  unassessedSalaries,
  salariesCount,
  onOpenBatchModal,
  onExportCsv,
  onOpenNewAssessment,
  firstSalaryEmp,
  onQuickStatusChange,
  onViewAssessment,
}: Props) {
  return (
    <div className="flex flex-col gap-4 p-4">
      {/* 1-Click Status Filter Pills Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted px-3.5 py-2.5">
        <span className="mr-1 flex items-center gap-1 text-xs font-bold text-muted-foreground">
          <Filter className="size-3.5" aria-hidden="true" />
          Lọc trạng thái:
        </span>

        <button
          type="button"
          onClick={() => onStatusFilterChange('')}
          className={cn(
            'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition-colors',
            statusFilter === ''
              ? 'border-2 border-primary bg-accent text-accent-foreground'
              : 'border border-border bg-card text-muted-foreground hover:bg-muted',
          )}
        >
          Tất cả ({statusCounts.ALL})
        </button>

        <button
          type="button"
          onClick={() => onStatusFilterChange('PENDING_REVIEW')}
          className={cn(
            'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-orange-700 transition-colors',
            statusFilter === 'PENDING_REVIEW'
              ? 'border-2 border-orange-600 bg-orange-100'
              : 'border border-orange-200 bg-card hover:bg-orange-50',
          )}
        >
          <Clock className="size-3.5" aria-hidden="true" />
          Chưa kiểm tra ({statusCounts.PENDING_REVIEW})
        </button>

        <button
          type="button"
          onClick={() => onStatusFilterChange('MANAGER_CONFIRMED')}
          className={cn(
            'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-blue-700 transition-colors',
            statusFilter === 'MANAGER_CONFIRMED'
              ? 'border-2 border-blue-600 bg-blue-100'
              : 'border border-blue-200 bg-card hover:bg-blue-50',
          )}
        >
          <Check className="size-3.5" aria-hidden="true" />
          Đã kiểm tra ({statusCounts.MANAGER_CONFIRMED})
        </button>

        <button
          type="button"
          onClick={() => onStatusFilterChange('HR_APPROVED')}
          className={cn(
            'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-emerald-700 transition-colors',
            statusFilter === 'HR_APPROVED'
              ? 'border-2 border-emerald-600 bg-emerald-100'
              : 'border border-emerald-200 bg-card hover:bg-emerald-50',
          )}
        >
          <ShieldCheck className="size-3.5" aria-hidden="true" />
          Đã duyệt P2 ({statusCounts.HR_APPROVED})
        </button>

        <button
          type="button"
          onClick={() => onStatusFilterChange('DRAFT')}
          className={cn(
            'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-muted-foreground transition-colors',
            statusFilter === 'DRAFT'
              ? 'border-2 border-slate-500 bg-secondary text-foreground'
              : 'border border-border bg-card hover:bg-muted',
          )}
        >
          Bản nháp ({statusCounts.DRAFT})
        </button>
      </div>

      {/* Toolbar tìm kiếm & các nút thao tác hàng loạt */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[240px] max-w-[340px] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="text"
              aria-label="Tìm theo mã NV, họ tên, vị trí"
              placeholder="Tìm theo mã NV, họ tên, vị trí..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="bg-card pl-8"
            />
          </div>

          <Select
            value={deptFilter || ALL_FILTER_VALUE}
            onValueChange={(val) => onDeptFilterChange(val === ALL_FILTER_VALUE ? '' : val)}
          >
            <SelectTrigger
              aria-label="Lọc theo phòng ban"
              className="w-full min-w-[160px] bg-card sm:w-auto"
            >
              <SelectValue placeholder={`Tất cả phòng ban (${departments.length})`} />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value={ALL_FILTER_VALUE}>
                Tất cả phòng ban ({departments.length})
              </SelectItem>
              {departments.map((d) => (
                <SelectItem key={d} value={d}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenBatchModal}
              title="Khởi tạo sẵn BM01_P2 cho toàn bộ nhân viên chưa lập"
              className="border-amber-200 bg-warning-soft text-xs font-bold text-amber-800 hover:bg-amber-200/70 hover:text-amber-900"
            >
              <Zap className="size-3.5 text-amber-600" aria-hidden="true" />
              Khởi tạo BM01_P2 Hàng Loạt
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onExportCsv}
            title="Xuất danh sách hồ sơ kiểm tra ra file Excel (.xlsx)"
            className="text-xs"
          >
            <Download className="size-3.5" aria-hidden="true" />
            Xuất Báo Cáo (CSV)
          </Button>

          {!readOnly && (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (firstSalaryEmp) onOpenNewAssessment(firstSalaryEmp);
              }}
              className="text-xs"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Tạo Mới BM01_P2
            </Button>
          )}
        </div>
      </div>

      {/* Bảng hồ sơ BM01_P2 */}
      <Card className="gap-0 overflow-hidden border-border py-0 shadow-xs">
        <Table className="text-left">
          <TableHeader>
            <TableRow className="bg-slate-800 hover:bg-slate-800">
              <TableHead className="w-[90px] px-3.5 py-3 text-xs font-semibold text-slate-50">
                Mã NV
              </TableHead>
              <TableHead className="w-[160px] px-3.5 py-3 text-xs font-semibold text-slate-50">
                Họ và tên
              </TableHead>
              <TableHead className="w-[120px] px-3.5 py-3 text-xs font-semibold text-slate-50">
                Phòng ban
              </TableHead>
              <TableHead className="w-[140px] px-3.5 py-3 text-xs font-semibold text-slate-50">
                Vị trí / Ngạch
              </TableHead>
              <TableHead className="w-[85px] px-2.5 py-3 text-center text-xs font-semibold text-slate-50">
                Điểm Chuẩn
              </TableHead>
              <TableHead className="w-[95px] px-2.5 py-3 text-center text-xs font-semibold text-slate-50">
                Điểm Thực Tế
              </TableHead>
              <TableHead className="w-[90px] px-2.5 py-3 text-center text-xs font-semibold text-slate-50">
                Tỷ lệ P2
              </TableHead>
              <TableHead className="w-[130px] px-3.5 py-3 text-right text-xs font-semibold text-slate-50">
                Lương P1 (Gốc)
              </TableHead>
              <TableHead className="w-[140px] px-3.5 py-3 text-right text-xs font-semibold text-slate-50">
                Lương P2 (BHXH)
              </TableHead>
              <TableHead className="w-[120px] px-2.5 py-3 text-center text-xs font-semibold text-slate-50">
                Trạng thái
              </TableHead>
              <TableHead className="min-w-[170px] px-3.5 py-3 text-center text-xs font-semibold text-slate-50">
                Thao tác kiểm tra
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredAssessments.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={11} className="py-9 text-center text-muted-foreground">
                  Chưa có biểu mẫu đánh giá nào phù hợp với bộ lọc hiện tại.
                </TableCell>
              </TableRow>
            ) : (
              filteredAssessments.map((a) => {
                const rateVal = Number(a.p2Rate || 0);
                const ratePercent = (rateVal * 100).toFixed(2);
                const isPending =
                  a.status === 'PENDING_REVIEW' ||
                  a.status === 'DEPT_HEAD_SUBMITTED' ||
                  a.status === 'DRAFT';
                const isChecked = a.status === 'MANAGER_CONFIRMED';
                const isApproved = a.status === 'HR_APPROVED';

                return (
                  <TableRow key={a.id} className="border-b border-border/60">
                    <TableCell className="px-3.5 py-2.5 font-mono font-bold text-primary">
                      {a.employeeCode}
                    </TableCell>
                    <TableCell className="px-3.5 py-2.5 font-bold text-foreground">
                      {a.employeeName}
                    </TableCell>
                    <TableCell className="px-3.5 py-2.5 text-xs text-muted-foreground">
                      {a.departmentName || '-'}
                    </TableCell>
                    <TableCell className="px-3.5 py-2.5 text-xs whitespace-normal text-muted-foreground">
                      <div className="font-semibold text-foreground">{a.positionName || '-'}</div>
                      {a.gradeName && (
                        <div className="text-[11px] text-primary">{a.gradeName}</div>
                      )}
                    </TableCell>
                    <TableCell className="px-2.5 py-2.5 text-center font-semibold text-muted-foreground tabular-nums">
                      {a.totalTargetScore}
                    </TableCell>
                    <TableCell className="px-2.5 py-2.5 text-center text-[0.95rem] font-extrabold text-foreground tabular-nums">
                      {a.totalActualScore}
                    </TableCell>
                    <TableCell className="px-2.5 py-2.5 text-center">
                      <Badge
                        variant="outline"
                        className={cn(
                          'text-xs font-extrabold tabular-nums',
                          rateVal >= 1.0
                            ? 'border-emerald-200 bg-success-soft text-emerald-800'
                            : rateVal >= 0.8
                              ? 'border-amber-200 bg-warning-soft text-amber-800'
                              : 'border-red-200 bg-danger-soft text-red-800',
                        )}
                      >
                        {ratePercent}%
                      </Badge>
                    </TableCell>
                    <TableCell className="px-3.5 py-2.5 text-right text-[0.85rem] font-semibold text-muted-foreground tabular-nums">
                      {formatMoney(a.salaryP1)} đ
                    </TableCell>
                    <TableCell className="px-3.5 py-2.5 text-right text-[0.92rem] font-extrabold text-primary tabular-nums">
                      {formatMoney(a.luongP2Calc || a.luongP2 || a.luongBH)} đ
                    </TableCell>
                    <TableCell className="px-2.5 py-2.5 text-center">
                      {isApproved && (
                        <Badge
                          variant="outline"
                          className="rounded border-emerald-200 bg-success-soft text-[11px] font-bold text-success"
                        >
                          <ShieldCheck className="size-3" aria-hidden="true" />
                          Đã duyệt P2
                        </Badge>
                      )}
                      {isChecked && (
                        <Badge
                          variant="outline"
                          className="rounded border-blue-200 bg-info-soft text-[11px] font-bold text-blue-600"
                        >
                          <Check className="size-3" aria-hidden="true" />
                          Đã kiểm tra
                        </Badge>
                      )}
                      {a.status === 'PENDING_REVIEW' && (
                        <Badge
                          variant="outline"
                          className="rounded border-orange-200 bg-orange-50 text-[11px] font-bold text-orange-700"
                        >
                          <Clock className="size-3" aria-hidden="true" />
                          Chưa kiểm tra
                        </Badge>
                      )}
                      {a.status === 'DEPT_HEAD_SUBMITTED' && (
                        <Badge
                          variant="outline"
                          className="rounded border-amber-200 bg-warning-soft text-[11px] font-semibold text-amber-600"
                        >
                          <Clock className="size-3" aria-hidden="true" />
                          Trưởng BP nộp
                        </Badge>
                      )}
                      {a.status === 'DRAFT' && (
                        <Badge
                          variant="outline"
                          className="rounded border-border bg-secondary text-[11px] font-normal text-muted-foreground"
                        >
                          Bản nháp
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="px-3.5 py-2.5 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        {!readOnly && isPending && (
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() =>
                              onQuickStatusChange(a.id, 'MANAGER_CONFIRMED', a.employeeName)
                            }
                            title="Quản lý xác nhận đã kiểm tra thực tế điểm số"
                            className="border-blue-200 bg-blue-50 text-[11px] font-bold text-blue-700 hover:bg-blue-100 hover:text-blue-800"
                          >
                            <Check className="size-3" aria-hidden="true" />
                            Đã kiểm tra
                          </Button>
                        )}

                        {!readOnly && isChecked && (
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() =>
                              onQuickStatusChange(a.id, 'HR_APPROVED', a.employeeName)
                            }
                            title="HR/BGĐ duyệt chính thức và tự động đồng bộ sang bảng lương"
                            className="border-emerald-200 bg-success-soft text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800"
                          >
                            <ShieldCheck className="size-3" aria-hidden="true" />
                            Duyệt P2
                          </Button>
                        )}

                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => onViewAssessment(a.id)}
                          title="Mở toàn bộ biểu mẫu chi tiết BM01_P2"
                          className="text-[11px]"
                        >
                          <Edit2 className="size-3" aria-hidden="true" />
                          Mở BM01_P2
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Danh sách nhân viên chưa lập biểu mẫu */}
      {unassessedSalaries.length > 0 ? (
        <div className="mt-2">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h4 className="m-0 flex items-center gap-1.5 text-[0.92rem] font-bold text-foreground">
              <UserCheck className="size-4 text-primary" aria-hidden="true" />
              Danh sách nhân sự chưa lập Biểu mẫu BM01_P2 ({unassessedSalaries.length} người)
            </h4>
            <span className="text-xs text-muted-foreground">
              Bấm &quot;+ Lập BM01_P2&quot; để nạp sẵn khung chuẩn vị trí và chấm điểm
            </span>
          </div>

          <Card className="gap-0 overflow-hidden border-border py-0 shadow-none">
            <div className="[&_[data-slot=table-container]]:max-h-[280px] [&_[data-slot=table-container]]:overflow-auto">
              <Table className="text-xs">
                <TableHeader>
                  <TableRow className="bg-muted hover:bg-muted">
                    <TableHead className="sticky top-0 z-10 bg-muted px-3 py-2 text-left font-semibold text-muted-foreground">
                      Mã NV
                    </TableHead>
                    <TableHead className="sticky top-0 z-10 bg-muted px-3 py-2 text-left font-semibold text-muted-foreground">
                      Họ và tên
                    </TableHead>
                    <TableHead className="sticky top-0 z-10 bg-muted px-3 py-2 text-left font-semibold text-muted-foreground">
                      Phòng ban
                    </TableHead>
                    <TableHead className="sticky top-0 z-10 bg-muted px-3 py-2 text-left font-semibold text-muted-foreground">
                      Vị trí chức danh
                    </TableHead>
                    <TableHead className="sticky top-0 z-10 bg-muted px-3 py-2 text-left font-semibold text-muted-foreground">
                      Ngạch lương (P1)
                    </TableHead>
                    <TableHead className="sticky top-0 z-10 bg-muted px-3 py-2 text-right font-semibold text-muted-foreground">
                      Lương đóng BH hiện tại
                    </TableHead>
                    <TableHead className="sticky top-0 z-10 bg-muted px-3 py-2 text-center font-semibold text-muted-foreground">
                      Thao tác
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {unassessedSalaries.slice(0, 50).map((s) => (
                    <TableRow key={s.employeeCode} className="border-b border-border/60">
                      <TableCell className="px-3 py-2 font-mono font-semibold text-muted-foreground">
                        {s.employeeCode}
                      </TableCell>
                      <TableCell className="px-3 py-2 font-semibold text-foreground">
                        {s.employeeName}
                      </TableCell>
                      <TableCell className="px-3 py-2 text-muted-foreground">
                        {s.departmentName || '-'}
                      </TableCell>
                      <TableCell className="px-3 py-2 text-muted-foreground">
                        {s.positionName || '-'}
                      </TableCell>
                      <TableCell className="px-3 py-2 font-semibold text-primary">
                        {s.gradeName || s.gradeCode || '-'}
                      </TableCell>
                      <TableCell className="px-3 py-2 text-right font-bold text-foreground tabular-nums">
                        {formatMoney(s.luongBH)} đ
                      </TableCell>
                      <TableCell className="px-3 py-2 text-center">
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => onOpenNewAssessment(s)}
                          className="border-indigo-200 text-accent-foreground hover:bg-accent"
                        >
                          <Plus className="size-3" aria-hidden="true" />
                          Lập BM01_P2
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-success-soft px-4 py-3.5">
          <div className="flex items-center gap-2.5 text-emerald-800">
            <CheckCircle2 className="size-5 shrink-0 text-success" aria-hidden="true" />
            <span className="text-sm font-semibold">
              Toàn bộ 100% nhân sự công ty đã được lập hồ sơ đánh giá năng lực BM01_P2 trong hệ
              thống.
            </span>
          </div>
          <span className="text-xs font-bold text-emerald-700">
            {salariesCount > 0 ? `${salariesCount} / ${salariesCount} hồ sơ` : '144 / 144 hồ sơ'}
          </span>
        </div>
      )}
    </div>
  );
}
