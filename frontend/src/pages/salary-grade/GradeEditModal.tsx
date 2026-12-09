import type React from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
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
import { Textarea } from '@/components/ui/textarea';
import { formatMoney, formatVND } from '../../utils/format';
import { type GradeFormState, PRESET_SALARY_AMOUNTS, type SalaryGrade } from './types';

interface Props {
  editingGrade: Partial<SalaryGrade> | null;
  onClose: () => void;
  form: GradeFormState;
  setForm: React.Dispatch<React.SetStateAction<GradeFormState>>;
  loading: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export function GradeEditModal({
  editingGrade,
  onClose,
  form,
  setForm,
  loading,
  onSubmit,
}: Props) {
  return (
    <Dialog
      open={Boolean(editingGrade)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="w-[95vw] max-w-[560px] gap-0 overflow-hidden p-0 sm:max-w-[560px]"
      >
        <div className="flex items-center justify-between gap-3 bg-slate-900 px-5 py-4 text-white">
          <DialogHeader className="text-left">
            <DialogTitle className="text-[1.05rem] font-bold text-white">
              {editingGrade?.code
                ? `Sửa Ngạch Lương ${editingGrade.code}`
                : 'Thêm Ngạch Lương Vị Trí (P1)'}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Thiết lập mã ngạch, mức lương chuẩn P1, mô tả công việc và tiêu chuẩn năng lực
            </DialogDescription>
          </DialogHeader>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Đóng cửa sổ ngạch lương"
            className="text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="size-5" aria-hidden="true" />
          </Button>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-3.5 p-5 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-1">
              <Label htmlFor="grade-code" className="text-xs font-semibold text-foreground">
                Mã ngạch (*):
              </Label>
              <Input
                id="grade-code"
                type="text"
                disabled={Boolean(editingGrade?.code)}
                placeholder="VD: KIEM_NGHIEM_QC"
                value={form.code}
                onChange={(e) =>
                  setForm({
                    ...form,
                    code: e.target.value.toUpperCase().replace(/\s+/g, '_'),
                  })
                }
              />
              <span className="text-[11px] text-muted-foreground">
                Viết hoa không dấu, ngăn cách bằng dấu _
              </span>
            </div>

            <div className="grid gap-1">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="grade-p1" className="text-xs font-semibold text-foreground">
                  Mức lương chuẩn P1 (*):
                </Label>
                <span className="text-xs font-bold text-primary tabular-nums">
                  {formatVND(form.salaryP1 || 0)}
                </span>
              </div>
              <Input
                id="grade-p1"
                type="number"
                step="500000"
                value={form.salaryP1}
                onChange={(e) => setForm({ ...form, salaryP1: Number(e.target.value) })}
                className="font-bold text-primary tabular-nums"
              />
              <div className="mt-0.5 flex flex-wrap gap-1">
                {PRESET_SALARY_AMOUNTS.map((amt) => {
                  const selected = form.salaryP1 === amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setForm({ ...form, salaryP1: amt })}
                      className={cn(
                        'cursor-pointer rounded border px-1.5 py-0.5 text-[11px] transition-colors',
                        selected
                          ? 'border-primary bg-accent font-semibold text-accent-foreground'
                          : 'border-border bg-card text-muted-foreground hover:bg-muted',
                      )}
                    >
                      {formatMoney(amt)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid gap-1">
            <Label htmlFor="grade-name" className="text-xs font-semibold text-foreground">
              Tên chức danh / Ngạch (*):
            </Label>
            <Input
              id="grade-name"
              type="text"
              placeholder="VD: Kiểm nghiệm viên Chất lượng (QC)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="grid gap-1">
            <Label htmlFor="grade-jd" className="text-xs font-semibold text-foreground">
              Mô tả công việc (JD):
            </Label>
            <Textarea
              id="grade-jd"
              rows={2}
              placeholder="Mô tả chức năng nhiệm vụ vị trí này..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="grid gap-1">
            <Label htmlFor="grade-std" className="text-xs font-semibold text-foreground">
              Tiêu chuẩn năng lực đòi hỏi:
            </Label>
            <Textarea
              id="grade-std"
              rows={2}
              placeholder="Các kỹ năng và tiêu chuẩn cần có..."
              value={form.competencyStandards}
              onChange={(e) => setForm({ ...form, competencyStandards: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-border/70 pt-2.5">
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={loading}>
              <CheckCircle2 className="size-4" aria-hidden="true" />
              Lưu Ngạch Lương
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
