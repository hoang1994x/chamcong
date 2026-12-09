import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface PunchModalData {
  empName: string;
  empCode: string;
  date: string;
  punchTimes?: string[];
}

export interface PunchModalProps {
  data: PunchModalData | null;
  onClose: () => void;
}

function formatDateVn(dStr?: string): string {
  if (!dStr) return '';
  const parts = dStr.split('-');
  if (parts.length !== 3) return dStr;
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
}

export default function PunchModal({ data, onClose }: PunchModalProps) {
  const punchTimes = data?.punchTimes ?? [];

  return (
    <Dialog
      open={Boolean(data)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-[480px]">
        {data && (
          <>
            <DialogHeader className="border-b border-border px-6 py-5 pr-12 text-left">
              <DialogTitle className="text-[1.15rem] font-bold text-foreground">
                {data.empName}
              </DialogTitle>
              <DialogDescription className="text-[0.82rem] text-muted-foreground">
                Mã NV: {data.empCode} | Ngày: {formatDateVn(data.date)} ({punchTimes.length} lần
                quẹt)
              </DialogDescription>
            </DialogHeader>

            <div className="max-h-[420px] overflow-y-auto p-6">
              {punchTimes.length === 0 ? (
                <p className="text-sm text-muted-foreground">Không có dữ liệu lần quẹt.</p>
              ) : (
                <div className="relative flex flex-col gap-4 pl-6 before:absolute before:top-1 before:bottom-1 before:left-[7px] before:w-0.5 before:bg-border">
                  {punchTimes.map((time, idx) => (
                    <div
                      key={`${time}-${idx}`}
                      className="relative flex items-center justify-between gap-3"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute -left-[21px] size-2.5 rounded-full border-2 border-card bg-primary ring-2 ring-accent"
                      />
                      <span className="text-[1.05rem] font-bold text-foreground tabular-nums">
                        {time}
                      </span>
                      <Badge
                        variant="secondary"
                        className="bg-accent font-semibold text-primary"
                      >
                        {idx === 0
                          ? 'Vào ca'
                          : idx === punchTimes.length - 1
                            ? 'Ra ca'
                            : 'Giữa ca'}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
