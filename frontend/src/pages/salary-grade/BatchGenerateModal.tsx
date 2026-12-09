import { X, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatMoney } from '../../utils/format';
import { ALL_FILTER_VALUE, type SalaryGrade } from './types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  batchPeriod: string;
  onBatchPeriodChange: (period: string) => void;
  batchDept: string;
  onBatchDeptChange: (dept: string) => void;
  batchDefaultGrade: string;
  onBatchDefaultGradeChange: (gradeCode: string) => void;
  departments: string[];
  grades: SalaryGrade[];
  loading: boolean;
  onGenerate: () => void;
}

export function BatchGenerateModal({
  open,
  onOpenChange,
  batchPeriod,
  onBatchPeriodChange,
  batchDept,
  onBatchDeptChange,
  batchDefaultGrade,
  onBatchDefaultGradeChange,
  departments,
  grades,
  loading,
  onGenerate,
}: Props) {
  const periodOptions = Array.from(new Set(['2025', '2026', '2024', batchPeriod].filter(Boolean)));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="w-[95vw] max-w-[520px] gap-0 overflow-hidden p-0 sm:max-w-[520px]"
      >
        <div className="flex items-center justify-between gap-3 bg-slate-900 px-5 py-4 text-white">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 text-[1.05rem] font-bold text-white">
              <Zap className="size-[18px] text-amber-400" aria-hidden="true" />
              Khởi Tạo Biểu Mẫu BM01_P2 Hàng Loạt
            </DialogTitle>
            <DialogDescription className="sr-only">
              Quét nhân viên chưa có biểu mẫu và khởi tạo hàng loạt hồ sơ đánh giá BM01_P2
            </DialogDescription>
          </DialogHeader>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onOpenChange(false)}
            aria-label="Đóng cửa sổ khởi tạo hàng loạt"
            className="text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="size-5" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex flex-col gap-3.5 p-5 text-sm">
          <div className="rounded-lg border border-border bg-muted p-3 leading-relaxed text-foreground">
            <strong className="flex items-center gap-1.5 text-sm">
              <Zap className="size-4 text-amber-500" aria-hidden="true" />
              Tự động hóa thiết lập hồ sơ:
            </strong>
            <p className="mt-1 mb-0 text-xs text-muted-foreground">
              Hệ thống sẽ quét toàn bộ nhân viên chưa có phiếu BM01_P2 trong kỳ, tự động áp dụng
              ngạch lương và bộ khung tiêu chuẩn tương ứng, đồng thời đưa vào trạng thái{' '}
              <span className="font-bold text-orange-600">&quot;Chưa kiểm tra&quot;</span> để
              quản lý thẩm định.
            </p>
          </div>

          <div className="grid gap-1.5">
            <Label className="text-xs font-semibold text-foreground">Kỳ đánh giá (*):</Label>
            <Select value={batchPeriod} onValueChange={onBatchPeriodChange}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {periodOptions.map((y) => (
                  <SelectItem key={y} value={y}>
                    Năm {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <Label className="text-xs font-semibold text-foreground">Phạm vi phòng ban:</Label>
            <Select
              value={batchDept || ALL_FILTER_VALUE}
              onValueChange={(val) => onBatchDeptChange(val === ALL_FILTER_VALUE ? '' : val)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value={ALL_FILTER_VALUE}>
                  Toàn bộ công ty (Tất cả nhân viên chưa lập)
                </SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <Label className="text-xs font-semibold text-foreground">
              Ngạch lương mặc định (khi nhân sự chưa gán ngạch):
            </Label>
            <Select
              value={batchDefaultGrade || undefined}
              onValueChange={onBatchDefaultGradeChange}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Chọn ngạch mặc định" />
              </SelectTrigger>
              <SelectContent position="popper">
                {grades
                  .filter((g) => Boolean(g.code))
                  .map((g) => (
                    <SelectItem key={g.code} value={g.code}>
                      {g.name} ({formatMoney(g.salaryP1)} đ) - [{g.code}]
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          <div className="mt-1.5 flex justify-end gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Hủy
            </Button>
            <Button type="button" onClick={onGenerate} disabled={loading}>
              {loading ? (
                'Đang xử lý...'
              ) : (
                <>
                  <Zap className="size-4" aria-hidden="true" />
                  Bắt Đầu Khởi Tạo Hàng Loạt
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
