import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';

import { cn } from '@/lib/utils';

/**
 * Pressable buttons from DESIGN.md section 3: 12px radius, min 48px tall,
 * a 4px darker bottom border that collapses on :active while the button moves down 4px.
 */
const buttonVariants = cva(
  "label-caps group/button inline-flex min-h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border-b-4 px-4 whitespace-nowrap outline-none select-none transition-[background-color,transform,border-width] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-1 active:border-b-0 aria-disabled:pointer-events-none aria-disabled:translate-y-0 aria-disabled:border-b-0 aria-disabled:bg-disabled aria-disabled:text-muted-foreground disabled:pointer-events-none disabled:translate-y-0 disabled:border-b-0 disabled:bg-disabled disabled:text-muted-foreground motion-reduce:transition-none motion-reduce:active:translate-y-0 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: 'border-primary-shadow bg-primary text-primary-foreground hover:bg-primary/90',
        secondary:
          'border-2 border-b-4 border-border bg-secondary text-secondary-foreground hover:bg-muted',
        // Alias used by the shadcn dialog components.
        outline:
          'border-2 border-b-4 border-border bg-secondary text-secondary-foreground hover:bg-muted',
        destructive:
          'border-destructive-shadow bg-destructive text-destructive-foreground hover:bg-destructive/90',
        ghost: 'border-b-0 text-primary-strong hover:bg-muted active:translate-y-0',
        link: 'min-h-0 border-b-0 px-0 normal-case tracking-normal text-primary-strong underline-offset-4 hover:underline active:translate-y-0',
      },
      size: {
        default: '',
        sm: 'min-h-11 px-3',
        lg: 'min-h-14 px-6',
        icon: 'size-12 px-0',
        'icon-sm': 'size-11 min-h-11 border-b-0 px-0 active:translate-y-0',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : 'button';

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
