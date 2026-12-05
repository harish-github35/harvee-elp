import { trusted } from 'mongoose';
import { AppError } from '../../lib/errors.js';
import { User } from '../auth/user.model.js';
import { Course } from '../courses/course.model.js';
import { Enrollment } from '../enrollments/enrollment.model.js';
import { Test } from '../tests/test.model.js';
import type { HistoryQuery, ResultItem, TestAttemptsQuery } from './history.dto.js';
import { Attempt, type AttemptDoc } from './attempt.model.js';
import { finalizeExpired } from './finalize.js';

interface VisibleTest {
  title: string;
  courseId: string;
  courseTitle: string;
}

/**
 * Every test in the student's enrolled, ENABLED courses. A disabled course is hidden from
 * students everywhere, results included; its data stays in the database and returns on re-enable.
 */
export async function visibleTests(studentId: string): Promise<Map<string, VisibleTest>> {
  const enrollments = await Enrollment.find({ student: studentId });
  const courses = await Course.find({
    _id: trusted({ $in: enrollments.map((e) => e.course) }),
    status: 'enabled',
  });
  const titleOf = new Map(courses.map((c) => [c.id as string, c.title]));

  const tests = await Test.find({
    course: trusted({ $in: courses.map((c) => c._id) }),
  }).select('course title'); // never loads the questions

  const map = new Map<string, VisibleTest>();
  for (const t of tests) {
    const courseId = t.course.toString();
    map.set(t.id as string, { title: t.title, courseId, courseTitle: titleOf.get(courseId) ?? '' });
  }
  return map;
}

/** An attempt is submitted at its last write; submitted attempts are never written again. */
export const submittedAt = (a: AttemptDoc): string => a.updatedAt.toISOString();

export function toResultItem(a: AttemptDoc, info: VisibleTest): ResultItem {
  return {
    attemptId: a.id as string,
    test: { id: a.test.toString(), title: info.title },
    course: { id: info.courseId, title: info.courseTitle },
    score: a.score ?? 0,
    total: a.total ?? 0,
    percentage: a.percentage ?? 0,
    autoSubmitted: a.autoSubmitted,
    startedAt: a.startedAt.toISOString(),
    submittedAt: submittedAt(a),
  };
}

/** Submitted results, newest first. Callers must have run finalizeExpired for this student. */
export async function queryResults(
  studentId: string,
  { page, limit }: HistoryQuery,
): Promise<{ items: ResultItem[]; total: number }> {
  const tests = await visibleTests(studentId);
  const filter = {
    student: studentId,
    status: 'submitted' as const,
    test: trusted({ $in: [...tests.keys()] }),
  };
  const [attempts, total] = await Promise.all([
    Attempt.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Attempt.countDocuments(filter),
  ]);
  const items = attempts.flatMap((a) => {
    const info = tests.get(a.test.toString());
    return info ? [toResultItem(a, info)] : [];
  });
  return { items, total };
}

export async function listMyResults(studentId: string, query: HistoryQuery) {
  await finalizeExpired({ studentId });
  return queryResults(studentId, query);
}

/** Full review of a submitted attempt, including the correct options. Only for its owner. */
export async function getReview(studentId: string, attemptId: string) {
  await finalizeExpired({ studentId });

  // Another student's attempt is a 404, never a 403.
  const attempt = await Attempt.findOne({ _id: attemptId, student: studentId });
  if (!attempt) throw AppError.notFound('Attempt not found');
  if (attempt.status !== 'submitted') {
    throw AppError.conflict('The review is available once you have submitted');
  }

  const test = await Test.findById(attempt.test);
  const course = test && (await Course.exists({ _id: test.course, status: 'enabled' }));
  if (!test || !course) throw AppError.notFound('Attempt not found');

  const selected = new Map(
    attempt.answers.map((a) => [a.questionId.toString(), a.selectedOptionId]),
  );
  return {
    attempt: {
      id: attempt.id as string,
      score: attempt.score ?? 0,
      total: attempt.total ?? 0,
      percentage: attempt.percentage ?? 0,
      autoSubmitted: attempt.autoSubmitted,
      startedAt: attempt.startedAt.toISOString(),
      submittedAt: submittedAt(attempt),
    },
    test: { id: test.id as string, title: test.title, courseId: test.course.toString() },
    questions: test.questions.map((q) => {
      const chosen = selected.get(q._id.toString());
      return {
        id: q._id.toString(),
        text: q.text,
        options: q.options.map((o) => ({ id: o._id.toString(), text: o.text })),
        correctOptionId: q.correctOptionId.toString(),
        selectedOptionId: chosen ? chosen.toString() : null,
        isCorrect: chosen !== undefined && chosen.equals(q.correctOptionId),
      };
    }),
  };
}

/** Admin: every attempt on a test. Finalizes all expired attempts first, for every student. */
export async function listTestAttempts(testId: string, { page, limit, status }: TestAttemptsQuery) {
  if (!(await Test.exists({ _id: testId }))) throw AppError.notFound('Test not found');
  await finalizeExpired();

  const filter = { test: testId, ...(status ? { status } : {}) };
  const [attempts, total] = await Promise.all([
    Attempt.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Attempt.countDocuments(filter),
  ]);
  const users = await User.find({ _id: trusted({ $in: attempts.map((a) => a.student) }) });
  const userById = new Map(users.map((u) => [u.id as string, u]));

  const items = attempts.flatMap((a) => {
    const student = userById.get(a.student.toString());
    if (!student) return [];
    const submitted = a.status === 'submitted';
    return [
      {
        attemptId: a.id as string,
        student: { id: student.id as string, name: student.name, email: student.email },
        status: a.status,
        autoSubmitted: a.autoSubmitted,
        startedAt: a.startedAt.toISOString(),
        expiresAt: a.expiresAt.toISOString(),
        ...(submitted ? { submittedAt: submittedAt(a) } : {}),
        ...(a.score !== undefined ? { score: a.score } : {}),
        ...(a.total !== undefined ? { total: a.total } : {}),
        ...(a.percentage !== undefined ? { percentage: a.percentage } : {}),
      },
    ];
  });
  return { items, total };
}
