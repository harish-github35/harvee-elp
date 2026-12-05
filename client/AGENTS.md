# client/AGENTS.md

Package rules for `client/`. The root `AGENTS.md` and `docs/DECISIONS.md` (section **Client**) also apply and win on conflict. Read `client/DESIGN.md` before any UI work.

## Rules
- React 19 + TypeScript (strict) + Vite + Tailwind v4 + TanStack Router (file-based SPA) + TanStack Query v5 + React Hook Form + Zod. No Zustand, no other state library.
- **Security:** never read, store or log the token (it is an httpOnly cookie). Never compute a score in the client. Never show a correct answer before the server returns the review. No `VITE_` variables and no secrets in the client.
- **API:** every call goes through `src/services/` using openapi-fetch and the generated types. Never call `fetch` directly from a component or route. Run `npm run api:types` whenever `docs/openapi.json` changes, and commit the result.
- **Forms:** every form uses React Hook Form + a Zod schema from `src/schemas/`. Map `VALIDATION_ERROR` details onto fields; show other errors as a form-level alert.
- **Query:** keys only from `src/services/queryKeys.ts`; invalidate by prefix after mutations as listed in DECISIONS.md.
- **Components:** add ReUI/shadcn components with `npx shadcn@latest add ...` (Radix base) only when a screen needs them. Files in `src/components/ui/` are ours: edit them freely, never re-add one over local changes.
- **Design:** use only DESIGN.md tokens (via the CSS variables in `src/index.css`). Light theme only. Colour never alone: pair state colours with an icon and text. Keep the focus ring and 44px touch targets.
- **No Duolingo name, logo, mascot, font or assets** anywhere in the app.
- Every list or page that loads data has loading, empty and error states.
- `src/routeTree.gen.ts` is generated: never edit it by hand.

## Commands
| Command | Does |
|---|---|
| `npm run dev` | Vite dev server on http://localhost:5173, `/api` proxied to `API_TARGET` or http://localhost:5000 |
| `npm run build` | `tsc -b && vite build` |
| `npm run preview` | Serve the build |
| `npm run typecheck` | `tsc -b --noEmit` (or equivalent) |
| `npm run lint` | ESLint |
| `npm run format` / `format:check` | Prettier (with the Tailwind plugin) |
| `npm run api:types` | openapi-typescript from `../docs/openapi.json` into `src/types/` |

The server must be running (`cd server && npm run dev`) with `npm run seed` and `npm run seed:demo` data.

## A step is done when
- `npm run typecheck`, `npm run lint` and `npm run build` are green.
- The step's pages were tried in the browser against the seeded data (happy path, one error case, loading and empty states where they apply).
- The prompt is logged in `docs/PROMPTS.md`. Nothing is committed unless the user asks.

## Structure (type-based)
```
client/
  index.html            Nunito <link> (Google Fonts)
  vite.config.ts        router plugin, react, tailwind, @ alias, /api proxy
  components.json       shadcn config with the @reui registry
  src/
    main.tsx            QueryClient, router, Toaster
    router.tsx          createRouter({ routeTree, context: { queryClient } })
    index.css           Tailwind v4 @theme and the DESIGN.md CSS variables
    routes/             file-based routes (thin: loaders, guards, page layout)
      __root.tsx  _auth/  _student/  _admin/
    components/
      ui/               shadcn/ReUI components (owned)
      layout/           AppShell, nav, user menu
      courses/ tests/ admin/
      common/           LoadingState, EmptyState, ErrorState
    hooks/              Query hooks (useCourses, useEnroll, ...), useCountdown, useAutosave
    services/           api client, ApiError, unwrap, one file per resource, queryKeys.ts
    schemas/            Zod form schemas
    types/              generated schema.d.ts and convenience aliases
    lib/                cn(), clock offset helpers
```
