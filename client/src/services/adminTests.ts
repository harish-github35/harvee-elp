import type { Page, PageMeta } from '@/types/api';
import type { components } from '@/types/schema';

import { api, expectNoContent, unwrap } from './api';

type S = components['schemas'];
export type AdminTest = S['AdminTest'];
export type AdminQuestion = S['AdminQuestion'];
export type AdminAttempt = S['AdminAttempt'];
export type QuestionInput = S['QuestionRequest'];
export type AttemptStatus = AdminAttempt['status'];

const path = (id: string) => ({ params: { path: { id } } });

export async function createTest(courseId: string, body: S['CreateTestRequest']) {
  return (await unwrap(api.POST('/api/courses/{id}/tests', { ...path(courseId), body }))).data;
}

export async function getTest(id: string): Promise<AdminTest> {
  return (await unwrap(api.GET('/api/tests/{id}', path(id)))).data;
}

export async function updateTest(id: string, body: S['UpdateTestRequest']) {
  return (await unwrap(api.PATCH('/api/tests/{id}', { ...path(id), body }))).data;
}

/** 409 when activating a test with no questions. */
export async function setTestActive(id: string, isActive: boolean) {
  return (await unwrap(api.PATCH('/api/tests/{id}/active', { ...path(id), body: { isActive } })))
    .data;
}

/** 409 if the test has attempts. */
export async function deleteTest(id: string) {
  await expectNoContent(api.DELETE('/api/tests/{id}', path(id)));
}

/** Questions lock (409) once any attempt exists. */
export async function addQuestion(testId: string, body: QuestionInput) {
  return (await unwrap(api.POST('/api/tests/{id}/questions', { ...path(testId), body }))).data;
}

export async function editQuestion(testId: string, questionId: string, body: QuestionInput) {
  return (
    await unwrap(
      api.PUT('/api/tests/{id}/questions/{questionId}', {
        params: { path: { id: testId, questionId } },
        body,
      }),
    )
  ).data;
}

export async function deleteQuestion(testId: string, questionId: string) {
  await expectNoContent(
    api.DELETE('/api/tests/{id}/questions/{questionId}', {
      params: { path: { id: testId, questionId } },
    }),
  );
}

export const ATTEMPTS_PAGE_SIZE = 20;

export async function listTestAttempts(
  testId: string,
  page: number,
  status?: AttemptStatus,
): Promise<Page<AdminAttempt>> {
  const { data, meta } = await unwrap(
    api.GET('/api/tests/{id}/attempts', {
      params: { path: { id: testId }, query: { page, limit: ATTEMPTS_PAGE_SIZE, status } },
    }),
  );
  return { items: data, meta: meta as PageMeta };
}
