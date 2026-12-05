import { Link } from '@tanstack/react-router';
import { Zap } from 'lucide-react';

import { formatDateTime, formatPercent } from '@/lib/format';
import type { ResultItem } from '@/types/api';

/** One submitted attempt: test, course, score and when. */
export function ResultRow({ result }: { result: ResultItem }) {
  return (
    <li className="relative flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-border p-4 transition-colors duration-150 hover:border-primary">
      <div className="min-w-0 space-y-0.5">
        <h3 className="truncate text-lg">
          <Link
            to="/results/$attemptId"
            params={{ attemptId: result.attemptId }}
            className="underline-offset-4 hover:underline after:absolute after:inset-0 after:rounded-2xl"
            aria-label={`Review ${result.test.title}`}
          >
            {result.test.title}
          </Link>
        </h3>
        <p className="text-sm text-muted-foreground">
          {result.course.title} · {formatDateTime(result.submittedAt)}
        </p>
        {result.autoSubmitted && (
          <p className="inline-flex items-center gap-1 text-xs font-bold text-info">
            <Zap aria-hidden className="size-3.5" /> Submitted automatically
          </p>
        )}
      </div>
      <p className="text-right">
        <span className="block text-2xl font-extrabold">{formatPercent(result.percentage)}</span>
        <span className="text-sm font-semibold text-muted-foreground">
          {result.score} / {result.total} correct
        </span>
      </p>
    </li>
  );
}
