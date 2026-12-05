import { AppError } from '../../lib/errors.js';
import type { Role } from '../auth/user.model.js';
import { courseHasEnrollments } from '../enrollments/enrollment.service.js';
import { courseHasTests } from '../tests/test.service.js';
import type { CreateCourseInput, ListQuery, UpdateCourseInput } from './course.dto.js';
import { Course, type CourseDoc, type CourseStatus } from './course.model.js';

function isDuplicateKey(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === 11000;
}

const DUPLICATE_TITLE = 'A course with this title already exists';

/** Admins see every course. Students only ever see enabled ones. */
export async function listCourses(
  role: Role,
  query: ListQuery,
): Promise<{ items: CourseDoc[]; total: number }> {
  const status: CourseStatus | undefined = role === 'admin' ? query.status : 'enabled';
  const filter: { status?: CourseStatus } = status ? { status } : {};
  const [items, total] = await Promise.all([
    Course.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    Course.countDocuments(filter),
  ]);
  return { items, total };
}

/** A disabled course is "not found" for a student, exactly like a missing one. */
export async function getCourse(role: Role, id: string): Promise<CourseDoc> {
  const course = await Course.findById(id);
  if (!course || (role !== 'admin' && course.status !== 'enabled')) {
    throw AppError.notFound('Course not found');
  }
  return course;
}

export async function createCourse(input: CreateCourseInput, adminId: string): Promise<CourseDoc> {
  try {
    return await Course.create({
      title: input.title,
      description: input.description,
      ...(input.thumbnailUrl ? { thumbnailUrl: input.thumbnailUrl } : {}),
      createdBy: adminId,
    });
  } catch (err) {
    if (isDuplicateKey(err)) throw AppError.conflict(DUPLICATE_TITLE);
    throw err;
  }
}

export async function updateCourse(id: string, input: UpdateCourseInput): Promise<CourseDoc> {
  const course = await Course.findById(id);
  if (!course) throw AppError.notFound('Course not found');

  if (input.title !== undefined) course.title = input.title;
  if (input.description !== undefined) course.description = input.description;
  if (input.thumbnailUrl === null) course.set('thumbnailUrl', undefined);
  else if (input.thumbnailUrl !== undefined) course.thumbnailUrl = input.thumbnailUrl;

  try {
    return await course.save();
  } catch (err) {
    if (isDuplicateKey(err)) throw AppError.conflict(DUPLICATE_TITLE);
    throw err;
  }
}

export async function setCourseStatus(id: string, status: CourseStatus): Promise<CourseDoc> {
  const course = await Course.findByIdAndUpdate(id, { status }, { returnDocument: 'after' });
  if (!course) throw AppError.notFound('Course not found');
  return course;
}

/** 409 if the course has enrollments or tests: disable it instead. */
export async function deleteCourse(id: string): Promise<void> {
  if ((await courseHasEnrollments(id)) || (await courseHasTests(id))) {
    throw AppError.conflict(
      'This course has enrollments or tests and cannot be deleted. Disable it instead.',
    );
  }
  const deleted = await Course.findByIdAndDelete(id);
  if (!deleted) throw AppError.notFound('Course not found');
}
