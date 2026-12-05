import type { Request, RequestHandler } from 'express';
import { sendData } from '../../lib/respond.js';
import {
  toAdminQuestionDto,
  toTestDetailDto,
  toTestSummaryDto,
  type CreateTestInput,
  type ListTestsQuery,
  type QuestionInput,
  type UpdateTestInput,
} from './test.dto.js';
import * as studentTestService from './student-test.service.js';
import * as testService from './test.service.js';

// validate() guarantees req.valid. All of these routes are admin-only.
const id = (req: Request): string => (req.valid.params as { id: string }).id;
const questionId = (req: Request): string =>
  (req.valid.params as { questionId: string }).questionId;

export const create: RequestHandler = async (req, res) => {
  const test = await testService.createTest(id(req), req.valid.body as CreateTestInput);
  sendData(res, toTestDetailDto(test), undefined, 201);
};

export const listForCourse: RequestHandler = async (req, res) => {
  const query = req.valid.query as ListTestsQuery;
  const { items, total } = await testService.listTests(id(req), query);
  sendData(res, items.map(toTestSummaryDto), { page: query.page, limit: query.limit, total });
};

export const getOne: RequestHandler = async (req, res) => {
  sendData(res, toTestDetailDto(await testService.getTest(id(req))));
};

export const update: RequestHandler = async (req, res) => {
  sendData(
    res,
    toTestDetailDto(await testService.updateTest(id(req), req.valid.body as UpdateTestInput)),
  );
};

export const setActive: RequestHandler = async (req, res) => {
  const { isActive } = req.valid.body as { isActive: boolean };
  sendData(res, toTestDetailDto(await testService.setActive(id(req), isActive)));
};

export const remove: RequestHandler = async (req, res) => {
  await testService.deleteTest(id(req));
  res.status(204).end();
};

export const addQuestion: RequestHandler = async (req, res) => {
  const q = await testService.addQuestion(id(req), req.valid.body as QuestionInput);
  sendData(res, toAdminQuestionDto(q), undefined, 201);
};

export const replaceQuestion: RequestHandler = async (req, res) => {
  const q = await testService.replaceQuestion(
    id(req),
    questionId(req),
    req.valid.body as QuestionInput,
  );
  sendData(res, toAdminQuestionDto(q));
};

export const removeQuestion: RequestHandler = async (req, res) => {
  await testService.removeQuestion(id(req), questionId(req));
  res.status(204).end();
};

export const listForStudent: RequestHandler = async (req, res) => {
  const query = req.valid.query as ListTestsQuery;
  const { rows, total } = await studentTestService.listStudentTests(req.user!.id as string, query);
  sendData(res, rows, { page: query.page, limit: query.limit, total });
};
