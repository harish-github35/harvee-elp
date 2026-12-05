import { AppError } from '../src/lib/errors.js';
import { register } from '../src/modules/auth/auth.service.js';
import { User } from '../src/modules/auth/user.model.js';
import { saveAnswer, startTest, submitAttempt } from '../src/modules/attempts/attempt.service.js';
import { createCourse, setCourseStatus } from '../src/modules/courses/course.service.js';
import { Course } from '../src/modules/courses/course.model.js';
import { enroll } from '../src/modules/enrollments/enrollment.service.js';
import { addQuestion, createTest, setActive } from '../src/modules/tests/test.service.js';

/** The demo students. They all share the password given to `seedDemo`. */
export const DEMO_STUDENTS = [
  { name: 'Alice Demo', email: 'alice@demo.example.com' },
  { name: 'Bob Demo', email: 'bob@demo.example.com' },
  { name: 'Carol Demo', email: 'carol@demo.example.com' },
  { name: 'Dave Demo', email: 'dave@demo.example.com' },
] as const;

const MARKER_COURSE = 'Intro to Web Development';

interface QuestionSpec {
  text: string;
  options: string[];
  correct: number;
}

const HTML_QUESTIONS: QuestionSpec[] = [
  {
    text: 'Which tag creates a hyperlink?',
    options: ['<link>', '<a>', '<href>', '<url>'],
    correct: 1,
  },
  {
    text: 'Which tag holds the page title shown in the browser tab?',
    options: ['<head>', '<title>', '<meta>', '<h1>'],
    correct: 1,
  },
  { text: 'Which element is a list item?', options: ['<ul>', '<ol>', '<li>', '<dl>'], correct: 2 },
  {
    text: 'Which attribute gives an image alternative text?',
    options: ['title', 'alt', 'src', 'name'],
    correct: 1,
  },
  {
    text: 'What does HTML stand for?',
    options: [
      'HyperText Markup Language',
      'High Tech Modern Language',
      'Home Tool Markup Language',
      'Hyperlinks Text Mark Language',
    ],
    correct: 0,
  },
];

const CSS_QUESTIONS: QuestionSpec[] = [
  {
    text: 'Which property changes the text colour?',
    options: ['font-color', 'text-color', 'color', 'fg'],
    correct: 2,
  },
  {
    text: 'Which value makes an element a flex container?',
    options: ['display: flex', 'flex: on', 'layout: flex', 'position: flex'],
    correct: 0,
  },
  {
    text: 'Which selector targets an element with id="main"?',
    options: ['.main', '#main', '*main', '@main'],
    correct: 1,
  },
];

const JS_QUESTIONS: QuestionSpec[] = [
  {
    text: 'Which keyword declares a block-scoped variable?',
    options: ['var', 'let', 'def', 'dim'],
    correct: 1,
  },
  {
    text: 'What does `typeof null` return?',
    options: ['"null"', '"undefined"', '"object"', '"number"'],
    correct: 2,
  },
  {
    text: 'Which method adds an item to the end of an array?',
    options: ['push', 'pop', 'shift', 'unshift'],
    correct: 0,
  },
  {
    text: 'What is the result of 2 + "2" in JavaScript?',
    options: ['4', '"22"', 'NaN', 'TypeError'],
    correct: 1,
  },
];

const PHP_QUESTIONS: QuestionSpec[] = [
  { text: 'Which symbol starts a PHP variable?', options: ['@', '$', '#', '&'], correct: 1 },
  { text: 'Which function prints text?', options: ['echo', 'say', 'write', 'out'], correct: 0 },
];

const DRAFT_QUESTIONS: QuestionSpec[] = [
  {
    text: 'Which attribute describes the purpose of a form control to screen readers?',
    options: ['aria-label', 'data-label', 'class', 'style'],
    correct: 0,
  },
];

interface BuiltTest {
  id: string;
  /** The questions with their real ids, in order. */
  questions: { id: string; optionIds: string[]; correctOptionId: string }[];
}

export interface DemoSummary {
  result: 'created' | 'exists';
  students: number;
  courses: number;
  tests: number;
}

/**
 * Creates demo students, courses, tests, enrollments and a few attempts, all through the same
 * services the API uses (so every rule applies). Idempotent: if the demo course already exists
 * nothing is changed. Needs an existing admin (`npm run seed`).
 */
export async function seedDemo(studentPassword: string): Promise<DemoSummary> {
  if (await Course.exists({ title: MARKER_COURSE })) {
    return { result: 'exists', students: 0, courses: 0, tests: 0 };
  }
  const admin = await User.findOne({ role: 'admin' });
  if (!admin) throw new Error('No admin exists. Run `npm run seed` first.');
  const adminId = admin.id as string;

  const students: Record<string, string> = {};
  for (const s of DEMO_STUDENTS) {
    try {
      students[s.name] = (await register({ ...s, password: studentPassword })).id as string;
    } catch (err) {
      if (!(err instanceof AppError) || err.code !== 'CONFLICT') throw err;
      const existing = await User.findOne({ email: s.email });
      if (!existing) throw err;
      students[s.name] = existing.id as string;
    }
  }
  const [alice, bob, carol] = [
    students['Alice Demo']!,
    students['Bob Demo']!,
    students['Carol Demo']!,
  ];

  const web = await createCourse(
    {
      title: MARKER_COURSE,
      description: 'HTML and CSS from scratch: structure, style and layout.',
    },
    adminId,
  );
  const js = await createCourse(
    { title: 'JavaScript Fundamentals', description: 'Variables, types, functions and arrays.' },
    adminId,
  );
  const php = await createCourse(
    { title: 'Legacy PHP (retired)', description: 'A disabled course: students cannot see it.' },
    adminId,
  );

  const build = async (
    courseId: string,
    title: string,
    durationMinutes: number,
    specs: QuestionSpec[],
    active: boolean,
  ): Promise<BuiltTest> => {
    const test = await createTest(courseId, { title, durationMinutes });
    const questions: BuiltTest['questions'] = [];
    for (const spec of specs) {
      const q = await addQuestion(test.id as string, {
        text: spec.text,
        options: spec.options.map((text) => ({ text })),
        correctOptionIndex: spec.correct,
      });
      questions.push({
        id: q._id.toString(),
        optionIds: q.options.map((o) => o._id.toString()),
        correctOptionId: q.correctOptionId.toString(),
      });
    }
    if (active) await setActive(test.id as string, true);
    return { id: test.id as string, questions };
  };

  const html = await build(web.id as string, 'HTML Basics Quiz', 15, HTML_QUESTIONS, true);
  const css = await build(web.id as string, 'CSS Essentials Quiz', 10, CSS_QUESTIONS, true);
  await build(web.id as string, 'Accessibility (draft)', 10, DRAFT_QUESTIONS, false);
  const jsBasics = await build(js.id as string, 'JavaScript Basics Quiz', 20, JS_QUESTIONS, true);
  await build(php.id as string, 'PHP Basics Quiz', 10, PHP_QUESTIONS, true);
  await setCourseStatus(php.id as string, 'disabled');

  for (const [student, course] of [
    [alice, web],
    [alice, js],
    [bob, web],
    [carol, js],
  ] as const) {
    await enroll(student, course.id as string);
  }

  /** Start the test and answer the first `correct` questions rightly, the rest wrongly, then submit. */
  const take = async (studentId: string, test: BuiltTest, correct: number): Promise<void> => {
    const { attempt } = await startTest(studentId, test.id);
    const answers = test.questions.map((q, i) => ({
      questionId: q.id,
      selectedOptionId:
        i < correct ? q.correctOptionId : q.optionIds.find((o) => o !== q.correctOptionId)!,
    }));
    await submitAttempt(studentId, attempt.id as string, { answers });
  };

  await take(alice, html, 4); // 4/5 = 80%
  await take(alice, css, 3); //  3/3 = 100%
  await take(bob, html, 2); //   2/5 = 40%
  await take(carol, jsBasics, 1); // 1/4 = 25%

  // Alice has started the JavaScript quiz but not finished it: an in-progress attempt.
  const started = await startTest(alice, jsBasics.id);
  const first = jsBasics.questions[0]!;
  await saveAnswer(alice, started.attempt.id as string, {
    questionId: first.id,
    selectedOptionId: first.correctOptionId,
  });

  return { result: 'created', students: DEMO_STUDENTS.length, courses: 3, tests: 5 };
}
