import { Trophy, Zap } from 'lucide-react';
import type { ReactNode } from 'react';

import { formatPercent } from '@/lib/format';
import type { SubmitResult } from '@/types/api';

/** Shown after submission: score, total, percentage and the auto-submitted badge. */
export function ResultCard({
  title,
  result,
  actions,
  timeUp = false,
}: {
  title: string;
  /** The client submitted at 0 (the server may still count it as on time, within the grace). */
  timeUp?: boolean;
  result: Pick<SubmitResult, 'score' | 'total' | 'percentage' | 'autoSubmitted'>;
  actions?: ReactNode;
}) {
  return (
    <section
      aria-labelledby="result-heading"
      className="mx-auto max-w-lg space-y-5 rounded-2xl border-2 border-border p-6 text-center"
    >
      <Trophy aria-hidden className="mx-auto size-12 text-primary-strong" />
      <div className="space-y-1">
        <h1 id="result-heading" className="text-2xl">
          {result.autoSubmitted || timeUp ? "Time's up, submitted automatically" : 'Test submitted'}
        </h1>
        <p className="text-muted-foreground">{title}</p>
      </div>
      {result.autoSubmitted && (
        <p className="inline-flex items-center gap-1 rounded-full border-2 border-info px-3 py-1 text-sm font-bold text-info">
          <Zap aria-hidden className="size-4" /> Auto-submitted
        </p>
      )}
      <p>
        <span className="block text-5xl font-extrabold">{formatPercent(result.percentage)}</span>
        <span className="font-semibold text-muted-foreground">
          {result.score} of {result.total} correct
        </span>
      </p>
      {actions && <div className="flex flex-wrap justify-center gap-3">{actions}</div>}
    </section>
  );
}
