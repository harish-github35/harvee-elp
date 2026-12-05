import { trusted } from 'mongoose';
import { z } from '../../lib/zod.js';
import { Test } from '../tests/test.model.js';
import { Attempt } from './attempt.model.js';

/**
 * Progress for one student in one course:
 *   progressPercentage = submitted attempts / active tests
 *   averagePercentage  = mean score (as a percentage) of those submitted attempts
 * Both only count tests that are active right now, so progress can never exceed 100%.
 */
export interface RawProgress {
  activeTestCount: number;
  /** The percentage score of each submitted attempt on an active test. */
  percentages: number[];
}

export const progressSchema = z
  .object({
    activeTestCount: z.number(),
    submittedCount: z.number(),
    /** 0 to 100. 0 when the course has no active tests. */
    progressPercentage: z.number(),
    /** Mean score of the submitted attempts, 0 to 100. null when there are none. */
    averagePercentage: z.number().nullable(),
  })
  .openapi('Progress');

export type ProgressDto = z.infer<typeof progressSchema>;

const round2 = (n: number): number => Math.round(n * 100) / 100;

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return round2(values.reduce((sum, v) => sum + v, 0) / values.length);
}

/** Pure. No database. */
export function calcProgress({ activeTestCount, percentages }: RawProgress): ProgressDto {
  const submittedCount = percentages.length;
  return {
    activeTestCount,
    submittedCount,
    progressPercentage:
      activeTestCount === 0 ? 0 : round2((submittedCount / activeTestCount) * 100),
    averagePercentage: mean(percentages),
  };
}

/**
 * Loads the raw numbers for every (student, course) pair in `studentIds` x `courseIds`
 * with two queries, and returns a lookup. Questions are never loaded.
 */
export async function loadProgress(
  studentIds: string[],
  courseIds: string[],
): Promise<(studentId: string, courseId: string) => RawProgress> {
  const activeTests = await Test.find({
    course: trusted({ $in: courseIds }),
    isActive: true,
  }).select('course');

  const courseOfTest = new Map<string, string>();
  const activeCountByCourse = new Map<string, number>();
  for (const t of activeTests) {
    const courseId = t.course.toString();
    courseOfTest.set(t.id as string, courseId);
    activeCountByCourse.set(courseId, (activeCountByCourse.get(courseId) ?? 0) + 1);
  }

  const percentagesByPair = new Map<string, number[]>();
  if (activeTests.length > 0 && studentIds.length > 0) {
    const attempts = await Attempt.find({
      student: trusted({ $in: studentIds }),
      test: trusted({ $in: activeTests.map((t) => t._id) }),
      status: 'submitted',
    }).select('student test percentage');

    for (const a of attempts) {
      const courseId = courseOfTest.get(a.test.toString());
      if (!courseId) continue;
      const key = `${a.student.toString()}:${courseId}`;
      const list = percentagesByPair.get(key) ?? [];
      list.push(a.percentage ?? 0);
      percentagesByPair.set(key, list);
    }
  }

  return (studentId, courseId) => ({
    activeTestCount: activeCountByCourse.get(courseId) ?? 0,
    percentages: percentagesByPair.get(`${studentId}:${courseId}`) ?? [],
  });
}
