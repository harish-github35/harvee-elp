import { CheckCircle2, CircleDashed, Clock } from 'lucide-react';

import { cn } from '@/lib/utils';
import type { StudentTest } from '@/types/api';

const styles = {
  not_started: {
    label: 'Not started',
    icon: CircleDashed,
    cls: 'border-border bg-muted text-foreground',
  },
  in_progress: {
    label: 'In progress',
    icon: Clock,
    cls: 'border-warning bg-warning text-warning-foreground',
  },
  submitted: {
    label: 'Submitted',
    icon: CheckCircle2,
    cls: 'border-success-border bg-success-surface text-success',
  },
} as const;

/** Icon + text + colour, never colour alone. */
export function TestStatusBadge({ status }: { status: StudentTest['status'] }) {
  const s = styles[status];
  const Icon = s.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border-2 px-2.5 py-0.5 text-xs font-bold whitespace-nowrap',
        s.cls,
      )}
    >
      <Icon aria-hidden className="size-3.5" /> {s.label}
    </span>
  );
}
