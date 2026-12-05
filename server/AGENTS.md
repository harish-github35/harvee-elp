# server/AGENTS.md

Package rules for `server/`. The root `AGENTS.md` and `docs/DECISIONS.md` also apply and win on conflict.

- ESM only (`"type":"module"`, `NodeNext`). Relative imports end in `.js`. Run with `tsx`; there is no emit build.
- Strict TypeScript. No `any`. Config comes only from `src/config/env.ts` (Zod, fails fast); never read `process.env` elsewhere.
- Layout: `src/modules/<name>/*.routes|controller|service|model|dto.ts`, plus `src/{config,middleware,lib}`. `app.ts` builds the app, `server.ts` connects and listens.
- Before finishing a step, all of these must pass: `npm run typecheck`, `npm run lint`, `npm test`.
- Tests: Vitest + Supertest against the real app and `MONGO_URI_TEST`; run serially.
- Secrets live in `.env` (never committed). Keep `.env.example` current.
