# Testing

Testing evidence for the server (automated) and the client (manual). Every server number below was copied from one real run of `npm run test:report`
(started 2026-12-05 13:49 local). The raw output is saved next to this file:

- [`test-results/vitest-verbose.txt`](test-results/vitest-verbose.txt): every test name with its result
- [`test-results/vitest-results.json`](test-results/vitest-results.json): the same, machine readable

**Result: 18 test files, 410 tests, 410 passed, 0 failed, 0 skipped.**

## How the tests run

| | |
|---|---|
| Tool | Vitest 5 + Supertest, run against the real Express app (no mocks of routes, services or the database) |
| Database | Real MongoDB 8 (the Docker container), a separate database from development (`MONGO_URI_TEST`). It is dropped at the start and end of each test file. The tests refuse to run if `MONGO_URI_TEST` equals `MONGO_URI`. |
| Order | Files run one at a time (`fileParallelism: false`) so they never share a database |
| Time | Expiry is tested by moving an attempt's `expiresAt` in the database and by passing a fixed `now` to `finalizeExpired`. No test waits for a real timer. |

```powershell
cd server
npm test              # run everything
npm run test:report   # run everything and save the evidence in docs/test-results/
```

The client has no automated tests (a project decision). It was tested by hand: see [Client manual E2E](#client-manual-e2e).

## The PDF's test table, mapped to tests

The assessment lists eight modules. Counts are tests in the groups named, all from the run above. A test can count under more than one module (for example the injection tests are both Security and, in part, Error Handling), so the column does not add up to 410.

| PDF module | PDF scenarios | Where it is tested | Tests | Result |
|---|---|---|---|---|
| Authentication | Login, registration, invalid credentials | `auth.test.ts`: register (12), login (4), `/me` (5), logout (2); `seed.test.ts` (4) | 27 | all passed |
| Authorization | Admin and Student access restrictions | `role-matrix.test.ts` (89): all 32 API operations, as anonymous / student / admin; plus the "role matrix" groups in `courses.test.ts` (9), `tests-admin.test.ts` (18), `taking.test.ts` (1), `results.test.ts` (1) and `requireRole` in `auth.test.ts` (1) | 119 | all passed |
| Course Management | Create, update, delete and view courses | `courses.test.ts`: create (12), thumbnail URL validation (13), list and detail (14), update (4), status toggle (2), delete (2) | 47 | all passed |
| Enrollment | Enrollment and duplicate prevention | `enrollments.test.ts`: enroll (8), my courses (4), admin list (4), delete guard (3) | 19 | all passed |
| Test Management | Test creation and question management | `tests-admin.test.ts`: create and read (17), update (4), questions (19), activation rule (5), question lock (3), delete (3), course delete guard (2) | 53 | all passed |
| Test Submission | Answer submission and score calculation | `taking.test.ts`: test list (4), start (6), autosave (6), submit (11); `scoring.test.ts` (8); `finalize.test.ts` (10); `results.test.ts`: history (5), review (4), admin attempts (4) | 58 | all passed |
| Security | Unauthorized API access and input validation | `injection.test.ts` (37), `security.test.ts` (8), the leak guard in `taking.test.ts` (3), and the role matrix above | 47 + role matrix | all passed |
| Error Handling | Invalid requests and server errors | `errorContract.test.ts` (7), "error handling" in `injection.test.ts` (2), `env.test.ts` (3: the server refuses to start without a valid `JWT_SECRET`), `health.test.ts` (1) | 13 | all passed |

Also tested, not in the PDF table: progress and dashboards (`progress.test.ts` 6, `results.test.ts` progress and dashboards 13), OpenAPI generation (`openapi.test.ts` 4), the demo seed (`demo-seed.test.ts` 4).

### The PDF's "Important Business Rules"

| Rule | Test (file > test name) | Result |
|---|---|---|
| A student cannot submit the same test twice | `taking.test.ts` > "has no retakes: starting again after submitting is 409", "a second submit is 409 and does not change the result", "two submits at once: one 200, one 409" | passed |
| No correct answers before submitting | `taking.test.ts` > "leak guard" (3 tests): start, resume, autosave, list and error responses contain no `correct*` field; the stored attempt holds none; `results.test.ts` > "is 409 while the attempt is still in progress" | passed |
| Scores are calculated on the backend | `scoring.test.ts` (8 unit tests), `taking.test.ts` > "scores on the server from the saved answers" | passed |
| Only enrolled students can take a test | `taking.test.ts` > "is refused when not enrolled (403), the course is disabled, the test is inactive or unknown" | passed |

### Security requirements from the PDF

| Requirement | Evidence |
|---|---|
| Passwords hashed | `auth.test.ts` > "stores a bcrypt hash and never the password; passwordHash is not selected by default"; `injection.test.ts` > "no response ever exposes a password hash" |
| Input validation | Strict schemas on every body, query and path parameter. `injection.test.ts` (29 operator-injection cases, path ids, prototype pollution, mass assignment) |
| Auth middleware and RBAC | `role-matrix.test.ts`: the access table must match the OpenAPI document exactly, so a new unclassified route fails the suite |
| Students cannot reach admin APIs | `role-matrix.test.ts` > "a student" (28): every admin route returns 403 |
| Secrets in environment variables | `env.test.ts`; `.env` is git-ignored, `.env.example` is committed |
| Tokens handled securely | `auth.test.ts` > cookie flags (`HttpOnly`, `SameSite=Strict`, `Secure` in production); garbage, wrongly signed, expired, `alg=none` and deleted-user tokens all give 401 |

## Results by file

| File | Tests | Passed |
|---|---:|---:|
| `auth.test.ts` | 25 | 25 |
| `courses.test.ts` | 56 | 56 |
| `demo-seed.test.ts` | 4 | 4 |
| `enrollments.test.ts` | 19 | 19 |
| `env.test.ts` | 3 | 3 |
| `errorContract.test.ts` | 7 | 7 |
| `finalize.test.ts` | 10 | 10 |
| `health.test.ts` | 1 | 1 |
| `injection.test.ts` | 37 | 37 |
| `openapi.test.ts` | 4 | 4 |
| `progress.test.ts` | 6 | 6 |
| `results.test.ts` | 27 | 27 |
| `role-matrix.test.ts` | 89 | 89 |
| `scoring.test.ts` | 8 | 8 |
| `security.test.ts` | 8 | 8 |
| `seed.test.ts` | 4 | 4 |
| `taking.test.ts` | 31 | 31 |
| `tests-admin.test.ts` | 71 | 71 |
| **Total** | **410** | **410** |

## What the tests do not cover

- **Routes missing from the OpenAPI document.** The role matrix is driven by the OpenAPI document. A route added to Express but never documented would not be checked. (Adding a documented route without classifying it does fail.)
- **Real-time behaviour.** Deadlines are tested with stored timestamps, not by waiting. Concurrency (two submits, two enrolls, autosave racing a submit) is tested with simultaneous requests against the real database, which shows the guards work but is not a load test.
- **Rate limiting under real traffic.** Login/register limiting, its scope, and the autosave exemption are tested. Limits are off in every other test.
- **The client, automatically.** The client is covered only by the manual checklist below. It was run once by hand, so a later change could break a flow without anything failing.

## Client manual E2E

The client has no automated tests (a project decision). Instead, every row below was tried by hand in the browser (Chromium, against `npm run dev` on both sides, with the demo seed). "Actual" is what happened, not what was hoped for. Screenshots are in [`screenshots/`](screenshots/): desktop at 1280 px, mobile at 375 px.

Test accounts: the seeded admin, the demo students from `npm run seed:demo`, and a separate QA student registered through the app.

| ID | Area | Steps | Expected | Actual | Result | Screenshot |
|---|---|---|---|---|---|---|
| C01 | Auth | Register with an empty name, a bad email and a short password | Each field shows its own message; nothing is sent | A message shown under each field; no request sent | Pass | |
| C02 | Auth | Register with an email that already exists | Error on the email field | 409 shown as "Email is already registered" on the email field | Pass | |
| C03 | Auth | Sign in with a wrong password | One general message that does not say which part was wrong | "Invalid email or password" alert above the form | Pass | [01](screenshots/01-auth-login.png) |
| C04 | Guards | Signed out, open `/tests` | Sent to sign in, then back to `/tests` | Redirected to `/login?redirect=/tests`; after sign-in landed on `/tests` | Pass | |
| C05 | Guards | As a student open `/admin`; as an admin open `/` | Each is sent to their own home | Student landed on `/`, admin on `/admin` | Pass | |
| C06 | Auth | Sign out from the user menu | Session ends, sent to sign in | Toast "Signed out", sent to `/login`; protected pages redirect to sign in | Pass | |
| C07 | Auth | Reload any signed-in page | Still signed in | Same page shown after reload | Pass | |
| C08 | Shell | At 375 px open the menu button | Navigation opens in a side sheet | Sheet with all links, current page highlighted, Esc closes it | Pass | [21](screenshots/21-mobile-nav-menu.png) |
| C09 | Catalogue | Open Courses as a student while one course is disabled | Disabled courses are not listed | Only the 2 enabled courses listed | Pass | [03](screenshots/03-student-catalogue.png) |
| C10 | Enrolment | Open a course, press Enrol | Enrolled, tests appear | "Enrolled on <date>" shown and the course's tests listed | Pass | [04](screenshots/04-student-course-not-enrolled.png), [05](screenshots/05-student-course-enrolled.png) |
| C11 | Enrolment | Enrol again from a second tab | Duplicate refused | 409 toast "You are already enrolled in this course" | Pass | |
| C12 | Catalogue | Open `/courses/<unknown id>` | Not found page | Not found page with a "Go home" link | Pass | |
| C13 | Test taking | Press Start on a test | Confirm dialog explains the timer first | Dialog with question count, duration and the "keeps running" warning | Pass | [06](screenshots/06-student-start-confirm.png) |
| C14 | Test taking | Press A to D on the keyboard | Option chosen and saved | Option selected, indicator shows "All answers saved", navigator marks the question | Pass | [07](screenshots/07-student-test-taking.png) |
| C15 | Test taking | Reload the page mid-test | Answers and remaining time kept | Same answers restored; timer continued from the server deadline | Pass | |
| C16 | Test taking | Click a nav link mid-test | Asked before leaving | Leave dialog shown; Stay keeps the test open | Pass | |
| C17 | Test taking | Submit with unanswered questions, double-click Submit | Confirm shows the unanswered count; one submit only | Dialog said how many were unanswered; one POST sent; result card shown | Pass | |
| C18 | Timer | Take a 1-minute test and wait | Warning near the end, auto-submit at 0 | "30 seconds left" announced; at 0:00 submitted automatically, heading "Time's up, submitted automatically" | Pass | |
| C19 | Test taking | Open the take page of a test already submitted | Sent to the result | Toast and redirect to `/results/<attemptId>` | Pass | |
| C20 | Security | Inspect the start and autosave responses in DevTools | No correct answers before submit | No `correctOptionId` (or any `correct*` field) in either response | Pass | |
| C21 | Results | Open Results, then one result | Scores listed; review marks each question | List with score and date; review shows Correct, Incorrect and No answer with icons and text, and "Your answer / Correct answer" | Pass | [08](screenshots/08-student-results.png), [09](screenshots/09-student-review.png) |
| C22 | Dashboard | Open the student dashboard | Counts, progress and recent results | Enrolled count, tests submitted, average, per-course progress bar | Pass | [02](screenshots/02-student-dashboard.png) |
| C23 | Admin courses | Create a course with an existing title; with a `javascript:` thumbnail URL | Both refused on the field | 409 shown on Title; URL refused with "Must be an http or https URL" | Pass | |
| C24 | Admin courses | Create, edit (add thumbnail), disable, enable | Each saved; list and student catalogue follow | Status badge changed; disabled course vanished from the student catalogue | Pass | [11](screenshots/11-admin-courses-list.png) |
| C25 | Admin courses | Delete a course that has tests; delete an empty course | First refused, second deleted | 409 toast for the first; the empty course was removed after confirm | Pass | |
| C26 | Admin courses | Open a course, switch tabs | Tests and enrolled students, with progress | Students tab matched the seed (Alice 2/3, 90% average; Bob 40%) | Pass | [12](screenshots/12-admin-course-detail.png) |
| C27 | Test builder | New test with 0 questions; add a question with blanks | Cannot activate yet; question form validates | Active switch disabled with the reason shown; field errors for blank text and options | Pass | [13](screenshots/13-admin-test-builder.png) |
| C28 | Test builder | Delete the last question of an active test; edit a question after students answered | Both refused | 409 toasts for both | Pass | |
| C29 | Attempts | Open a test's attempts, filter by status | Every student's attempt and score | List with status, dates and score; filter worked | Pass | [14](screenshots/14-admin-test-attempts.png) |
| C30 | Admin dashboard | Open `/admin` | Counts match the database | 5 students, 4 courses, 7 tests, 8 submitted; auto-submitted attempts marked | Pass | [10](screenshots/10-admin-dashboard.png) |
| C31 | Responsive | Every page at 375 px | No sideways page scroll | Fine after one fix (the admin dashboard was 4 px too wide; fixed in step 18). The admin course table scrolls inside its own frame | Pass | [20](screenshots/20-mobile-student-dashboard.png), [22](screenshots/22-mobile-catalogue.png), [23](screenshots/23-mobile-test-taking.png), [24](screenshots/24-mobile-review.png), [25](screenshots/25-mobile-admin-dashboard.png), [26](screenshots/26-mobile-admin-courses.png) |
| C32 | Accessibility | Press Tab on a fresh page; measure every control at 375 px | Skip link first; every control at least 44 px | Skip link appears first. Card and row title links were 19 to 25 px high; fixed in step 18 by making the whole card or row the link. All controls now 44 px or more | Pass | |

## API testing in Postman

`docs/openapi.json` is generated from the same Zod schemas the server validates with. In Postman: **Import** > **File** > choose `docs/openapi.json`. Log in with `POST /api/auth/login`; Postman keeps the `token` cookie automatically. `npm run seed:demo` provides accounts to try (see the README).
