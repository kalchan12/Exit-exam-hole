# AGENTS.md — AI & Contributor Engineering Guide

This repository (**ExitPrep / CS Exam Prep**) is a Next.js 16 + React 19 + TypeScript + Tailwind CSS + Supabase platform for Computer Science and Engineering Exit Exam preparation.

## 1. Runtime & Commands

Local development uses **Bun** (`bun`), while scripts remain standard for Node/npm compatibility:

- Install dependencies: `bun install`
- Dev server: `bun run dev`
- Type check: `bun run typecheck` (`tsc --noEmit`)
- Lint: `bun run lint` (`eslint .`)
- Unit/integration tests: `bun run test`
- Production build: `bun run build`

Always run `bun run typecheck` and `bun run lint` (and `bun run test` once test suite is present) before committing.

## 2. Git & Commit Workflow

- Remote `origin`: SSH (`git@github.com:kalchan12/Exit-exam-hole.git`).
- **Commit in small, atomic chunks** using Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`).
- Each commit should represent one logical unit of change and leave the codebase in a typechecked/clean state.
- Do not commit secrets (`.env*`), `node_modules/`, `.next/`, or editor-local files (`.vscode/`).

## 3. Repository Structure

```text
src/
├── app/                 # Next.js App Router pages, layouts, API routes, Server Actions
│   ├── api/             # Server API Route Handlers (must enforce auth + Zod validation)
│   ├── admin/           # Admin UI & Server Actions (must enforce server-side admin RBAC)
│   ├── auth/            # Login & registration
│   ├── dashboard/       # Student dashboard & Daily Challenge entry
│   ├── questions/       # Untimed Practice & Mistake Trainer
│   ├── exam/            # Timed Exit Exam simulator
│   ├── notes/           # Study notes browser & markdown/video reader
│   ├── bytes/           # Hierarchical learning bytes browser & reader
│   ├── documents/       # PDF study documents viewer
│   ├── progress/        # Personal progress & topic mastery analytics
│   └── profile/         # User profile management
├── components/          # Shared React components (admin/, exam/, ui/, shell providers)
├── hooks/               # Custom React hooks
└── lib/                 # Core logic: dataLoader, progressManager, gamification, rbac, parsers, supabase*
public/
├── assets/              # Canonical question diagram images (/assets/*.png)
└── data/                # Static offline fallback datasets (questions.json, notes.json, bytes.json, courses.json)
Exit exam Questions/     # Curated raw exam JSON archives used for seeding & bulk import
supabase/                # Canonical SQL schema & RLS policies
```

## 4. Architectural Invariants & Rules

### Offline-First & Paused Supabase Resilience
- **Assume Supabase may be paused or unreachable.** Never make core study features (`questions`, `exam`, `notes`, `bytes`) fail silently with empty arrays when static fallbacks exist in `public/data/`.
- Network calls to Supabase should degrade gracefully with timeouts and surface clear offline/paused-sync status to the UI.
- Never permanently cache an empty or degraded error response as if it were the full remote dataset.
- In `supabaseProgress.ts` / `progressManager.ts`, distinguish "no remote row (`PGRST116`)" from network/DB failures, and never report `'synced'` when `saveRemoteProgress` returns `false`.

### Security & RBAC
- **Never use hardcoded usernames or client-only `useEffect` redirects for access control.**
- All `/admin/*` mutations, Server Actions (`src/app/admin/actions.ts`), and `/api/*` routes must verify the user session and database/JWT role server-side.
- Validate all API, Server Action, and JSON/Markdown parser inputs with explicit schema checks.
- Sanitize all external URLs before placing them in `<a href>`, `<img src>`, `<iframe src>`, or `fetch()` (allowlist `https:`/`http:`, strict YouTube embed allowlist + `sandbox` on iframes, strict GitHub host allowlist in `githubFetcher.ts`).
- Keep `SUPABASE_SERVICE_KEY` strictly on the server; never fall back to `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `supabaseServer.ts`.

### React 19, Next.js 16 & Hydration
- Always wrap `useSearchParams()` consumers in `<Suspense>`.
- Never unmount `<Context.Provider>` on initial `!mounted` render (causes full subtree remounts and duplicate auth subscriptions).
- Never initialize `localStorage`-backed UI state inside `useState(() => ...)` without syncing after mount; read `localStorage` in `useEffect` (or use `useMounted` cleanly) to avoid hydration mismatches.
- Never nest interactive elements (`<button>` inside `<button>` or `<button>` inside `<a>`/`<Link>`).

### Styling & Design Tokens
- Use semantic design tokens defined in `src/app/globals.css` and `tailwind.config.ts` (`bg-surface-container-low`, `text-on-surface`, `bg-primary`, etc.) so both light and dark modes work consistently.
- Do not introduce undefined utility classes (e.g. `glass-card`, `modern-input`, `modern-textarea`, `bg-dark-500`, `accent-purple`).
- Ensure all interactive actions (edit/delete) are reachable on touchscreens and via keyboard (`focus-within`, visible controls on mobile).

### State & Gamification Integrity
- Always deep-clone default state objects; guard `isValidProgress` against `null` (`typeof x === 'object' && x !== null`).
- Prevent duplicate XP farming on re-answered questions or zero-answer exam timeouts.
- Scope or clear `localStorage` progress on logout/account switch so one user's local progress never merges into another account.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
