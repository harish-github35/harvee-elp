import { idParamsSchema, objectIdSchema, paginationQuery } from '../../lib/schemas.js';
import { z } from '../../lib/zod.js';
import type { IQuestion, TestDoc } from './test.model.js';

const title = z.string().trim().min(1).max(120);
const durationMinutes = z.number().int().min(1).max(180);

export const createTestBodySchema = z
  .strictObject({ title, durationMinutes })
  .openapi('CreateTestRequest');

export const updateTestBodySchema = z
  .strictObject({ title: title.optional(), durationMinutes: durationMinutes.optional() })
  .refine((b) => Object.keys(b).length > 0, 'Provide at least one field to update')
  .openapi('UpdateTestRequest');

export const activeBodySchema = z
  .strictObject({ isActive: z.boolean() })
  .openapi('TestActiveRequest');

// Options have no ids yet, so the correct one is named by its position in the array.
export const questionBodySchema = z
  .strictObject({
    text: z.string().trim().min(1).max(1000),
    options: z
      .array(z.strictObject({ text: z.string().trim().min(1).max(500) }))
      .min(2)
      .max(6),
    correctOptionIndex: z.number().int().min(0),
  })
  .refine((q) => q.correctOptionIndex < q.options.length, {
    message: 'correctOptionIndex must point at one of the options',
    path: ['correctOptionIndex'],
  })
  .openapi('QuestionRequest');

export const listTestsQuerySchema = z.strictObject({ ...paginationQuery });

export const testIdParamsSchema = idParamsSchema;
export const questionParamsSchema = z.strictObject({
  id: objectIdSchema,
  questionId: objectIdSchema,
});

export type CreateTestInput = z.infer<typeof createTestBodySchema>;
export type UpdateTestInput = z.infer<typeof updateTestBodySchema>;
export type QuestionInput = z.infer<typeof questionBodySchema>;
export type ListTestsQuery = z.infer<typeof listTestsQuerySchema>;

const questionDtoSchema = z
  .object({
    id: z.string(),
    text: z.string(),
    options: z.array(z.object({ id: z.string(), text: z.string() })),
    correctOptionId: z.string(),
  })
  .openapi('AdminQuestion');

const testSummarySchema = z
  .object({
    id: z.string(),
    courseId: z.string(),
    title: z.string(),
    durationMinutes: z.number(),
    isActive: z.boolean(),
    questionCount: z.number(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi('AdminTestSummary');

const testDetailSchema = testSummarySchema
  .extend({ questions: z.array(questionDtoSchema) })
  .openapi('AdminTest');

export { questionDtoSchema, testSummarySchema, testDetailSchema };

export type AdminQuestionDto = z.infer<typeof questionDtoSchema>;

// These include the correct answer: they are for admins only. Student DTOs (Step 7) must not.
export function toAdminQuestionDto(q: IQuestion): AdminQuestionDto {
  return {
    id: q._id.toString(),
    text: q.text,
    options: q.options.map((o) => ({ id: o._id.toString(), text: o.text })),
    correctOptionId: q.correctOptionId.toString(),
  };
}

export function toTestSummaryDto(t: TestDoc): z.infer<typeof testSummarySchema> {
  return {
    id: t.id as string,
    courseId: t.course.toString(),
    title: t.title,
    durationMinutes: t.durationMinutes,
    isActive: t.isActive,
    questionCount: t.questions.length,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

export function toTestDetailDto(t: TestDoc): z.infer<typeof testDetailSchema> {
  return { ...toTestSummaryDto(t), questions: t.questions.map(toAdminQuestionDto) };
}

export const studentTestSchema = z
  .object({
    id: z.string(),
    courseId: z.string(),
    courseTitle: z.string(),
    title: z.string(),
    durationMinutes: z.number(),
    questionCount: z.number(),
    status: z.enum(['not_started', 'in_progress', 'submitted']),
    attemptId: z.string().optional(),
  })
  .openapi('StudentTest');
