import {
  Award,
  Building2,
  Check,
  Edit2,
  Factory,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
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
import { formatVND } from '../../utils/format';
import { PieceworkFormulaBanner } from './PieceworkFormulaBanner';
import {
  ALL_FILTER_VALUE,
  type DepartmentPieceworkRate,
  type PieceworkWorker,
  type SkillGrade,
  type WorkerFilterType,
} from './types';

interface Props {
  readOnly: boolean;
  isManagerRole: boolean;
  departments: string[];
  departmentRates: DepartmentPieceworkRate[];
  skillGrades: SkillGrade[];
  workers: PieceworkWorker[];
  filteredWorkers: PieceworkWorker[];
  workerFilter: WorkerFilterType;
  onWorkerFilterChange: (filter: WorkerFilterType) => void;
  workerDeptFilter: string;
  onWorkerDeptFilterChange: (dept: string) => void;
  workerSearch: string;
  onWorkerSearchChange: (q: string) => void;
  onOpenNewDeptRate: () => void;
  onOpenEditDeptRate: (rate: DepartmentPieceworkRate) => void;
  onDeleteDeptRate: (deptName: string) => void;
  onOpenNewSkillGrade: () => void;
  onOpenEditSkillGrade: (skillGrade: SkillGrade) => void;
  onDeleteSkillGrade: (code: string, name: string) => void;
  onWorkerFieldChange: <K extends keyof PieceworkWorker>(
    employeeCode: string,
    field: K,
    value: PieceworkWorker[K],
  ) => void;
  onSaveWorkerAssignment: (worker: PieceworkWorker) => void;
}

export function PieceworkTab({
  readOnly,
  isManagerRole,
  departments,
  departmentRates,
  skillGrades,
  workers,
  filteredWorkers,
  workerFilter,
  onWorkerFilterChange,
  workerDeptFilter,
  onWorkerDeptFilterChange,
  workerSearch,
  onWorkerSearchChange,
  onOpenNewDeptRate,
  onOpenEditDeptRate,
  onDeleteDeptRate,
  onOpenNewSkillGrade,
  onOpenEditSkillGrade,
  onDeleteSkillGrade,
  onWorkerFieldChange,
  onSaveWorkerAssignment,
}: Props) {
  const workerCount = workers.filter((w) => w.isWorker).length;
  const officeCount = workers.filter((w) => !w.isWorker).length;

  return (
    <div className="flex flex-col gap-5 p-4">
      <PieceworkFormulaBanner />

      {/* 2 Khối Cấu Hình Ngang Hàng: ĐỊNH MỨC BỘ PHẬN + BẬC TAY NGHỀ */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(360px,1fr))] gap-4">
        {/* Panel 1: Định Mức Bộ Phận */}
        <Card className="gap-3.5 py-4.5 shadow-none">
          <CardContent className="px-4.5">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <div>
                <h4 className="m-0 flex items-center gap-1.5 text-[0.96rem] font-bold text-foreground">
                  <Factory className="size-4 text-primary" aria-hidden="true" />
                  Định Mức Lương Khoán Bộ Phận ({departmentRates.length})
                </h4>
                <span className="text-xs text-muted-foreground">
                  Mức lương khoán mặc định (VNĐ/giờ) theo từng phân xưởng
                </span>
              </div>
              {!readOnly && !isManagerRole && (
                <Button type="button" size="sm" onClick={onOpenNewDeptRate} className="text-xs">
                  <Plus className="size-3.5" aria-hidden="true" /> Thêm Bộ Phận
                </Button>
              )}
            </div>

            <Table className="text-xs">
              <TableHeader>
                <TableRow className="border-b border-border bg-muted hover:bg-muted">
                  <TableHead className="px-2.5 py-2 text-left">Phòng Ban / Phân Xưởng</TableHead>
                  <TableHead className="px-2.5 py-2 text-right">Mức Khoán (VNĐ/giờ)</TableHead>
                  <TableHead className="px-2.5 py-2 text-center">Hệ Số Hỗ Trợ</TableHead>
                  <TableHead className="px-2.5 py-2 text-left">Mô tả</TableHead>
                  {!readOnly && (
                    <TableHead className="w-[90px] px-2.5 py-2 text-center">Thao tác</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {departmentRates.map((d) => (
                  <TableRow key={d.departmentName} className="border-b border-border/60">
                    <TableCell className="px-2.5 py-2 font-semibold text-foreground">
                      {d.departmentName}
                    </TableCell>
                    <TableCell className="px-2.5 py-2 text-right font-bold text-info tabular-nums">
                      {formatVND(d.baseHourlyRate)}
                    </TableCell>
                    <TableCell className="px-2.5 py-2 text-center font-bold text-orange-700 tabular-nums">
                      x{Number(d.supportSkillMultiplier || 1.0).toFixed(2)}
                    </TableCell>
                    <TableCell className="px-2.5 py-2 text-xs whitespace-normal text-muted-foreground">
                      {d.description || '—'}
                    </TableCell>
                    {!readOnly && (
                      <TableCell className="px-2.5 py-2 text-center">
                        <div className="inline-flex gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-xs"
                            onClick={() => onOpenEditDeptRate(d)}
                            title="Sửa định mức"
                            aria-label={`Sửa định mức ${d.departmentName}`}
                          >
                            <Edit2 className="size-3" aria-hidden="true" />
                          </Button>
                          {!isManagerRole && (
                            <Button
                              type="button"
                              variant="outline"
                              size="icon-xs"
                              onClick={() => onDeleteDeptRate(d.departmentName)}
                              title="Xóa định mức"
                              aria-label={`Xóa định mức ${d.departmentName}`}
                              className="border-red-200 bg-danger-soft text-destructive hover:bg-red-100 hover:text-destructive"
                            >
                              <Trash2 className="size-3" aria-hidden="true" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Panel 2: Danh Mục Bậc Tay Nghề */}
        <Card className="gap-3.5 py-4.5 shadow-none">
          <CardContent className="px-4.5">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <div>
                <h4 className="m-0 flex items-center gap-1.5 text-[0.96rem] font-bold text-foreground">
                  <Award className="size-4 text-amber-600" aria-hidden="true" />
                  Danh Mục Bậc Tay Nghề ({skillGrades.length})
                </h4>
                <span className="text-xs text-muted-foreground">
                  Hệ số nhân với lương khoán bộ phận (SP = Mức khoán × Hệ số × Giờ)
                </span>
              </div>
              {!readOnly && !isManagerRole && (
                <Button type="button" size="sm" onClick={onOpenNewSkillGrade} className="text-xs">
                  <Plus className="size-3.5" aria-hidden="true" /> Thêm Bậc
                </Button>
              )}
            </div>

            <Table className="text-xs">
              <TableHeader>
                <TableRow className="border-b border-border bg-muted hover:bg-muted">
                  <TableHead className="px-2.5 py-2 text-left">Mã &amp; Tên Bậc</TableHead>
                  <TableHead className="px-2.5 py-2 text-center">Hệ Số Nhân</TableHead>
                  <TableHead className="px-2.5 py-2 text-left">Mô tả tiêu chuẩn</TableHead>
                  {!readOnly && (
                    <TableHead className="w-[90px] px-2.5 py-2 text-center">Thao tác</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {skillGrades.map((sg) => (
                  <TableRow key={sg.code} className="border-b border-border/60">
                    <TableCell className="px-2.5 py-2">
                      <div className="font-bold text-foreground">{sg.name}</div>
                      <code className="text-[11px] text-muted-foreground">{sg.code}</code>
                    </TableCell>
                    <TableCell className="px-2.5 py-2 text-center">
                      <Badge
                        variant="outline"
                        className={cn(
                          'px-2.5 py-0.5 text-xs font-extrabold tabular-nums',
                          sg.multiplier >= 1.5
                            ? 'border-amber-600 bg-warning-soft text-warning'
                            : 'border-emerald-700 bg-success-soft text-emerald-700',
                        )}
                      >
                        x{Number(sg.multiplier).toFixed(2)}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-2.5 py-2 text-xs whitespace-normal text-muted-foreground">
                      {sg.description || '—'}
                    </TableCell>
                    {!readOnly && (
                      <TableCell className="px-2.5 py-2 text-center">
                        <div className="inline-flex gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-xs"
                            onClick={() => onOpenEditSkillGrade(sg)}
                            title="Sửa bậc thợ"
                            aria-label={`Sửa bậc thợ ${sg.name}`}
                          >
                            <Edit2 className="size-3" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-xs"
                            onClick={() => onDeleteSkillGrade(sg.code, sg.name)}
                            title="Xóa bậc thợ"
                            aria-label={`Xóa bậc thợ ${sg.name}`}
                            className="border-red-200 bg-danger-soft text-destructive hover:bg-red-100 hover:text-destructive"
                          >
                            <Trash2 className="size-3" aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Panel 3: Phân Loại Công Nhân & Gán Bậc Thợ Cho Toàn Bộ Nhân Sự */}
      <Card className="gap-4 py-5 shadow-none">
        <CardContent className="px-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="m-0 flex items-center gap-2 text-[1.05rem] font-extrabold text-foreground">
                <Users className="size-[18px] text-success" aria-hidden="true" />
                Phân Loại Đối Tượng &amp; Gán Bậc Tay Nghề Cho Nhân Sự ({filteredWorkers.length}/
                {workers.length})
              </h4>
              <p className="mt-1 mb-0 text-xs text-muted-foreground">
                Công nhân hưởng Lương khoán SP = Đơn giá × Hệ số bậc × Tổng giờ. Khối văn phòng
                hưởng Lương hành chính P1/P2.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Badge
                variant="outline"
                className="rounded-lg border-emerald-200 bg-success-soft px-3 py-1.5 text-xs font-bold text-emerald-800"
              >
                <Factory className="size-3.5" aria-hidden="true" />
                Công nhân hưởng SP: {workerCount}
              </Badge>
              <Badge
                variant="outline"
                className="rounded-lg border-border bg-secondary px-3 py-1.5 text-xs font-bold text-muted-foreground"
              >
                <Building2 className="size-3.5" aria-hidden="true" />
                Khối văn phòng / Gián tiếp: {officeCount}
              </Badge>
            </div>
          </div>

          {/* Filters Toolbar */}
          <div className="mb-4 flex flex-wrap items-center gap-2.5 rounded-lg border border-border bg-muted p-3">
            <div className="relative min-w-[220px] flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="text"
                aria-label="Tìm nhân sự theo mã NV, họ tên, bộ phận"
                placeholder="Tìm theo Mã NV, Họ tên, Bộ phận..."
                value={workerSearch}
                onChange={(e) => onWorkerSearchChange(e.target.value)}
                className="bg-card pl-8 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              <Button
                type="button"
                size="sm"
                variant={workerFilter === 'ALL' ? 'default' : 'outline'}
                onClick={() => onWorkerFilterChange('ALL')}
                className="text-xs"
              >
                Tất cả ({workers.length})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={workerFilter === 'WORKER' ? 'default' : 'outline'}
                onClick={() => onWorkerFilterChange('WORKER')}
                className={cn(
                  'text-xs',
                  workerFilter === 'WORKER' && 'bg-emerald-600 text-white hover:bg-emerald-700',
                )}
              >
                <Factory className="size-3.5" aria-hidden="true" />
                Công nhân ({workerCount})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={workerFilter === 'OFFICE' ? 'default' : 'outline'}
                onClick={() => onWorkerFilterChange('OFFICE')}
                className="text-xs"
              >
                <Building2 className="size-3.5" aria-hidden="true" />
                Văn phòng ({officeCount})
              </Button>
            </div>

            <Select
              value={workerDeptFilter || ALL_FILTER_VALUE}
              onValueChange={(val) =>
                onWorkerDeptFilterChange(val === ALL_FILTER_VALUE ? '' : val)
              }
            >
              <SelectTrigger
                aria-label="Lọc theo phòng ban hoặc phân xưởng"
                className="w-full min-w-[180px] bg-card text-xs sm:w-auto"
              >
                <SelectValue placeholder="-- Tất cả phòng ban / phân xưởng --" />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value={ALL_FILTER_VALUE}>
                  -- Tất cả phòng ban / phân xưởng --
                </SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="overflow-hidden rounded-lg border border-border">
            <Table className="text-xs">
              <TableHeader>
                <TableRow className="border-b border-border bg-muted hover:bg-muted">
                  <TableHead className="w-[50px] px-2.5 py-2.5 text-center">STT</TableHead>
                  <TableHead className="w-[90px] px-2.5 py-2.5 text-left">Mã NV</TableHead>
                  <TableHead className="px-2.5 py-2.5 text-left">Họ và tên</TableHead>
                  <TableHead className="px-2.5 py-2.5 text-left">Bộ phận</TableHead>
                  <TableHead className="w-[160px] px-2.5 py-2.5 text-center">
                    Đối tượng lương
                  </TableHead>
                  <TableHead className="w-[170px] px-2.5 py-2.5 text-left">
                    Bậc tay nghề
                  </TableHead>
                  <TableHead className="w-[90px] px-2.5 py-2.5 text-center">Hệ số</TableHead>
                  <TableHead className="w-[150px] px-2.5 py-2.5 text-right">
                    Đơn giá khoán (VNĐ/h)
                  </TableHead>
                  {!readOnly && (
                    <TableHead className="w-[90px] px-2.5 py-2.5 text-center">Thao tác</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredWorkers.map((w, idx) => (
                  <TableRow
                    key={w.employeeCode}
                    className={cn(
                      'border-b border-border/60',
                      w.isWorker ? 'bg-emerald-50/70 hover:bg-emerald-50' : 'bg-card',
                    )}
                  >
                    <TableCell className="px-2.5 py-2.5 text-center text-muted-foreground tabular-nums">
                      {idx + 1}
                    </TableCell>
                    <TableCell className="px-2.5 py-2.5 font-bold text-foreground">
                      {w.employeeCode}
                    </TableCell>
                    <TableCell className="px-2.5 py-2.5">
                      <div className="font-bold text-foreground">{w.employeeName}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {w.positionName || '—'}
                      </div>
                    </TableCell>
                    <TableCell className="px-2.5 py-2.5 font-semibold text-muted-foreground">
                      {w.departmentName || 'Chưa phân bổ'}
                    </TableCell>
                    <TableCell className="px-2.5 py-2.5 text-center">
                      <button
                        type="button"
                        disabled={readOnly}
                        onClick={() => {
                          if (readOnly) return;
                          onWorkerFieldChange(w.employeeCode, 'isWorker', !w.isWorker);
                        }}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-colors',
                          readOnly ? 'cursor-default' : 'cursor-pointer',
                          w.isWorker
                            ? 'border-emerald-300 bg-emerald-100 text-emerald-700 hover:bg-emerald-200/70'
                            : 'border-border bg-secondary text-muted-foreground hover:bg-muted',
                        )}
                      >
                        {w.isWorker ? (
                          <>
                            <Factory className="size-3" aria-hidden="true" />
                            Công nhân (SP)
                          </>
                        ) : (
                          <>
                            <Building2 className="size-3" aria-hidden="true" />
                            Văn phòng (HC)
                          </>
                        )}
                      </button>
                    </TableCell>
                    <TableCell className="px-2.5 py-2.5">
                      {w.isWorker ? (
                        <NativeSelect
                          aria-label={`Bậc tay nghề của ${w.employeeName}`}
                          className="h-8 px-2 py-1 text-xs"
                          value={w.skillGradeCode || 'BAC_1'}
                          disabled={readOnly}
                          onChange={(e) =>
                            onWorkerFieldChange(w.employeeCode, 'skillGradeCode', e.target.value)
                          }
                        >
                          {skillGrades.map((sg) => (
                            <option key={sg.code} value={sg.code}>
                              {sg.name} (x{Number(sg.multiplier).toFixed(2)})
                            </option>
                          ))}
                        </NativeSelect>
                      ) : (
                        <span className="text-xs text-muted-foreground">— Không áp dụng —</span>
                      )}
                    </TableCell>
                    <TableCell className="px-2.5 py-2.5 text-center">
                      {w.isWorker ? (
                        <span className="text-xs font-extrabold text-emerald-700 tabular-nums">
                          x{Number(w.skillMultiplier || 1.0).toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="px-2.5 py-2.5 text-right">
                      {w.isWorker ? (
                        <div>
                          <Input
                            type="number"
                            aria-label={`Đơn giá khoán của ${w.employeeName}`}
                            className="inline-block h-7 w-[110px] bg-card px-1.5 py-0.5 text-right text-xs font-bold text-sky-700 tabular-nums"
                            disabled={readOnly}
                            value={w.customPieceworkHourlyRate ?? w.departmentBaseHourlyRate ?? ''}
                            onChange={(e) =>
                              onWorkerFieldChange(
                                w.employeeCode,
                                'customPieceworkHourlyRate',
                                Number(e.target.value),
                              )
                            }
                          />
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            Định mức BP: {formatVND(w.departmentBaseHourlyRate)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">0 đ</span>
                      )}
                    </TableCell>
                    {!readOnly && (
                      <TableCell className="px-2.5 py-2.5 text-center">
                        <Button
                          type="button"
                          size="xs"
                          onClick={() => onSaveWorkerAssignment(w)}
                          className="text-[11px]"
                        >
                          <Check className="size-3" aria-hidden="true" />
                          Lưu
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
