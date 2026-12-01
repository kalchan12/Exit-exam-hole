# SECURITY.md — Security Model & Hardening Policy

## 1. Trust Boundaries

1. **Browser / Client Code (`src/app/**/page.tsx`, `src/components/**`, `src/lib/supabaseClient.ts`):**
   - Untrusted environment. Uses only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - Client-side UI guards (`Sidebar` hiding Admin links, client redirects) are **UX conveniences only**, never security controls.
2. **Server Boundary (Next.js Middleware, Server Components, Server Actions, Route Handlers):**
   - Must authenticate the caller using verified Supabase session cookies (`supabase.auth.getUser()`) and verify authorization (`profiles.role` or JWT `app_metadata.role`) before reading privileged data or performing mutations.
   - `src/lib/supabaseServer.ts` uses `SUPABASE_SERVICE_KEY` strictly on the server and **must never** fall back to `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. **Database & Storage (Supabase PostgreSQL + RLS):**
   - Every table must enable Row-Level Security (`RLS`).
   - Users may only read/update their own `user_progress` and non-privileged `profiles` fields (never `role`).
   - Only `admin` (and `moderator` where permitted) roles may insert/update/delete `questions`, `notes`, `bytes`, `courses`, and `documents`.

## 2. Authentication & RBAC Rules

- **No hardcoded admin usernames:** RBAC checks must read a server-enforced `role` (`'user' | 'moderator' | 'admin'`), never a hardcoded client `Set(['psycho'])` matching a user-editable `username`.
- **Username login:** Never expose `profiles.email` to anonymous `SELECT` queries. Use email sign-in or a `SECURITY DEFINER` RPC that avoids leaking emails/user existence.
- **Profile updates:** Explicitly whitelist editable columns (`full_name`, `major`, `gender`, `bio`, `avatar_url`); reject arbitrary property spreads / mass assignment.
- **Session & localStorage isolation:** Clear user-scoped progress on sign-out so cached progress never bleeds between accounts on shared devices.

## 3. Input Validation, File System & SSRF/XSS Protections

- **Server Actions (`src/app/admin/actions.ts`):** Must verify admin authentication + validate payloads with strict schemas before touching disk/data (and should be restricted or paired with database writes).
- **Bulk Import (`/api/import-exams`, `src/lib/examImporter.ts`):**
  - Require verified admin session on both `GET` and `POST`.
  - Confine all filesystem reads strictly inside `EXAMS_ROOT` using `path.resolve` + prefix verification and reject symbolic links.
  - Never expose raw stack traces or host paths in HTTP error responses.
- **External URLs & Markdown Rendering:**
  - `githubFetcher.ts` and GitHub import inputs must allowlist `https:` URLs targeting `github.com` or `raw.githubusercontent.com`.
  - Any `<a href>` or `<img src>` populated from stored/external data must validate `http:`/`https:` (or safe relative `/assets/...`) to block `javascript:`/`data:` URI injection.
  - Video `<iframe>` embeds must allowlist approved YouTube embed origins and include restrictive `sandbox` attributes.
- **Uploads (`avatars`, `documents`):**
  - Validate file MIME type, extension allowlist (never `.svg`/`.html` in public buckets), and max file size before upload.
  - Perform avatar uploads only after successful authentication.

## 4. Secrets & Environment Variables

- Never commit `.env`, `.env.local`, or service keys to Git.
- Required environment variables are documented in `.env.example`:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_KEY` (server-only)
  - `EXAMS_PATH` (optional local archive path for admin bulk import)
