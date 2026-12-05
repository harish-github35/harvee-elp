import * as React from 'react';

import { cn } from '@/lib/utils';

/** 48px tall, 12px radius, 2px border (DESIGN.md controls). */
function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-12 w-full min-w-0 rounded-lg border-2 border-input bg-background px-3 py-2 text-base transition-colors duration-150 outline-none placeholder:text-muted-foreground focus-visible:border-ring disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground aria-invalid:border-destructive',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
