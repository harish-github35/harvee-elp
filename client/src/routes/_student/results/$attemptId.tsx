import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';

import { EmptyState } from '@/components/common/states';
import { ReviewQuestion } from '@/components/tests/ReviewQuestion';
import { buttonVariants } from '@/components/ui/button';
import { reviewQuery } from '@/hooks/useStudent';
import { formatDateTime, formatPercent } from '@/lib/format';
import { ApiError } from '@/services/errors';

export const Route = createFileRoute('/_student/results/$attemptId')({
  loader: async ({ context, params }) => {
    try {
      return await context.queryClient.ensureQueryData(reviewQuery(params.attemptId));
    } catch (err) {
      // Another student's attempt, a missing one and a malformed id are all "not found".
      if (err instanceof ApiError && (err.status === 404 || err.status === 400)) throw notFound();
      throw err;
    }
  },
  notFoundComponent: () => (
    <EmptyState
      title="Result not found"
      message="This result doesn't exist or isn't yours."
      action={
        <Link to="/results" className={buttonVariants()}>
          All results
        </Link>
      }
    />
  ),
  head: ({ loaderData }) => ({
    meta: [{ title: `Review: ${loaderData?.test.title ?? 'Result'} · Harvee` }],
  }),
  component: ReviewPage,
});

function ReviewPage() {
  const { attemptId } = Route.useParams();
  const { data: review } = useQuery({
    ...reviewQuery(attemptId),
    initialData: Route.useLoaderData(),
  });
  const { attempt, test, questions } = review;
  const unanswered = questions.filter((q) => !q.selectedOptionId).length;

  return (
    <div className="space-y-8">
      <Link
        to="/results"
        className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary-strong hover:underline"
      >
        <ArrowLeft aria-hidden className="size-4" /> All results
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border-2 border-border p-5">
        <div className="space-y-1">
          <p className="label-caps text-muted-foreground">Review</p>
          <h1 className="text-2xl sm:text-[32px]">{test.title}</h1>
          <p className="text-sm text-muted-foreground">
            Submitted {formatDateTime(attempt.submittedAt)}
            {attempt.autoSubmitted && ' · submitted automatically when time ran out'}
          </p>
        </div>
        <p className="text-right">
          <span className="block text-4xl font-extrabold">{formatPercent(attempt.percentage)}</span>
          <span className="font-semibold text-muted-foreground">
            {attempt.score} of {attempt.total} correct
            {unanswered > 0 && ` · ${unanswered} unanswered`}
          </span>
        </p>
      </header>

      <ol className="space-y-6">
        {questions.map((q, i) => (
          <ReviewQuestion key={q.id} question={q} index={i} />
        ))}
      </ol>
    </div>
  );
}
