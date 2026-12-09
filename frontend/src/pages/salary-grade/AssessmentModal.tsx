import React from 'react';
import {
  Brain,
  Briefcase,
  Building2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Download,
  Info,
  ShieldCheck,
  Sliders,
  Star,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatMoney, formatVND } from '../../utils/format';
import { AssessmentIndicatorGrid } from './AssessmentIndicatorGrid';
import {
  type AssessmentFormState,
  type AssessmentStatus,
  BLOCK_OPTIONS,
  type CompetencyGroupCode,
  type EmployeeSalary,
  type GroupedAssessmentItems,
  type LiveCalculation,
  NONE_SELECT_VALUE,
  type SalaryGrade,
} from './types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  salaries: EmployeeSalary[];
  grades: SalaryGrade[];
  assessmentForm: AssessmentFormState;
  setAssessmentForm: React.Dispatch<React.SetStateAction<AssessmentFormState>>;
  groupedItems: GroupedAssessmentItems[];
  expandedItems: Record<string, boolean>;
  collapsedGroups: Record<CompetencyGroupCode, boolean>;
  liveCalculation: LiveCalculation;
  onSwitchEmployee: (empCode: string) => void;
  onSwitchGrade: (gradeCode: string) => void;
  onSetAllToTarget: () => void;
  onExportBM01: () => void;
  onToggleGroupCollapse: (code: CompetencyGroupCode) => void;
  onToggleRowExpand: (code: string) => void;
  onQuickLevelChange: (originalIndex: number, targetLvl: number) => void;
  onDirectLevelInput: (originalIndex: number, val: string) => void;
  onToggleIndicator: (originalIndex: number, indicatorKey: string) => void;
  onItemNoteChange: (originalIndex: number, newNote: string) => void;
  onSaveAssessment: (status: AssessmentStatus) => void;
}

const GROUP_STYLES: Record<
  CompetencyGroupCode,
  { headerBg: string; titleColor: string; Icon: typeof Brain }
> = {
  KT: { headerBg: 'bg-blue-50', titleColor: 'text-blue-600', Icon: Brain },
  KN: { headerBg: 'bg-emerald-50', titleColor: 'text-emerald-600', Icon: Zap },
  TD: { headerBg: 'bg-amber-50', titleColor: 'text-amber-600', Icon: Star },
  QL: { headerBg: 'bg-violet-50', titleColor: 'text-violet-600', Icon: Crown },
};

export function AssessmentModal({
  open,
  onOpenChange,
  salaries,
  grades,
  assessmentForm,
  setAssessmentForm,
  groupedItems,
  expandedItems,
  collapsedGroups,
  liveCalculation,
  onSwitchEmployee,
  onSwitchGrade,
  onSetAllToTarget,
  onExportBM01,
  onToggleGroupCollapse,
  onToggleRowExpand,
  onQuickLevelChange,
  onDirectLevelInput,
  onToggleIndicator,
  onItemNoteChange,
  onSaveAssessment,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92vh] w-[96vw] max-w-[1100px] flex-col gap-0 overflow-hidden p-0 sm:max-w-[1100px]"
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between gap-3 bg-slate-900 px-6 py-4 text-white">
          <DialogHeader className="gap-1 text-left">
            <div className="flex items-center gap-2">
              <DialogTitle className="text-[1.15rem] font-extrabold text-white">
                BIỂU MẪU ĐÁNH GIÁ NĂNG LỰC NHÂN VIÊN
              </DialogTitle>
              <Badge className="rounded bg-primary px-2 py-0.5 font-mono text-xs font-bold text-primary-foreground">
                BM01_P2
              </Badge>
            </div>
            <DialogDescription className="text-xs text-slate-400">
              Mã hiệu: BM01_P2 · Lần ban hành: 02 · Ngày ban hành: 15/04/2025 · CTY CP Dược Khoa
            </DialogDescription>
          </DialogHeader>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={onSetAllToTarget}
              title="Đặt nhanh tất cả 33 tiêu chí đạt cấp độ chuẩn"
              className="border border-slate-700 bg-slate-800 text-xs text-yellow-300 hover:bg-slate-700 hover:text-yellow-200"
            >
              <Zap className="size-3.5" aria-hidden="true" />
              Đạt chuẩn tất cả
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={onExportBM01}
              className="border border-slate-700 bg-slate-800 text-xs text-slate-200 hover:bg-slate-700 hover:text-white"
            >
              <Download className="size-3.5" aria-hidden="true" />
              Xuất BM01
            </Button>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              aria-label="Đóng biểu mẫu"
              className="text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="size-5" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* THÔNG TIN NHÂN SỰ & THIẾT LẬP VỊ TRÍ TỪ NGẠCH LƯƠNG */}
        <div className="grid grid-cols-1 items-start gap-3.5 border-b border-border bg-muted px-6 py-3.5 md:grid-cols-[minmax(220px,1.4fr)_minmax(240px,1.6fr)_minmax(170px,1fr)_minmax(130px,0.8fr)]">
          <div className="grid gap-1">
            <Label className="flex items-center gap-1 text-xs font-bold text-muted-foreground">
              <Users className="size-3.5" aria-hidden="true" />
              Nhân viên đánh giá:
            </Label>
            <Select
              value={assessmentForm.employeeCode || undefined}
              onValueChange={onSwitchEmployee}
            >
              <SelectTrigger
                aria-label="Nhân viên đánh giá"
                className="w-full bg-card text-xs font-semibold"
              >
                <SelectValue placeholder="Chọn nhân viên" />
              </SelectTrigger>
              <SelectContent position="popper">
                {salaries
                  .filter((s) => Boolean(s.employeeCode))
                  .map((s) => (
                    <SelectItem key={s.employeeCode} value={s.employeeCode}>
                      {s.employeeCode} — {s.employeeName} ({s.departmentName || 'Chưa gán PB'})
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <div className="text-[11px] text-muted-foreground">
              Phòng ban:{' '}
              <strong className="text-foreground">
                {assessmentForm.departmentName || 'Chưa rõ'}
              </strong>
            </div>
          </div>

          <div className="grid gap-1">
            <Label className="flex items-center gap-1 text-xs font-bold text-blue-800">
              <Briefcase className="size-3.5" aria-hidden="true" />
              Vị trí công việc (Chọn từ Ngạch Lương P1){' '}
              <span className="text-destructive">*</span>:
            </Label>
            <Select
              value={assessmentForm.gradeCode || NONE_SELECT_VALUE}
              onValueChange={(val) => {
                if (val !== NONE_SELECT_VALUE) onSwitchGrade(val);
              }}
            >
              <SelectTrigger
                aria-label="Vị trí công việc theo ngạch lương P1"
                className="w-full border-blue-300 bg-blue-50 text-xs font-bold text-blue-900"
              >
                <SelectValue placeholder="-- Chọn ngạch lương / vị trí --" />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value={NONE_SELECT_VALUE}>-- Chọn ngạch lương / vị trí --</SelectItem>
                {grades
                  .filter((g) => Boolean(g.code))
                  .map((g) => (
                    <SelectItem key={g.code} value={g.code}>
                      {g.name} — P1: {formatMoney(g.salaryP1)} đ [{g.code}]
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">Mức P1 cơ bản áp dụng:</span>
              <span className="text-xs font-extrabold text-blue-600 tabular-nums">
                {formatVND(liveCalculation.salaryP1)}
              </span>
            </div>
          </div>

          <div className="grid gap-1">
            <Label className="flex items-center gap-1 text-xs font-bold text-muted-foreground">
              <Building2 className="size-3.5" aria-hidden="true" />
              Khối quản lý:
            </Label>
            <Select
              value={assessmentForm.blockName || 'SX'}
              onValueChange={(val) => setAssessmentForm((prev) => ({ ...prev, blockName: val }))}
            >
              <SelectTrigger aria-label="Khối quản lý" className="w-full bg-card text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {BLOCK_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="text-[11px] text-muted-foreground">
              Chức danh:{' '}
              <strong className="text-foreground">{assessmentForm.positionName}</strong>
            </div>
          </div>

          <div className="grid gap-1">
            <Label
              htmlFor="assessment-period-input"
              className="flex items-center gap-1 text-xs font-bold text-muted-foreground"
            >
              <Clock className="size-3.5" aria-hidden="true" />
              Kỳ đánh giá:
            </Label>
            <Input
              id="assessment-period-input"
              type="text"
              value={assessmentForm.period || '2025'}
              onChange={(e) =>
                setAssessmentForm((prev) => ({ ...prev, period: e.target.value }))
              }
              placeholder="2025 / Đợt 1..."
              className="bg-card text-xs font-semibold"
            />
            <div className="text-[11px] font-semibold text-success">
              ✓ BM01_P2 Lần 02 (15/4/2025)
            </div>
          </div>
        </div>

        {/* Bảng 33 tiêu chuẩn phân nhóm */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {groupedItems.map((group) => {
            const isCollapsed = collapsedGroups[group.code];
            const groupTarget = liveCalculation.groupScores[group.code]?.target || 0;
            const groupActual = liveCalculation.groupScores[group.code]?.actual || 0;
            const groupRate = groupTarget > 0 ? ((groupActual / groupTarget) * 100).toFixed(1) : 100;
            const groupStyle = GROUP_STYLES[group.code];
            const GroupIcon = groupStyle.Icon;

            return (
              <div
                key={group.code}
                className="mb-4 overflow-hidden rounded-lg border border-border"
              >
                <button
                  type="button"
                  onClick={() => onToggleGroupCollapse(group.code)}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between border-b border-border px-4 py-2.5 text-left select-none',
                    groupStyle.headerBg,
                  )}
                >
                  <strong className={cn('flex items-center gap-1.5 text-sm', groupStyle.titleColor)}>
                    <GroupIcon className="size-4 shrink-0" aria-hidden="true" />
                    {group.title} ({group.items.length} tiêu chí)
                  </strong>

                  <div className="flex items-center gap-4 text-xs">
                    <span className="font-semibold text-foreground">
                      Điểm: <strong className="text-primary">{groupActual}</strong> / {groupTarget} (
                      <span
                        className={cn(
                          'font-bold',
                          Number(groupRate) >= 100 ? 'text-success' : 'text-amber-600',
                        )}
                      >
                        {groupRate}%
                      </span>
                      )
                    </span>
                    {isCollapsed ? (
                      <ChevronDown className="size-4" aria-hidden="true" />
                    ) : (
                      <ChevronUp className="size-4" aria-hidden="true" />
                    )}
                  </div>
                </button>

                {!isCollapsed && (
                  <Table className="text-xs">
                    <TableHeader>
                      <TableRow className="bg-muted hover:bg-muted">
                        <TableHead className="w-[70px] px-2.5 py-2 text-muted-foreground">
                          Mã
                        </TableHead>
                        <TableHead className="px-3 py-2 text-muted-foreground">
                          Tên năng lực
                        </TableHead>
                        <TableHead className="w-[60px] px-1.5 py-2 text-center text-muted-foreground">
                          Trọng số
                        </TableHead>
                        <TableHead className="w-[56px] px-1.5 py-2 text-center text-muted-foreground">
                          Chuẩn
                        </TableHead>
                        <TableHead className="w-[270px] px-2.5 py-2 text-center text-muted-foreground">
                          Cấp độ thực tế (+0.2/ý)
                        </TableHead>
                        <TableHead className="w-[60px] px-1.5 py-2 text-center text-muted-foreground">
                          Điểm
                        </TableHead>
                        <TableHead className="px-3 py-2 text-muted-foreground">
                          Ghi chú / Ý kiến bộ phận / Minh chứng
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {group.items.map((it) => {
                        const isExpanded = !!expandedItems[it.competencyCode];
                        const actualScore = Math.round(it.weight * it.actualLevel * 100) / 100;

                        return (
                          <React.Fragment key={it.competencyCode}>
                            <TableRow className="border-b border-border/60">
                              <TableCell className="px-2.5 py-2 font-mono font-bold text-primary">
                                {it.competencyCode}
                              </TableCell>
                              <TableCell className="px-3 py-2 whitespace-normal">
                                <div className="flex items-center gap-1.5">
                                  <strong className="text-foreground">{it.competencyName}</strong>
                                  <button
                                    type="button"
                                    onClick={() => onToggleRowExpand(it.competencyCode)}
                                    title="Xem & Tích chọn 25 chỉ báo hành vi 1.1 - 5.5 (+0.2 đ/ý)"
                                    aria-label={`Xem chi tiết hành vi ${it.competencyCode}`}
                                    className="cursor-pointer rounded p-0.5 text-primary hover:bg-accent"
                                  >
                                    <Info className="size-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                                {it.competencyDefinition && (
                                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                                    {it.competencyDefinition}
                                  </div>
                                )}
                              </TableCell>
                              <TableCell className="px-1.5 py-2 text-center font-bold text-muted-foreground tabular-nums">
                                {it.weight}
                              </TableCell>
                              <TableCell className="px-1.5 py-2 text-center font-bold text-primary tabular-nums">
                                L{it.targetLevel}
                              </TableCell>
                              <TableCell className="px-2 py-2 text-center">
                                <div className="flex flex-col items-center gap-1">
                                  <div className="inline-flex items-center gap-1">
                                    <div className="inline-flex gap-0.5 rounded-md bg-secondary p-0.5">
                                      {[1, 2, 3, 4, 5].map((lvl) => {
                                        const isMatch =
                                          Math.floor(it.actualLevel) === lvl &&
                                          it.actualLevel >= lvl;
                                        return (
                                          <button
                                            key={lvl}
                                            type="button"
                                            onClick={() =>
                                              onQuickLevelChange(it.originalIndex, lvl)
                                            }
                                            title={`Đặt nhanh Cấp ${lvl} (Tự chọn đủ ${lvl * 5} chỉ báo)`}
                                            className={cn(
                                              'size-6 cursor-pointer rounded text-[11px] font-bold transition-colors',
                                              isMatch
                                                ? 'bg-primary text-primary-foreground'
                                                : 'bg-transparent text-muted-foreground hover:bg-card',
                                            )}
                                          >
                                            {lvl}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    <Input
                                      type="number"
                                      step="0.2"
                                      min="0"
                                      max="5"
                                      aria-label={`Cấp độ thực tế của ${it.competencyName}`}
                                      value={it.actualLevel}
                                      onChange={(e) =>
                                        onDirectLevelInput(it.originalIndex, e.target.value)
                                      }
                                      title="Nhập trực tiếp cấp độ lẻ (bước nhảy 0.2)"
                                      className="h-7 w-[54px] border-blue-300 bg-blue-50 px-1 py-0.5 text-center text-xs font-extrabold text-blue-800 tabular-nums"
                                    />
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => onToggleRowExpand(it.competencyCode)}
                                    className={cn(
                                      'inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold transition-colors',
                                      isExpanded
                                        ? 'border-indigo-400 bg-indigo-100 text-indigo-800'
                                        : 'border-border bg-muted text-muted-foreground hover:bg-secondary',
                                    )}
                                  >
                                    <Sliders className="size-3" aria-hidden="true" />
                                    {isExpanded
                                      ? 'Thu gọn 25 chỉ báo'
                                      : `Tích 25 ý con (${it.achievedBehaviors?.length || 0}/25 ý · L${it.actualLevel})`}
                                  </button>
                                </div>
                              </TableCell>
                              <TableCell className="px-1.5 py-2 text-center text-sm font-extrabold text-foreground tabular-nums">
                                {actualScore.toFixed(1)}
                              </TableCell>
                              <TableCell className="px-3 py-2">
                                <Input
                                  type="text"
                                  aria-label={`Ghi chú cho ${it.competencyName}`}
                                  placeholder="Ghi chú minh chứng..."
                                  value={it.notes || ''}
                                  onChange={(e) =>
                                    onItemNoteChange(it.originalIndex, e.target.value)
                                  }
                                  className="h-7 bg-card px-2 py-1 text-xs"
                                />
                              </TableCell>
                            </TableRow>

                            {isExpanded && (
                              <AssessmentIndicatorGrid
                                item={it}
                                actualScore={actualScore}
                                onToggleIndicator={onToggleIndicator}
                              />
                            )}
                          </React.Fragment>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </div>
            );
          })}
        </div>

        {/* BẢNG TỔNG KẾT STICKY TẠI ĐÁY */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 bg-slate-900 px-6 py-3.5 text-white">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <span className="block text-[11px] text-slate-400 uppercase">Điểm Chuẩn</span>
              <strong className="text-xl text-slate-200 tabular-nums">
                {liveCalculation.targetTotal} điểm
              </strong>
            </div>

            <div>
              <span className="block text-[11px] text-slate-400 uppercase">Điểm Thực Tế</span>
              <strong className="text-xl text-yellow-300 tabular-nums">
                {liveCalculation.actualTotal} điểm
              </strong>
            </div>

            <div>
              <span className="block text-[11px] text-slate-400 uppercase">
                Tỷ lệ Năng lực (P2)
              </span>
              <strong className="text-2xl text-emerald-400 tabular-nums">
                {liveCalculation.ratePercent}%
              </strong>
            </div>

            <div>
              <span className="block text-[11px] text-slate-400 uppercase">
                Lương đóng BHXH (P2)
              </span>
              <strong className="text-xl text-indigo-400 tabular-nums">
                {formatVND(liveCalculation.luongP2)}
              </strong>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onSaveAssessment('DRAFT')}
              className="border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white"
            >
              Lưu nháp
            </Button>
            <Button
              type="button"
              onClick={() => onSaveAssessment('HR_APPROVED')}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <ShieldCheck className="size-4" aria-hidden="true" />
              Duyệt &amp; Áp dụng Lương BHXH
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
