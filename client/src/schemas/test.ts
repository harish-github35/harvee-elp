import { z } from 'zod';

/** Mirrors server/src/modules/tests/test.dto.ts. */
export const testDetailsSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(120, 'At most 120 characters'),
  durationMinutes: z
    .number({ error: 'Enter a whole number of minutes' })
    .int('Enter a whole number of minutes')
    .min(1, 'At least 1 minute')
    .max(180, 'At most 180 minutes'),
});
export type TestDetailsValues = z.infer<typeof testDetailsSchema>;

export const questionSchema = z
  .object({
    text: z.string().trim().min(1, 'Enter the question').max(1000, 'At most 1000 characters'),
    options: z
      .array(
        z.object({
          text: z
            .string()
            .trim()
            .min(1, 'Enter the option text')
            .max(500, 'At most 500 characters'),
        }),
      )
      .min(2, 'At least 2 options')
      .max(6, 'At most 6 options'),
    correctOptionIndex: z.number({ error: 'Choose the correct option' }).int().min(0),
  })
  .refine((q) => q.correctOptionIndex < q.options.length, {
    message: 'Choose the correct option',
    path: ['correctOptionIndex'],
  });
export type QuestionValues = z.infer<typeof questionSchema>;
