# Harvee E-learning Module

A role-based e-learning module: admins manage courses, tests and questions; students enroll, take timed multiple-choice tests, and see results and progress. TypeScript MERN (MongoDB, Express, React, Node).

## Contents

- [Tech stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Setup and run](#setup-and-run)
- [Environment variables](#environment-variables)
- [Demo accounts and data](#demo-accounts-and-data)
- [Project structure](#project-structure)
- [Key design decisions](#key-design-decisions)
- [Security](#security)
- [API documentation](#api-documentation)
- [API endpoints](#api-endpoints)
- [Testing](#testing)
- [Frontend](#frontend)
- [Screenshots](#screenshots)
- [Known limitations](#known-limitations)

## Tech stack

| Layer    | Choice                                                                                       |
| -------- | -------------------------------------------------------------------------------------------- |
| Runtime  | Node.js 22+, TypeScript (strict), run with `tsx`                                             |
| Server   | Express 5, Mongoose 9, Zod 4 (validation and OpenAPI source), JWT in an httpOnly cookie      |
| Database | MongoDB 8 in Docker                                                                          |
| Security | bcryptjs, helmet, express-rate-limit, cookie-parser                                          |
| Tests    | Vitest 5 + Supertest against a real MongoDB                                                  |
| Docs     | OpenAPI 3 generated from the Zod schemas, Scalar UI at `/api/docs`                           |
| Client   | React 19, Vite, Tailwind CSS v4, ReUI (shadcn registry, Radix), TanStack Router and Query, React Hook Form + Zod, openapi-fetch with types generated from the OpenAPI document |

## Prerequisites

- Node.js 22 or newer
- Docker Desktop (for MongoDB)

## Setup and run

```powershell
# 1. Start MongoDB
docker compose up -d

# 2. Configure and start the server
cd server
npm install
copy .env.example .env      # then set JWT_SECRET and SEED_ADMIN_PASSWORD (see below)
npm run seed                # creates the one admin account (safe to repeat)
npm run seed:demo           # optional: demo students, courses, tests, attempts
npm run dev                 # http://localhost:5000
```

```powershell
# 3. In a second terminal, start the client
cd client
npm install
npm run dev                 # http://localhost:5173
```

Open `http://localhost:5173` and sign in with the admin from `SEED_ADMIN_*`, a demo student, or register a new student. The Vite dev server forwards every `/api` request to the server, so the browser sees one origin and the auth cookie just works. To point it at a server on another address, set `API_TARGET` before `npm run dev` (for example `$env:API_TARGET = "http://localhost:5001"`). It is read only by Vite, never bundled.

Check the server: `http://localhost:5000/api/health` returns `{"data":{"status":"ok"}}`, and `http://localhost:5000/api/docs` shows the interactive API reference.

Other server scripts:

| Script                   | Does                                                                 |
| ------------------------ | -------------------------------------------------------------------- |
| `npm run dev`            | Start with reload                                                    |
| `npm start`              | Start without reload                                                 |
| `npm test`               | Run all tests                                                        |
| `npm run test:report`    | Run all tests and save the evidence to `docs/test-results/`          |
| `npm run typecheck`      | `tsc --noEmit`                                                       |
| `npm run lint`           | ESLint                                                               |
| `npm run format:check`   | Prettier check (`npm run format` to fix)                             |
| `npm run openapi:export` | Regenerate `docs/openapi.json`                                       |

## Environment variables

Copy `server/.env.example` to `server/.env`. The `.env` file is git-ignored; secrets live only there. The client needs no `.env`: its only setting is the optional `API_TARGET` above.

| Variable                                   | Purpose                                                                              |
| ------------------------------------------ | ------------------------------------------------------------------------------------ |
| `NODE_ENV`                                 | `development`, `test` or `production`                                                |
| `PORT`                                     | Server port (default 5000)                                                           |
| `MONGO_URI`                                | Development database                                                                 |
| `MONGO_URI_TEST`                           | Separate database the tests use and drop. Must differ from `MONGO_URI`.              |
| `JWT_SECRET`                               | At least 32 characters. The server refuses to start without it. Generate one: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN`                           | Token lifetime (default `1d`)                                                        |
| `CLIENT_ORIGIN`                            | The client's URL, for CORS (default `http://localhost:5173`)                         |
| `SEED_ADMIN_NAME/EMAIL/PASSWORD`           | The one admin created by `npm run seed`. Password: 8 to 72 characters, a letter and a digit. |
| `SEED_DEMO_PASSWORD`                       | Password shared by the demo students created by `npm run seed:demo`                  |

## Demo accounts and data

There is no admin sign-up in the API: the admin is the account from `SEED_ADMIN_*`. Students can register themselves.

`npm run seed:demo` (needs the admin to exist first; safe to repeat) creates, through the same services the API uses:

| What     | Detail                                                                                              |
| -------- | --------------------------------------------------------------------------------------------------- |
| Students | `alice@demo.example.com`, `bob@`, `carol@`, `dave@` (all `@demo.example.com`), password `SEED_DEMO_PASSWORD` |
| Courses  | Intro to Web Development, JavaScript Fundamentals, and Legacy PHP (disabled, to show it is hidden) |
| Tests    | 5 tests, one of them a draft; Alice has two scored results (80% and 100%) and one test in progress  |

## Project structure

```
harvee-elp/
  docker-compose.yml     MongoDB 8
  client/                React app (see Frontend below)
  docs/                  DECISIONS, PLAN, PROMPTS, ISSUES, API, TESTING, openapi.json, test-results/, screenshots/
  server/
    src/
      config/            validated environment
      lib/               errors, response helpers, shared schemas
      middleware/        auth, validation, JSON-only, errors, rate limits
      docs/              OpenAPI registry and generator
      modules/           auth, courses, enrollments, tests, attempts, dashboard
                         (each: model, dto, service, controller, routes, openapi)
    scripts/             seed, demo seed, OpenAPI export, test report
    tests/               Vitest + Supertest
```

Each module keeps routes thin: the controller parses and responds, the service holds the rules, the DTO is an allow-list of what leaves the server.

## Key design decisions

- **Server-side everything that matters.** Scores are computed on the server; the client can send answers but never a score. Correct answers are never in any student response until after that student has submitted.
- **Timed attempts with a deadline stored in the database.** `expiresAt` is set at start. Expired attempts are auto-submitted with the answers saved so far (with 30 seconds of grace for slow networks). No timers or background jobs: expiry is applied whenever an attempt or result is read.
- **One attempt per student per test**, enforced by a unique index, so races cannot create two.
- **Atomic state changes.** Submitting is a single conditional update, so a double submit or an autosave racing a submit cannot corrupt a result.
- **Questions lock once attempted**, so a score always refers to the questions the student saw.
- **Schemas are the source of truth.** One Zod schema validates a request and documents it in OpenAPI, so docs cannot drift from behaviour.
- **Real database in tests.** No mocks of routes, services or MongoDB.

Settled decisions are listed in [`docs/DECISIONS.md`](docs/DECISIONS.md).

## Security

- Passwords hashed with bcrypt (cost 12); the hash is never selected or returned.
- JWT in an `HttpOnly`, `SameSite=Strict` cookie (`Secure` in production), so scripts cannot read it and cross-site requests do not carry it. The user is re-read from the database on every request.
- Role checks on every route (`requireAuth`, `requireRole`). A test fails if any route is missing from the access table.
- Strict input validation on every body, query and path id; unknown fields are rejected (no mass assignment). Mongoose `sanitizeFilter` is on, so operator payloads such as `{"$ne": ""}` cannot become query operators.
- Non-JSON bodies are refused on write routes. `helmet` headers, a 100 KB body limit, rate limits on login/register and globally (autosave is exempt).
- Errors use one shape and never include stack traces or internals.
- Secrets only from environment variables.

`npm audit` reports 0 vulnerabilities at the time of writing.

## API documentation

- [`docs/API.md`](docs/API.md): conventions, auth flow, endpoints, business rules
- [`docs/openapi.json`](docs/openapi.json): OpenAPI 3 document. Postman: **Import** > **File** > choose it.
- Interactive reference while the server runs (not in production): `http://localhost:5000/api/docs`

## API endpoints

All under `/api`. Responses are `{ "data": ... }` (lists add `"meta"` with paging); errors are `{ "error": { "code", "message", "details"? } }`. Auth is the `token` cookie set by login. Full request and response shapes are in [`docs/API.md`](docs/API.md) and [`docs/openapi.json`](docs/openapi.json).

| Method | Path | Who | Does |
|---|---|---|---|
| GET | `/health` | anyone | Health check |
| POST | `/auth/register` | anyone | Register a student |
| POST | `/auth/login` | anyone | Log in (sets the cookie) |
| POST | `/auth/logout` | anyone | Log out (clears the cookie) |
| GET | `/auth/me` | signed in | The current user |
| GET | `/courses` | signed in | List courses (students see enabled ones only) |
| GET | `/courses/{id}` | signed in | Course detail |
| POST | `/courses` | admin | Create a course |
| PATCH | `/courses/{id}` | admin | Update a course |
| PATCH | `/courses/{id}/status` | admin | Enable or disable a course |
| DELETE | `/courses/{id}` | admin | Delete a course (refused while it has tests or enrollments) |
| POST | `/enrollments` | student | Enroll in a course (once) |
| GET | `/enrollments/me` | student | My courses |
| GET | `/courses/{id}/enrollments` | admin | Students enrolled in a course, with progress |
| POST | `/courses/{id}/tests` | admin | Create a test |
| GET | `/courses/{id}/tests` | admin | A course's tests |
| GET | `/tests/{id}` | admin | A test with questions and correct answers |
| PATCH | `/tests/{id}` | admin | Update title or duration |
| PATCH | `/tests/{id}/active` | admin | Activate or deactivate (needs at least one question) |
| DELETE | `/tests/{id}` | admin | Delete a test (refused once attempted) |
| POST | `/tests/{id}/questions` | admin | Add a question (refused once attempted) |
| PUT | `/tests/{id}/questions/{questionId}` | admin | Replace a question (refused once attempted) |
| DELETE | `/tests/{id}/questions/{questionId}` | admin | Delete a question (refused once attempted, or if it is the last one of an active test) |
| GET | `/tests` | student | My available tests and their status |
| POST | `/tests/{id}/start` | student | Start or resume (no correct answers in the response) |
| PUT | `/attempts/{id}/answers` | student | Autosave one answer |
| POST | `/attempts/{id}/submit` | student | Submit; the server scores it |
| GET | `/attempts/me` | student | My results history |
| GET | `/attempts/{id}` | student | Review a submitted attempt |
| GET | `/tests/{id}/attempts` | admin | Every attempt on a test |
| GET | `/dashboard/me` | student | Student dashboard |
| GET | `/dashboard/admin` | admin | Admin dashboard |

## Testing

410 tests across 18 files, all passing in the last recorded run, against a real MongoDB. See [`docs/TESTING.md`](docs/TESTING.md) for the mapping to the assessment's test table, the business-rule evidence, and what is not covered. Raw output is in [`docs/test-results/`](docs/test-results/). The client was tested by hand against a 32-row checklist; it is in the same file under "Client manual E2E".

```powershell
cd server
npm test
npm run test:report
```

## Frontend

React 19 single-page app in `client/`, a separate npm project from `server/`.

| Script | Does |
|---|---|
| `npm run dev` | Start on `http://localhost:5173` with the `/api` proxy |
| `npm run build` | Type-check and build to `client/dist/` |
| `npm run preview` | Serve the built app |
| `npm run typecheck` | `tsc -b --noEmit` |
| `npm run lint` | ESLint |
| `npm run format:check` | Prettier check (`npm run format` to fix) |
| `npm run api:types` | Regenerate `src/types/schema.d.ts` from `docs/openapi.json` |

**Pages**

| Who | Path | Page |
|---|---|---|
| anyone | `/login`, `/register` | Sign in, create a student account |
| student | `/` | Dashboard: counts, course progress, recent results |
| student | `/courses`, `/courses/:id` | Catalogue, course detail and enrol |
| student | `/my-courses` | Enrolled courses with progress |
| student | `/tests` | Available tests: start, resume or view the result |
| student | `/tests/:id/take` | Timed test: one question at a time, A to D keys, autosave, auto-submit at 0 |
| student | `/results`, `/results/:attemptId` | Results history and answer review |
| admin | `/admin` | Dashboard: counts, recent enrollments and submissions |
| admin | `/admin/courses`, `/admin/courses/new`, `/admin/courses/:id/edit` | List with status filter, enable or disable, delete; create and edit |
| admin | `/admin/courses/:id` | Course detail: tests tab and enrolled students tab |
| admin | `/admin/tests/:id` | Test builder: details, active switch, questions |
| admin | `/admin/tests/:id/attempts` | Every attempt on a test, with score |

**How it is built**

- `src/routes/`: file-based routes. Pathless layouts `_auth`, `_student`, `_admin` hold the guards: signed-out users go to `/login?redirect=...`, and each role is sent to its own home.
- `src/services/`: every API call, through one typed `openapi-fetch` client. Query keys live only in `services/queryKeys.ts`.
- `src/schemas/`: Zod schemas for every form (React Hook Form). Server validation errors are mapped back onto the matching fields.
- The session is the server's cookie. The client never stores a token; it asks `/api/auth/me` on load. Any 401 clears the cache and returns to sign in.
- The test timer counts down to the server's deadline, corrected for clock difference, and re-checks when the tab becomes visible again. Answers are saved one by one in the background with retries, and failed saves are sent again when the browser comes back online.
- Accessibility: skip link, visible focus, labelled fields with linked errors, live announcements for the timer and saving, 44 px touch targets, and every status shown with an icon and text, not colour alone.

**Design credit:** the client's look is inspired by the [Duolingo DESIGN.md from designmd.co](https://www.designmd.co/d/duolingo), corrected for accessibility in [`client/DESIGN.md`](client/DESIGN.md) (original kept in [`client/DESIGN.source.md`](client/DESIGN.source.md)). This project is not affiliated with Duolingo and uses no Duolingo name, logo or assets.

## Screenshots

All in [`docs/screenshots/`](docs/screenshots/). Desktop at 1280 px:

| | |
|---|---|
| ![Sign in](docs/screenshots/01-auth-login.png) | ![Student dashboard](docs/screenshots/02-student-dashboard.png) |
| ![Catalogue](docs/screenshots/03-student-catalogue.png) | ![Course detail](docs/screenshots/05-student-course-enrolled.png) |
| ![Start test confirm](docs/screenshots/06-student-start-confirm.png) | ![Taking a test](docs/screenshots/07-student-test-taking.png) |
| ![Results](docs/screenshots/08-student-results.png) | ![Answer review](docs/screenshots/09-student-review.png) |
| ![Admin dashboard](docs/screenshots/10-admin-dashboard.png) | ![Admin courses](docs/screenshots/11-admin-courses-list.png) |
| ![Admin course detail](docs/screenshots/12-admin-course-detail.png) | ![Test builder](docs/screenshots/13-admin-test-builder.png) |
| ![Attempts](docs/screenshots/14-admin-test-attempts.png) | |

Mobile at 375 px:

| | | |
|---|---|---|
| ![Mobile dashboard](docs/screenshots/20-mobile-student-dashboard.png) | ![Mobile menu](docs/screenshots/21-mobile-nav-menu.png) | ![Mobile test](docs/screenshots/23-mobile-test-taking.png) |
| ![Mobile review](docs/screenshots/24-mobile-review.png) | ![Mobile admin dashboard](docs/screenshots/25-mobile-admin-dashboard.png) | ![Mobile admin courses](docs/screenshots/26-mobile-admin-courses.png) |

## Known limitations

- Light theme only; no dark mode (decided).
- A test's question lock is shown only when an edit returns 409; the builder does not mark locked questions in advance (decided).
- No retakes: one attempt per student per test, as the assessment's rules require.
- The client has no automated tests; it was checked by hand (see [`docs/TESTING.md`](docs/TESTING.md#client-manual-e2e)).
- On a phone the admin course table scrolls sideways inside its frame to reach the actions.
- The client is run with the Vite dev server here. A production deployment would serve `client/dist/` behind the same origin as `/api` (or set `CLIENT_ORIGIN` and cookie settings for a split origin); that setup is not included.
