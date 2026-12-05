import { BookOpen } from 'lucide-react';
import { useState } from 'react';

import { cn } from '@/lib/utils';

/** The course's thumbnail (http/https URL) or a plain placeholder when missing or broken. */
export function CourseThumb({ url, className }: { url?: string | null; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (url && !broken) {
    return (
      <img
        src={url}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className={cn('aspect-video w-full bg-muted object-cover', className)}
      />
    );
  }
  return (
    <div
      aria-hidden
      className={cn(
        'flex aspect-video w-full items-center justify-center bg-success-surface text-primary-strong',
        className,
      )}
    >
      <BookOpen className="size-10" />
    </div>
  );
}
