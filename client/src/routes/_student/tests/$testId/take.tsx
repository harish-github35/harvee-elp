import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createFileRoute,
  Link,
  notFound,
  redirect,
  useBlocker,
  useNavigate,
} from '@tanstack/react-router';
import { ChevronLeft, ChevronRight, Send, WifiOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';

import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/states';
import { QuestionNavigator } from '@/components/tests/QuestionNavigator';
import { QuestionPanel } from '@/components/tests/QuestionPanel';
import { ResultCard } from '@/components/tests/ResultCard';
import { SaveIndicator } from '@/components/tests/SaveIndicator';
import { TestTimer } from '@/components/tests/TestTimer';
import { Button, buttonVariants } from '@/components/ui/button';
import { useAutosave } from '@/hooks/useAutosave';
import { useCountdown } from '@/hooks/useCountdown';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { myTestsQuery } from '@/hooks/useStudent';
import { plural } from '@/lib/format';
import { LETTERS } from '@/lib/letters';
import { startTest, submitAttempt } from '@/services/attempts';
import { ApiError } from '@/services/errors';
import { queryKeys } from '@/services/queryKeys';
import type { SubmitResult } from '@/types/api';

export const Route = createFileRoute('/_student/tests/$testId/take')({
  validateSearch: z.object({ q: z.coerce.number().int().min(1).catch(1).default(1) }),
  // Never preload: the loader starts the attempt (and its timer).
  preload: false,
  // Load once per visit (changing ?q must not call start again); leaving drops the data, so
  // coming back or reloading calls the idempotent start, which resumes.
  staleTime: Infinity,
  gcTime: 0,
  loader: async ({ params, context }) => {
    const invalidate = () =>
      Promise.all(
        [queryKeys.tests.all, queryKeys.dashboard.all].map((queryKey) =>
          context.queryClient.invalidateQueries({ queryKey }),
        ),
      );
    try {
      const { result, offset } = await startTest(params.testId);
      if (result.attempt.status === 'submitted') throw new ApiError(409, 'CONFLICT', '');
      void invalidate();
      return { start: result, offset };
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        toast.info('You have already submitted this test.');
        await invalidate();
        const tests = await context.queryClient.fetchQuery(myTestsQuery);
        const attemptId = tests.find((t) => t.id === params.testId)?.attemptId;
        if (attemptId) throw redirect({ to: '/results/$attemptId', params: { attemptId } });
        throw redirect({ to: '/tests' });
      }
      if (err instanceof ApiError && [400, 403, 404].includes(err.status)) throw notFound();
      throw err;
    }
  },
  notFoundComponent: () => (
    <EmptyState
      title="This test isn't available"
      message="It may have been closed, or you are not enrolled in its course."
      action={
        <Link to="/tests" className={buttonVariants()}>
          Back to tests
        </Link>
      }
    />
  ),
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.start.test.title ?? 'Test'} · Harvee` }],
  }),
  component: TakeTestPage,
});

type Answers = Record<string, string>;
const toList = (answers: Answers) =>
  Object.entries(answers).map(([questionId, selectedOptionId]) => ({
    questionId,
    selectedOptionId,
  }));

function TakeTestPage() {
  const { start, offset } = Route.useLoaderData();
  const { q } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const queryClient = useQueryClient();
  const { attempt, test, questions } = start;

  const offsetRef = useRef(offset);
  const [answers, setAnswers] = useState<Answers>(() =>
    Object.fromEntries(start.savedAnswers.map((a) => [a.questionId, a.selectedOptionId])),
  );
  const answersRef = useRef(answers);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const submittedRef = useRef(false);

  const remaining = useCountdown(attempt.expiresAt, offsetRef, offset);
  const timeUp = remaining <= 0;
  const online = useOnlineStatus();
  const current = Math.min(Math.max(q, 1), questions.length) - 1;
  const question = questions[current];

  const submit = useMutation({
    mutationFn: () => submitAttempt(attempt.id, toList(answersRef.current)),
    onSuccess: async (r) => {
      setResult(r);
      setConfirmOpen(false);
      await Promise.all(
        [queryKeys.tests.all, queryKeys.attempts.all, queryKeys.dashboard.all].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
    },
    onError: async (err) => {
      setConfirmOpen(false);
      if (err instanceof ApiError && err.status === 409) {
        toast.info('This test was already submitted.');
        await queryClient.invalidateQueries({ queryKey: queryKeys.tests.all });
        await navigate({ to: '/results/$attemptId', params: { attemptId: attempt.id } });
        return;
      }
      submittedRef.current = false;
      toast.error(`Could not submit: ${err.message}`);
    },
  });

  /** Submits at most once at a time (the ref also stops a second auto-submit at 0). */
  const doSubmit = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    submit.mutate();
  }, [submit]);

  const autosave = useAutosave({
    attemptId: attempt.id,
    offsetRef,
    onConflict: doSubmit,
    onRejected: (message) => toast.error(message),
  });

  // At 0: options are disabled and the test is submitted once.
  useEffect(() => {
    if (timeUp && !result) doSubmit();
  }, [timeUp, result, doSubmit]);

  const locked = timeUp || submit.isPending || result !== null;

  const choose = useCallback(
    (questionId: string, optionId: string) => {
      if (locked) return;
      const next = { ...answersRef.current, [questionId]: optionId };
      answersRef.current = next;
      setAnswers(next);
      autosave.save({ questionId, selectedOptionId: optionId });
    },
    [locked, autosave],
  );

  const go = useCallback(
    (index: number) => void navigate({ search: { q: index + 1 }, replace: true }),
    [navigate],
  );

  // Letter keys pick an option (A to F), unless a dialog is open or a modifier is held.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !question) return;
      if (document.querySelector('[role="alertdialog"]')) return;
      const target = e.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const i = LETTERS.indexOf(e.key.toUpperCase() as (typeof LETTERS)[number]);
      const option = i >= 0 ? question.options[i] : undefined;
      if (!option) return;
      e.preventDefault();
      choose(question.id, option.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [question, choose]);

  // Leaving inside the app asks first (no beforeunload prompt). Changing question is not leaving.
  const blocker = useBlocker({
    shouldBlockFn: ({ current: from, next }) =>
      !submittedRef.current && from.pathname !== next.pathname,
    withResolver: true,
    enableBeforeUnload: false,
  });

  if (result) {
    return (
      <ResultCard
        title={test.title}
        result={result}
        timeUp={timeUp}
        actions={
          <>
            <Link
              to="/results/$attemptId"
              params={{ attemptId: result.attemptId }}
              className={buttonVariants()}
            >
              Review answers
            </Link>
            <Link to="/tests" className={buttonVariants({ variant: 'secondary' })}>
              Back to tests
            </Link>
          </>
        }
      />
    );
  }

  const unanswered = questions.filter((qq) => !answers[qq.id]).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-border pb-4">
        <div className="min-w-0">
          <p className="label-caps text-muted-foreground">Test</p>
          <h1 className="truncate text-2xl">{test.title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <SaveIndicator status={autosave.status} />
          <TestTimer remaining={remaining} />
        </div>
      </header>

      {!online && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border-2 border-warning bg-warning px-4 py-3 font-bold text-warning-foreground"
        >
          <WifiOff aria-hidden className="size-5 shrink-0" />
          You are offline. Keep answering: your answers are kept here and sent when you submit or
          reconnect.
        </div>
      )}
      {timeUp && (
        <p
          role="alert"
          className="rounded-lg border-2 border-warning bg-warning px-4 py-3 font-bold"
        >
          Time is up. Submitting your answers…
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-6">
          {question && (
            <QuestionPanel
              question={question}
              index={current}
              total={questions.length}
              selectedOptionId={answers[question.id]}
              disabled={locked}
              onSelect={(optionId) => choose(question.id, optionId)}
            />
          )}
          <div className="flex justify-between gap-3">
            <Button variant="secondary" disabled={current === 0} onClick={() => go(current - 1)}>
              <ChevronLeft aria-hidden /> Previous
            </Button>
            <Button
              variant="secondary"
              disabled={current >= questions.length - 1}
              onClick={() => go(current + 1)}
            >
              Next <ChevronRight aria-hidden />
            </Button>
          </div>
        </div>

        <aside className="space-y-5 rounded-2xl border-2 border-border p-4 lg:self-start">
          <QuestionNavigator questions={questions} answers={answers} current={current} onGo={go} />
          <Button
            className="w-full"
            disabled={submit.isPending || timeUp}
            onClick={() => setConfirmOpen(true)}
          >
            <Send aria-hidden /> {submit.isPending ? 'Submitting…' : 'Submit test'}
          </Button>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Submit your test?"
        description={
          unanswered > 0 ? (
            <p>
              You have <strong>{plural(unanswered, 'unanswered question')}</strong>. Unanswered
              questions score 0. You can't change your answers after submitting.
            </p>
          ) : (
            <p>All questions are answered. You can't change your answers after submitting.</p>
          )
        }
        confirmLabel={submit.isPending ? 'Submitting…' : 'Submit test'}
        cancelLabel="Keep working"
        pending={submit.isPending}
        onConfirm={doSubmit}
      />

      <ConfirmDialog
        open={blocker.status === 'blocked'}
        onOpenChange={(open) => !open && blocker.reset?.()}
        title="Leave this test?"
        description={
          <p>
            Your saved answers are kept, but <strong>the timer keeps running</strong>. When time is
            up the test is submitted with what you saved.
          </p>
        }
        confirmLabel="Leave test"
        cancelLabel="Stay"
        destructive
        onConfirm={() => blocker.proceed?.()}
      />
    </div>
  );
}
