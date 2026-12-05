import { trusted } from 'mongoose';
import { AppError } from '../../lib/errors.js';
import { User, type UserDoc } from '../auth/user.model.js';
import { finalizeExpired } from '../attempts/finalize.js';
import { loadProgress, type RawProgress } from '../attempts/progress.js';
import { Course, type CourseDoc } from '../courses/course.model.js';
import type { ListEnrolledQuery } from './enrollment.dto.js';
import { Enrollment, type EnrollmentDoc } from './enrollment.model.js';

function isDuplicateKey(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === 11000;
}

/** A disabled or missing course is 404. A second enrollment is 409 (unique index, so race-safe). */
export async function enroll(studentId: string, courseId: string): Promise<EnrollmentDoc> {
  const course = await Course.findOne({ _id: courseId, status: 'enabled' });
  if (!course) throw AppError.notFound('Course not found');
  try {
    return await Enrollment.create({ student: studentId, course: courseId });
  } catch (err) {
    if (isDuplicateKey(err)) throw AppError.conflict('You are already enrolled in this course');
    throw err;
  }
}

/** The student's enabled courses, newest enrollment first. Disabled courses are hidden, not deleted. */
export async function listMyCourses(
  studentId: string,
): Promise<{ enrollment: EnrollmentDoc; course: CourseDoc }[]> {
  const enrollments = await Enrollment.find({ student: studentId }).sort({
    createdAt: -1,
    _id: -1,
  });
  const courses = await Course.find({
    // trusted(): sanitizeFilter would otherwise strip this server-built $in
    _id: trusted({ $in: enrollments.map((e) => e.course) }),
    status: 'enabled',
  });
  const byId = new Map(courses.map((c) => [c.id as string, c]));

  const rows: { enrollment: EnrollmentDoc; course: CourseDoc }[] = [];
  for (const enrollment of enrollments) {
    const course = byId.get(enrollment.course.toString());
    if (course) rows.push({ enrollment, course });
  }
  return rows;
}

/** Admin: who is enrolled in a course (works for disabled courses too). */
export async function listEnrolledStudents(
  courseId: string,
  query: ListEnrolledQuery,
): Promise<{
  rows: { enrollment: EnrollmentDoc; student: UserDoc; progress: RawProgress }[];
  total: number;
}> {
  if (!(await Course.exists({ _id: courseId }))) throw AppError.notFound('Course not found');
  // Progress counts submitted attempts, so finalize expired ones (all students) first.
  await finalizeExpired();

  const [enrollments, total] = await Promise.all([
    Enrollment.find({ course: courseId })
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    Enrollment.countDocuments({ course: courseId }),
  ]);
  const students = await User.find({ _id: trusted({ $in: enrollments.map((e) => e.student) }) });
  const byId = new Map(students.map((u) => [u.id as string, u]));

  const progressOf = await loadProgress(
    students.map((u) => u.id as string),
    [courseId],
  );

  const rows: { enrollment: EnrollmentDoc; student: UserDoc; progress: RawProgress }[] = [];
  for (const enrollment of enrollments) {
    const student = byId.get(enrollment.student.toString());
    if (student)
      rows.push({ enrollment, student, progress: progressOf(student.id as string, courseId) });
  }
  return { rows, total };
}

export async function courseHasEnrollments(courseId: string): Promise<boolean> {
  return (await Enrollment.exists({ course: courseId })) !== null;
}
