import { trusted } from 'mongoose';
import { User } from '../auth/user.model.js';
import { Attempt } from '../attempts/attempt.model.js';
import { finalizeExpired } from '../attempts/finalize.js';
import { queryResults, submittedAt } from '../attempts/history.service.js';
import { calcProgress, loadProgress, mean } from '../attempts/progress.js';
import { toStudentCourseDto } from '../courses/course.dto.js';
import { Course } from '../courses/course.model.js';
import { Enrollment } from '../enrollments/enrollment.model.js';
import { listMyCourses } from '../enrollments/enrollment.service.js';
import { Test } from '../tests/test.model.js';

const RECENT_ADMIN = 10;
const RECENT_STUDENT = 5;

/**
 * Admin dashboard. Finalizes every expired attempt first (for all students), so an expired
 * attempt is counted as submitted, not in progress.
 */
export async function adminDashboard() {
  await finalizeExpired();

  const [students, courses, tests, submittedAttempts, inProgressAttempts] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    Course.countDocuments(),
    Test.countDocuments(),
    Attempt.countDocuments({ status: 'submitted' }),
    Attempt.countDocuments({ status: 'in_progress' }),
  ]);

  const enrollments = await Enrollment.find().sort({ createdAt: -1, _id: -1 }).limit(RECENT_ADMIN);
  const submissions = await Attempt.find({ status: 'submitted' })
    .sort({ updatedAt: -1, _id: -1 })
    .limit(RECENT_ADMIN);

  const tests_ = await Test.find({
    _id: trusted({ $in: submissions.map((a) => a.test) }),
  }).select('course title');
  const testById = new Map(tests_.map((t) => [t.id as string, t]));

  const courseIds = [...enrollments.map((e) => e.course), ...tests_.map((t) => t.course)];
  const courseDocs = await Course.find({ _id: trusted({ $in: courseIds }) });
  const courseById = new Map(courseDocs.map((c) => [c.id as string, c]));

  const userIds = [...enrollments.map((e) => e.student), ...submissions.map((a) => a.student)];
  const userDocs = await User.find({ _id: trusted({ $in: userIds }) });
  const userById = new Map(userDocs.map((u) => [u.id as string, u]));
  const person = (id: string) => {
    const u = userById.get(id);
    return u ? { id, name: u.name, email: u.email } : { id, name: '(deleted user)', email: '' };
  };

  return {
    counts: { students, courses, tests, submittedAttempts, inProgressAttempts },
    recentEnrollments: enrollments.flatMap((e) => {
      const course = courseById.get(e.course.toString());
      return course
        ? [
            {
              id: e.id as string,
              enrolledAt: e.createdAt.toISOString(),
              student: person(e.student.toString()),
              course: { id: course.id as string, title: course.title },
            },
          ]
        : [];
    }),
    recentSubmissions: submissions.flatMap((a) => {
      const test = testById.get(a.test.toString());
      const course = test && courseById.get(test.course.toString());
      if (!test || !course) return [];
      return [
        {
          attemptId: a.id as string,
          student: person(a.student.toString()),
          test: { id: test.id as string, title: test.title },
          course: { id: course.id as string, title: course.title },
          score: a.score ?? 0,
          total: a.total ?? 0,
          percentage: a.percentage ?? 0,
          autoSubmitted: a.autoSubmitted,
          submittedAt: submittedAt(a),
        },
      ];
    }),
  };
}

/** Student dashboard: enabled enrolled courses with progress, plus the 5 most recent results. */
export async function studentDashboard(studentId: string) {
  await finalizeExpired({ studentId });

  const rows = await listMyCourses(studentId);
  const lookup = await loadProgress(
    [studentId],
    rows.map((r) => r.course.id as string),
  );

  const allPercentages: number[] = [];
  const courses = rows.map(({ enrollment, course }) => {
    const raw = lookup(studentId, course.id as string);
    allPercentages.push(...raw.percentages);
    return {
      enrolledAt: enrollment.createdAt.toISOString(),
      course: toStudentCourseDto(course),
      progress: calcProgress(raw),
    };
  });

  const { items: recentResults } = await queryResults(studentId, {
    page: 1,
    limit: RECENT_STUDENT,
  });

  return {
    totals: {
      enrolledCourses: courses.length,
      submittedCount: allPercentages.length,
      averagePercentage: mean(allPercentages),
    },
    courses,
    recentResults,
  };
}
