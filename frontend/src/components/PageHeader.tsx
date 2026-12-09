import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}

/** Tiêu đề trang theo phong cách app QLTB: tiêu đề lớn + mô tả nhỏ + vùng nút bên phải */
export default function PageHeader({
  title,
  subtitle,
  actions,
  children,
  className,
}: PageHeaderProps) {
  const resolvedActions = actions ?? children;

  return (
    <div
      className={cn(
        'mb-5 flex flex-col gap-3 md:flex-row md:items-start md:justify-between',
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {resolvedActions && (
        <div className="flex w-full flex-wrap items-center gap-2.5 md:w-auto md:justify-end">
          {resolvedActions}
        </div>
      )}
    </div>
  );
}
