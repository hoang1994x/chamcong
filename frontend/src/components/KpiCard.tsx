import type { ComponentType, ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const kpiCardVariants = cva(
  'gap-0 rounded-lg border-border border-l-4 bg-card py-0 text-card-foreground shadow-sm',
  {
    variants: {
      tone: {
        blue: 'border-l-blue-500',
        green: 'border-l-emerald-500',
        red: 'border-l-red-500',
        orange: 'border-l-amber-500',
        amber: 'border-l-amber-500',
        teal: 'border-l-teal-600',
        indigo: 'border-l-primary',
      },
    },
    defaultVariants: {
      tone: 'blue',
    },
  },
);

export type KpiCardTone = NonNullable<VariantProps<typeof kpiCardVariants>['tone']>;

export interface KpiCardProps {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ComponentType<{ size?: number | string; className?: string }>;
  tone?: KpiCardTone;
  className?: string;
}

/** Thẻ thống kê theo phong cách app QLTB: viền trái màu, icon vuông bo góc bên phải */
export default function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'blue',
  className,
}: KpiCardProps) {
  return (
    <Card className={cn(kpiCardVariants({ tone }), className)}>
      <CardContent className="px-5 py-[18px]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[0.82rem] font-medium text-muted-foreground">{label}</div>
            <div className="mt-1.5 text-[1.8rem] leading-[1.1] font-bold text-foreground tabular-nums">
              {value}
            </div>
          </div>
          {Icon && (
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
              <Icon size={20} aria-hidden="true" />
            </div>
          )}
        </div>
        {hint && <div className="mt-2.5 text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  );
}
