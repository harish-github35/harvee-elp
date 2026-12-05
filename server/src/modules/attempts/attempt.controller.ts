import type { Request, RequestHandler } from 'express';
import { sendData } from '../../lib/respond.js';
import { toResultDto, toStartDto, type AnswerInput, type SubmitInput } from './attempt.dto.js';
import * as attemptService from './attempt.service.js';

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
