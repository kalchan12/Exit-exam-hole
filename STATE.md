# STATE.md — Engineering & Reinnovation State

**Last Updated:** 2026-12-01  
**Active Phase:** Phase 0 — Git SSH, Toolchain Repair & Governance Docs  
**Backend Status:** Supabase free-tier instance is currently **paused/frozen**; offline/local verification mode is active.

---

## 1. Phase Tracker

| Phase | Scope | Status |
|---|---|---|
| Phase 0 | Git SSH switch, Bun/ESLint/Next 16 tooling fixes, `README`/`.env.example`, AI governance docs | **In Progress** |
| Phase 1 | Canonical `supabase/schema.sql`, server-side RBAC, Server Action & API auth, AuthProvider/upload/URL hardening | Pending |
| Phase 2 | Clean `Exit exam Questions/`, seed `public/data/questions.json`, offline-first `dataLoader`, progress/sync/gamification fixes | Pending |
| Phase 3 | Hydration/theme fixes, Exam timeout/review fix, `/questions` practice trainer, Dashboard/analytics unification, Notes/Bytes/PDF upgrades | Pending |
| Phase 4 | Admin CSS/token repair, shared admin primitives, per-page CRUD & bulk-import overhaul | Pending |
| Phase 5 | Unit/integration test suite, full `typecheck`/`lint`/`test`/`build` pass | Pending |

## 2. Known Baseline Issues (To Be Resolved Across Phases 1–4)

- **Security:** `src/app/admin/actions.ts` and `src/app/api/import-exams/route.ts` lack server-side auth; `src/lib/rbac.ts` uses hardcoded username `'psycho'`.
- **Paused Supabase:** `getQuestions()` currently has no static JSON fallback (`public/data/questions.json` is `[]`), and `getSession()` / `getRemoteProgress()` lack paused-DB timeouts & error differentiation.
- **Build/Hydration:** `notes/view` & `bytes/view` call `useSearchParams()` without `<Suspense>`; `ThemeProvider` unmounts context on mount; `layout.tsx` inline script checks wrong `localStorage` key.
- **Exam & Gamification:** Timeout + clicking Review Answers loops `handleFinish()`; Day-1 streak starts at `0`; `updateTopicAccuracy` uses global answered count; `completedNotes`/`completedBytes` are omitted from remote sync.
- **Admin UI:** Undefined utility classes (`glass-card`, `modern-input`, `modern-textarea`) break admin inputs/cards; `admin/bulk-import` targets `~/exams` with a schema incompatible with `Exit exam Questions/`.

## 3. Last Verified Checks

- Git remote `origin`: switched to `git@github.com:kalchan12/Exit-exam-hole.git` (SSH auth verified).
- Dependencies: `bun install` running/pending verification.
- `typecheck` / `lint` / `build` / `test`: pending Phase 0 tooling fixes.
