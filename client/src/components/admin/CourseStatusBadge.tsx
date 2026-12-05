import { CircleCheck, CircleOff } from 'lucide-react';

import { cn } from '@/lib/utils';
import type { CourseStatus } from '@/services/adminCourses';

export function CourseStatusBadge({ status }: { status: CourseStatus }) {
  const enabled = status === 'enabled';
  const Icon = enabled ? CircleCheck : CircleOff;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border-2 px-2.5 py-0.5 text-xs font-bold whitespace-nowrap',
        enabled
          ? 'border-success-border bg-success-surface text-success'
          : 'border-border bg-muted text-foreground',
      )}
    >
      <Icon aria-hidden className="size-3.5" /> {enabled ? 'Enabled' : 'Disabled'}
    </span>
  );
}
