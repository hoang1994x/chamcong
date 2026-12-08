import * as React from 'react';
import { ChevronDown } from 'lucide-react';

import { cn } from '@/lib/utils';

/**
 * <select> gốc được bọc style shadcn. Dùng cho ô dày đặc (ma trận công, lưới nhiều dòng)
 * nơi Radix <Select> quá nặng. Với form thường hãy dùng <Select> (select.tsx).
 */
function NativeSelect({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <div className="relative w-full">
      <select
        data-slot="native-select"
        className={cn(
          'border-input bg-card text-foreground focus-visible:border-ring focus-visible:ring-ring/40 h-9 w-full min-w-0 appearance-none rounded-md border px-3 pr-8 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="text-muted-foreground pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2"
      />
    </div>
  );
}

export { NativeSelect };
