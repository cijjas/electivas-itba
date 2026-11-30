import type { SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const CHEVRON =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M3 4.5l3 3 3-3' fill='none' stroke='%235b6270' stroke-width='1.4'/%3E%3C/svg%3E\")";

interface NativeSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
}

/** Plain native <select> with a visible label; no icon library needed. */
export function NativeSelect({ label, className, id, children, ...props }: NativeSelectProps) {
  return (
    <label className={cn('flex flex-col gap-1.5', className)} htmlFor={id}>
      <span className='text-xs font-medium text-muted-foreground'>{label}</span>
      <select
        id={id}
        className='h-10 w-full appearance-none rounded-md border border-input bg-background bg-[length:12px_12px] bg-[right_0.75rem_center] bg-no-repeat pl-3 pr-9 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:border-ring'
        style={{ backgroundImage: CHEVRON }}
        {...props}
      >
        {children}
      </select>
    </label>
  );
}
