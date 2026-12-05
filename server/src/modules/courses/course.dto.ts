import { httpUrlSchema, idParamsSchema, paginationQuery } from '../../lib/schemas.js';
import { z } from '../../lib/zod.js';
import { COURSE_STATUSES, type CourseDoc } from './course.model.js';

const title = z.string().trim().min(1).max(120);
const description = z.string().trim().min(1).max(5000);

// strictObject: `status`, `createdBy` or any other key in the body is a 400 (no mass assignment).
export const createCourseBodySchema = z
  .strictObject({ title, description, thumbnailUrl: httpUrlSchema.optional() })
  .openapi('CreateCourseRequest');

export const updateCourseBodySchema = z
  .strictObject({
    title: title.optional(),
    description: description.optional(),
    // null removes the thumbnail
    thumbnailUrl: httpUrlSchema.nullable().optional(),
  })
  .refine((b) => Object.keys(b).length > 0, 'Provide at least one field to update')
  .openapi('UpdateCourseRequest');

export const statusBodySchema = z
  .strictObject({ status: z.enum(COURSE_STATUSES) })
  .openapi('CourseStatusRequest');

export const listQuerySchema = z.strictObject({
  ...paginationQuery,
  // Admin only. Ignored for students, who only ever see enabled courses.
  status: z.enum(COURSE_STATUSES).optional(),
});

export { idParamsSchema };

export type CreateCourseInput = z.infer<typeof createCourseBodySchema>;
export type UpdateCourseInput = z.infer<typeof updateCourseBodySchema>;
export type ListQuery = z.infer<typeof listQuerySchema>;

const studentCourseSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    description: z.string(),
    thumbnailUrl: z.string().optional(),
    createdAt: z.string(),
  })
  .openapi('Course');

const adminCourseSchema = studentCourseSchema
  .extend({ status: z.enum(COURSE_STATUSES), createdBy: z.string(), updatedAt: z.string() })
  .openapi('AdminCourse');

export type StudentCourseDto = z.infer<typeof studentCourseSchema>;
export type AdminCourseDto = z.infer<typeof adminCourseSchema>;
export { studentCourseSchema, adminCourseSchema };

/** Allow-list mappers: students never see status or createdBy. */
export function toStudentCourseDto(c: CourseDoc): StudentCourseDto {
  return {
    id: c.id as string,
    title: c.title,
    description: c.description,
    ...(c.thumbnailUrl ? { thumbnailUrl: c.thumbnailUrl } : {}),
    createdAt: c.createdAt.toISOString(),
  };
}

export function toAdminCourseDto(c: CourseDoc): AdminCourseDto {
  return {
    ...toStudentCourseDto(c),
    status: c.status,
    createdBy: c.createdBy.toString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}
