import React from 'react';
import { cn } from '@/lib/utils';

export interface StyledBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
    children?: React.ReactNode;
    overlap?: 'circular' | 'rectangular';
    anchorOrigin?: {
        vertical?: 'top' | 'bottom';
        horizontal?: 'left' | 'right';
    };
    variant?: 'dot' | 'standard';
    invisible?: boolean;
}

function StyledBadge({
    children,
    className,
    overlap = 'circular',
    anchorOrigin = { vertical: 'bottom', horizontal: 'right' },
    variant = 'dot',
    invisible = false,
    ...rest
}: StyledBadgeProps) {
    const verticalClass = anchorOrigin?.vertical === 'top' ? 'top-0' : 'bottom-0';
    const horizontalClass = anchorOrigin?.horizontal === 'left' ? 'left-0' : 'right-0';
    const overlapClass = overlap === 'rectangular' ? '-translate-x-1/2 -translate-y-1/2' : '';

    const dotNode = !invisible
        ? React.createElement(
              'span',
              {
                  'aria-hidden': 'true',
                  className: cn(
                      'pointer-events-none absolute z-10 rounded-full bg-[#44b700] ring-2 ring-card',
                      variant === 'dot' ? 'size-2.5' : 'min-w-4 h-4 px-1',
                      verticalClass,
                      horizontalClass,
                      overlapClass,
                  ),
              },
              React.createElement('span', {
                  className:
                      'absolute inset-0 rounded-full border border-[#44b700] animate-ping opacity-75',
              }),
          )
        : null;

    return React.createElement(
        'span',
        {
            className: cn('relative inline-flex shrink-0', className),
            ...rest,
        },
        children,
        dotNode,
    );
}

export default StyledBadge;
