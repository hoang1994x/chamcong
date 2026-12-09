import type React from 'react';
import { BookOpen, CheckCircle2, X, Zap } from 'lucide-react';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  COMPETENCY_LEVEL_TITLES,
  type Competency,
  type CompetencyFormState,
} from './types';

interface Props {
  editingCompetency: Partial<Competency> | null;
  onClose: () => void;
  form: CompetencyFormState;
  setForm: React.Dispatch<React.SetStateAction<CompetencyFormState>>;
  activeLevelTab: number;
  onActiveLevelTabChange: (level: number) => void;
  loading: boolean;
  onBehaviorChange: (levelNum: number, behaviorIdx: number, text: string) => void;
  onPreFillTemplate: (levelNum: number) => void;
  onSave: () => void;
}

export function CompetencyEditModal({
  editingCompetency,
  onClose,
  form,
  setForm,
  activeLevelTab,
  onActiveLevelTabChange,
  loading,
  onBehaviorChange,
  onPreFillTemplate,
  onSave,
}: Props) {
  const currentLvlObj = (form.levels || []).find((l) => l.level === activeLevelTab) || {
    level: activeLevelTab,
    title: '',
    concept: '',
    behaviors: ['', '', '', '', ''],
  };

  return (
    <Dialog
      open={Boolean(editingCompetency)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[90vh] w-[95vw] max-w-[860px] flex-col gap-0 overflow-hidden p-0 sm:max-w-[860px]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 bg-slate-900 px-6 py-4 text-white">
          <DialogHeader className="gap-0.5 text-left">
            <div className="flex items-center gap-2">
              <BookOpen className="size-5 shrink-0 text-indigo-400" aria-hidden="true" />
              <div>
                <DialogTitle className="text-[1.05rem] font-bold text-white">
                  {editingCompetency?.code
                    ? `Chỉnh Sửa Tiêu Chuẩn Năng Lực [${editingCompetency.code}]`
                    : 'Thêm Tiêu Chuẩn Năng Lực Mới Vào Từ Điển ASK'}
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-400">
                  Chuẩn hóa theo 5 cấp độ hành vi cụ thể (1.1 → 5.5) · Quy đổi 0.2 điểm / hành vi
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Đóng cửa sổ"
            className="text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="size-5" aria-hidden="true" />
          </Button>
        </div>

        {/* Modal Body */}
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5 text-xs">
          {/* PHẦN 1: THÔNG TIN CHUNG */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(140px,1fr)_minmax(160px,1.2fr)_minmax(280px,2fr)]">
            <div className="grid gap-1">
              <Label htmlFor="comp-code" className="text-xs font-bold text-foreground">
                Mã năng lực (*):
              </Label>
              <Input
                id="comp-code"
                type="text"
                disabled={Boolean(editingCompetency?.code)}
                placeholder="VD: KT.67, KN.120"
                value={form.code}
                onChange={(e) =>
                  setForm({ ...form, code: e.target.value.toUpperCase().trim() })
                }
                className="font-mono font-bold text-primary"
              />
            </div>

            <div className="grid gap-1">
              <Label className="text-xs font-bold text-foreground">Nhóm ASK (*):</Label>
              <Select
                value={form.groupCode}
                onValueChange={(val) => setForm({ ...form, groupCode: val })}
              >
                <SelectTrigger className="w-full font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value="KT">Kiến thức (KT)</SelectItem>
                  <SelectItem value="KN">Kỹ năng (KN)</SelectItem>
                  <SelectItem value="TD">Thái độ (TĐ)</SelectItem>
                  <SelectItem value="QL">Quản lý (QL)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1">
              <Label htmlFor="comp-name" className="text-xs font-bold text-foreground">
                Tên tiêu chuẩn năng lực (*):
              </Label>
              <Input
                id="comp-name"
                type="text"
                placeholder="VD: Kiến thức về kiểm nghiệm vi sinh và quy chuẩn GLP..."
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="font-semibold"
              />
            </div>
          </div>

          <div className="grid gap-1">
            <Label htmlFor="comp-def" className="text-xs font-bold text-foreground">
              Khái niệm &amp; Định nghĩa chung:
            </Label>
            <Textarea
              id="comp-def"
              rows={2}
              placeholder="Mô tả phạm vi áp dụng, ý nghĩa và mục tiêu của năng lực này trong tổ chức..."
              value={form.definition}
              onChange={(e) => setForm({ ...form, definition: e.target.value })}
            />
          </div>

          {/* PHẦN 2: THIẾT LẬP 5 CẤP ĐỘ VÀ TỪNG CHỈ BÁO HÀNH VI ĐỘC LẬP (1.1 -> 5.5) */}
          <div className="mt-1 overflow-hidden rounded-lg border border-border">
            <Tabs
              value={String(activeLevelTab)}
              onValueChange={(val) => onActiveLevelTabChange(Number(val))}
              className="gap-0"
            >
              <TabsList
                variant="line"
                className="h-auto w-full justify-start overflow-x-auto rounded-none border-b border-border bg-muted p-0"
              >
                {[1, 2, 3, 4, 5].map((lvl) => {
                  const isActive = activeLevelTab === lvl;
                  return (
                    <TabsTrigger
                      key={lvl}
                      value={String(lvl)}
                      className={cn(
                        'flex-1 rounded-none border-b-[3px] border-transparent px-3 py-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground after:hidden data-[state=active]:border-primary data-[state=active]:bg-card data-[state=active]:font-bold data-[state=active]:text-primary',
                      )}
                    >
                      <span
                        className={cn(
                          'flex size-[18px] items-center justify-center rounded-full text-[11px] font-extrabold text-white',
                          isActive ? 'bg-primary' : 'bg-slate-300',
                        )}
                      >
                        {lvl}
                      </span>
                      Cấp {lvl}: {COMPETENCY_LEVEL_TITLES[lvl - 1]}
                    </TabsTrigger>
                  );
                })}
              </TabsList>

              <div className="flex flex-col gap-3 bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-blue-800">
                    Khái niệm Cấp độ {activeLevelTab} ({currentLvlObj.title}):
                  </span>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => onPreFillTemplate(activeLevelTab)}
                    className="border-indigo-200 text-xs text-accent-foreground hover:bg-accent"
                  >
                    <Zap className="size-3.5" aria-hidden="true" />
                    Nạp mẫu 5 chỉ báo Cấp {activeLevelTab}
                  </Button>
                </div>

                <Input
                  type="text"
                  aria-label={`Khái niệm cấp độ ${activeLevelTab}`}
                  placeholder={`Tóm tắt khái quát mức độ thành thạo ở Cấp độ ${activeLevelTab}...`}
                  value={currentLvlObj.concept || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      levels: prev.levels.map((l) =>
                        l.level === activeLevelTab ? { ...l, concept: val } : l,
                      ),
                    }));
                  }}
                  className="text-xs"
                />

                <div className="mt-1">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground">
                      5 Yêu cầu hành vi cụ thể (Mỗi chỉ báo được đánh giá = +0.2 điểm):
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      Mã hành vi: {activeLevelTab}.1 → {activeLevelTab}.5
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    {[0, 1, 2, 3, 4].map((bIdx) => {
                      const indicatorKey = `${activeLevelTab}.${bIdx + 1}`;
                      const behaviorText =
                        (currentLvlObj.behaviors && currentLvlObj.behaviors[bIdx]) || '';
                      return (
                        <div
                          key={bIdx}
                          className="flex items-center gap-2 rounded-md border border-border bg-muted px-2.5 py-1.5"
                        >
                          <Badge
                            variant="secondary"
                            className="min-w-[42px] shrink-0 justify-center rounded bg-indigo-100 px-2 py-0.5 font-mono text-xs font-extrabold text-indigo-800"
                          >
                            {indicatorKey}
                          </Badge>

                          <Input
                            type="text"
                            aria-label={`Mô tả hành vi ${indicatorKey}`}
                            placeholder={`Mô tả yêu cầu hành vi cụ thể ${indicatorKey}...`}
                            value={behaviorText}
                            onChange={(e) =>
                              onBehaviorChange(activeLevelTab, bIdx, e.target.value)
                            }
                            className="h-8 flex-1 bg-card text-xs"
                          />

                          <Badge
                            variant="secondary"
                            className="shrink-0 rounded bg-success-soft px-1.5 py-0.5 text-[11px] font-bold text-success"
                          >
                            +0.2 đ
                          </Badge>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </Tabs>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3">
            <span className="text-xs text-muted-foreground">
              Hệ thống tự động lưu 5 cấp độ và 25 chỉ báo hành vi tương ứng vào Từ điển ASK
            </span>

            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                Hủy
              </Button>
              <Button type="button" onClick={onSave} disabled={loading}>
                <CheckCircle2 className="size-4" aria-hidden="true" />
                Lưu Vào Từ Điển ASK
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
