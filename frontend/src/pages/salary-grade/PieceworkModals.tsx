import type React from 'react';
import { Award, Factory } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
import { Textarea } from '@/components/ui/textarea';
import { formatVND } from '../../utils/format';
import type { DeptRateFormState, SkillGradeFormState } from './types';

interface DeptRateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: DeptRateFormState;
  setForm: React.Dispatch<React.SetStateAction<DeptRateFormState>>;
  isManagerRole: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export function DeptRateModal({
  open,
  onOpenChange,
  form,
  setForm,
  isManagerRole,
  onSubmit,
}: DeptRateModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[1.05rem] font-extrabold">
            <Factory className="size-5 text-primary" aria-hidden="true" />
            Thiết Lập Định Mức Khoán Bộ Phận
          </DialogTitle>
          <DialogDescription className="sr-only">
            Cấu hình đơn giá lương khoán giờ và hệ số hỗ trợ theo phòng ban hoặc phân xưởng
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
          <div className="grid gap-1.5">
            <Label htmlFor="dept-rate-name" className="text-xs font-bold">
              Tên phòng ban / Phân xưởng:
            </Label>
            <Input
              id="dept-rate-name"
              type="text"
              placeholder="VD: PX1,3 hoặc PX5 hoặc CĐ..."
              value={form.departmentName}
              disabled={isManagerRole}
              onChange={(e) => setForm({ ...form, departmentName: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="dept-rate-hourly" className="text-xs font-bold">
                Mức lương khoán mặc định (VNĐ/giờ):
              </Label>
              <Input
                id="dept-rate-hourly"
                type="number"
                value={form.baseHourlyRate}
                onChange={(e) => setForm({ ...form, baseHourlyRate: Number(e.target.value) })}
                required
              />
              <span className="text-xs text-muted-foreground tabular-nums">
                Hiển thị: {formatVND(form.baseHourlyRate)} / giờ
              </span>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="dept-rate-support" className="text-xs font-bold">
                Mốc hệ số hỗ trợ (khi nơi khác sang):
              </Label>
              <Input
                id="dept-rate-support"
                type="number"
                step="0.05"
                min="0.5"
                max="3"
                value={form.supportSkillMultiplier ?? 1.0}
                onChange={(e) =>
                  setForm({ ...form, supportSkillMultiplier: Number(e.target.value) })
                }
                required
              />
              <span className="text-xs text-orange-700 tabular-nums">
                Nhân sự sang hỗ trợ bộ phận này ×{' '}
                {Number(form.supportSkillMultiplier || 1).toFixed(2)}
              </span>
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="dept-rate-desc" className="text-xs font-bold">
              Mô tả / Ghi chú:
            </Label>
            <Textarea
              id="dept-rate-desc"
              rows={3}
              placeholder="Ghi chú về dòng sản phẩm hoặc định mức khoán..."
              value={form.description || ''}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <DialogFooter className="pt-1">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button type="submit">Lưu Định Mức</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface SkillGradeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: SkillGradeFormState;
  setForm: React.Dispatch<React.SetStateAction<SkillGradeFormState>>;
  onSubmit: (e: React.FormEvent) => void;
}

export function SkillGradeModal({
  open,
  onOpenChange,
  form,
  setForm,
  onSubmit,
}: SkillGradeModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[1.05rem] font-extrabold">
            <Award className="size-5 text-amber-600" aria-hidden="true" />
            Thiết Lập Bậc Tay Nghề &amp; Hệ Số
          </DialogTitle>
          <DialogDescription className="sr-only">
            Thiết lập mã bậc, tên bậc thợ và hệ số nhân lương khoán theo tay nghề
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
          <div className="grid gap-1.5">
            <Label htmlFor="skill-grade-code" className="text-xs font-bold">
              Mã bậc (Duy nhất):
            </Label>
            <Input
              id="skill-grade-code"
              type="text"
              placeholder="VD: BAC_1, BAC_2..."
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              required
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="skill-grade-name" className="text-xs font-bold">
              Tên bậc thợ:
            </Label>
            <Input
              id="skill-grade-name"
              type="text"
              placeholder="VD: Bậc 1/7, Thợ chính..."
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="skill-grade-mult" className="text-xs font-bold">
              Hệ số nhân (Nhân với lương khoán bộ phận):
            </Label>
            <Input
              id="skill-grade-mult"
              type="number"
              step="0.05"
              value={form.multiplier}
              onChange={(e) => setForm({ ...form, multiplier: Number(e.target.value) })}
              required
            />
            <span className="text-xs text-muted-foreground">
              VD: 1.0 = 100%, 1.2 = 120%, 1.5 = 150%
            </span>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="skill-grade-desc" className="text-xs font-bold">
              Mô tả / Tiêu chuẩn tay nghề:
            </Label>
            <Textarea
              id="skill-grade-desc"
              rows={3}
              placeholder="Mô tả tiêu chuẩn bậc thợ..."
              value={form.description || ''}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <DialogFooter className="pt-1">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button type="submit">Lưu Bậc Thợ</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
