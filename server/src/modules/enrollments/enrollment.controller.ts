import type { RequestHandler } from 'express';
import { sendData } from '../../lib/respond.js';
import {
  toEnrolledStudentDto,
  toEnrollmentDto,
  toMyCourseDto,
  type EnrollInput,
  type ListEnrolledQuery,
} from './enrollment.dto.js';
import * as enrollmentService from './enrollment.service.js';

// requireAuth guarantees req.user; validate() guarantees req.valid.

export const enroll: RequestHandler = async (req, res) => {
  const { courseId } = req.valid.body as EnrollInput;
  const enrollment = await enrollmentService.enroll(req.user!.id as string, courseId);
  sendData(res, toEnrollmentDto(enrollment), undefined, 201);
};

export const listMine: RequestHandler = async (req, res) => {
  const rows = await enrollmentService.listMyCourses(req.user!.id as string);
  sendData(
    res,
    rows.map((r) => toMyCourseDto(r.enrollment, r.course)),
    { total: rows.length },
  );
};

export const listForCourse: RequestHandler = async (req, res) => {
  const { id } = req.valid.params as { id: string };
  const query = req.valid.query as ListEnrolledQuery;
  const { rows, total } = await enrollmentService.listEnrolledStudents(id, query);
  sendData(
    res,
    rows.map((r) => toEnrolledStudentDto(r.enrollment, r.student, r.progress)),
    { page: query.page, limit: query.limit, total },
  );
};
