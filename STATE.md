# STATE.md — Engineering & Reinnovation State

**Last Updated:** 2026-12-01  
**Active Phase:** Complete (Phases 0–5 Finished)  
**Backend Status:** Supabase free-tier instance is currently **paused/frozen**; offline-first mode and static fallbacks (`public/data/questions.json`, `notes.json`, `bytes.json`, `courses.json`) are active and verified.

---

## 1. Phase Tracker

| Phase | Scope | Status |
|---|---|---|
| Phase 0 | Git SSH switch, Bun/ESLint/Next 16 tooling fixes, `README`/`.env.example`, AI governance docs | **Done** |
| Phase 1 | Canonical `supabase/schema.sql`, `@supabase/ssr` + `src/proxy.ts` + server-side RBAC, Server Action & API auth, AuthProvider/upload/URL hardening | **Done** |
| Phase 2 | Clean `Exit exam Questions/` (500 questions, zero ID collisions/mismatches, deduplicated assets), seed `public/data/`, offline-first `dataLoader`, progress/sync/gamification fixes | **Done** |
| Phase 3 | Hydration/theme fixes (`ThemeProvider`, `next/font`), Exam timeout/review fix + session persistence + Daily Challenge, `/questions` Practice Trainer, unified `/progress` analytics, real Dashboard widgets, upgraded Notes/Bytes/`react-pdf` Documents | **Done** |
| Phase 4 | Admin design-token unification, shared `AdminPageHeader`, per-page CRUD & server-side batch bulk import | **Done** |
| Phase 5 | Automated unit/integration test suite (`bun test`), full `typecheck`, `eslint`, and `next build` verification | **Done** |
| Second Pass | Schema & avatar RLS hardening, moderator RBAC wiring, offline retry cache TTL, logout sync cancellation, Daily Challenge parity, mobile Exam Navigator drawer & flagging, ExitPrep home/a11y polish | **Done** |

## 2. Notes for Resuming Live Supabase

When you unpause your Supabase project:
1. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_KEY`.
2. Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor to provision tables (`documents.file_name` included), triggers, RPCs (`get_email_by_username`, `get_active_learners_count`), RLS policies, and storage buckets.
3. Promote your admin account in SQL (`update public.profiles set role = 'admin' where username = '...';`).
4. Optionally seed questions into Supabase using `/admin/bulk-import` (which reads `./Exit exam Questions` via `/api/import-exams`).
