import { z } from '../../lib/zod.js';
import { progressSchema } from '../attempts/progress.js';
import { studentCourseSchema } from '../courses/course.dto.js';
import { resultItemSchema } from '../attempts/history.dto.js';

const person = z.object({ id: z.string(), name: z.string(), email: z.string() });
const ref = z.object({ id: z.string(), title: z.string() });

export const adminDashboardSchema = z
  .object({
    counts: z.object({
      students: z.number(),
      courses: z.number(),
      tests: z.number(),
      submittedAttempts: z.number(),
      /** Shown separately: not yet submitted and not yet past the deadline + grace. */
      inProgressAttempts: z.number(),
    }),
    recentEnrollments: z.array(
      z.object({ id: z.string(), enrolledAt: z.string(), student: person, course: ref }),
    ),
    recentSubmissions: z.array(
      z.object({
        attemptId: z.string(),
        student: person,
        test: ref,
        course: ref,
        score: z.number(),
        total: z.number(),
        percentage: z.number(),
        autoSubmitted: z.boolean(),
        submittedAt: z.string(),
      }),
    ),
  })
  .openapi('AdminDashboard');

export const studentDashboardSchema = z
  .object({
    totals: z.object({
      enrolledCourses: z.number(),
      submittedCount: z.number(),
      /** Mean score across all submitted attempts counted in the courses below; null if none. */
      averagePercentage: z.number().nullable(),
    }),
    courses: z.array(
      z.object({ enrolledAt: z.string(), course: studentCourseSchema, progress: progressSchema }),
    ),
    recentResults: z.array(resultItemSchema),
  })
  .openapi('StudentDashboard');
