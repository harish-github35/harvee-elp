# AI Prompt Log

- **AI tool:** Claude Code (desktop app, Code tab)
- **Model:** Claude Opus 5.5 (`claude-opus-5-5`)
- **Workflow:** grilling (requirements breakdown, one question at a time) → agreed plan → small build steps → my review after each step → testing → documentation.

Rules for this file (also in the root `AGENTS.md`):
- Every prompt I give is recorded **verbatim**, in time order.
- Each entry is tagged with a PDF category: `initial` / `follow-up` / `debugging` / `testing`, plus a step name and a one-line "produced" note.
- Issues I find in AI-generated code, and my fixes, go in [`ISSUES.md`](ISSUES.md). I write that file myself.

---

## Step 0: Requirements grilling and plan

**Category:** `initial`
**Produced:** The agreed decisions ([`DECISIONS.md`](DECISIONS.md)) and the ordered build plan, from 24 questions plus one revision round.

Below, in order: my opening prompt, then each question the AI asked (the full message text), then the answer I chose or typed. All of it is copied verbatim.

### Opening prompt

````text
/grill-me Read "Full Stack Developer – Practical Technical Assessment.pdf" in this folder. It is a 48-hour take-home assessment for a Full Stack Developer role, and it is evaluated on my requirement breakdown, my prompting, my code review and my testing.

Use the grilling skill. Interview me one question at a time about this assessment before any code is written. Cover: scope and what to cut; the data model; auth and roles; test-taking rules (timing, single submission, no answer leakage); security; testing strategy; project structure; and how I will document prompts.

My decisions so far, so don't re-ask them:
- Fully TypeScript, frontend and backend
- MERN. MongoDB 8 runs in Docker only (compose file). Node.js is installed locally, and the server and client run directly on the machine, not in Docker
- One folder, harvee-elp, containing server/ and client/. Git repo at harvee-elp, assessment PDFs stay outside
- Build the server first, then the client, one small step at a time
- Each of root, server/ and client/ will get an AGENTS.md for rules. Longer project info goes in docs/. The client will also get a DESIGN.md that I supply
- Prompt documentation is a required deliverable. I keep docs/PROMPT_LOG.md with my verbatim prompts, and I write the review notes myself. The plan you produce must include a step that creates PROMPT_LOG.md and puts a rule in the root AGENTS.md: after each step, append my exact prompt, what was produced and the files touched, leave a "Review notes" line empty for me, and never invent review findings. Don't treat this grilling conversation as part of the log. I will paste my answers in myself.
- Client-specific choices (router, data fetching, styling, UI library) will be decided later, in the client phase. Don't plan them now. Do flag any server decision that constrains the client, such as token storage, shared types, CORS or proxy, and API contract format.

For each question, give your recommended answer so I can accept or push back. Challenge anything in my plan that is risky for a 48-hour deadline. Don't write any code or files. When we finish, give me the agreed plan as an ordered list of small steps. For each step, say what it produces and how I verify it.
````

### Q1: Time budget

````text
I've read the PDF. Before the first question, two facts from the folder affect everything else:

- **There is already a previous attempt** at `harvee-e-learning-platform/`. It is plain JavaScript (CommonJS), with Express 5, Mongoose 9, Zod 4, Jest, mongodb-memory-server, a Vite frontend, `docs/` (API.md, TESTING.md, AI_WORKFLOW.md, a Postman collection) and a seed script. Its git repo has **no commits**, and `backend/.env` is on disk (it is gitignored).
- **The file dates suggest your clock may already be running.** The PDF was saved on Dec 3 at 22:45 and the earlier code dates from Dec 4. If the 48 hours started when the task arrived, the deadline could be around **Dec 5 at 22:45, which is today**. That matters more than any other decision, because it sets how much we can build.

I'll ask about the old folder next. First, the clock:

❓ **Q1 - Time budget**: When did the 48 hours start, and how many working hours do you really have left? Every scope cut depends on this number. Your plan (fully TypeScript, a new folder, server first in small steps, a log after each step) is a good process, but it is slow. If you have less than about 20 hours, I'll recommend cutting harder: a thinner TypeScript setup, Postman plus one Jest/Supertest suite instead of several test layers, and no client unit tests.

➡️ **Recommendation:** Plan around the hours you really have, minus 4 hours held back for README, screenshots or video, the Postman export and the final review. Those deliverables are graded and are always squeezed at the end.
````

**My answer:**

````text
right now it is 10am. i have until 5pm max. before 4pm is ideal.
````

### Q2: Rebuild or harden?

````text
That changes the plan a lot. You have **about 6 hours until 4pm (7 at most)**, and 4 of those are already set aside for docs, screenshots and review in my Q1 rule. So the real build time is only 2–3 hours. Your current plan (a new folder, fully TypeScript, server and then client built step by step, with a log entry after every step) **will not fit**. I'm challenging it directly.

What makes this fixable: the earlier attempt in `harvee-e-learning-platform/` is close to complete. It has about 1,000 lines of backend code (routes for auth, courses, tests and admin, five models, server-side scoring, a unique index on attempts, a server-timed test clock), a 460-line Jest/Supertest suite (the README claims 54 tests), about 1,000 lines of React client covering every page in the PDF, plus API.md, TESTING.md, a Postman collection and a seed script. It has no commits, and `docker-compose.yml` pins `mongo:7`, not 8.

❓ **Q2 - Rebuild or harden?** Should we drop the fresh TypeScript rebuild and use the existing JavaScript code as the base? Moving the git repo to `harvee-elp` is optional. The six hours would then go into what is graded and what the existing code lacks:
1. Check that it runs and that the tests really pass (don't trust the README's claim of 54).
2. A logged AI **code-review pass** for security and correctness, with the fixes made and documented. The PDF grades "identify and fix incorrect, insecure or unnecessary AI-generated code", and that is easiest to show on real code.
3. Logged prompts in PROMPT_LOG.md from now on.
4. Moving Mongo to version 8 in compose, then README, screenshots, Postman and the GitHub push.

Why: the PDF's stated frontend preference is literally "JavaScript (ES6+)", so TypeScript earns no points. A rushed rewrite risks losing working features, and the 15% for functional correctness is worth more. One caveat: you must be able to explain every line in the live round, so the review pass also serves as your preparation for it.

➡️ **Recommendation:** Yes. Harden the existing JavaScript code; don't rebuild in TypeScript.
````

**My answer:**

````text
ignore existing project folder. everything from scratch only. i know i can complete it.
````

### Q3: Scope, what to cut

````text
Understood: everything from scratch, fully TypeScript, in `harvee-elp`. I'll ignore the old folder from here on. Because the window is tight, every recommendation below leans toward the smallest version that still meets each bullet in the PDF.

❓ **Q3 - Scope: what to cut.** Should we keep every functional bullet in the PDF, since each one is graded, but build each in its thinnest form?
- **Thumbnail** is a URL string field, with no file upload, Multer or storage.
- **Course status** is one field, `status: 'draft' | 'published' | 'disabled'`. Or simpler: a single `isActive` boolean that covers both "status" and "enable/disable". I'd use the boolean.
- **No lessons or content model.** "Basic learning progress" is calculated per enrolled course as *tests submitted ÷ active tests in that course*, plus the average score.
- **Each test belongs to exactly one course.** Each question has 2–6 options and **exactly one** correct option.
- **Cut entirely:** password reset, email verification, refresh tokens, pagination UI (the server applies a fixed `limit` on "recent" lists), search and filters, client unit tests, deployment, and file uploads.

➡️ **Recommendation:** Yes. Keep every bullet, build each one thin, and cut the list above.
````

**My answer:**

````text
dont worry about the time constraint now. we need every single feature mentioned in the assessment pdf.
````

### Q4: Course model and "status" vs "enable/disable"

````text
Got it: every feature in the PDF is in scope, and I won't cut anything for time. Things the PDF never mentions (password reset, email verification, refresh tokens, uploads, deployment) stay out because they aren't requirements, not to save time. Now the data model, starting with courses.

❓ **Q4 - Course model and "status" vs "enable/disable".** The PDF lists both "add … status" and "enable or disable courses". Should these be **one field**? I propose `status: 'active' | 'inactive'`, set on create and edit and also toggled by a dedicated `PATCH /api/courses/:id/status` endpoint. Inactive courses would be hidden from students, couldn't be enrolled in, and their tests couldn't be started; existing enrollments would stay. The Course would hold `title` (required, 3–120 characters, **unique case-insensitive** to meet "avoid duplicate records"), `description` (required, up to 2,000 characters), `thumbnailUrl` (an optional http(s) URL; the PDF says thumbnail, not upload), `status`, `createdBy`, and timestamps.

➡️ **Recommendation:** Yes. One `status` enum (`active`/`inactive`) with its own toggle endpoint, unique titles, and the thumbnail as a validated URL.
````

**My answer:**

````text
separate status and also isEnabled flag. real thumbnail upload using multer in uploads folder along with url secondary option.
````

### Q5: What each field means, and the upload rules

````text
Accepted: a `status` enum plus a separate `isEnabled` flag, and a Multer upload to `uploads/` with a URL as the fallback. Both choices raise follow-up rules that must be pinned down, or the code will treat them inconsistently.

❓ **Q5 - What each field means, and the upload rules.**
**Visibility:** a student sees a course, can enroll and can start its tests **only if `status === 'published'` AND `isEnabled === true`**.
- `draft` means it is being authored and students never see it.
- `archived` means it is retired: hidden from the catalogue, but already-enrolled students still see it under "My courses" and their test history. It can't be enrolled in or tested on.
- `isEnabled: false` is the admin's quick kill switch. It hides the course everywhere for students, including "My courses", without changing its status.
- New courses default to `status: 'draft', isEnabled: true`.

**Upload:**
- Endpoints are `multipart/form-data` on create and edit, with an optional field `thumbnail` (the file) or `thumbnailUrl` (a string). If both arrive, the file wins.
- Only jpeg, png and webp are allowed, checked by MIME type **and** extension. The maximum size is 2 MB.
- Files are stored as `uploads/<random-uuid>.<ext>` and served read-only at `/uploads`. `uploads/` is gitignored, except for a `.gitkeep` file.
- When the thumbnail is replaced or the course is deleted, the old file is removed.
- The database stores one field, `thumbnail: { kind: 'upload' | 'url', value }`, and the API returns a ready-to-use `thumbnailUrl`.

⚠️ Client constraint: the course create and edit forms must send `FormData`, not JSON.

➡️ **Recommendation:** Yes, exactly as described.
````

**My answer:**

````text
Yes, as proposed (Recommended)
````

### Q6: What "basic learning progress" means

````text
❓ **Q6 - What "basic learning progress" means.** The PDF asks for it but there is no content model, so progress has to come from something. Two options:
- **(a) Test-based, with no lessons:** for each enrolled course, progress = `submitted attempts ÷ active tests in that course`, shown alongside the average score. No new collections; it is calculated with one aggregation.
- **(b) Lessons:** each course gets an embedded `lessons[]` list (title and text or a video URL), admins manage it, students mark lessons complete, and `Enrollment.completedLessonIds[]` drives the percentage. This adds admin CRUD for lessons, a student lesson view, and more tests.

I recommend (a). The PDF never mentions lessons or content, and with (b) you would be designing a feature nobody asked for, which a requirement-breakdown grader may count against you. Progress then also ties naturally to the "student performance tracking" goal in the task overview.

➡️ **Recommendation:** (a) Test-based progress, with no lessons.
````

**My answer:**

````text
Test-based, no lessons (Recommended)
````

### Q7: The Test model

````text
❓ **Q7 - The Test model.**
- A `Test` has `course` (ref, required), `title` (unique **within its course**), an optional `description`, `durationMinutes` (an integer from 1 to 180), `isActive` (the PDF's activate/deactivate, default `false`, so a half-built test is never visible), `createdBy`, and timestamps.
- **Questions are embedded** in the test as `questions[]`, each with its own `_id`, `text`, `options[]` (2–6 options, each with its own `_id` and `text`), and `correctOptionId`. Embedding keeps a test and its answers in one atomic document, and the question count is small. Single answer only, because the PDF says "define the correct answer".
- A test **cannot be activated with zero questions**.
- **Once a test has any attempt, its questions are locked**: adding, editing or deleting questions returns 409. Title, duration and `isActive` can still change. Without this lock, editing a question silently corrupts past scores.
- Deleting a test that has attempts is blocked with a 409; the admin deactivates it instead.
- Each question is worth 1 point. Score = `correct`/`total`, also stored as a percentage. There is no pass mark, because the PDF doesn't ask for one.

➡️ **Recommendation:** Yes, all of the above.
````

**My answer:**

````text
Yes, as proposed (Recommended)
````

### Q8: Enrollment, and what happens when a course is deleted

````text
❓ **Q8 - Enrollment, and what happens when a course is deleted.**
- `Enrollment { student, course, enrolledAt }` has a **unique compound index `(student, course)`**. A duplicate enroll returns **409** and is caught from the index error (E11000), not just checked first, so two clicks at once can't create two rows.
- Students only enroll themselves; the student id always comes from the JWT, never from the request body. There is no unenroll, because the PDF doesn't ask for it.
- **Deleting a course** is blocked with a **409 if it has any enrollments or tests**, and the error tells the admin to archive or disable it instead. Only empty courses can be hard-deleted, which also removes their thumbnail file. The alternative, cascade-deleting enrollments, tests and attempts, destroys student history, and the PDF says "maintain data consistency".
- Admin "view enrolled students" = `GET /api/courses/:id/enrollments`, which returns name, email and enrolled date, plus each student's progress in that course.

➡️ **Recommendation:** Yes. A unique index, 409 on duplicates, and course deletion blocked unless the course is empty.
````

**My answer:**

````text
Yes, as proposed (Recommended)
````

### Q9: Attempt lifecycle and timing

````text
❓ **Q9 - Attempt lifecycle and timing.** This is where the business rules live.
- `Attempt { student, test, course, status: 'in_progress' | 'submitted' | 'expired', startedAt, expiresAt, answers[{questionId, selectedOptionId}], score, total, percentage, submittedAt }` has a **unique index `(student, test)`**. One attempt per student per test, ever, which enforces "cannot submit the same test multiple times" in the database itself.
- **`POST /api/tests/:id/start`** checks that the student is enrolled, the course is visible and the test is active. It then creates the attempt with `expiresAt = now + duration` and returns the questions **without `correctOptionId`** plus `expiresAt` and `serverNow`. If called again while the attempt is `in_progress`, it returns **the same attempt**, so a page refresh resumes with the remaining time and doesn't restart the clock. If the attempt is already submitted or expired, it returns 409.
- **`POST /api/attempts/:id/submit`** uses one atomic `findOneAndUpdate({_id, student, status:'in_progress'}, …)`, so two submits at once can't both win. It is accepted until `expiresAt + 30 s grace` (to absorb network delay). After that it returns 409 and the attempt becomes `expired` with a score of 0. Scoring runs **only on the server** against the stored `correctOptionId`s. Answers that are unknown or repeated for the same question are rejected with 400. Unanswered questions score 0.
- An unfinished attempt past its deadline is marked `expired` when it is next read. There is no cron job.
- No autosave: the client keeps answers locally and **auto-submits when the timer reaches 0**.
- ⚠️ Client constraint: the countdown must use `expiresAt - serverNow` (clock offset), not the local clock.

➡️ **Recommendation:** Yes, all of the above.
````

**My answer:**

````text
autosave answers, allow another attempts, server-authoritative time, late = auto submit with auto saved answers, expired attempts scored with saved answers instead of 0.
````

### Q10: What does "another attempt" mean?

````text
I've taken in autosave, the server-authoritative clock, and expired attempts being scored on their saved answers. But **"allow another attempts" goes directly against an explicit business rule in the PDF**: *"Students should not be allowed to submit the same test multiple times."* Graders will very likely test exactly that, and it is a listed test scenario. So I need to pin down what you meant.

❓ **Q10 - What does "another attempt" mean?**
- **(a) Resume, not retake.** A student who closes the tab or refreshes can come back into the *same* in-progress attempt, with their autosaved answers and the remaining time. There is still exactly **one submitted result per student per test**. This meets the PDF.
- **(b) Real retakes.** There would be several attempts, each scored. This breaks the PDF rule unless it is limited, for example to an admin-granted retake. That needs `attemptNumber`, a unique index on `(student, test, attemptNumber)`, an admin "grant retake" action, and a defined "best or latest score" for progress. It is also an extra feature the graders didn't ask for, and it weakens your strongest security story.

Autosave details, assuming (a):
- `PUT /api/attempts/:id/answers` takes `{questionId, selectedOptionId}` and upserts one answer.
- It is allowed only while the attempt is `in_progress` and `now ≤ expiresAt`; otherwise 409.
- Each answer is checked against the test's real question and option ids.
- The final submit takes no answers in its body; it scores what is saved.
- Past the deadline, finalization happens when the attempt is next read: it is scored on the saved answers, becomes `status: 'submitted'`, and is stored with `autoSubmitted: true`.
- The 30-second grace period applies only to the last autosave and the submit request.

➡️ **Recommendation:** (a) Resume only. One result per test, as the PDF requires.
````

**My answer:**

````text
(a) Resume only (Recommended)
````

### Q11: Stopping answer leaks, and what students see after submitting

````text
❓ **Q11 - Stopping answer leaks, and what students see after submitting.**
- **Two layers of defense.** Every student-facing test query uses a projection that drops `questions.correctOptionId`, **and** every response goes through an explicit DTO mapper (e.g. `toStudentTestDTO`) that copies only fields on an allow-list. We never send a Mongoose document straight to `res.json`. Admin routes use a separate `toAdminTestDTO`.
- A **test-suite guard** checks that no student-role response before submission contains the string `correctOptionId` (or the correct option ids) anywhere in its raw JSON. That covers start, resume, autosave, the test list and test detail.
- **After submission** the student's result view shows the score, the percentage, and each question with *their* choice, whether it was correct, **and the correct option**. That is the usual "review" feature, and the PDF only forbids access *before* submitting. The small risk is that a submitted student shares answers with classmates. Locking it down would mean showing only the score and right/wrong per question.
- The admin can see every attempt for a test (`GET /api/tests/:id/attempts`), which helps with "recent submissions" and debugging.

➡️ **Recommendation:** Yes. Projection plus DTO allow-lists, a test that catches leaks, and a full review (including the correct options) only after submission.
````

**My answer:**

````text
Yes, full review after submit (Recommended)
````

### Q12: Registration and how admins exist

````text
Now auth and roles.

❓ **Q12 - Registration and how admins exist.**
- `User { name, email (unique, lowercased and trimmed), passwordHash, role: 'admin' | 'student', timestamps }`. `passwordHash` uses `select: false`, so it never comes back from queries unless asked for.
- **Public `POST /api/auth/register` always creates a `student`.** Any `role` field in the body is rejected with 400 by strict validation, not silently ignored. That closes the classic "register as admin" privilege escalation, which a security reviewer will try first.
- **Admins come from a seed script** (`npm run seed`) that reads `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` from `.env`, plus optional demo data (a few courses, tests and a student) for the screenshots and the demo. Nothing is hard-coded, and seeding again doesn't create duplicates (upsert).
- No admin UI to create or promote admins, since the PDF doesn't ask for user management.
- Passwords are hashed with **bcrypt, cost 12**. The password policy is at least 8 characters with at least one letter and one digit, and at most 72 (bcrypt's limit). Login failures always return the same `401 Invalid email or password`, so attackers can't tell which emails exist.

➡️ **Recommendation:** Yes, all of the above.
````

**My answer:**

````text
Admin can create admins
````

### Q13: Token storage

````text
Recorded: the first admin is seeded, and after that admins create other admins through an admin-only `POST /api/users` (body includes the role) plus a small UI. Public register still only ever creates students. I'll treat the rest of Q12 as accepted.

❓ **Q13 - Token storage. This choice sets several client constraints.**
- The JWT (HS256, `JWT_SECRET` of at least 32 characters, validated at startup or the server won't boot, `JWT_EXPIRES_IN=1d`) is sent as an **`httpOnly`, `SameSite=Strict`, `Secure`-in-production cookie**. It is **not** returned in the response body or kept in `localStorage`, because any XSS could read it from there.
- Endpoints: `POST /auth/login` sets the cookie, `POST /auth/logout` clears it, and `GET /auth/me` returns the current user, so the client can restore the session on reload.
- Auth middleware reads the cookie, verifies the token, **then loads the user from the database** (so a deleted user's token stops working), and attaches `req.user`.
- **CSRF:** SameSite=Strict, plus the API accepts only `application/json` or `multipart/form-data` on mutating routes, plus a fixed CORS origin. No CSRF-token machinery.

⚠️ Client constraints:
- **(1)** The client must call the API on the same origin, through a **Vite dev proxy for `/api` and `/uploads`** to `localhost:5000`. So no CORS in development; CORS stays configured with `CLIENT_ORIGIN` and `credentials: true` as a backup.
- **(2)** The client never touches the token; it calls `/auth/me` on load.
- **(3)** Postman and Supertest work through their cookie jar and agent.

➡️ **Recommendation:** Yes. An httpOnly cookie, the Vite proxy, and `/auth/me`.
````

**My answer:**

````text
Yes, httpOnly cookie (Recommended)
````

### Q14: API contract format

````text
❓ **Q14 - API contract format.** The client depends on this.
- Base path `/api`, REST, with plural resource names.
- **Success:** `{ "data": … }`. Lists that need it also include `meta`, e.g. `{ data: [...], meta: { total } }`.
- **Error:** always `{ "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [{ "path": "email", "message": "…" }] } }`.
- Fixed set of codes: `VALIDATION_ERROR` 400, `UNAUTHENTICATED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `CONFLICT` 409 (duplicates, locked tests, already submitted, deadline passed), `PAYLOAD_TOO_LARGE` 413, `UNSUPPORTED_MEDIA_TYPE` 415, `RATE_LIMITED` 429, `INTERNAL_ERROR` 500.
- **Validation with Zod** on `body`, `params` (ObjectId format) and `query`, using **strict schemas** that reject unknown keys.
- One central error handler translates the error types: `AppError`, Zod errors, Mongo duplicate-key errors (E11000) → 409, invalid ObjectId → 400 or 404, Multer errors → 413 or 415, and invalid JSON → 400.
- A 500 never leaks a stack trace or internal message to the client; those are logged on the server only.
- Unknown routes get a 404 in the same format.

➡️ **Recommendation:** Yes, all of the above.
````

**My answer:**

````text
Yes, as proposed (Recommended)
````

### Q15: Shared types and how the repo is structured

````text
❓ **Q15 - Shared types and how the repo is structured.**
- `harvee-elp/` becomes an **npm workspaces** root with three packages: `server/`, `client/`, and a small **`shared/`** that holds the **Zod request schemas and the DTO and response types**, so client and server can't drift apart. That also gives the client form validation (a graded item) from the very same schemas.
- `shared/` is plain TypeScript source with **no build step**. The server runs it through `tsx` and the client (later) through Vite. Type-checking is `tsc --noEmit` in each package.
- The server runs with `tsx watch` in dev and `tsx` for `start`. We skip a `tsc` production build, because emitting a build across workspace packages is the classic time-sink and nothing in the PDF grades it.
- Root files: `docker-compose.yml` (only `mongo:8`, a named volume, port 27017), `.gitignore`, `.editorconfig`, `README.md`, `AGENTS.md`, `docs/`, and `package.json` scripts (`dev:server`, `test`, `typecheck`, `lint`).
- **ESLint + Prettier** with one root config and no heavy rules.
- Secrets live in `server/.env` (gitignored), with `server/.env.example` committed.
- Server layout is organized by module: `src/modules/{auth,users,courses,enrollments,tests,attempts,dashboard}/` each holding `*.routes.ts`, `*.controller.ts`, `*.service.ts`, `*.model.ts` and `*.dto.ts`. Cross-cutting pieces go in `src/{config,middleware,lib}/`. `app.ts` builds the app (so tests can import it) and `server.ts` connects to the database and listens.

➡️ **Recommendation:** Yes, all of the above.
````

**My answer:**

````text
No shared package
````

### Q16: Security hardening

````text
Recorded: no `shared/` package and no workspaces. `server/` and `client/` are independent npm projects. The client will define its own types and validation later, and **`docs/API.md` is the contract both sides follow**. The rest of Q15 stands: `tsx`, the root compose file with `mongo:8`, ESLint and Prettier, the feature-module layout, and the `app.ts`/`server.ts` split.

❓ **Q16 - Security hardening on top of what we've decided.**
- **`helmet`** with defaults. `express.json({ limit: '100kb' })`. `x-powered-by` off.
- **Rate limiting** (`express-rate-limit`): `/api/auth/login` and `/register` get 10 requests per 15 minutes per IP, and the rest of the API gets a generous global limit. It is disabled when `NODE_ENV=test`.
- **NoSQL injection:** strict Zod schemas only allow primitive types where values go into queries, **and** `mongoose.set('sanitizeFilter', true)` as a backstop. We don't use `express-mongo-sanitize`, because it breaks on Express 5's read-only `req.query`.
- **XSS:** text is stored as it was sent, trimmed, with length limits, and React escapes it on output. We don't HTML-sanitize on input, because that corrupts data. The thumbnail URL must be `http(s)` only (no `javascript:` URLs).
- **Object-level authorization:** every student query is scoped by `student: req.user.id`. For example, `GET /attempts/:id` for another student's attempt returns **404, not 403**, so it doesn't reveal that the attempt exists.
- **Config:** a Zod-validated env loader, so the server refuses to start if `JWT_SECRET` is missing or short or if `MONGO_URI` is missing. `.env` is never committed. Seed passwords come only from env.
- **Uploads** are served with `helmet`'s `nosniff` header, and filenames are never taken from the user.
- **Logging:** `morgan` in dev, never logging request bodies (passwords).

➡️ **Recommendation:** Yes, all of the above.
````

**My answer:**

````text
Yes, as proposed (Recommended)
````

### Q17: Server testing strategy

````text
Now testing.

❓ **Q17 - Server testing strategy.**
- **Vitest + Supertest** against the real `app` from `app.ts`. The PDF names Jest only as an example ("or any other suitable tool"), and Vitest runs TypeScript and ESM with no `ts-jest` or babel setup, which saves an hour of config trouble.
- **The test database is the same Docker Mongo 8**, using a separate database `harvee_elp_test` from `MONGO_URI_TEST`. It is wiped before each test file, and the tests run one after another (`fileParallelism: false`). This is the same engine version as development and needs no binary download. The catch is that `docker compose up` must be running before `npm test`, which the README will say.
- **Integration tests per module, one per row of the PDF table:** auth, authorization (a role matrix: every admin route called as a student gives 403 and with no cookie gives 401), courses including upload, enrollment (duplicates and two at once), test management (including the lock after first attempt), test submission (scoring, deadline, two submits at once, autosave, expiry finalized on read), security (leak guard, injection payloads, unknown keys, ownership 404s), and error handling (malformed JSON, bad ObjectId, 404 route, and a forced 500 with no leaked internals).
- **Unit tests** only for pure logic: the scoring function and the progress calculation.
- **Evidence:** `npm test` writes a JUnit or JSON report plus v8 coverage. `docs/TESTING.md` maps each PDF scenario to its test names and to the pass/fail result **copied from a real run**, never typed by hand. A **Postman collection** (with an environment file and per-request test scripts) is also run by **Newman** and saved as an HTML or JSON report.

➡️ **Recommendation:** Yes, all of the above.
````

**My answer:**

````text
jest instead of vitest as mentioned in pdf + docker test db + newman evidance
````

### Q18: Client testing (scope only)

````text
Recorded: **Jest** (the PDF names it) with **ts-jest**, Supertest, the Docker test database, and Newman evidence. To keep Jest and TypeScript painless, I'll make the server a **CommonJS** package (`module: commonjs` in `tsconfig`, no `"type": "module"`). That avoids Jest's experimental ESM mode, and `tsx` runs it the same way. Tell me if you object.

❓ **Q18 - Client testing (scope only; the tools get chosen in the client phase).** The PDF names React Testing Library as an option, and "Frontend" is 15% of the grade. Should the client get a **small, targeted RTL suite (about 5–8 tests)** limited to the risky behavior?
- Route guards: a student can't render admin pages, and a logged-out user is sent to login.
- Login and register form validation messages.
- The test-taking screen: the countdown uses the server offset, it auto-submits at 0, and it resumes saved answers.
- Error and loading states for one list page.

Add to that a **manual end-to-end checklist** in `docs/TESTING.md` (each step with an expected and actual result and a screenshot), run once in the browser before submitting. No Playwright or Cypress; that is a lot of setup for little extra credit.

➡️ **Recommendation:** Yes. A targeted RTL suite plus a manual E2E checklist, and no browser E2E framework.
````

**My answer:**

````text
No, I'd rather use Vitest with ESM. no automated client tests, rely on server tests + manual checklist.
````

### Q19: Server module format and test runner

````text
Recorded: **no automated client tests**. The client is covered by the server tests plus a manual end-to-end checklist with screenshots.

But "I'd rather use Vitest with ESM" conflicts with your Q17 answer (Jest, because the PDF names it). Since the client has no automated tests now, I read it as your reaction to my CommonJS note, which means you want the **server** to be ESM. That needs settling, because the test runner and module format are tied together.

❓ **Q19 - Server module format and test runner.**
- **(a) ESM + Vitest.** The server is `"type": "module"` with `module: NodeNext`. Vitest runs TypeScript and ESM natively, with no config trouble. The cost is a sentence in TESTING.md: "Vitest (Jest-compatible API: `describe`/`it`/`expect`)". The PDF says "Jest … or any other suitable testing tools", so this is allowed.
- **(b) ESM + Jest.** Possible with ts-jest's ESM preset, but it relies on `--experimental-vm-modules`, which has known rough edges with mocking and imports. That's a real risk of losing time to config.
- **(c) CommonJS + Jest.** The smoothest way to use Jest, but you don't want CommonJS.

➡️ **Recommendation:** (a) ESM + Vitest + Supertest. Everything else from Q17 stays (the Docker test database, the suites, reports, TESTING.md mapping, Newman).
````

**My answer:**

````text
(a) ESM + Vitest (Recommended)
````

### Q20: Dashboards and the student's test list

````text
❓ **Q20 - Dashboards and the student's test list.**
- **Admin:** `GET /api/dashboard/admin` returns, in one round trip and calculated in parallel (`Promise.all`, `countDocuments`, `.lean()`):
  - total students (role student only)
  - total courses
  - total tests
  - total **test attempts**, counting only `submitted`, with in-progress shown as a separate small number
  - the **10 most recent enrollments** (student name, course title, date)
  - the **10 most recent submissions** (student, test, course, score/total, %, date, and an auto-submitted marker)
- **Student:** `GET /api/dashboard/me` returns enrolled courses with progress (Q6), test counts (available, in progress, completed), the average score, and the 5 most recent results.
- **"View available tests"** for a student = active tests in **visible courses they are enrolled in**, each tagged `not_started | in_progress | submitted` (with the score if submitted). Tests in courses they aren't enrolled in are hidden from the list; the course detail page shows their *count* as a reason to enroll.
- **Test history** = `GET /api/attempts/me` lists all of the student's finished attempts, newest first, and `GET /api/attempts/:id` returns the full review (Q11).
- **Indexes** supporting these:
  - `enrollments {course:1}` and `{createdAt:-1}`
  - `attempts {test:1}`, `{student:1, submittedAt:-1}` and `{status:1, submittedAt:-1}`
  - `tests {course:1}`

➡️ **Recommendation:** Yes, all of the above.
````

**My answer:**

````text
Yes, as proposed (Recommended)
````

### Q21: PROMPT_LOG.md format

````text
Last area: how prompts are documented and how the deliverables are produced.

❓ **Q21 - PROMPT_LOG.md format.** It must cover every bullet in the PDF's "AI Prompt Documentation" section.
- **Header:** tool name and version (Claude Code version, model `claude-opus-5-5`), the date, and a short description of the workflow (grilling → plan → small steps → review → test).
- **One entry per step:** `## Step N - <title>`, then `Category:` (one of **Initial implementation / Follow-up improvement / Debugging / Testing / Refactoring / Documentation**, the PDF's own categories), `Prompt:` (your exact words, verbatim, in a quote or fence block), `Produced:` (a short factual summary), `Files touched:`, `Commit:` (the hash), and `Review notes:` (left **empty** for you).
- **A separate final section, `## Issues found in AI-generated code`**, as a table: step, issue, risk, fix, and the commit that fixed it. **You fill it in from your review notes.** The agent never invents rows; at most it can add a row that you dictate.
- The root `AGENTS.md` rule: *"After each step, append an entry to docs/PROMPT_LOG.md with the user's verbatim prompt, category, what was produced, files touched and commit hash; leave Review notes empty; never write or infer review findings; never log this planning/grilling conversation."*
- **One commit per step** (e.g. `feat(server): …`), made only after you review it, so each log entry points to a diff a grader can open.

➡️ **Recommendation:** Yes. Categories match the PDF, there is an issues table you write, and one reviewed commit per step.
````

**My answer:**

````text
The grilling session is Step 0 in docs/PROMPTS.md. It contains my opening prompt verbatim, then every question you asked me (the full question text) with the answer I chose or typed, verbatim, in order, tagged "initial". Copy these from this conversation exactly, never summarize or reword. The AGENTS.md rule still forbids inventing review findings.
````

### Q22: One prompt file or two?

````text
Recorded: **the grilling session is logged as Step 0, tagged `initial`.** It holds your opening prompt verbatim, then every question with its full text and your chosen or typed answer, verbatim and in order, copied and never summarized. The rule against inventing review findings stays. Two things need settling:

1. **Risk I'm flagging:** Step 0 can only be copied verbatim while this conversation is still in my context. If the session gets long and is compacted, the exact text is lost. So **creating the log with Step 0 must be the very first build step**, before any setup work. For each question I'll copy the full question text from my message (the version with the ❓ and ➡️ recommendation), not the shortened text in the picker, followed by the option you picked or the words you typed.
2. **The file name.** You said `docs/PROMPTS.md`, but your opening brief said `docs/PROMPT_LOG.md`.

❓ **Q22 - One prompt file or two?** Should **`docs/PROMPTS.md` replace `PROMPT_LOG.md`** as the single prompt log, with Step 0 (the grilling) first and then Step 1, 2, … in the per-step format from Q21: category, verbatim prompt, what was produced, files touched, commit hash, empty review notes, and the closing "Issues found in AI-generated code" table that you fill in? Unless you say otherwise, I'll treat the rest of Q21 (one reviewed commit per step) as accepted.

➡️ **Recommendation:** Yes. One file, `docs/PROMPTS.md`, with Step 0 first, so a grader reads one continuous record.
````

**My answer:**

````text
Two log files instead of one: docs/PROMPTS.md (all my prompts verbatim, chronological, each tagged with a PDF category: initial / follow-up / debugging / testing, plus a step name and a one-line "produced" note) and docs/ISSUES.md (AI-generated issues I find and my fixes, written by me). No commit hash in entries. Logging never creates commits. I commit whenever I choose and include the log files. Claude never commits or pushes unless I ask. The grilling session is Step 0 in docs/PROMPTS.md. It contains my opening prompt verbatim, then every question you asked me (the full question text) with the answer I chose or typed, verbatim, in order, tagged "initial". Copy these from this conversation exactly, never summarize or reword. The AGENTS.md rule still forbids inventing review findings.
````

### Q23: API documentation and remaining deliverables

````text
Recorded:
- **`docs/PROMPTS.md`**: all your prompts verbatim, in time order. Each entry is tagged `initial`, `follow-up`, `debugging` or `testing`, with a step name and a one-line "produced" note. Step 0 is the verbatim grilling session.
- **`docs/ISSUES.md`**: written only by you.
- No commit hashes, logging never commits, and Claude never commits or pushes unless you ask.

Your latest wording drops "files touched" and the empty "Review notes" line from your opening brief, so I'll follow the latest version.

❓ **Q23 - API documentation and remaining deliverables.**
- **`docs/API.md`** is written by hand (with AI help, logged as a `follow-up` documentation prompt) and grouped by module. For each endpoint: method and path, role, request body or query (field rules), success example, and error codes. It is updated in the **same step** as each endpoint, not left to the end, and it is the contract the client is built against (no shared package).
- No Swagger or OpenAPI. It adds a dependency, and annotations that drift, for no extra credit.
- **Postman:** `docs/postman/harvee-elp.postman_collection.json` and an environment file. Requests are in folders matching the PDF test table, the cookie is handled automatically, and each request has test scripts. `npm run test:api` runs it through Newman and writes `docs/test-results/newman.html`.
- Jest-style results from Vitest go to `docs/test-results/` (JUnit, plus a coverage summary).
- **README** has every section the PDF lists, plus seeded demo accounts (made from `.env.example` values) and the GitHub link.
- **Screenshots** are added to `docs/screenshots/` in the final phase. A demo video is optional, and only if time allows.
- `docs/ARCHITECTURE.md` holds the data model diagram (Mermaid ER diagram), the request flow, and the key decisions from this grilling: visibility rules, attempt lifecycle, leak defense, token storage.

➡️ **Recommendation:** Yes, all of the above.
````

**My answer:**

````text
Add Swagger/OpenAPI
````

### Q24: Where the OpenAPI spec comes from

````text
Recorded: Swagger/OpenAPI is in. The rest of Q23 I'll take as accepted. One follow-up decides how it's built and whether it replaces API.md:

❓ **Q24 - Where the OpenAPI spec comes from.**
- **(a) Generated from the Zod schemas** using `@asteasolutions/zod-to-openapi`. Each route registers its request and response schemas with the registry in the same step that builds the endpoint. The spec is served at **`/api/docs`** (swagger-ui-express, with cookie auth described) and exported to `docs/openapi.json`. Because the docs come from the same schemas that validate requests, **they can't drift**. `docs/API.md` shrinks to a short human overview: auth flow, the error format, the business rules, and a link to `/api/docs`.
- **(b) A hand-written `openapi.yaml`.** No extra library, but it is a second source of truth that drifts, and it takes long to write.

Swagger UI is served in dev and test only (`NODE_ENV !== 'production'`), so production doesn't expose the API map.

➡️ **Recommendation:** (a) Generated from Zod, with API.md as a short overview.
````

**My answer:**

````text
Generated from Zod (Recommended)
````

### Plan revision (my reply when the first plan was presented for approval)

````text
Revise the plan with these decisions:
1. Thumbnail is a URL only (http/https). Remove Multer, uploads, and the upload step.
2. Deadline is today 5pm (confirmed). Cut scope accordingly.
3. Step 0 also copies the Settled decisions into docs/DECISIONS.md and the root AGENTS.md references it.
4. Keep OpenAPI generated from Zod, served with Scalar UI outside production, exported to docs/openapi.json. Drop Newman and the JUnit report. Test evidence is Vitest verbose/json output saved in docs/test-results/ and summarized in docs/TESTING.md. Postman can import openapi.json, so no hand-written collection. Remove POST /api/users (admin creates admin). The only admin comes from the idempotent seed.
5. Keep autosave. Course status becomes enabled/disabled only (remove draft/published/archived). Disabled courses are hidden from students everywhere.
6. Course delete returns 409 ("disable it instead") if the course has any enrollments or tests.
7. Add one finalizeExpired({ studentId? }) function that scores saved answers for expired in_progress attempts (past expiresAt + 30s grace) and sets autoSubmitted. Call it, scoped to the student, on student dashboard, test list, results history, start/resume and single-attempt reads. Call it for all students before the admin dashboard and the admin attempts list. Index on (status, expiresAt). No background job.
8. A submit call that arrives after expiresAt + 30s grace does not fail: it finalizes the attempt using the saved answers (ignoring the late payload), sets autoSubmitted true, and returns the result.
````

The revised plan was then approved. Its "Settled decisions" section is copied verbatim into [`DECISIONS.md`](DECISIONS.md).

---

## Step 0 (build): Repo, logs, decisions

**Category:** `initial`
**Prompt:**

````text
Yes, start Step 0
````

**Produced:** `harvee-elp/` git repo (no commits), `.gitignore`, `docs/PROMPTS.md` (this file, with the Step 0 grilling record), `docs/DECISIONS.md`, `docs/ISSUES.md` template, root `AGENTS.md` rules.

**Prompt:**

````text
commit all with message "first commit"
````

**Produced:** First git commit of the Step 0 files.

---

## Step 1: Mongo + server scaffold

**Category:** `initial`
**Prompt:**

````text
Read AGENTS.md, docs/DECISIONS.md and docs/PLAN.md. Do only Step 1. Don't start Step 2. Append my prompt to docs/PROMPTS.md per the logging rules. Stop for my review.
````

**Produced:** `docker-compose.yml` (mongo:8, named volume) and the `server/` scaffold: ESM package, strict tsconfig, ESLint/Prettier, `server/AGENTS.md`, `.env.example`, Zod env loader, `app.ts`/`server.ts`, `GET /api/health`, Vitest + Supertest with health and env tests.

---

## Step 2: Error contract, security base, OpenAPI

**Category:** `follow-up`
**Prompt:**

````text
i verified all and server /health route is running fine. start step 2
````

**Produced:** `AppError`, `validate()`, response helpers, central error handler, JSON 404, helmet, 100kb body limit, JSON-only mutating routes, rate limiters, mongoose `sanitizeFilter`, morgan, zod-to-openapi registry with Scalar at `/api/docs`, `npm run openapi:export` (`docs/openapi.json`), and 16 new tests.

---

## Step 3: Auth + seed

**Category:** `follow-up`
**Prompt:**

````text
start step 3
````

**Produced:** User model, register/login/logout/me with httpOnly SameSite=Strict JWT cookie, `requireAuth`/`requireRole`, idempotent `npm run seed` admin, OpenAPI entries for the four auth routes, a test-DB helper, and 31 new tests.

---

## Step 4: Courses

**Category:** `follow-up`
**Prompt:**

````text
start step 4
````

**Produced:** Course model (case-insensitive unique title), admin create/update/delete and status toggle, role-aware list and detail (students see enabled only), http(s)-only `thumbnailUrl` validation, OpenAPI entries, and 56 new tests.

---

## Step 5: Enrollment + course delete guard

**Category:** `follow-up`
**Prompt:**

````text
start step 5
````

**Produced:** Enrollment model (unique `(student, course)`), `POST /api/enrollments`, `GET /api/enrollments/me`, admin `GET /api/courses/:id/enrollments`, course delete returns 409 "disable it instead" when enrollments exist, OpenAPI entries, and 19 new tests.

---

## Step 6: Test management (admin)

**Category:** `follow-up`
**Prompt:**

````text
start step 6
````

**Produced:** Test model with embedded questions (server-generated option ids), admin test CRUD, question add/replace/delete, activate rule (409 with 0 questions), question lock and delete guard once attempts exist (via a new Attempt model), course delete guard now counts tests, OpenAPI entries, and 71 new tests.

---

## Step 7: Taking tests

**Category:** `follow-up`
**Prompt:**

````text
start step 7
````

**Produced:** Student test list, start/resume, autosave, submit (including late submit auto-finalize), pure scoring, `finalizeExpired`, OpenAPI entries, and 49 new tests including the leak guard.

---

## Step 8: History, review, progress, dashboards

**Category:** `follow-up`
**Prompt:**

````text
start step 8
````

**Produced:** `GET /api/attempts/me`, `GET /api/attempts/:id` (review), admin `GET /api/tests/:id/attempts`, progress calculation (also on the admin enrolled-students list), `GET /api/dashboard/admin` and `/me`, all finalizing expired attempts as specified, OpenAPI entries, and 33 new tests with known fixture numbers.

---

## Step 9: Security sweep, evidence, server docs

**Category:** `follow-up`
**Prompt:**

````text
start step 9
````

**Produced:** Role-matrix test (checked against the OpenAPI document), injection payload tests, demo seed (`npm run seed:demo`), `npm run test:report` with saved verbose and JSON output in `docs/test-results/` (409/409 passed), `docs/TESTING.md`, `docs/API.md`, regenerated `docs/openapi.json`, and the server half of `README.md`.

---

## Step 9 (follow-up): Exempt autosave from the global rate limit

**Category:** `follow-up`
**Prompt:**

````text
exempt autosave from rate limit
````

**Produced:** `globalLimiter` skips `PUT /api/attempts/:id/answers`; one new test in `security.test.ts`; `test:report` evidence regenerated (410/410); API.md, TESTING.md, README and DECISIONS.md updated.

---

## Step 9 (follow-up): TRUST_PROXY setting

**Category:** `follow-up`
**Prompt:**

````text
<!-- reply 1 -->
> Not logged: I did not add this to docs/PROMPTS.md, because it isn't a numbered step. Tell me if you want an entry for it.

log it


Add a TRUST_PROXY env var (non-negative integer, default 0) to the Zod env schema and .env.example with a comment explaining it's the number of reverse-proxy hops in front of Node. In app.ts call app.set('trust proxy', env.TRUST_PROXY) before the rate limiters. Never use `true`. Add one test that with TRUST_PROXY=1 the limiter keys on X-Forwarded-For, and note the decision in docs/DECISIONS.md. Do nothing else.
````

**Produced:** `TRUST_PROXY` (integer, default 0) in the env schema and `.env.example`; `createApp({ trustProxy })` sets Express `trust proxy` before the limiters, and `server.ts` passes the env value; one new test in `security.test.ts`; decision noted in DECISIONS.md.

---

## Step 10: Client decisions (grilling)

**Category:** `initial`
**Prompt:**

````text
/grill-me This is Step 10 of docs/PLAN.md: the CLIENT grilling session. Do not write code, scaffold, install anything or commit. Interview me one question at a time, each with your recommended answer, until the client plan is settled.

Read first: AGENTS.md, docs/PLAN.md, docs/DECISIONS.md, server/AGENTS.md, docs/openapi.json (the real API contract), client/DESIGN.md.

Context. The server (steps 1-9) is finished and reviewed. This is the client for the Harvee Designs Full Stack assessment: a student and admin e-learning web app (course catalog, enroll, timed tests with autosave and auto-submit, results review, admin course/test/attempt management and dashboard). TypeScript everywhere. client/ is an independent npm project, not a monorepo, and runs on my machine with a Vite dev proxy for /api to :5000. A live-coding round follows, so every choice must be something I can explain.

Already decided (don't re-ask, but challenge anything that conflicts with the server):
- React + TypeScript + Vite, Tailwind CSS, TanStack Router (SPA only, NOT TanStack Start), TanStack Query for data fetching, Zustand only if state is genuinely needed, React Hook Form + Zod for every form.
- UI components from ReUI (reui.io), adapted to the Duolingo-inspired client/DESIGN.md. I specifically want ReUI's questionnaire component (https://reui.io/components/questionnaire/c-questionnaire-1) for multiple-choice questions.
- The ReUI MCP server (reui, https://mcp.reui.io) should now be connected in this project: check it with /mcp and tell me if it is not. Also list which ReUI/shadcn skills you can actually see. Do not assume they exist.
- client/DESIGN.md comes from https://www.designmd.co/d/duolingo and must be credited in README.md and at the top of DESIGN.md. It is "inspired by" only. No Duolingo name, logo or assets in the app.
- The client never touches the JWT (httpOnly cookie); it restores the session via /auth/me. The test timer uses an expiresAt minus serverNow offset. Autosave per answer, auto-submit at 0, resume on reload. No automated client tests, only a manual E2E checklist with screenshots.

Things to grill me on (add your own):
1. client/DESIGN.md is auto-generated and flawed. Its prose contradicts its tokens (background and on-primary descriptions, linear vs ease), its contrast numbers are wrong, white on #58cc02 is about 2.1:1 and fails AA, body text is 13px bold, the duolingo-sans font is proprietary, and there are no error/success/warning tokens, no dark mode and no button-style spec. Settle each: corrected tokens, font fallback, type scale, semantic colours for correct/incorrect answers, whether to ship dark mode, and what we correct in the file versus keep as the original.
2. How ReUI components get into the project (shadcn registry CLI, Tailwind version, component ownership), and how the questionnaire component is adapted for timed tests, selected, correct, incorrect and review states, and keyboard and screen-reader behaviour.
3. TanStack Router: file-based or code-based routes, route guards for student/admin using router context and /auth/me, redirects, error and not-found routes.
4. Types and API client: generate types from docs/openapi.json (openapi-typescript?) or hand-written. Fetch wrapper, credentials, the error-shape mapping to the form errors, and sharing Zod schemas with the server without a monorepo.
5. TanStack Query: query-key conventions, invalidation after mutations, how autosave mutations behave (ordering, retries, debounce, offline or failure UI, the "saved" indicator), and how the dashboard and attempt reads interact with the server's finalizeExpired.
6. What, if anything, belongs in Zustand versus Query versus URL state.
7. The test-taking screen in detail: timer drift, tab sleep, reload and resume, submit-at-zero race, double submit, leaving the page, 409/404/expired responses.
8. Every screen and route for student and admin, including loading, empty and error states, toasts, and the test builder UX for questions and options.
9. Folder structure, lint/format/typecheck commands and env handling (Vite proxy).
10. The manual E2E checklist and screenshot plan, and how the client work is split into steps for cheaper Sonnet sessions.

Logging rules (same as Step 0): this session's prompts and each question with my chosen answer go verbatim into docs/PROMPTS.md as "Step 10" when we write files. Settled decisions go into docs/DECISIONS.md. Do not write commit hashes or touch docs/ISSUES.md.

When the grilling is done, give a plan that covers: DECISIONS.md additions, the PROMPTS.md Step 10 entry, the corrected client/DESIGN.md plus the README credit, a client/AGENTS.md (rules, commands, structure), and the client steps table to append to docs/PLAN.md. Stop for my review after the plan.
````

**Facts reported before the questions:** `.mcp.json` lists `reui` (https://mcp.reui.io) but no reui tools were loaded in the session (approve or authenticate it via `/mcp`). No ReUI or shadcn skills were visible. ReUI installs via the shadcn CLI registry, targets Tailwind v4 and React 19, ships Base UI and Radix versions, and its questionnaire has no timer, correct/incorrect states or API calls.

### Questions and answers

Each question is quoted as asked, with its options (label: description) and the answer chosen.

**Q1**

````text
Q1 primary button contrast: white on #58cc02 fails AA (2.1:1). How should primary buttons look?
- Bright fill, dark label (Recommended): Keep #58cc02 fill with #132a00 label (~7.4:1). Add #2b7a0b as primary-strong for links, focus ring, green text on white (~5.4:1).
- Dark fill, white label: Use #2b7a0b as the button fill with white text (~5.4:1). Safer, but darker than the reference look.
````

**Answer:** `Bright fill, dark label (Recommended)`

**Q2**

````text
Q2 font: duolingo-sans is proprietary and can't ship. What do we use?
- Nunito, self-hosted (Recommended): Rounded, friendly, OFL-licensed. Installed via @fontsource-variable/nunito (bundled by Vite, no Google CDN request). Stack: Nunito, ui-sans-serif, system-ui, sans-serif.
- System font stack only: ui-sans-serif, system-ui, Segoe UI… Zero download, but loses the rounded playful feel.
- Nunito via Google Fonts CDN: Simplest link tag, but a third-party request on every load.
````

**Answer:** `Nunito via Google Fonts CDN`

**Q3**

````text
Q3 type scale: the file's 13px bold body with 1.23 line-height is too small and tight. Adopt this corrected scale (Nunito)? Body 16px/1.5 weight 500; small 14px/1.45 600; h3 20px 700; h2 24px 800; h1 32px/1.2 800; buttons and eyebrow labels 15px 700 uppercase with the original 0.8px tracking (keeps the reference's signature). Mapped onto Tailwind's default text-sm/base/xl/2xl/4xl.
- Yes, this scale (Recommended): Readable 16px body; the 0.8px tracking survives only on uppercase buttons/labels, where it came from.
- Same, but no uppercase: Sentence-case buttons and labels; simpler, less 'playful'.
````

**Answer:** `Yes, this scale (Recommended)`

**Q4**

````text
Q4 semantic colours (all checked for AA). Adopt? success/correct: surface #d7ffb8, border #58cc02, text #2b7a0b (4.8:1). error/incorrect: surface #ffdfe0, border+text #c81e1e (5.8:1 on white; also destructive button fill with white text). warning (timer under 1 min, unsaved): fill #ffc800 with #3c3c3c text (7.1:1). info/accent: keep #1cb0f6 for decoration only, #0a6fa8 for info text/links-on-tint (5.5:1). muted text #777777 → #6b6b6b (4.48 fails, 5.3 passes). Answer states in review always pair colour with an icon (check / x) and a text label ('Your answer', 'Correct answer').
- Yes, these tokens (Recommended): Mapped onto ReUI's --success, --destructive, --warning, --info CSS variables so ReUI components pick them up.
- Yes, but keep #777777 muted: Stay closer to the original; muted text then only for non-essential hints.
````

**Answer:** `Yes, these tokens (Recommended)`

**Q5**

````text
Q5 dark mode: ship it?
- No, light only (Recommended): The reference has no dark tokens; every colour above would need a second AA-checked set and a toggle. Keep ReUI's .dark block unused. Note it as a known limitation in README.
- Yes, follow system preference: Add a checked dark palette and .dark class via prefers-color-scheme. More screens to verify and screenshot.
````

**Answer:** `No, light only (Recommended)`

**Q6**

````text
Q6 button spec (missing from the file): adopt the 'pressable' style? Solid fill, 12px radius, 48px min height (44px touch target met), 4px bottom border in a darker shade (primary #58a700, decorative only), on :active the border collapses to 0 and the button moves down 4px. Variants: primary, secondary (white, #e5e5e5 border, #3c3c3c label), destructive (#c81e1e, white), ghost. Disabled: #e5e5e5 fill, #6b6b6b label, no border, aria-disabled. Focus: 2px #2b7a0b ring, 2px offset.
- Yes, pressable buttons (Recommended): The recognisable signature of the reference, done as a ReUI/shadcn Button variant set via cva; owned in src/components/ui/button.tsx.
- Flat shadcn buttons: Stock ReUI button look recoloured; less effort, less character.
````

**Answer:** `Yes, pressable buttons (Recommended)`

**Q7**

````text
Q7 spacing, radius, motion, breakpoints. The file's 10px grid, 300ms 'linear vs ease' contradiction and 9 odd breakpoints don't fit Tailwind. Adopt: Tailwind's default 4px spacing scale (use multiples that land on 8/12/16/20/24/32); radius 12px for buttons/inputs/option tiles, 16px for cards, full pill for badges; motion 150ms ease-out for hover/press, 200ms for panels, all disabled under prefers-reduced-motion; Tailwind default breakpoints (sm 640, md 768, lg 1024) with mobile-first layout.
- Yes (Recommended): Standard Tailwind values I can explain in the live round; DESIGN.md records why each original value was changed.
- Keep 300ms ease and 10px grid: Stay literal to the file via custom Tailwind theme values.
````

**Answer:** `Yes (Recommended)`

**Q8**

````text
Q8 the DESIGN.md file itself: how do we keep the original vs the corrections?
- Rewrite with credit + changes table (Recommended): Top: 'Inspired by the Duolingo DESIGN.md from designmd.co (link). Not affiliated; no Duolingo name, logo or assets in the app.' Front-matter tokens become the corrected ones (name: 'Harvee ELP'). A 'Changes from the source' table lists each original value → new value → reason (contrast maths, wrong prose, proprietary font…). Original stays reachable via the link and git history.
- Keep original verbatim + separate corrected file: client/DESIGN.source.md untouched, client/DESIGN.md corrected. Full traceability, but two files and a copied third-party doc in the repo.
````

**Answer:** `Keep original verbatim + separate corrected file`

**Q9**

````text
Q9 ReUI ships every component in a Base UI and a Radix version. Which primitive base?
- Radix (Recommended): Most shadcn examples, docs and interview knowledge assume Radix; its RadioGroup gives roving focus + arrow keys + role=radiogroup for the answer options. Style e.g. 'radix-nova' in components.json.
- Base UI: ReUI's docs example uses 'base-nova'; newer, from the MUI team. Fewer references to lean on in a live round.
````

**Answer:** `Radix (Recommended)`

**Q10**

````text
Q10 install and ownership: React 19 + Tailwind v4 (@tailwindcss/vite, no tailwind.config.js; tokens in src/index.css @theme + :root CSS variables). `npx shadcn@latest init` once, add the @reui registry to components.json, then `npx shadcn@latest add <component>` only for components actually used. Generated files land in src/components/ui/ and are OUR code from then on (edited freely, linted, no re-adding over local changes). The ReUI MCP is only a lookup aid; the CLI is what installs.
- Yes (Recommended): Matches ReUI's own requirements (Tailwind v4, React 19, shadcn registry).
- Copy source by hand: No shadcn CLI or components.json; paste code from reui.io. More control, more manual dependency tracking.
````

**Answer:** `Yes (Recommended)`

**Q11**

````text
Q11 adapting c-questionnaire-1 for timed tests. Taking: one question per screen (as the block does); options are a Radix RadioGroup (arrow keys, role=radiogroup, aria-labelledby the question) plus the block's A–F letter shortcuts; choosing an option autosaves at once; 'Skip' removed, Prev/Next free; a numbered question navigator shows answered/unanswered/current; 'Submit test' always available with a confirm dialog that states the unanswered count; the block's FormData submit is replaced by our API calls. States: default, selected (primary border + tint), disabled (after time-up/submitting). Review is NOT the questionnaire: a read-only list of all questions, each option marked 'Your answer' and/or 'Correct answer' with icon + colour; unanswered shown as 'No answer'.
- Yes (Recommended): Keeps the component you chose for taking, and a simpler static layout for review where scanning all answers matters.
- All questions on one page: Drop the stepper; one scrolling form. Simpler, but loses most of the questionnaire block.
- Questionnaire for review too: Step through review one question at a time with correct/incorrect states.
````

**Answer:** `Yes (Recommended)`

**Q12**

````text
Q12 TanStack Router: file-based or code-based routes?
- File-based (Recommended): @tanstack/router-plugin for Vite generates src/routeTree.gen.ts (committed, excluded from lint/format). Pathless layout routes _auth, _student, _admin hold guards. TanStack's recommended path; adding a page = adding a file.
- Code-based: One explicit route tree in src/router.tsx with createRoute(). Nothing generated, everything visible in one file; more boilerplate.
````

**Answer:** `File-based (Recommended)`

**Q13**

````text
Q13 guards and redirects. Router context = { queryClient }. Root beforeLoad: queryClient.ensureQueryData(['auth','me']) where a 401 resolves to null (not an error). Layout _student beforeLoad: no user → redirect('/login?redirect=<current path>'); admin → redirect('/admin'). _admin: no user → login; student → redirect('/') (role home; no 403 page). _auth (login/register): already signed in → role home. After login: setQueryData(me) and navigate to `redirect` only if it starts with '/' and not '//' (no open redirect), else role home. Logout: POST, queryClient.clear(), navigate('/login'). Any later API 401 (cookie expired): clear the me query and redirect to login with the current path. Errors: root notFoundComponent (unknown URL); loaders throw notFound() on API 404 ("Course not found" in-layout); errorComponent per layout with a Retry button; the server's message shown, never a stack.
- Yes (Recommended): Server stays the authority (every API call is still role-checked); the client guards are UX only.
- Show a 403 page for wrong role: Same, but a student opening /admin sees 'Not allowed' instead of being redirected.
````

**Answer:** `Yes (Recommended)`

**Q14**

````text
Q14 types and API client. Generate types with openapi-typescript from ../docs/openapi.json into src/api/schema.d.ts (`npm run api:types`, committed, re-run whenever the server contract changes). Calls go through openapi-fetch (typed paths, params and bodies; baseUrl '' so the Vite proxy handles /api; credentials 'same-origin' is the default and enough). One `unwrap()` returns `data` (and `meta`) or throws `ApiError { status, code, message, details }`. Form Zod schemas are hand-written in the client mirroring the server's rules (no code sharing, no monorepo); the server stays the authority, and a VALIDATION_ERROR's details are mapped onto fields with RHF setError, anything else shown as a form-level alert.
- Yes, openapi-typescript + openapi-fetch (Recommended): Contract drift becomes a type error; tiny runtime (~6kB).
- openapi-typescript + own fetch wrapper: Generated types only; a ~40-line apiFetch<T>() written by hand. Slightly more to explain, zero extra dependency.
- Hand-written types: No generator; types typed out from openapi.json. Can drift silently.
````

**Answer:** `Yes, openapi-typescript + openapi-fetch (Recommended)`

**Q15**

````text
Q15 Query conventions. A key factory per feature (src/features/<f>/keys.ts), e.g. ['courses','list',{page,status}], ['courses','detail',id], ['tests','mine'], ['attempts','mine'], ['attempts','review',id], ['dashboard','me'|'admin'], ['auth','me']. Defaults: staleTime 30s; queries retry once, never on 4xx; mutations never auto-retry (except autosave, next question). Invalidate by prefix after mutations: enroll → courses, enrollments, tests, dashboard; submit → tests, attempts, dashboard; admin course/test/question edits → that resource's prefix + dashboard. No optimistic updates except the selected answer on the test screen. Success/error toasts via shadcn's Sonner; field errors stay inline.
- Yes (Recommended): Predictable, explainable invalidation; prefix keys mean one line per mutation.
- Invalidate everything after any mutation: queryClient.invalidateQueries() with no key. Simplest, more refetching.
````

**Answer:** `Yes (Recommended)`

**Q16**

````text
Q16 autosave behaviour. A click saves immediately (no debounce: a radio choice is one discrete event). Ordering: useMutation with `scope: { id: 'answer-' + questionId }`, which TanStack Query v5 runs serially per scope, so two quick changes to one question arrive in order and the last choice wins; different questions save in parallel. Retry: up to 3 with backoff on network errors/5xx/429; never on 409 (submitted or time is up → leave for the result screen) or 400. Local answers are the source of truth on screen; each save response re-syncs the clock offset from serverNow. Indicator in the header: 'Saving…' / 'All answers saved' / 'N not saved — retrying' plus an offline banner from online/offline events. Safety net: Submit always sends every local answer in its payload (the server merges it within the deadline), so a failed autosave is never lost on a normal submit.
- Yes (Recommended): Uses a built-in Query feature (mutation scopes) instead of a hand-made queue.
- Debounced batch save: Collect changes and save every few seconds. Fewer requests, but the API saves one answer per call, so it would still be N calls.
````

**Answer:** `Yes (Recommended)`

**Q17**

````text
Q17 state placement: no Zustand at all? Server state (incl. the current user) lives in Query; list page/filter and the current question number live in URL search params, validated by the route's Zod validateSearch (so reload returns to the same question and page); the test screen's local answers map and dialogs are plain React state in the take-test route, seeded from savedAnswers on start/resume.
- No Zustand (Recommended): Nothing global and client-only remains; 'Zustand only if genuinely needed' → not needed. One fewer dependency to justify.
- Zustand for the test session: Put answers/timer/save status in a store. Easier cross-component access, but duplicates what route state + Query already hold.
````

**Answer:** `No Zustand (Recommended)`

**Q18**

````text
Q18 timer. offset = serverNow − midpoint(request sent, response received), re-measured on start/resume and every autosave response. remaining = expiresAt − (Date.now() + offset), recomputed from the clock on every 1s tick (never decremented, so throttled background tabs can't drift) and immediately on visibilitychange → visible. Display mm:ss in a role=timer element; warning style under 1 min; screen readers get aria-live 'polite' announcements only at 5 min, 1 min and 30 s left (not every second). At 0: options disabled, auto-submit with every local answer once (a ref guard prevents a second call); the server's 30 s grace absorbs latency; if the deadline+grace has passed the server still returns 200 with autoSubmitted, which we show as 'Time's up — submitted automatically'.
- Yes (Recommended): Server time is the authority; the client only displays it.
- Simpler offset: offset = serverNow − Date.now() at response time, ignoring request latency (up to RTT/2 error, absorbed by the 30 s grace).
````

**Answer:** `Yes (Recommended)`

**Q19**

````text
Q19 entering, leaving and error responses on the test screen. Entry: the test list's 'Start' opens a confirm ('N questions, M minutes, the timer starts now and keeps running if you leave'); 'Resume' skips it. Route /tests/$testId/take has preload disabled (so hovering a link never POSTs) and its loader calls the idempotent start, so a reload simply resumes with savedAnswers and the same expiresAt. Leaving inside the app: TanStack Router useBlocker confirm ('timer keeps running, your answers are saved'); no browser beforeunload prompt, since answers are already on the server. Responses: start 409 (already submitted) → toast + redirect to that attempt's review; start 403/404 → in-layout 'This test isn't available' with a link back; autosave 409 → stop saving and call submit, which finalizes and returns the result; submit 409 (lost a double-submit race or already auto-finalized) → go to review; submit button disabled while pending. After submit: a result card (score, total, %, 'submitted automatically' badge if so) with 'Review answers'.
- Yes (Recommended): Every server outcome from DECISIONS.md has exactly one client behaviour.
- Add beforeunload prompt too: Same, plus the browser's native 'Leave site?' dialog on tab close/reload (also fires on reload, which is a normal resume).
````

**Answer:** `Yes (Recommended)`

**Q20**

````text
Q20 route map. Public: /login, /register. Student: / (dashboard: totals, my courses with progress, 5 recent results), /courses (catalogue, paginated), /courses/$courseId (detail, Enroll or 'Enrolled', and this course's tests when enrolled), /my-courses (progress bars), /tests (all my tests with not started / in progress / submitted), /tests/$testId/take, /results (history), /results/$attemptId (review). Admin: /admin (dashboard: counts, recent enrollments, recent submissions), /admin/courses (table, status filter, enable/disable switch, delete with 409 'disable it instead' shown in the dialog), /admin/courses/new and /admin/courses/$courseId/edit (one form), /admin/courses/$courseId (tabs: Tests | Enrolled students with progress), /admin/tests/$testId (builder), /admin/tests/$testId/attempts. Shell: top bar with role-specific links and a user menu (name, Log out); a sheet menu under md. Every list: skeleton while loading, empty state with a next action, error card with Retry.
- Yes (Recommended): Covers every PDF screen and every server endpoint exactly once.
- Merge /my-courses into dashboard: One fewer route; the student dashboard already lists enrolled courses with progress.
````

**Answer:** `Yes (Recommended)`

**Q21**

Asked after noting in chat that `AdminTest` has no attempt count or locked flag, so the client only learns of a lock from a 409.

````text
Q21 test builder (/admin/tests/$testId). Top: title + duration (1–180) form with Save; an Active switch, disabled with a reason when there are 0 questions. Below: question cards (text, options, correct one marked with icon + label) with Edit / Delete. Add/Edit opens a dialog: textarea, 2–6 option inputs via RHF useFieldArray (add/remove, min 2, max 6), a radio choosing the correct option (sent as correctOptionIndex), all Zod-checked. Delete asks for confirmation; deleting the last question of an active test shows the server's 409 message. The API exposes no 'locked' flag: should the plan add a small server step that returns `attemptCount` on AdminTest (with a test + openapi re-export), so the builder can show 'Questions are locked: N attempts exist' and hide edit controls up front?
- Yes, add attemptCount (Recommended): Tiny server change in its own client-prep step (DTO + test + openapi:export). Locked state is visible before anyone clicks; 409 handling stays as a fallback.
- No server change: Keep edit controls; show the server's 409 'questions are locked' message in the dialog when it happens.
````

**Answer:** `No server change`

**Q22**

````text
Q22 structure, commands, env. client/: vite.config.ts (tanstackRouter plugin before react(), @tailwindcss/vite, alias @ → src, server.proxy '/api' → API_TARGET ?? 'http://localhost:5000'), strict tsconfig, ESLint (typescript-eslint, react-hooks, react-refresh), Prettier + prettier-plugin-tailwindcss. src/: main.tsx, router.tsx (createRouter with context), routes/ (file-based), api/ (client.ts, schema.d.ts, errors.ts), features/<auth|courses|enrollments|tests|attempts|dashboard>/ (keys.ts, queries.ts, schemas.ts, components/), components/ui/ (shadcn/ReUI, owned), components/ (AppShell, LoadingState, EmptyState, ErrorState), lib/ (cn, time/offset helpers). Scripts: dev, build (tsc -b && vite build), preview, typecheck, lint, format, format:check, api:types. No .env and no VITE_ variables at all (nothing secret or configurable reaches the bundle); the only knob is the optional API_TARGET read by vite.config on the Node side.
- Yes (Recommended): Feature folders mirror the server modules, so the live round can trace a screen to its endpoint quickly.
- Type-based folders: src/hooks, src/pages, src/services instead of feature folders.
````

**Answer:** `Type-based folders`

**Q23**

````text
Q23 type-based layout, concretely: src/routes/ (file-based pages, thin: loader + layout), src/components/ui/ (shadcn/ReUI, owned), src/components/<area>/ (layout/, courses/, tests/, admin/, common/ for Loading/Empty/Error states), src/hooks/ (Query hooks like useCourses/useEnroll, plus useCountdown and useAutosave), src/services/ (api client, ApiError, one file per resource with typed calls, queryKeys.ts), src/schemas/ (Zod form schemas), src/types/ (generated schema.d.ts + aliases), src/lib/ (cn, clock offset). Rest of Q22 unchanged (config, scripts, no VITE_ vars, API_TARGET).
- Yes, this layout (Recommended): Type-based as you chose; query keys centralised in services/queryKeys.ts instead of per feature.
- Also a src/pages/ folder: Routes only import page components from src/pages/, keeping route files pure config.
````

**Answer:** `Yes, this layout (Recommended)`

**Q24**

````text
Q24 manual E2E and screenshots. A 'Client manual E2E' table in docs/TESTING.md: ID, steps, expected, actual, pass/fail, screenshot. Run on `npm run seed` + `npm run seed:demo` data, with a 1-minute test added for timer cases. About 30 cases: auth (register, wrong password, guard redirect + return to `redirect`, logout, role redirect), catalogue/enroll/duplicate, take (autosave indicator, reload resume, offline banner via DevTools, under-1-min warning, auto-submit at 0, double submit), result + review, admin CRUD, status toggle, delete-guard 409, activate-with-0 409, question lock 409, attempts list, both dashboards. Screenshots: docs/screenshots/NN-area-state.png at 1280px, plus ~5 key screens at 375px. Who runs it: each client step's session drives the built-in browser to try its own pages, and the final pass fills 'actual' + screenshots; you re-check before submission.
- Yes (Recommended): Evidence-style like the server's TESTING.md; 'actual' is only ever what was really observed.
- You run it yourself: Claude writes the checklist; you execute it and take screenshots.
````

**Answer:** `Yes (Recommended)`

**Q25**

````text
Q25 client step split (one 'start step N' per Sonnet session; each ends with typecheck + lint + build green and its pages tried in the browser against demo data): 11 scaffold (Vite, Tailwind v4 tokens, Nunito, shadcn init + @reui registry, Button variants, router plugin + root/404, QueryClient, openapi-typescript + openapi-fetch client + ApiError, proxy check via /api/health); 12 auth + shell (login/register, me, guards, layouts, logout, global 401, Sonner); 13 student catalogue, course detail, enroll, my courses, student dashboard; 14 test taking (list, start confirm, questionnaire, autosave, timer, auto-submit, blocker, result); 15 results history + review; 16 admin courses (table, form, status, delete guard, detail tabs, enrolled students); 17 admin tests builder, attempts list, admin dashboard; 18 polish + E2E checklist + screenshots + full README. Then 'Final' as already in PLAN.md.
- Yes, steps 11–18 (Recommended): Each step is one screen family, small enough for a cheaper session to finish and you to review.
- Admin before student: Swap so 16–17 come right after auth; the demo seed already provides tests, so either order works.
````

**Answer:** `Yes, steps 11–18 (Recommended)`

The plan was then presented for review and approved.

**Produced:** Client section in `docs/DECISIONS.md`; corrected, AA-checked `client/DESIGN.md` with credit and a changes table, the original kept verbatim in `client/DESIGN.source.md`; `client/AGENTS.md`; client steps 11 to 18 in `docs/PLAN.md`; README design credit, client stack and known limitations. No code.

---

## Step 11: Client scaffold

**Category:** `initial`
**Prompt:**

````text
start step 11
````

**Produced:** `client/` scaffold: Vite 8 + React 19 + TS strict, Tailwind v4 with DESIGN.md tokens, Nunito link, ESLint/Prettier, shadcn (radix-nova) + `@reui` registry with pressable Button variants, file-based router with root route and 404, QueryClient + router context, `api:types` + openapi-fetch client with `unwrap()`/`ApiError`, `/api` Vite proxy, temporary health page.

---

## Step 12: Auth + app shell

**Category:** `initial`
**Prompt:**

````text
start step 12 and run until step 18. commit code after completing each step.
````

**Produced:** Login and register pages (RHF + Zod, server errors on fields, 409 on email), `['auth','me']` root guard, `_auth`/`_student`/`_admin` layouts with safe `redirect`, AppShell (role nav, user menu, sheet below md), logout, global 401 handling, Sonner, Loading/Empty/Error states and route error component; shadcn input, label, dropdown-menu, sheet, sonner, skeleton.

---

## Step 13: Student catalogue and dashboard

**Category:** `initial`
**Prompt:** (the same single prompt covered steps 12 to 18)

````text
start step 12 and run until step 18. commit code after completing each step.
````

**Produced:** `/courses` (paginated catalogue, enrolled marker), `/courses/$courseId` (enrol, enrolled state, 409 message, the course's active tests with status, `notFound` for disabled or missing courses), `/my-courses` (progress bars), `/` student dashboard (totals, course progress, recent results); course, enrollment, test and dashboard services and query keys.

---

## Step 14: Test taking

**Category:** `initial`
**Prompt:** (the same single prompt covered steps 12 to 18)

````text
start step 12 and run until step 18. commit code after completing each step.
````

**Produced:** `/tests` (status tags, Start confirm, Resume) and `/tests/$testId/take` (preload off; loader calls the idempotent start; one question per screen with a Radix RadioGroup, letter keys, numbered navigator; autosave per question with mutation scopes, retries and a header indicator; offline banner; server-offset timer with warning style and live announcements at 5 min, 1 min, 30 s; auto-submit once at 0; submit confirm with the unanswered count; `useBlocker` leave confirm; result card; start 409 → back to tests, 403/404 → "This test isn't available", autosave 409 → submit, submit 409 → back to tests).

---

## Step 15: Results and review

**Category:** `initial`
**Prompt:** (the same single prompt covered steps 12 to 18)

````text
start step 12 and run until step 18. commit code after completing each step.
````

**Produced:** `/results` (paginated history linking to each review) and `/results/$attemptId` (score header, every question with "Your answer" / "Correct answer" / "No answer" by icon, colour and label; 404 → "Result not found"); result card "Review answers"; tests list "View result"; start 409 and submit 409 now go to the review.

---

## Step 16: Admin courses

**Category:** `initial`
**Prompt:** (the same single prompt covered steps 12 to 18)

````text
start step 12 and run until step 18. commit code after completing each step.
````

**Produced:** `/admin/courses` (table, status filter in the URL, enable/disable, delete with confirm and the server's 409 message), `/admin/courses/new` and `/admin/courses/$courseId/edit` (RHF + Zod, http(s) thumbnail URL, unique-title 409 on the field, empty URL removes the thumbnail), `/admin/courses/$courseId` with Tests and Enrolled students (progress) tabs; Radix state variants (`data-open`, `data-active`, `data-horizontal`, ...) added to `index.css` so the radix-nova components style correctly; shadcn table, tabs, textarea.

---

## Step 17: Admin tests and dashboard

**Category:** `initial`
**Prompt:** (the same single prompt covered steps 12 to 18)

````text
start step 12 and run until step 18. commit code after completing each step.
````

**Produced:** "New test" dialog on the course Tests tab; `/admin/tests/$testId` builder (details form, Active switch disabled with a reason at 0 questions, question cards with Edit/Delete, add/edit dialog with `useFieldArray` 2 to 6 options and a correct-option radio sent as `correctOptionIndex`, delete test; question-lock and last-question 409s show the server's message); `/admin/tests/$testId/attempts` (status filter, scores, auto-submitted); `/admin` dashboard (counts, recent enrollments and submissions); shadcn dialog and switch.

---

## Step 18: Polish and evidence

**Category:** `testing`
**Prompt:** (the same single prompt covered steps 12 to 18)

````text
start step 12 and run until step 18. commit code after completing each step.
````

**Produced:** Responsive and accessibility pass at 375 px (fixed a 4 px overflow on the admin dashboard; card and row title links now cover the whole card or row, and inline links are at least 44 px high); "Client manual E2E" table (32 rows, all observed) in `docs/TESTING.md`; 21 screenshots in `docs/screenshots/` (1280 px and 375 px); README completed with client setup, the `API_TARGET` proxy setting, client scripts, pages, an API endpoint table, screenshots and known limitations.
