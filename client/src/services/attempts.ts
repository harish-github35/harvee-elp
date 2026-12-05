import { timed } from '@/lib/clock';
import type { AnswerInput, SavedAnswer, StartTestResponse, SubmitResult } from '@/types/api';

import { api, unwrap } from './api';

/** Starts the test, or resumes the existing attempt (idempotent). Measures the clock offset. */
export async function startTest(testId: string) {
  return timed(
    async (): Promise<StartTestResponse> =>
      (await unwrap(api.POST('/api/tests/{id}/start', { params: { path: { id: testId } } }))).data,
    (r) => r.attempt.serverNow,
  );
}

/** Upserts one answer. The response carries `serverNow`, so the offset is re-measured. */
export async function saveAnswer(attemptId: string, answer: AnswerInput) {
  return timed(
    async (): Promise<SavedAnswer> =>
      (
        await unwrap(
          api.PUT('/api/attempts/{id}/answers', {
            params: { path: { id: attemptId } },
            body: answer,
          }),
        )
      ).data,
    (r) => r.serverNow,
  );
}

/** Submits with every local answer; the server merges, scores and finalizes. */
export async function submitAttempt(
  attemptId: string,
  answers: AnswerInput[],
): Promise<SubmitResult> {
  return (
    await unwrap(
      api.POST('/api/attempts/{id}/submit', {
        params: { path: { id: attemptId } },
        body: { answers },
      }),
    )
  ).data;
}
