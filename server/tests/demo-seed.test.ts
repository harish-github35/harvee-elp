import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { DEMO_STUDENTS, seedDemo } from '../scripts/demo-seed.js';
import { createApp } from '../src/app.js';
import { seedAdmin } from '../src/modules/auth/auth.service.js';
import { User } from '../src/modules/auth/user.model.js';
import { Attempt } from '../src/modules/attempts/attempt.model.js';
import { Course } from '../src/modules/courses/course.model.js';
import { Test } from '../src/modules/tests/test.model.js';
import { useTestDb } from './helpers/db.js';

useTestDb();

const app = createApp();
const PASSWORD = 'DemoPass123';

async function login(email: string, password: string) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return agent;
}

describe('seedDemo', () => {
  it('refuses to run without an admin', async () => {
    await expect(seedDemo(PASSWORD)).rejects.toThrow(/npm run seed/);
  });

  it('creates the demo data through the real services, and is idempotent', async () => {
    await seedAdmin({ name: 'Admin', email: 'admin@example.com', password: 'Admin12345' });

    const first = await seedDemo(PASSWORD);
    expect(first).toEqual({ result: 'created', students: 4, courses: 3, tests: 5 });
    expect(await User.countDocuments({ role: 'student' })).toBe(4);
    expect(await Course.countDocuments()).toBe(3);
    expect(await Test.countDocuments()).toBe(5);
    expect(await Attempt.countDocuments({ status: 'submitted' })).toBe(4);
    expect(await Attempt.countDocuments({ status: 'in_progress' })).toBe(1);

    const second = await seedDemo(PASSWORD);
    expect(second.result).toBe('exists');
    expect(await User.countDocuments()).toBe(5);
    expect(await Course.countDocuments()).toBe(3);
    expect(await Attempt.countDocuments()).toBe(5);
  });

  it('gives the admin dashboard and Alice’s dashboard the documented numbers', async () => {
    const admin = await login('admin@example.com', 'Admin12345');
    const { counts } = (await admin.get('/api/dashboard/admin')).body.data;
    expect(counts).toEqual({
      students: 4,
      courses: 3,
      tests: 5,
      submittedAttempts: 4,
      inProgressAttempts: 1,
    });

    const alice = await login(DEMO_STUDENTS[0].email, PASSWORD);
    const { totals, courses, recentResults } = (await alice.get('/api/dashboard/me')).body.data;
    expect(totals).toEqual({ enrolledCourses: 2, submittedCount: 2, averagePercentage: 90 });
    const web = courses.find(
      (c: { course: { title: string } }) => c.course.title === 'Intro to Web Development',
    );
    expect(web.progress).toEqual({
      activeTestCount: 2, // the draft accessibility test does not count
      submittedCount: 2,
      progressPercentage: 100,
      averagePercentage: 90, // (80 + 100) / 2
    });
    const js = courses.find(
      (c: { course: { title: string } }) => c.course.title === 'JavaScript Fundamentals',
    );
    expect(js.progress).toMatchObject({
      activeTestCount: 1,
      submittedCount: 0,
      progressPercentage: 0,
    });
    expect(recentResults.map((r: { test: { title: string } }) => r.test.title)).toEqual([
      'CSS Essentials Quiz',
      'HTML Basics Quiz',
    ]);
  });

  it('the disabled course and the draft test are hidden from students', async () => {
    const dave = await login(DEMO_STUDENTS[3].email, PASSWORD); // not enrolled anywhere
    const catalogue = await dave.get('/api/courses');
    expect(catalogue.body.data.map((c: { title: string }) => c.title).sort()).toEqual([
      'Intro to Web Development',
      'JavaScript Fundamentals',
    ]);
    expect((await dave.get('/api/tests')).body.data).toEqual([]);
  });
});
