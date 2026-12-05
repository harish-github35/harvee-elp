# API reference

Base URL (development): `http://localhost:5000/api`

The full, machine-readable contract is [`openapi.json`](openapi.json), generated from the same Zod schemas the server validates with. While the server runs outside production, interactive docs are at `http://localhost:5000/api/docs`. This page is the human overview.

## Conventions

**Success** responses are `{ "data": ..., "meta": ... }` (`meta` only on lists).

```json
{ "data": [{ "id": "...", "title": "..." }], "meta": { "page": 1, "limit": 20, "total": 1 } }
```

**Errors** are always `{ "error": { "code", "message", "details"? } }`:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request",
    "details": [{ "path": "email", "message": "..." }]
  }
}
```

| Code               | Status | Meaning                                                        |
| ------------------ | -----: | -------------------------------------------------------------- |
| `VALIDATION_ERROR` |    400 | Body, query or path parameter failed validation                |
| `UNAUTHENTICATED`  |    401 | No valid session cookie, or wrong email/password               |
| `FORBIDDEN`        |    403 | Signed in, but not allowed (wrong role, not enrolled, ...)     |
| `NOT_FOUND`        |    404 | No such resource, or no such route                             |
| `CONFLICT`         |    409 | The request conflicts with current state (see business rules) |
| `RATE_LIMITED`     |    429 | Too many requests                                              |
| `INTERNAL_ERROR`   |    500 | Unexpected failure. The message is generic; no stack trace.    |

Request bodies must be `application/json` (anything else on a write route is 400), at most 100 KB, and are validated strictly: unknown fields are rejected, not ignored.

## Authentication flow

1. `POST /api/auth/register` creates a **student** account. Admins are never created through the API; the single admin comes from `npm run seed`.
2. `POST /api/auth/login` checks email and password and sets a `token` cookie: a signed JWT (HS256), `HttpOnly`, `SameSite=Strict`, `Secure` in production, expiring after `JWT_EXPIRES_IN` (default 1 day). The token is never in a response body, so page scripts cannot read it.
3. Every other call sends that cookie automatically (browser) or via a cookie jar (Postman, Supertest).
4. On each request the server loads the user from the database, so a deleted user's token stops working immediately and the role is always current.
5. `POST /api/auth/logout` clears the cookie. `GET /api/auth/me` returns the current user.

Passwords are 8 to 72 characters with at least a letter and a digit, hashed with bcrypt (cost 12). The login error is the same for an unknown email and a wrong password.

Rate limits (per IP): 300 requests / 15 minutes across `/api` (autosave, `PUT /api/attempts/:id/answers`, is exempt so a busy classroom cannot lose answers), and 10 / 15 minutes shared by login and register. Both are on only when the real server runs.

## Roles

- **admin**: manages courses, tests and questions, and reads enrollments, attempts and the admin dashboard. Cannot enroll or take tests.
- **student**: browses active courses, enrolls, takes tests, reads their own results and dashboard.

Every route is classified in `server/tests/role-matrix.test.ts`, and the suite fails if the classification and `openapi.json` disagree.

## Endpoints

Access: **public**, **any** (signed in), **admin**, **student**.

### Health and auth

| Method | Path                 | Access | Purpose                          |
| ------ | -------------------- | ------ | -------------------------------- |
| GET    | `/api/health`        | public | Liveness (`{ data: { status: "ok" } }`) |
| POST   | `/api/auth/register` | public | Create a student account         |
| POST   | `/api/auth/login`    | public | Sign in, set the cookie          |
| POST   | `/api/auth/logout`   | public | Clear the cookie (safe to call signed out) |
| GET    | `/api/auth/me`       | any    | The current user                 |

### Courses and enrollment

| Method | Path                           | Access  | Purpose                                                       |
| ------ | ------------------------------ | ------- | ------------------------------------------------------------- |
| GET    | `/api/courses`                 | any     | List, paginated (`page`, `limit`). Students see enabled courses only; admins can filter by `status`. |
| POST   | `/api/courses`                 | admin   | Create a course                                               |
| GET    | `/api/courses/:id`             | any     | Course detail                                                 |
| PATCH  | `/api/courses/:id`             | admin   | Update title, description, thumbnail                          |
| DELETE | `/api/courses/:id`             | admin   | Delete (409 if it has enrollments or tests)                   |
| PATCH  | `/api/courses/:id/status`      | admin   | Enable or disable                                             |
| POST   | `/api/enrollments`             | student | Enroll in a course (`{ courseId }`)                           |
| GET    | `/api/enrollments/me`          | student | My courses, each with progress                                |
| GET    | `/api/courses/:id/enrollments` | admin   | Enrolled students, each with progress                         |

### Tests and questions (admin)

| Method | Path                                    | Purpose                                              |
| ------ | --------------------------------------- | ---------------------------------------------------- |
| POST   | `/api/courses/:id/tests`                | Create a test (inactive until activated)             |
| GET    | `/api/courses/:id/tests`                | List a course's tests                                |
| GET    | `/api/tests/:id`                        | One test with questions and correct answers          |
| PATCH  | `/api/tests/:id`                        | Update title or duration                             |
| DELETE | `/api/tests/:id`                        | Delete (409 once attempts exist)                     |
| PATCH  | `/api/tests/:id/active`                 | Activate or deactivate                               |
| POST   | `/api/tests/:id/questions`              | Add a question (`correctOptionIndex` picks the answer) |
| PUT    | `/api/tests/:id/questions/:questionId`  | Replace a question                                   |
| DELETE | `/api/tests/:id/questions/:questionId`  | Delete a question                                    |
| GET    | `/api/tests/:id/attempts`               | Attempts on a test, with scores                      |

### Taking tests (student)

| Method | Path                         | Purpose                                                          |
| ------ | ---------------------------- | ---------------------------------------------------------------- |
| GET    | `/api/tests`                 | Active tests in my enrolled, active courses                      |
| POST   | `/api/tests/:id/start`       | Start, or resume the attempt in progress. Returns questions **without** correct answers, plus `expiresAt` and saved answers. |
| PUT    | `/api/attempts/:id/answers`  | Autosave one answer (`{ questionId, selectedOptionId }`)         |
| POST   | `/api/attempts/:id/submit`   | Submit (optionally with the final answers). Scored on the server. |
| GET    | `/api/attempts/me`           | My results history                                               |
| GET    | `/api/attempts/:id`          | Review a submitted attempt, now including correct answers        |

### Dashboards

| Method | Path                   | Access  | Purpose                                        |
| ------ | ---------------------- | ------- | ---------------------------------------------- |
| GET    | `/api/dashboard/admin` | admin   | Counts, recent attempts, per-course figures    |
| GET    | `/api/dashboard/me`    | student | My totals, courses with progress, recent results |

## Business rules the API enforces

- **One attempt per student per test.** Starting again after submitting is 409. Starting while one is in progress resumes it. A unique index backs this, so two simultaneous starts cannot create two attempts.
- **Only enrolled students** can see or take a test, and only when the course is active and the test is active.
- **Duplicate enrollment** is 409.
- **No correct answers before submitting.** Test and attempt responses to a student never contain `correctOptionId`. Reviewing an attempt that is still in progress is 409.
- **Scoring is server-side only.** The server compares saved answers with the stored correct option. A client-supplied score is rejected as an unknown field.
- **Time limit.** An attempt has `expiresAt` (start plus duration). Autosave and submit are accepted up to 30 seconds after it (grace for network delay); later calls are refused, and an expired attempt is auto-submitted with whatever was saved, the next time anyone reads it.
- **Question lock.** Once any attempt exists on a test, its questions cannot be added, changed or deleted (409), so every score stays meaningful.
- **Activation.** A test with no questions cannot be activated, and the last question of an active test cannot be deleted.
- **Course delete guard.** A course with enrollments or tests cannot be deleted. Disable it instead.
- **Progress** for a student in a course is submitted attempts on active tests divided by active tests, plus the mean percentage over those attempts, both rounded to 2 decimals.
- **Disabled courses** disappear from a student's catalogue and results; the data is kept.

## Try it

```powershell
cd server
npm run seed        # the admin account
npm run seed:demo   # demo students, courses, tests and attempts
npm run dev
```

Then import `docs/openapi.json` into Postman (**Import** > **File**), call `POST /api/auth/login`, and Postman keeps the cookie for the following requests.
