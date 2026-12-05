import { idParamsSchema, objectIdSchema, paginationQuery } from '../../lib/schemas.js';
import { z } from '../../lib/zod.js';
import { studentCourseSchema, toStudentCourseDto } from '../courses/course.dto.js';
import type { CourseDoc } from '../courses/course.model.js';
import type { UserDoc } from '../auth/user.model.js';
import { calcProgress, progressSchema, type RawProgress } from '../attempts/progress.js';
import type { EnrollmentDoc } from './enrollment.model.js';

// The student id is never accepted from the client: it comes from the login cookie.
export const enrollBodySchema = z
  .strictObject({ courseId: objectIdSchema })
  .openapi('EnrollRequest');

export const listEnrolledQuerySchema = z.strictObject({ ...paginationQuery });

export { idParamsSchema };

export type EnrollInput = z.infer<typeof enrollBodySchema>;
export type ListEnrolledQuery = z.infer<typeof listEnrolledQuerySchema>;

export const enrollmentSchema = z
  .object({ id: z.string(), courseId: z.string(), enrolledAt: z.string() })
  .openapi('Enrollment');

export const myCourseSchema = z
  .object({ id: z.string(), enrolledAt: z.string(), course: studentCourseSchema })
  .openapi('MyCourse');

export const enrolledStudentSchema = z
  .object({
    id: z.string(),
    enrolledAt: z.string(),
    student: z.object({ id: z.string(), name: z.string(), email: z.string() }),
    progress: progressSchema,
  })
  .openapi('EnrolledStudent');

export function toEnrollmentDto(e: EnrollmentDoc): z.infer<typeof enrollmentSchema> {
  return {
    id: e.id as string,
    courseId: e.course.toString(),
    enrolledAt: e.createdAt.toISOString(),
  };
}

export function toMyCourseDto(e: EnrollmentDoc, course: CourseDoc): z.infer<typeof myCourseSchema> {
  return {
    id: e.id as string,
    enrolledAt: e.createdAt.toISOString(),
    course: toStudentCourseDto(course),
  };
}

export function toEnrolledStudentDto(
  e: EnrollmentDoc,
  student: UserDoc,
  progress: RawProgress,
): z.infer<typeof enrolledStudentSchema> {
  return {
    id: e.id as string,
    enrolledAt: e.createdAt.toISOString(),
    student: { id: student.id as string, name: student.name, email: student.email },
    progress: calcProgress(progress),
  };
}
