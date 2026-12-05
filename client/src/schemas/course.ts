import { z } from 'zod';

/** Mirrors server/src/modules/courses/course.dto.ts. */
const isHttpUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
};

export const courseSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(120, 'At most 120 characters'),
  description: z.string().trim().min(1, 'Enter a description').max(5000, 'At most 5000 characters'),
  // Empty means "no thumbnail".
  thumbnailUrl: z
    .string()
    .trim()
    .max(2048, 'At most 2048 characters')
    .refine((v) => v === '' || isHttpUrl(v), 'Must be an http or https URL'),
});
export type CourseValues = z.infer<typeof courseSchema>;
