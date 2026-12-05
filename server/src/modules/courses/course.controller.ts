import type { RequestHandler } from 'express';
import { sendData } from '../../lib/respond.js';
import {
  toAdminCourseDto,
  toStudentCourseDto,
  type CreateCourseInput,
  type ListQuery,
  type UpdateCourseInput,
} from './course.dto.js';
import type { CourseStatus } from './course.model.js';
import * as courseService from './course.service.js';

// requireAuth guarantees req.user; validate() guarantees req.valid.
const params = (req: Parameters<RequestHandler>[0]): string =>
  (req.valid.params as { id: string }).id;

export const list: RequestHandler = async (req, res) => {
  const query = req.valid.query as ListQuery;
  const role = req.user!.role;
  const { items, total } = await courseService.listCourses(role, query);
  const toDto = role === 'admin' ? toAdminCourseDto : toStudentCourseDto;
  sendData(res, items.map(toDto), { page: query.page, limit: query.limit, total });
};

export const getOne: RequestHandler = async (req, res) => {
  const role = req.user!.role;
  const course = await courseService.getCourse(role, params(req));
  sendData(res, role === 'admin' ? toAdminCourseDto(course) : toStudentCourseDto(course));
};

export const create: RequestHandler = async (req, res) => {
  const course = await courseService.createCourse(
    req.valid.body as CreateCourseInput,
    req.user!.id as string,
  );
  sendData(res, toAdminCourseDto(course), undefined, 201);
};

export const update: RequestHandler = async (req, res) => {
  const course = await courseService.updateCourse(params(req), req.valid.body as UpdateCourseInput);
  sendData(res, toAdminCourseDto(course));
};

export const setStatus: RequestHandler = async (req, res) => {
  const { status } = req.valid.body as { status: CourseStatus };
  sendData(res, toAdminCourseDto(await courseService.setCourseStatus(params(req), status)));
};

export const remove: RequestHandler = async (req, res) => {
  await courseService.deleteCourse(params(req));
  res.status(204).end();
};
