import { trusted, type Types } from 'mongoose';
import { Attempt, type AttemptStatus } from '../attempts/attempt.model.js';
import { finalizeExpired } from '../attempts/finalize.js';
import { Course } from '../courses/course.model.js';
import { Enrollment } from '../enrollments/enrollment.model.js';
import { Test } from './test.model.js';

export type StudentTestStatus = 'not_started' | AttemptStatus;

export interface StudentTestRow {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  durationMinutes: number;
  questionCount: number;
  status: StudentTestStatus;
  attemptId?: string;
}

/**
 * Active tests in the student's enrolled, enabled courses, each tagged not_started, in_progress
 * or submitted. Runs finalizeExpired for this student first so an expired attempt shows as submitted.
 */
export async function listStudentTests(
  studentId: string,
  { page, limit }: { page: number; limit: number },
): Promise<{ rows: StudentTestRow[]; total: number }> {
  await finalizeExpired({ studentId });

  const enrollments = await Enrollment.find({ student: studentId });
  const courses = await Course.find({
    _id: trusted({ $in: enrollments.map((e) => e.course) }),
    status: 'enabled',
  });
  const courseTitle = new Map(courses.map((c) => [c.id as string, c.title]));
  const courseIds: Types.ObjectId[] = courses.map((c) => c._id);

  const filter = { course: trusted({ $in: courseIds }), isActive: true };
  const [tests, total] = await Promise.all([
    // Aggregate with a projection: the questions (and their correct answers) are never loaded.
    Test.aggregate<{
      _id: Types.ObjectId;
      course: Types.ObjectId;
      title: string;
      durationMinutes: number;
      questionCount: number;
    }>([
      { $match: { course: { $in: courseIds }, isActive: true } },
      { $sort: { createdAt: -1, _id: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
      {
        $project: {
          course: 1,
          title: 1,
          durationMinutes: 1,
          questionCount: { $size: '$questions' },
        },
      },
    ]),
    Test.countDocuments(filter),
  ]);

  const attempts = await Attempt.find({
    student: studentId,
    test: trusted({ $in: tests.map((t) => t._id) }),
  });
  const attemptByTest = new Map(attempts.map((a) => [a.test.toString(), a]));

  const rows = tests.map((t): StudentTestRow => {
    const attempt = attemptByTest.get(t._id.toString());
    return {
      id: t._id.toString(),
      courseId: t.course.toString(),
      courseTitle: courseTitle.get(t.course.toString()) ?? '',
      title: t.title,
      durationMinutes: t.durationMinutes,
      questionCount: t.questionCount,
      status: attempt ? attempt.status : 'not_started',
      ...(attempt ? { attemptId: attempt.id as string } : {}),
    };
  });
  return { rows, total };
}
