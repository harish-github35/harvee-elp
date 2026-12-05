import type { components } from './schema';

/** Convenience aliases over the generated OpenAPI types. */
type S = components['schemas'];

export type Course = S['Course'];
export type AdminCourse = S['AdminCourse'];
export type MyCourse = S['MyCourse'];
export type Enrollment = S['Enrollment'];
export type EnrolledStudent = S['EnrolledStudent'];
export type Progress = S['Progress'];
export type StudentTest = S['StudentTest'];
export type StudentDashboard = S['StudentDashboard'];
export type AdminDashboard = S['AdminDashboard'];
export type ResultItem = S['ResultItem'];

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
}
export interface Page<T> {
  items: T[];
  meta: PageMeta;
}

export type StartTestResponse = S['StartTestResponse'];
export type StudentQuestion = S['StudentQuestion'];
export type AnswerInput = S['AnswerRequest'];
export type SavedAnswer = S['SavedAnswer'];
export type SubmitResult = S['SubmitResult'];
export type AttemptReview = S['AttemptReview'];
