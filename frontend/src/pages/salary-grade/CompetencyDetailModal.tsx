import { X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { Competency } from './types';

interface Props {
  item: Competency | null;
  onClose: () => void;
}

export function CompetencyDetailModal({ item, onClose }: Props) {
  return (
    <Dialog
      open={Boolean(item)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[88vh] w-[95vw] max-w-[720px] flex-col gap-0 overflow-hidden p-0 sm:max-w-[720px]"
      >
        <div className="flex items-center justify-between gap-3 bg-slate-900 px-5 py-4 text-white">
          <DialogHeader className="gap-1.5 text-left">
            <div>
              <Badge className="rounded bg-primary px-1.5 py-0.5 font-mono text-xs text-primary-foreground">
                {item?.code}
              </Badge>
            </div>
            <DialogTitle className="text-[1.05rem] font-bold text-white">
              {item?.name}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Chi tiết 5 cấp độ chuẩn và 25 yêu cầu hành vi cụ thể
            </DialogDescription>
          </DialogHeader>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Đóng chi tiết năng lực"
            className="text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="size-5" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex flex-col gap-3.5 overflow-y-auto p-5 text-xs">
          <div className="rounded-lg border border-border bg-muted p-3">
            <strong className="mb-1 block text-foreground">Khái niệm năng lực:</strong>
            <p className="m-0 leading-relaxed text-muted-foreground">
              {item?.definition || 'Chưa cập nhật'}
            </p>
          </div>

          <div className="flex flex-col gap-2.5">
            <strong className="text-foreground">
              5 Cấp độ chuẩn &amp; Yêu cầu hành vi cụ thể (1.1 - 5.5):
            </strong>
            {(item?.levels || []).map((lvl) => (
              <div key={lvl.level} className="rounded-lg border border-border bg-card p-3">
                <div className="mb-1 flex items-center gap-2">
                  <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {lvl.level}
                  </span>
                  <strong className="text-foreground">
                    {lvl.title}: {lvl.concept}
                  </strong>
                </div>
                {lvl.behaviors && lvl.behaviors.length > 0 && (
                  <ul className="mt-1.5 mb-0 list-disc space-y-0.5 pl-8 leading-relaxed text-muted-foreground">
                    {lvl.behaviors.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
