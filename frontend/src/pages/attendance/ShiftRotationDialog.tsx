import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Plus, Repeat, RotateCw, Trash2 } from 'lucide-react';
import { apiPost, todayStr } from '../../api';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export interface RotationShiftOption {
  id: number | string;
  code?: string;
  name?: string;
  startTime?: string;
  endTime?: string;
}

export interface RotationEmployeeOption {
  code: string;
  name: string;
  dept?: string;
}

interface CycleStep {
  id: string;
  kind: 'FIXED' | 'OFF';
  shiftId: string; // only when kind === 'FIXED'
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  month: string;
  daysCount: number;
  selectedEmployees: RotationEmployeeOption[];
  shifts: RotationShiftOption[];
  onApplied: () => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning') => void;
}

const DOW_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

const STEP_COLORS = [
  'bg-sky-100 text-sky-800 border-sky-300',
  'bg-emerald-100 text-emerald-800 border-emerald-300',
  'bg-violet-100 text-violet-800 border-violet-300',
  'bg-indigo-100 text-indigo-800 border-indigo-300',
  'bg-teal-100 text-teal-800 border-teal-300',
];

function getWeekMondayKey(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = dt.getUTCDay(); // 0=CN, 1=T2
  const diff = (dow + 6) % 7;
  dt.setUTCDate(dt.getUTCDate() - diff);
  return dt.toISOString().slice(0, 10);
}

function enumerateDates(startDate: string, endDate: string): Array<{ date: string; dow: number; isSunday: boolean }> {
  if (!startDate || !endDate || startDate > endDate) return [];
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const cur = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));
  const out: Array<{ date: string; dow: number; isSunday: boolean }> = [];
  let guard = 0;
  while (cur <= end && guard < 62) {
    guard++;
    const date = cur.toISOString().slice(0, 10);
    const dow = cur.getUTCDay();
    out.push({ date, dow, isSunday: dow === 0 });
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

export const ShiftRotationDialog: React.FC<Props> = ({
  open,
  onOpenChange,
  month,
  daysCount,
  selectedEmployees,
  shifts,
  onApplied,
  showToast,
}) => {
  const [startDate, setStartDate] = useState(`${month}-01`);
  const [endDate, setEndDate] = useState(`${month}-${String(daysCount).padStart(2, '0')}`);
  const [skipSunday, setSkipSunday] = useState(true);
  const [rotationMode, setRotationMode] = useState<'DAYS' | 'WEEKLY'>('DAYS');
  const [daysPerStep, setDaysPerStep] = useState('1');
  const [staggerEmployees, setStaggerEmployees] = useState(true);
  const [note, setNote] = useState('');
  const [cycle, setCycle] = useState<CycleStep[]>([]);
  const [empOffsets, setEmpOffsets] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);

  // Pick smart default shifts (prefer Ca 1, Ca 2, Ca 3 if named that way)
  const orderedShifts = useMemo(() => {
    const score = (s: RotationShiftOption) => {
      const t = `${s.code || ''} ${s.name || ''}`.toLowerCase();
      if (t.includes('ca 1') || t.includes('ca1') || t.includes('sáng')) return 1;
      if (t.includes('ca 2') || t.includes('ca2') || t.includes('chiều')) return 2;
      if (t.includes('ca 3') || t.includes('ca3') || t.includes('đêm')) return 3;
      return 10;
    };
    return [...shifts].sort((a, b) => score(a) - score(b));
  }, [shifts]);

  const shiftById = useMemo(
    () => new Map(shifts.map((s) => [String(s.id), s])),
    [shifts],
  );

  useEffect(() => {
    if (!open) return;
    setStartDate(`${month}-01`);
    setEndDate(`${month}-${String(daysCount).padStart(2, '0')}`);
    setNote('');

    // Initialize 2-shift rotation by default if shifts exist
    const s1 = orderedShifts[0];
    const s2 = orderedShifts[1] || orderedShifts[0];
    const initialCycle: CycleStep[] = s1
      ? [
          { id: 'step-1', kind: 'FIXED', shiftId: String(s1.id) },
          { id: 'step-2', kind: s2 && s2.id !== s1.id ? 'FIXED' : 'OFF', shiftId: s2 ? String(s2.id) : '' },
        ]
      : [
          { id: 'step-1', kind: 'OFF', shiftId: '' },
        ];
    setCycle(initialCycle);
    setRotationMode('DAYS');
    setDaysPerStep('1');
    setStaggerEmployees(true);

    const offsets: Record<string, number> = {};
    selectedEmployees.forEach((emp, idx) => {
      offsets[emp.code] = idx % Math.max(1, initialCycle.length);
    });
    setEmpOffsets(offsets);
  }, [open, month, daysCount, orderedShifts, selectedEmployees]);

  // Re-sync default staggered offsets when cycle length or stagger toggle changes
  const applyAutoStagger = (nextStagger: boolean, nextCycleLen: number) => {
    const offsets: Record<string, number> = {};
    selectedEmployees.forEach((emp, idx) => {
      offsets[emp.code] = nextStagger ? idx % Math.max(1, nextCycleLen) : 0;
    });
    setEmpOffsets(offsets);
  };

  const applyPreset = (preset: '2_daily' | '2_weekly' | '3_daily' | '3_weekly' | '2on_1off') => {
    const s1 = orderedShifts[0];
    const s2 = orderedShifts[1] || orderedShifts[0];
    const s3 = orderedShifts[2] || orderedShifts[1] || orderedShifts[0];
    if (!s1) {
      showToast('Chưa có ca làm việc nào trong danh mục Ca làm việc.', 'warning');
      return;
    }
    let nextCycle: CycleStep[] = [];
    if (preset === '2_daily' || preset === '2_weekly') {
      nextCycle = [
        { id: `p-${Date.now()}-1`, kind: 'FIXED', shiftId: String(s1.id) },
        { id: `p-${Date.now()}-2`, kind: 'FIXED', shiftId: String(s2.id) },
      ];
      setRotationMode(preset === '2_weekly' ? 'WEEKLY' : 'DAYS');
      setDaysPerStep('1');
    } else if (preset === '3_daily' || preset === '3_weekly') {
      nextCycle = [
        { id: `p-${Date.now()}-1`, kind: 'FIXED', shiftId: String(s1.id) },
        { id: `p-${Date.now()}-2`, kind: 'FIXED', shiftId: String(s2.id) },
        { id: `p-${Date.now()}-3`, kind: 'FIXED', shiftId: String(s3.id) },
      ];
      setRotationMode(preset === '3_weekly' ? 'WEEKLY' : 'DAYS');
      setDaysPerStep('1');
    } else {
      nextCycle = [
        { id: `p-${Date.now()}-1`, kind: 'FIXED', shiftId: String(s1.id) },
        { id: `p-${Date.now()}-2`, kind: 'FIXED', shiftId: String(s2.id) },
        { id: `p-${Date.now()}-3`, kind: 'OFF', shiftId: '' },
      ];
      setRotationMode('DAYS');
      setDaysPerStep('2');
    }
    setCycle(nextCycle);
    applyAutoStagger(staggerEmployees, nextCycle.length);
  };

  const setQuickRange = (kind: 'this_week' | 'next_week' | 'full_month') => {
    if (kind === 'full_month') {
      setStartDate(`${month}-01`);
      setEndDate(`${month}-${String(daysCount).padStart(2, '0')}`);
      return;
    }
    const base = new Date(`${todayStr()}T00:00:00Z`);
    const dow = base.getUTCDay();
    const diffToMon = (dow + 6) % 7;
    base.setUTCDate(base.getUTCDate() - diffToMon + (kind === 'next_week' ? 7 : 0));
    const mon = base.toISOString().slice(0, 10);
    base.setUTCDate(base.getUTCDate() + 6);
    const sun = base.toISOString().slice(0, 10);
    setStartDate(mon);
    setEndDate(sun);
  };

  const dates = useMemo(() => enumerateDates(startDate, endDate), [startDate, endDate]);

  // Compute schedule matrix for preview & submit
  const generatedPlan = useMemo(() => {
    const stepLen = Math.max(1, Math.min(31, Number(daysPerStep) || 1));
    const cycleLen = cycle.length;
    if (cycleLen === 0 || dates.length === 0) {
      return { items: [], previewByEmp: new Map<string, Array<{ date: string; stepIndex: number | null; step: CycleStep | null; skipped: boolean }>>() };
    }

    // Track distinct week indices for WEEKLY mode
    const weekOrder: string[] = [];
    const weekIndexMap = new Map<string, number>();
    for (const d of dates) {
      const wk = getWeekMondayKey(d.date);
      if (!weekIndexMap.has(wk)) {
        weekIndexMap.set(wk, weekOrder.length);
        weekOrder.push(wk);
      }
    }

    const items: Array<{
      employeeCode: string;
      workDate: string;
      shiftType: 'FIXED' | 'OFF';
      shiftId: number | null;
      note: string | null;
    }> = [];
    const previewByEmp = new Map<
      string,
      Array<{ date: string; stepIndex: number | null; step: CycleStep | null; skipped: boolean }>
    >();

    for (const emp of selectedEmployees) {
      const offset = ((empOffsets[emp.code] ?? 0) % cycleLen + cycleLen) % cycleLen;
      const empRows: Array<{ date: string; stepIndex: number | null; step: CycleStep | null; skipped: boolean }> = [];
      let activeDayCounter = 0;

      for (const d of dates) {
        if (skipSunday && d.isSunday) {
          empRows.push({ date: d.date, stepIndex: null, step: null, skipped: true });
          continue;
        }
        const slot =
          rotationMode === 'WEEKLY'
            ? (weekIndexMap.get(getWeekMondayKey(d.date)) || 0)
            : Math.floor(activeDayCounter / stepLen);
        activeDayCounter++;

        const stepIdx = (offset + slot) % cycleLen;
        const step = cycle[stepIdx];
        empRows.push({ date: d.date, stepIndex: stepIdx, step, skipped: false });

        items.push({
          employeeCode: emp.code,
          workDate: d.date,
          shiftType: step.kind,
          shiftId: step.kind === 'FIXED' && step.shiftId ? Number(step.shiftId) : null,
          note: note.trim() || null,
        });
      }
      previewByEmp.set(emp.code, empRows);
    }

    return { items, previewByEmp };
  }, [cycle, dates, daysPerStep, rotationMode, skipSunday, selectedEmployees, empOffsets, note]);

  const getStepLabel = (step: CycleStep | null): string => {
    if (!step) return 'CN';
    if (step.kind === 'OFF') return 'Nghỉ';
    const sh = shiftById.get(step.shiftId);
    return sh?.code || sh?.name || 'Ca';
  };

  const getStepFullName = (step: CycleStep): string => {
    if (step.kind === 'OFF') return 'Nghỉ ca (OFF)';
    const sh = shiftById.get(step.shiftId);
    if (!sh) return 'Chưa chọn ca';
    return `${sh.name || sh.code}${sh.startTime && sh.endTime ? ` (${sh.startTime.slice(0, 5)}-${sh.endTime.slice(0, 5)})` : ''}`;
  };

  const handleApply = async () => {
    if (generatedPlan.items.length === 0) {
      showToast('Không có ngày phân ca nào để áp dụng. Hãy kiểm tra khoảng ngày và chu kỳ ca.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await apiPost('/api/v1/settings/daily-plans/batch', { items: generatedPlan.items });
      showToast(
        `Đã chia xoay ca tự động ${generatedPlan.items.length} lượt cho ${selectedEmployees.length} nhân sự! Lịch đã cập nhật tới từng nhân viên.`,
        'success',
      );
      onOpenChange(false);
      await onApplied();
    } catch (err: any) {
      showToast(err?.message || 'Lỗi khi áp dụng lịch xoay ca.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const previewDates = dates.slice(0, 14);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <Repeat className="size-4 text-primary" />
            Chia ca & Xoay ca nhanh tự động ({selectedEmployees.length} nhân sự)
          </DialogTitle>
          <DialogDescription>
            Ví dụ: 2 nhân viên thay nhau Ca 1 ↔ Ca 2 mỗi ngày (hoặc theo tuần). Hệ thống tự chia lệch pha đối xứng và đồng bộ ngay sang Lịch ca của nhân viên.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* 1. Khoảng thời gian */}
          <div className="rounded-lg border p-3 space-y-2.5 bg-muted/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
                <CalendarDays className="size-3.5" /> 1. Khoảng ngày áp dụng
              </span>
              <div className="flex flex-wrap gap-1.5">
                <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={() => setQuickRange('this_week')}>
                  Tuần này
                </Button>
                <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={() => setQuickRange('next_week')}>
                  Tuần sau
                </Button>
                <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={() => setQuickRange('full_month')}>
                  Cả tháng {month}
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <Label className="text-xs">Từ ngày</Label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-8 text-xs" />
              </div>
              <div>
                <Label className="text-xs">Đến ngày</Label>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-8 text-xs" />
              </div>
              <label className="flex items-center gap-2 text-xs pb-1.5 cursor-pointer">
                <Checkbox checked={skipSunday} onCheckedChange={(v) => setSkipSunday(Boolean(v))} />
                <span>Bỏ qua Chủ nhật (không xoay vào CN)</span>
              </label>
            </div>
          </div>

          {/* 2. Mẫu xoay nhanh & Chu kỳ ca */}
          <div className="rounded-lg border p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                2. Chu kỳ xoay ca
              </span>
              <div className="flex flex-wrap gap-1.5">
                <Button type="button" size="sm" variant="secondary" className="h-7 text-xs" onClick={() => applyPreset('2_daily')}>
                  2 ca đổi mỗi ngày
                </Button>
                <Button type="button" size="sm" variant="secondary" className="h-7 text-xs" onClick={() => applyPreset('2_weekly')}>
                  2 ca đổi mỗi tuần
                </Button>
                <Button type="button" size="sm" variant="secondary" className="h-7 text-xs" onClick={() => applyPreset('3_daily')}>
                  3 ca đổi mỗi ngày
                </Button>
                <Button type="button" size="sm" variant="secondary" className="h-7 text-xs" onClick={() => applyPreset('3_weekly')}>
                  3 ca đổi mỗi tuần
                </Button>
                <Button type="button" size="sm" variant="secondary" className="h-7 text-xs" onClick={() => applyPreset('2on_1off')}>
                  2 ngày/ca + Nghỉ
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs">Nhịp đổi ca</Label>
                <Select value={rotationMode} onValueChange={(v) => setRotationMode(v as 'DAYS' | 'WEEKLY')}>
                  <SelectTrigger className="w-full h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DAYS">Đổi sau mỗi N ngày làm việc</SelectItem>
                    <SelectItem value="WEEKLY">Đổi theo tuần (mỗi Thứ 2)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {rotationMode === 'DAYS' && (
                <div>
                  <Label className="text-xs">Số ngày mỗi bước</Label>
                  <Input
                    type="number"
                    min={1}
                    max={31}
                    value={daysPerStep}
                    onChange={(e) => setDaysPerStep(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
              )}
              <div>
                <Label className="text-xs">Ghi chú chung (tùy chọn)</Label>
                <Input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="VD: Lịch xoay ca tuần 1"
                  className="h-8 text-xs"
                />
              </div>
            </div>

            {/* Danh sách các bước trong chu kỳ */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Thứ tự các ca trong 1 vòng xoay ({cycle.length} bước)</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={() => {
                    const fallbackShift = orderedShifts[cycle.length % Math.max(1, orderedShifts.length)];
                    const next = [
                      ...cycle,
                      {
                        id: `step-${Date.now()}`,
                        kind: fallbackShift ? ('FIXED' as const) : ('OFF' as const),
                        shiftId: fallbackShift ? String(fallbackShift.id) : '',
                      },
                    ];
                    setCycle(next);
                    applyAutoStagger(staggerEmployees, next.length);
                  }}
                >
                  <Plus className="size-3.5 mr-1" /> Thêm bước
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {cycle.map((st, idx) => (
                  <div key={st.id} className="flex items-center gap-1.5 rounded-md border bg-card p-1.5">
                    <Badge
                      className={cn(
                        'text-[10px] border',
                        st.kind === 'OFF'
                          ? 'bg-amber-100 text-amber-800 border-amber-300'
                          : STEP_COLORS[idx % STEP_COLORS.length],
                      )}
                    >
                      Bước {idx + 1}
                    </Badge>
                    <Select
                      value={st.kind === 'OFF' ? 'OFF' : st.shiftId}
                      onValueChange={(val) => {
                        setCycle((prev) =>
                          prev.map((item) =>
                            item.id === st.id
                              ? val === 'OFF'
                                ? { ...item, kind: 'OFF', shiftId: '' }
                                : { ...item, kind: 'FIXED', shiftId: val }
                              : item,
                          ),
                        );
                      }}
                    >
                      <SelectTrigger className="h-7 w-[170px] text-xs">
                        <SelectValue placeholder="Chọn ca" />
                      </SelectTrigger>
                      <SelectContent>
                        {orderedShifts.map((s) => (
                          <SelectItem key={s.id} value={String(s.id)}>
                            {s.name || s.code} ({s.startTime?.slice(0, 5)}–{s.endTime?.slice(0, 5)})
                          </SelectItem>
                        ))}
                        <SelectItem value="OFF">Nghỉ ca (OFF)</SelectItem>
                      </SelectContent>
                    </Select>
                    {cycle.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-destructive"
                        onClick={() => {
                          const next = cycle.filter((x) => x.id !== st.id);
                          setCycle(next);
                          applyAutoStagger(staggerEmployees, next.length);
                        }}
                      >
                        <Trash2 className="size-3" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 3. Phân kíp khởi đầu cho từng nhân sự */}
          <div className="rounded-lg border p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                3. Ca khởi đầu của từng nhân sự (nhấn để đảo kíp)
              </span>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <Checkbox
                  checked={staggerEmployees}
                  onCheckedChange={(v) => {
                    const checked = Boolean(v);
                    setStaggerEmployees(checked);
                    applyAutoStagger(checked, cycle.length);
                  }}
                />
                <span>Tự động chia lệch pha (đối xứng các kíp)</span>
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedEmployees.map((emp) => {
                const offset = (empOffsets[emp.code] ?? 0) % Math.max(1, cycle.length);
                const startStep = cycle[offset] || null;
                return (
                  <button
                    key={emp.code}
                    type="button"
                    onClick={() =>
                      setEmpOffsets((prev) => ({
                        ...prev,
                        [emp.code]: ((prev[emp.code] ?? 0) + 1) % Math.max(1, cycle.length),
                      }))
                    }
                    title="Bấm để đổi bước ca khởi đầu cho nhân sự này"
                    className="flex items-center gap-2 rounded-md border bg-card px-2.5 py-1.5 text-xs hover:border-primary transition"
                  >
                    <span className="font-medium">{emp.name}</span>
                    <span className="font-mono text-[10px] text-muted-foreground">({emp.code})</span>
                    <Badge
                      className={cn(
                        'text-[10px] border',
                        startStep?.kind === 'OFF'
                          ? 'bg-amber-100 text-amber-800 border-amber-300'
                          : STEP_COLORS[offset % STEP_COLORS.length],
                      )}
                    >
                      Bắt đầu: {startStep ? getStepLabel(startStep) : '--'}
                    </Badge>
                    <RotateCw className="size-3 text-muted-foreground" />
                  </button>
                );
              })}
            </div>
            {cycle.length > 0 && (
              <div className="text-[11px] text-muted-foreground">
                Chu kỳ: {cycle.map((st, i) => `B${i + 1}: ${getStepFullName(st)}`).join(' → ')}
              </div>
            )}
          </div>

          {/* 4. Bảng Xem trước trực quan */}
          <div className="rounded-lg border p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wide text-muted-foreground">
                4. Xem trước lịch xoay ca ({previewDates.length}/{dates.length} ngày đầu)
              </span>
              <Badge variant="secondary" className="text-[11px]">
                Tổng: {generatedPlan.items.length} lượt phân ca
              </Badge>
            </div>
            <div className="overflow-x-auto rounded border">
              <table className="w-full text-xs">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="p-2 text-left font-medium sticky left-0 bg-muted/50 min-w-[140px]">Nhân sự</th>
                    {previewDates.map((d) => (
                      <th
                        key={d.date}
                        className={cn('p-1.5 text-center font-medium min-w-[54px]', d.isSunday && 'bg-amber-50/70 text-amber-800')}
                      >
                        <div>{DOW_LABELS[d.dow]}</div>
                        <div className="text-[10px] font-mono text-muted-foreground">
                          {d.date.slice(8)}/{d.date.slice(5, 7)}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {selectedEmployees.map((emp) => {
                    const cells = (generatedPlan.previewByEmp.get(emp.code) || []).slice(0, 14);
                    return (
                      <tr key={emp.code}>
                        <td className="p-2 font-medium sticky left-0 bg-background border-r whitespace-nowrap">
                          {emp.name}
                        </td>
                        {cells.map((c) => (
                          <td key={c.date} className="p-1 text-center">
                            {c.skipped ? (
                              <span className="text-[10px] text-muted-foreground">CN</span>
                            ) : (
                              <span
                                className={cn(
                                  'inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold',
                                  c.step?.kind === 'OFF'
                                    ? 'bg-amber-100 text-amber-800 border-amber-300'
                                    : STEP_COLORS[(c.stepIndex ?? 0) % STEP_COLORS.length],
                                )}
                              >
                                {getStepLabel(c.step)}
                              </span>
                            )}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button type="button" onClick={handleApply} disabled={saving || generatedPlan.items.length === 0}>
            {saving ? 'Đang áp dụng...' : `Áp dụng lịch xoay ca (${generatedPlan.items.length} lượt)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ShiftRotationDialog;
