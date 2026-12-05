# AGENTS.md (root rules for AI coding agents)

Project: Harvee E-learning module (`harvee-elp`). TypeScript MERN. `server/` and `client/` are independent npm projects. MongoDB 8 runs in Docker via `docker-compose.yml`. `server/AGENTS.md` and `client/AGENTS.md` add package-specific rules.

## Before every step
- **Read [`docs/DECISIONS.md`](docs/DECISIONS.md) first. It overrides your defaults.** If a request conflicts with it, point out the conflict before writing code. If the user confirms a change, update DECISIONS.md in the same step.
- The ordered build steps, with what each produces and how to verify it, are in [`docs/PLAN.md`](docs/PLAN.md).
- Work in small steps. Do only what the current prompt asks.

## Prompt logging (required deliverable)
After each step, append an entry to [`docs/PROMPTS.md`](docs/PROMPTS.md):
- `## Step N: <step name>`
- `**Category:**` one of `initial` / `follow-up` / `debugging` / `testing`
- `**Prompt:**` the user's prompt, **verbatim**, in a fenced block. Never summarize, reword or fix typos.
- `**Produced:**` a one-line factual note of what was produced.

Do not add commit hashes. Logging never creates a commit.

## Review findings
- **Never invent, infer or write review findings.** [`docs/ISSUES.md`](docs/ISSUES.md) is written only by the user.
- When asked to review code, report what you find to the user in chat. Do not add it to ISSUES.md.

## Git
- **Never commit or push unless the user asks.** The user commits when they choose.
- Never commit secrets (`.env`) or the assessment PDFs.

## Security baseline (applies to all code)
- Secrets come only from environment variables. Commit `.env.example`, never `.env`.
- Never return `correctOptionId` (or any correct answer) in a student response before that student has submitted.
- Scoring happens only on the server.
