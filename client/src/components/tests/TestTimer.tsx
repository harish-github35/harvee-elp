import { Timer } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { formatClock } from '@/hooks/useCountdown';
import { cn } from '@/lib/utils';

const ANNOUNCE_AT = [
  { ms: 5 * 60_000, text: '5 minutes left' },
  { ms: 60_000, text: '1 minute left' },
  { ms: 30_000, text: '30 seconds left' },
];

/**
 * `role="timer"` (not announced every second) plus a polite live region that speaks only at
 * 5 minutes, 1 minute and 30 seconds left. Warning style under 1 minute.
 */
export function TestTimer({ remaining }: { remaining: number }) {
  const [announcement, setAnnouncement] = useState('');
  const announced = useRef(new Set<number>());

  useEffect(() => {
    for (const a of ANNOUNCE_AT) {
      // Only when crossing a threshold, not when resuming far below it.
      if (remaining <= a.ms && remaining > a.ms - 5000 && !announced.current.has(a.ms)) {
        announced.current.add(a.ms);
        setAnnouncement(a.text);
      }
    }
  }, [remaining]);

  const warning = remaining < 60_000;
  return (
    <>
      <div
        role="timer"
        aria-label={`Time left ${formatClock(remaining)}`}
        className={cn(
          'flex min-h-11 items-center gap-2 rounded-lg border-2 px-3 font-extrabold tabular-nums',
          warning
            ? 'border-warning bg-warning text-warning-foreground'
            : 'border-border bg-background',
        )}
      >
        <Timer aria-hidden className="size-5" />
        <span>{formatClock(remaining)}</span>
        {warning && <span className="text-xs uppercase">Hurry</span>}
      </div>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
