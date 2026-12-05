import { idParamsSchema, objectIdSchema } from '../../lib/schemas.js';
import { z } from '../../lib/zod.js';
import type { ITest } from '../tests/test.model.js';
import { ATTEMPT_STATUSES, type AttemptDoc } from './attempt.model.js';

export const answerBodySchema = z
  .strictObject({ questionId: objectIdSchema, selectedOptionId: objectIdSchema })
  .openapi('AnswerRequest');

// The whole body is optional: a submit may send nothing, relying on what autosave stored.
export const submitBodySchema = z
  .strictObject({ answers: z.array(answerBodySchema).max(500).optional() })
  .optional()
  .openapi('SubmitRequest');

export { idParamsSchema };

export type AnswerInput = z.infer<typeof answerBodySchema>;
export type SubmitInput = z.infer<typeof submitBodySchema>;

const savedAnswerSchema = z.object({ questionId: z.string(), selectedOptionId: z.string() });

// Student-facing question: id, text and option ids/text only. There is no correctOptionId field.
const studentQuestionSchema = z
  .object({
    id: z.string(),
    text: z.string(),
    options: z.array(z.object({ id: z.string(), text: z.string() })),
  })
  .openapi('StudentQuestion');

export const startResponseSchema = z
  .object({
    attempt: z.object({
      id: z.string(),
      status: z.enum(ATTEMPT_STATUSES),
      startedAt: z.string(),
      expiresAt: z.string(),
      serverNow: z.string(),
    }),
    test: z.object({
      id: z.string(),
      courseId: z.string(),
      title: z.string(),
      durationMinutes: z.number(),
    }),
    questions: z.array(studentQuestionSchema),
    savedAnswers: z.array(savedAnswerSchema),
  })
  .openapi('StartTestResponse');

export const savedAnswerResponseSchema = z
  .object({
    questionId: z.string(),
    selectedOptionId: z.string(),
    expiresAt: z.string(),
    serverNow: z.string(),
  })
  .openapi('SavedAnswer');

export const resultSchema = z
  .object({
    attemptId: z.string(),
    status: z.literal('submitted'),
    autoSubmitted: z.boolean(),
    score: z.number(),
    total: z.number(),
    percentage: z.number(),
  })
  .openapi('SubmitResult');

/** `test` must have been loaded WITHOUT correctOptionId, and this mapper never reads it anyway. */
export function toStartDto(
  attempt: AttemptDoc,
  test: Pick<ITest, 'title' | 'durationMinutes' | 'course' | 'questions'> & { id: string },
  now: Date,
): z.infer<typeof startResponseSchema> {
  return {
    attempt: {
      id: attempt.id as string,
      status: attempt.status,
      startedAt: attempt.startedAt.toISOString(),
      expiresAt: attempt.expiresAt.toISOString(),
      serverNow: now.toISOString(),
    },
    test: {
      id: test.id,
      courseId: test.course.toString(),
      title: test.title,
      durationMinutes: test.durationMinutes,
    },
    questions: test.questions.map((q) => ({
      id: q._id.toString(),
      text: q.text,
      options: q.options.map((o) => ({ id: o._id.toString(), text: o.text })),
    })),
    savedAnswers: attempt.answers.map((a) => ({
      questionId: a.questionId.toString(),
      selectedOptionId: a.selectedOptionId.toString(),
    })),
  };
}

export function toResultDto(attempt: AttemptDoc): z.infer<typeof resultSchema> {
  return {
    attemptId: attempt.id as string,
    status: 'submitted',
    autoSubmitted: attempt.autoSubmitted,
    score: attempt.score ?? 0,
    total: attempt.total ?? 0,
    percentage: attempt.percentage ?? 0,
  };
}
