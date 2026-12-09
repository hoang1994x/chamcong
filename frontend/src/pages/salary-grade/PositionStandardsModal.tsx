import type React from 'react';
import { Briefcase, Check, CheckCircle2, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { formatMoney } from '../../utils/format';
import {
  type Competency,
  NONE_SELECT_VALUE,
  type PositionModalFormState,
  type PositionStandardSelection,
  type SalaryGrade,
} from './types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: PositionModalFormState;
  setForm: React.Dispatch<React.SetStateAction<PositionModalFormState>>;
  grades: SalaryGrade[];
  dictionary: Competency[];
  standardsMap: Record<string, PositionStandardSelection>;
  groupFilter: string;
  onGroupFilterChange: (group: string) => void;
  search: string;
  onSearchChange: (q: string) => void;
  stats: { selectedCount: number; totalTargetScore: number };
  saving: boolean;
  onSelectAll: (selectAll: boolean) => void;
  onToggleCompetency: (code: string) => void;
  onUpdateItem: (code: string, field: 'weight' | 'targetLevel', val: number) => void;
  onSave: () => void;
}

const MODAL_GROUP_TABS = [
  { key: 'ALL', label: 'Tất cả tiêu chuẩn' },
  { key: 'KT', label: 'Kiến thức (KT)' },
  { key: 'KN', label: 'Kỹ năng (KN)' },
  { key: 'TD', label: 'Thái độ (TĐ)' },
  { key: 'QL', label: 'Quản lý (QL)' },
] as const;

function getGroupBadgeClass(groupCode: string): string {
  if (groupCode === 'KN') return 'bg-emerald-50 text-emerald-600';
  if (groupCode === 'TD') return 'bg-amber-50 text-amber-600';
  if (groupCode === 'QL') return 'bg-violet-50 text-violet-600';
  return 'bg-blue-50 text-blue-600';
}

export function PositionStandardsModal({
  open,
  onOpenChange,
  form,
  setForm,
  grades,
  dictionary,
  standardsMap,
  groupFilter,
  onGroupFilterChange,
  search,
  onSearchChange,
  stats,
  saving,
  onSelectAll,
  onToggleCompetency,
  onUpdateItem,
  onSave,
}: Props) {
  const matchedGradeValue = grades.some((g) => g.code === form.positionCode)
    ? form.positionCode
    : NONE_SELECT_VALUE;

  const filteredList = dictionary.filter((c) => {
    const matchG = groupFilter === 'ALL' || c.groupCode === groupFilter;
    const q = search.toLowerCase().trim();
    const matchQ =
      !q ||
      c.code.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      (c.definition && c.definition.toLowerCase().includes(q));
    return matchG && matchQ;
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[94vh] w-[96vw] max-w-[1050px] flex-col gap-0 overflow-hidden p-0 sm:max-w-[1050px]"
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between gap-3 bg-slate-900 px-6 py-4 text-white">
          <DialogHeader className="gap-1 text-left">
            <div className="flex items-center gap-2.5">
              <Briefcase className="size-5 shrink-0 text-indigo-400" aria-hidden="true" />
              <DialogTitle className="text-[1.15rem] font-extrabold text-white">
                {form.positionCode
                  ? `Khung Tiêu Chuẩn: ${form.positionName}`
                  : 'Thiết Lập Khung Tiêu Chuẩn Năng Lực Cho Vị Trí Mới'}
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-slate-400">
              Chọn các tiêu chí từ Từ điển ASK ({dictionary.length} tiêu chuẩn gốc), thiết lập Trọng
              số (W) và Cấp độ chuẩn (L1-L5) tương ứng cho vị trí này.
            </DialogDescription>
          </DialogHeader>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onOpenChange(false)}
            aria-label="Đóng khung tiêu chuẩn"
            className="text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="size-5" aria-hidden="true" />
          </Button>
        </div>

        {/* Thông tin Vị Trí & Thanh KPI */}
        <div className="flex flex-col gap-3 border-b border-border bg-muted px-6 py-4">
          <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-[1.2fr_1.2fr_1fr]">
            <div className="grid gap-1">
              <Label className="text-xs font-bold text-foreground">
                Chọn nhanh từ Ngạch Lương (P1):
              </Label>
              <Select
                value={matchedGradeValue}
                onValueChange={(code) => {
                  if (code === NONE_SELECT_VALUE) return;
                  const g = grades.find((gr) => gr.code === code);
                  if (g) {
                    setForm({
                      positionCode: g.code,
                      positionName: g.name,
                    });
                  }
                }}
              >
                <SelectTrigger className="w-full bg-card text-xs">
                  <SelectValue placeholder="-- Hoặc nhập tên & mã tự do bên cạnh --" />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value={NONE_SELECT_VALUE}>
                    -- Hoặc nhập tên &amp; mã tự do bên cạnh --
                  </SelectItem>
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

            <div className="grid gap-1">
              <Label htmlFor="pos-modal-name" className="text-xs font-bold text-foreground">
                Tên vị trí công việc / Chức danh (*):
              </Label>
              <Input
                id="pos-modal-name"
                type="text"
                placeholder="VD: Kiểm nghiệm viên Chất lượng (QC)"
                value={form.positionName}
                onChange={(e) => setForm({ ...form, positionName: e.target.value })}
                className="bg-card text-xs"
              />
            </div>

            <div className="grid gap-1">
              <Label htmlFor="pos-modal-code" className="text-xs font-bold text-foreground">
                Mã vị trí (*):
              </Label>
              <Input
                id="pos-modal-code"
                type="text"
                placeholder="VD: KIEM_NGHIEM_QC"
                value={form.positionCode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    positionCode: e.target.value.toUpperCase().replace(/\s+/g, '_'),
                  })
                }
                className="bg-card font-mono text-xs font-bold"
              />
            </div>
          </div>

          {/* Dải KPI tổng điểm & nút chọn nhanh */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-5">
              <div>
                <span className="block text-[11px] text-muted-foreground">Tiêu chí đã chọn:</span>
                <strong className="text-[1.1rem] text-foreground tabular-nums">
                  {stats.selectedCount} / {dictionary.length} tiêu chí
                </strong>
              </div>

              <div className="border-l border-border pl-5">
                <span className="block text-[11px] text-muted-foreground">
                  Tổng điểm chuẩn (Σ W × L):
                </span>
                <strong className="text-xl font-extrabold text-primary tabular-nums">
                  {stats.totalTargetScore} điểm
                </strong>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => onSelectAll(true)}
                className="text-xs"
              >
                <Check className="size-3.5" aria-hidden="true" />
                Chọn tất cả ({dictionary.length})
              </Button>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => onSelectAll(false)}
                className="text-xs"
              >
                <X className="size-3.5" aria-hidden="true" />
                Bỏ chọn tất cả
              </Button>
            </div>
          </div>
        </div>

        {/* Bộ lọc nhóm và danh sách tiêu chí */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted px-6 py-3">
          <div className="flex flex-wrap gap-1.5">
            {MODAL_GROUP_TABS.map((tab) => {
              const active = groupFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => onGroupFilterChange(tab.key)}
                  className={cn(
                    'cursor-pointer rounded-md border px-2.5 py-1 text-xs transition-colors',
                    active
                      ? 'border-primary bg-accent font-bold text-accent-foreground'
                      : 'border-border bg-card font-medium text-muted-foreground hover:bg-secondary',
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-[240px]">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="text"
              aria-label="Tìm mã hoặc tên năng lực"
              placeholder="Tìm mã hoặc tên năng lực..."
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="h-8 bg-card pl-7 text-xs"
            />
          </div>
        </div>

        {/* Danh sách các năng lực với checkbox, trọng số, cấp độ */}
        <div className="flex flex-1 flex-col gap-2 overflow-y-auto px-6 py-4">
          {filteredList.map((c) => {
            const itemState = standardsMap[c.code] || {
              selected: false,
              weight: 1,
              targetLevel: 3,
            };
            const isSelected = !!itemState.selected;
            const itemScore =
              (Number(itemState.weight) || 1) * (Number(itemState.targetLevel) || 3);

            return (
              <div
                key={c.code}
                className={cn(
                  'flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 transition-all',
                  isSelected
                    ? 'border-indigo-400 bg-card shadow-xs'
                    : 'border-border bg-muted',
                )}
              >
                {/* Checkbox & Thông tin năng lực */}
                <div className="flex min-w-[240px] flex-1 items-start gap-2.5">
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => onToggleCompetency(c.code)}
                    aria-label={`Chọn năng lực ${c.code}`}
                    className="mt-0.5 size-[18px]"
                  />

                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="secondary"
                        className={cn(
                          'rounded px-1.5 py-0 font-mono text-[11px] font-extrabold',
                          getGroupBadgeClass(c.groupCode),
                        )}
                      >
                        {c.code}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => onToggleCompetency(c.code)}
                        className={cn(
                          'cursor-pointer text-left text-[0.86rem] font-bold',
                          isSelected ? 'text-foreground' : 'text-muted-foreground',
                        )}
                      >
                        {c.name}
                      </button>
                    </div>
                    {c.definition && (
                      <p className="mt-0.5 mb-0 text-xs leading-snug text-muted-foreground">
                        {c.definition}
                      </p>
                    )}
                  </div>
                </div>

                {/* Trọng số & Cấp độ chuẩn nếu được chọn */}
                {isSelected ? (
                  <div className="flex shrink-0 flex-wrap items-center gap-3.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-muted-foreground">
                        Trọng số (W):
                      </span>
                      <div className="flex items-center overflow-hidden rounded-md border border-border">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateItem(
                              c.code,
                              'weight',
                              Math.max(1, (Number(itemState.weight) || 1) - 1),
                            )
                          }
                          aria-label={`Giảm trọng số ${c.code}`}
                          className="cursor-pointer bg-secondary px-2 py-0.5 font-bold hover:bg-muted"
                        >
                          -
                        </button>
                        <span className="w-7 text-center text-xs font-bold tabular-nums">
                          {itemState.weight || 1}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateItem(c.code, 'weight', (Number(itemState.weight) || 1) + 1)
                          }
                          aria-label={`Tăng trọng số ${c.code}`}
                          className="cursor-pointer bg-secondary px-2 py-0.5 font-bold hover:bg-muted"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-muted-foreground">
                        Cấp độ chuẩn (L):
                      </span>
                      <div className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => onUpdateItem(c.code, 'targetLevel', lvl)}
                            title={`Cấp độ ${lvl}`}
                            className={cn(
                              'h-[26px] w-7 cursor-pointer rounded border text-xs font-bold transition-colors',
                              Number(itemState.targetLevel) === lvl
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-border bg-card text-muted-foreground hover:bg-muted',
                            )}
                          >
                            L{lvl}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="min-w-[55px] text-right">
                      <span className="text-sm font-extrabold text-primary tabular-nums">
                        = {itemScore} đ
                      </span>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => onToggleCompetency(c.code)}
                      title="Bỏ tiêu chí này khỏi khung"
                      aria-label={`Bỏ tiêu chí ${c.code}`}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => onToggleCompetency(c.code)}
                    className="border-dashed text-xs text-muted-foreground"
                  >
                    + Chọn tiêu chí
                  </Button>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer Modal */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-card px-6 py-3.5">
          <div className="text-xs text-muted-foreground">
            Đang chọn:{' '}
            <strong className="text-foreground">{stats.selectedCount}</strong> tiêu chuẩn · Tổng
            điểm chuẩn:{' '}
            <strong className="text-primary">{stats.totalTargetScore} điểm</strong>
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Hủy
            </Button>
            <Button type="button" onClick={onSave} disabled={saving}>
              <CheckCircle2 className="size-4" aria-hidden="true" />
              {saving ? 'Đang lưu...' : 'Lưu Khung Tiêu Chuẩn Vị Trí'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
