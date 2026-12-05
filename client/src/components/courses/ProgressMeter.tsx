import { Progress } from '@/components/ui/progress';
import { formatPercent } from '@/lib/format';
import type { Progress as ProgressData } from '@/types/api';

/** "2 of 3 tests done" bar plus the average score. */
export function ProgressMeter({ progress }: { progress: ProgressData }) {
  const { submittedCount, activeTestCount, progressPercentage, averagePercentage } = progress;
  const label =
    activeTestCount === 0 ? 'No tests yet' : `${submittedCount} of ${activeTestCount} tests done`;
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2 text-sm font-semibold">
        <span>{label}</span>
        <span className="text-muted-foreground">{formatPercent(progressPercentage)}</span>
      </div>
      <Progress
        value={progressPercentage}
        aria-label={`Progress: ${label}`}
        className="h-3 rounded-full"
      />
      <p className="text-sm text-muted-foreground">
        Average score:{' '}
        <span className="font-bold text-foreground">{formatPercent(averagePercentage)}</span>
      </p>
    </div>
  );
}
