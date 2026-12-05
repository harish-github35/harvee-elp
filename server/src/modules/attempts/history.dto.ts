import { paginationQuery } from '../../lib/schemas.js';
import { z } from '../../lib/zod.js';
import { ATTEMPT_STATUSES } from './attempt.model.js';

export const historyQuerySchema = z.strictObject({ ...paginationQuery });

export const testAttemptsQuerySchema = z.strictObject({
  ...paginationQuery,
  status: z.enum(ATTEMPT_STATUSES).optional(),
});

export type HistoryQuery = z.infer<typeof historyQuerySchema>;
export type TestAttemptsQuery = z.infer<typeof testAttemptsQuerySchema>;

export const resultItemSchema = z
  .object({
    attemptId: z.string(),
    test: z.object({ id: z.string(), title: z.string() }),
    course: z.object({ id: z.string(), title: z.string() }),
    score: z.number(),
    total: z.number(),
    percentage: z.number(),
    autoSubmitted: z.boolean(),
    startedAt: z.string(),
    submittedAt: z.string(),
  })
  .openapi('ResultItem');

export type ResultItem = z.infer<typeof resultItemSchema>;

export const reviewSchema = z
  .object({
    attempt: z.object({
      id: z.string(),
      score: z.number(),
      total: z.number(),
      percentage: z.number(),
      autoSubmitted: z.boolean(),
      startedAt: z.string(),
      submittedAt: z.string(),
    }),
    test: z.object({ id: z.string(), title: z.string(), courseId: z.string() }),
    questions: z.array(
      z.object({
        id: z.string(),
        text: z.string(),
        options: z.array(z.object({ id: z.string(), text: z.string() })),
        correctOptionId: z.string(),
        /** null when the student left it unanswered. */
        selectedOptionId: z.string().nullable(),
        isCorrect: z.boolean(),
      }),
    ),
  })
  .openapi('AttemptReview');

export const adminAttemptSchema = z
  .object({
    attemptId: z.string(),
    student: z.object({ id: z.string(), name: z.string(), email: z.string() }),
    status: z.enum(ATTEMPT_STATUSES),
    autoSubmitted: z.boolean(),
    startedAt: z.string(),
    expiresAt: z.string(),
    /** Present once submitted. */
    submittedAt: z.string().optional(),
    score: z.number().optional(),
    total: z.number().optional(),
    percentage: z.number().optional(),
  })
  .openapi('AdminAttempt');
