# Harvee E-learning Module

A role-based e-learning module: admins manage courses, tests and questions; students enroll, take timed multiple-choice tests, and see results and progress. TypeScript MERN (MongoDB, Express, React, Node).

> **Status:** the server is complete and tested. The React client is added in the next steps; sections marked _(added with the client)_ are filled in then.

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
- [Testing](#testing)
- [Frontend](#frontend-added-with-the-client)

## Tech stack

| Layer    | Choice                                                                                       |
| -------- | -------------------------------------------------------------------------------------------- |
| Runtime  | Node.js 22+, TypeScript (strict), run with `tsx`                                             |
| Server   | Express 5, Mongoose 9, Zod 4 (validation and OpenAPI source), JWT in an httpOnly cookie      |
| Database | MongoDB 8 in Docker                                                                          |
| Security | bcryptjs, helmet, express-rate-limit, cookie-parser                                          |
| Tests    | Vitest 5 + Supertest against a real MongoDB                                                  |
| Docs     | OpenAPI 3 generated from the Zod schemas, Scalar UI at `/api/docs`                           |
| Client   | React 19, Vite, Tailwind CSS v4, ReUI (shadcn registry, Radix), TanStack Router and Query, React Hook Form + Zod _(built in steps 11 to 18)_ |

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

Check it: `http://localhost:5000/api/health` returns `{"data":{"status":"ok"}}`, and `http://localhost:5000/api/docs` shows the interactive API reference.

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

Copy `server/.env.example` to `server/.env`. The `.env` file is git-ignored; secrets live only there.

| Variable                                   | Purpose                                                                              |
| ------------------------------------------ | ------------------------------------------------------------------------------------ |
| `NODE_ENV`                                 | `development`, `test` or `production`                                                |
| `PORT`                                     | Server port (default 5000)                                                           |
| `MONGO_URI`                                | Development database                                                                 |
| `MONGO_URI_TEST`                           | Separate database the tests use and drop. Must differ from `MONGO_URI`.              |
| `JWT_SECRET`                               | At least 32 characters. The server refuses to start without it. Generate one: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN`                           | Token lifetime (default `1d`)                                                        |
| `CLIENT_ORIGIN`                            | The client's URL (used by the client step)                                           |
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
  docs/                  DECISIONS, PLAN, PROMPTS, ISSUES, API, TESTING, openapi.json, test-results/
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

## Testing

410 tests across 18 files, all passing in the last recorded run, against a real MongoDB. See [`docs/TESTING.md`](docs/TESTING.md) for the mapping to the assessment's test table, the business-rule evidence, and what is not covered. Raw output is in [`docs/test-results/`](docs/test-results/).

```powershell
cd server
npm test
npm run test:report
```

## Frontend _(added with the client)_

**Design credit:** the client's look is inspired by the [Duolingo DESIGN.md from designmd.co](https://www.designmd.co/d/duolingo), corrected for accessibility in [`client/DESIGN.md`](client/DESIGN.md) (original kept in [`client/DESIGN.source.md`](client/DESIGN.source.md)). This project is not affiliated with Duolingo and uses no Duolingo name, logo or assets.

**Known limitations (decided):** light theme only, no dark mode; a test's question lock is shown only when an edit returns 409.

Client setup, pages, screenshots, the manual end-to-end checklist, and known limitations are added when the client is built.
