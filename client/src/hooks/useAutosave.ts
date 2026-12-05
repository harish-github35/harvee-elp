import { useMutationState, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, type RefObject } from 'react';

import { saveAnswer } from '@/services/attempts';
import { ApiError } from '@/services/errors';
import type { AnswerInput } from '@/types/api';

const KEY = 'answer';

/** Retry network errors, 5xx and 429 up to 3 times; never 400 or 409. */
function shouldRetry(count: number, error: unknown) {
  if (count >= 3) return false;
  if (!(error instanceof ApiError)) return true;
  return error.status === 0 || error.status === 429 || error.status >= 500;
}

export type SaveStatus =
  { kind: 'saved' } | { kind: 'saving' } | { kind: 'unsaved'; count: number };

/**
 * Saves each answer at once (no debounce). Each question has its own mutation scope
 * (`answer-<questionId>`), so saves to one question run in order and the last choice wins.
 */
export function useAutosave({
  attemptId,
  offsetRef,
  onConflict,
  onRejected,
}: {
  attemptId: string;
  offsetRef: RefObject<number>;
  /** 409: the attempt is no longer accepting answers (deadline passed or submitted). */
  onConflict: () => void;
  /** Any other 4xx. */
  onRejected: (message: string) => void;
}) {
  const queryClient = useQueryClient();

  const save = useCallback(
    (answer: AnswerInput) => {
      const mutation = queryClient.getMutationCache().build(queryClient, {
        mutationKey: [KEY, attemptId, answer.questionId],
        scope: { id: `answer-${answer.questionId}` },
        mutationFn: async (vars: AnswerInput) => {
          const { result, offset } = await saveAnswer(attemptId, vars);
          offsetRef.current = offset;
          return result;
        },
        retry: shouldRetry,
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
      });
      mutation.execute(answer).catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 409) onConflict();
        else if (
          err instanceof ApiError &&
          err.status >= 400 &&
          err.status < 500 &&
          err.status !== 429
        )
          onRejected(err.message);
      });
    },
    [attemptId, offsetRef, onConflict, onRejected, queryClient],
  );

  // The latest save per question decides that question's state.
  const latest = useMutationState({
    filters: { mutationKey: [KEY, attemptId] },
    select: (m) => ({
      questionId: (m.state.variables as AnswerInput | undefined)?.questionId,
      variables: m.state.variables as AnswerInput | undefined,
      status: m.state.status,
      failureCount: m.state.failureCount,
      submittedAt: m.state.submittedAt,
    }),
  });

  const { status, failed, errored } = useMemo(() => {
    const byQuestion = new Map<string, (typeof latest)[number]>();
    for (const m of latest) {
      if (!m.questionId) continue;
      const prev = byQuestion.get(m.questionId);
      if (!prev || m.submittedAt >= prev.submittedAt) byQuestion.set(m.questionId, m);
    }
    let pending = 0;
    const failedAnswers: AnswerInput[] = [];
    const erroredAnswers: AnswerInput[] = [];
    for (const m of byQuestion.values()) {
      if (m.status === 'error' && m.variables) {
        failedAnswers.push(m.variables);
        erroredAnswers.push(m.variables);
      } else if (m.status === 'pending' && m.failureCount > 0 && m.variables)
        failedAnswers.push(m.variables);
      else if (m.status === 'pending') pending++;
    }
    const s: SaveStatus =
      failedAnswers.length > 0
        ? { kind: 'unsaved', count: failedAnswers.length }
        : pending > 0
          ? { kind: 'saving' }
          : { kind: 'saved' };
    return { status: s, failed: failedAnswers, errored: erroredAnswers };
  }, [latest]);

  // Back online: save again whatever failed for good.
  useEffect(() => {
    const onOnline = () => {
      for (const answer of errored) save(answer);
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [errored, save]);

  return { save, status, failed };
}
