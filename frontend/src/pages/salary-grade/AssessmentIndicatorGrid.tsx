import { cn } from '@/lib/utils';
import { Checkbox } from '@/components/ui/checkbox';
import { TableCell, TableRow } from '@/components/ui/table';
import { COMPETENCY_LEVEL_TITLES, type IndexedAssessmentItem } from './types';

interface Props {
  item: IndexedAssessmentItem;
  actualScore: number;
  onToggleIndicator: (originalIndex: number, indicatorKey: string) => void;
}

export function AssessmentIndicatorGrid({ item, actualScore, onToggleIndicator }: Props) {
  return (
    <TableRow className="bg-muted hover:bg-muted">
      <TableCell colSpan={7} className="border-b border-border px-4 py-3 whitespace-normal">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-foreground">
            Bảng đánh giá 25 chỉ báo hành vi cụ thể (Mỗi chỉ báo đạt = +0.2 điểm cấp độ):
          </div>
          <div className="text-xs font-bold text-primary">
            Đã đạt {item.achievedBehaviors?.length || 0} / 25 chỉ báo = L{item.actualLevel} (Điểm:{' '}
            {actualScore.toFixed(1)})
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 text-[11px] md:grid-cols-5">
          {[1, 2, 3, 4, 5].map((lvlNum) => {
            const lvlObj = (item.levels || []).find((l) => l.level === lvlNum) || {
              level: lvlNum,
              title: `Cấp ${lvlNum}`,
              concept: '',
              behaviors: [],
            };
            const lvlTitle = lvlObj.title || COMPETENCY_LEVEL_TITLES[lvlNum - 1];

            return (
              <div
                key={lvlNum}
                className="flex flex-col gap-1.5 rounded-lg border border-border bg-card p-2.5 shadow-2xs"
              >
                <div className="flex items-center justify-between border-b border-border/70 pb-1">
                  <strong className="text-xs text-blue-800">
                    Cấp {lvlNum}: {lvlTitle}
                  </strong>
                  <span className="text-[11px] text-muted-foreground">
                    {lvlNum}.1 → {lvlNum}.5
                  </span>
                </div>

                {lvlObj.concept && (
                  <p className="mt-0.5 mb-1 text-[11px] leading-snug text-muted-foreground italic">
                    {lvlObj.concept}
                  </p>
                )}

                <div className="mt-0.5 flex flex-col gap-1">
                  {[0, 1, 2, 3, 4].map((bIdx) => {
                    const indicatorKey = `${lvlNum}.${bIdx + 1}`;
                    const rawText = (lvlObj.behaviors && lvlObj.behaviors[bIdx]) || '';
                    const displayText = rawText.replace(
                      new RegExp(`^${lvlNum}\\.${bIdx + 1}\\.?\\s*`),
                      '',
                    );
                    const isChecked = (item.achievedBehaviors || []).includes(indicatorKey);

                    return (
                      <label
                        key={indicatorKey}
                        className={cn(
                          'flex cursor-pointer items-start gap-1.5 rounded border px-1.5 py-1 text-[11px] leading-snug transition-colors select-none',
                          isChecked
                            ? 'border-emerald-200 bg-success-soft'
                            : 'border-border/60 bg-muted hover:bg-secondary/60',
                        )}
                      >
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={() =>
                            onToggleIndicator(item.originalIndex, indicatorKey)
                          }
                          className="mt-0.5 size-3.5"
                        />
                        <span
                          className={cn(
                            'flex-1',
                            isChecked ? 'font-semibold text-emerald-900' : 'text-foreground',
                          )}
                        >
                          <strong
                            className={isChecked ? 'text-emerald-700' : 'text-muted-foreground'}
                          >
                            {indicatorKey}.
                          </strong>{' '}
                          {displayText || `Yêu cầu hành vi ${indicatorKey}`}
                        </span>
                        <span
                          className={cn(
                            'shrink-0 text-[10px] font-bold',
                            isChecked ? 'text-success' : 'text-muted-foreground/70',
                          )}
                        >
                          +0.2
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </TableCell>
    </TableRow>
  );
}
