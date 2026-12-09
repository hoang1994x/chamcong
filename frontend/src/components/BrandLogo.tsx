import { useState } from 'react';
import { cn } from '@/lib/utils';

export interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export default function BrandLogo({ compact = false, className }: BrandLogoProps) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        className={cn(
          'inline-flex items-baseline text-xl leading-none font-extrabold tracking-[-0.03em]',
          className,
        )}
        aria-label="DK Pharma"
      >
        <span className="text-success">DK</span>
        {!compact && <span className="ml-0.5 font-semibold text-foreground">Pharma</span>}
      </div>
    );
  }

  return (
    <img
      src="/dkpharmalogo.png"
      alt="DKPharma"
      onError={() => setImgError(true)}
      className={cn('block w-auto object-contain', compact ? 'h-7' : 'h-[34px]', className)}
    />
  );
}
