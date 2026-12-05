# Testing

Server testing evidence. Every number below was copied from one real run of `npm run test:report`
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

The client has no automated tests (a project decision). Its manual checklist and screenshots are added with the client.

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
- **The client.** Not built yet.

## API testing in Postman

`docs/openapi.json` is generated from the same Zod schemas the server validates with. In Postman: **Import** > **File** > choose `docs/openapi.json`. Log in with `POST /api/auth/login`; Postman keeps the `token` cookie automatically. `npm run seed:demo` provides accounts to try (see the README).
