import { CircleCheck, CircleDashed } from 'lucide-react';

import { cn } from '@/lib/utils';

export function TestActiveBadge({ active }: { active: boolean }) {
  const Icon = active ? CircleCheck : CircleDashed;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border-2 px-2.5 py-0.5 text-xs font-bold whitespace-nowrap',
        active
          ? 'border-success-border bg-success-surface text-success'
          : 'border-border bg-muted text-foreground',
      )}
    >
      <Icon aria-hidden className="size-3.5" /> {active ? 'Active' : 'Inactive'}
    </span>
  );
}
