import * as React from 'react';

import { cn } from '@/lib/utils';

/** Matches Input: 2px border, 12px radius. */
function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'flex field-sizing-content min-h-28 w-full rounded-lg border-2 border-input bg-background px-3 py-2 text-base transition-colors duration-150 outline-none placeholder:text-muted-foreground focus-visible:border-ring disabled:cursor-not-allowed disabled:bg-muted aria-invalid:border-destructive',
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
