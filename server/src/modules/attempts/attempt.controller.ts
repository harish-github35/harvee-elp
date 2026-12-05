import type { Request, RequestHandler } from 'express';
import { sendData } from '../../lib/respond.js';
import { toResultDto, toStartDto, type AnswerInput, type SubmitInput } from './attempt.dto.js';
import * as attemptService from './attempt.service.js';
import * as historyService from './history.service.js';
import type { HistoryQuery, TestAttemptsQuery } from './history.dto.js';

// requireAuth + requireRole('student') guarantee req.user; validate() guarantees req.valid.
const studentId = (req: Request): string => req.user!.id as string;
const idParam = (req: Request): string => (req.valid.params as { id: string }).id;

export const start: RequestHandler = async (req, res) => {
  const now = new Date();
  const { attempt, test } = await attemptService.startTest(studentId(req), idParam(req), now);
  sendData(res, toStartDto(attempt, { ...test.toObject(), id: test.id as string }, now));
};

export const saveAnswer: RequestHandler = async (req, res) => {
  const now = new Date();
  const { answer, attempt } = await attemptService.saveAnswer(
    studentId(req),
    idParam(req),
    req.valid.body as AnswerInput,
    now,
  );
  sendData(res, {
    ...answer,
    expiresAt: attempt.expiresAt.toISOString(),
    serverNow: now.toISOString(),
  });
};

export const submit: RequestHandler = async (req, res) => {
  const attempt = await attemptService.submitAttempt(
    studentId(req),
    idParam(req),
    req.valid.body as SubmitInput,
  );
  sendData(res, toResultDto(attempt));
};

export const listMine: RequestHandler = async (req, res) => {
  const query = req.valid.query as HistoryQuery;
  const { items, total } = await historyService.listMyResults(studentId(req), query);
  sendData(res, items, { page: query.page, limit: query.limit, total });
};

export const review: RequestHandler = async (req, res) => {
  sendData(res, await historyService.getReview(studentId(req), idParam(req)));
};

// Admin: attempts on one test.
export const listForTest: RequestHandler = async (req, res) => {
  const query = req.valid.query as TestAttemptsQuery;
  const { items, total } = await historyService.listTestAttempts(idParam(req), query);
  sendData(res, items, { page: query.page, limit: query.limit, total });
};
