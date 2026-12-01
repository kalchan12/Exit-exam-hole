# ARCHITECTURE.md — System & Data Architecture

## 1. High-Level Stack

- **Framework:** Next.js 16 (App Router) with React 19 and strict TypeScript
- **Styling:** Tailwind CSS v3 + CSS Custom Properties (`src/app/globals.css`, `tailwind.config.ts`)
- **Backend / BaaS:** Supabase (PostgreSQL, Auth, Storage)
- **Content Rendering:** `react-markdown` + `remark-gfm`, `react-pdf` (PDF viewer)
- **Local Persistence:** `localStorage` (user progress, theme, unread timestamps, custom/cached items) & `sessionStorage` (active exam state)

## 2. Provider & Shell Hierarchy

```text
RootLayout (src/app/layout.tsx)
└── ThemeProvider (src/components/ThemeProvider.tsx)
    └── AuthProvider (src/components/AuthProvider.tsx)
        └── ClientLayout (src/components/ClientLayout.tsx)
            ├── Public routes (/, /home, /auth/*) -> <main>{children}</main>
            └── App routes (/dashboard, /questions, /exam, /notes, /bytes, /documents, /progress, /profile, /admin/*)
                ├── Sidebar (src/components/Sidebar.tsx)
                ├── ErrorBoundary (src/components/ui/ErrorBoundary.tsx)
                └── GuestUpsellModal
```

### Key Shell Rules
- `ThemeProvider` always wraps `children` in `<ThemeContext.Provider>` on initial render (no conditional provider unmounting).
- `RootLayout` reads `cs_exam_prep_theme` before paint to prevent theme FOUC.
- `ClientLayout` gates authenticated/guest routes cleanly and treats `isGuest` as unblocked even if Supabase is unreachable/paused.

## 3. Data Flow & Offline-First Persistence

### Content Sources (`src/lib/dataLoader.ts`)
1. **Questions:** Queried from Supabase (`questions` table with pagination) with automatic fallback to `public/data/questions.json` when Supabase is unconfigured, paused, or offline.
2. **Notes & Learning Bytes:** Merged from static JSON (`public/data/notes.json`, `public/data/bytes.json`), local browser edits (`cs_prep_custom_*`), and Supabase (`notes`, `bytes`). GitHub-backed markdown (`githubUrl`) is fetched client-side via `src/lib/githubFetcher.ts` with a 24-hour `localStorage` cache (`gh_cache_*`).
3. **Courses:** Merged from `DEFAULT_COURSES`, `public/data/courses.json`, `localStorage`, and Supabase `courses`.
4. **Documents:** Stored in Supabase `documents` table and `documents` Storage bucket (with graceful offline empty/retry messaging when Supabase is paused).

### User Progress & Sync (`src/lib/progressManager.ts` + `src/lib/supabaseProgress.ts`)
- **Local Store:** `cs_exam_prep_progress` (scoped/cleared cleanly on sign-out to prevent cross-account bleed).
- **Remote Store:** Supabase `user_progress` table (`xp`, `streak`, `answered`, `correct`, `accuracy`, `completed_notes`, `completed_bytes`, `last_active_date`, `last_topic`).
- **Sync Lifecycle:**
  1. Local updates write immediately to `localStorage`.
  2. Logged-in users schedule a debounced `saveRemoteProgress` (2s) with dirty-flag retry if a sync is already in flight.
  3. On login (`syncOnLogin`), remote state is fetched (distinguishing `PGRST116` "no row" from network/paused-DB errors), merged via `mergeProgress`, and persisted to both stores only if remote sync succeeds.

## 4. Supabase Data Model (Canonical)

- `profiles` (`id`, `username`, `full_name`, `email`, `major`, `gender`, `bio`, `avatar_url`, `role`, `updated_at`)
- `questions` (`id`, `question`, `options`, `answer`, `explanation`, `topic`, `difficulty`, `source`, `major`, `sub_type`, `year`, `course`, `chapter`, `created_at`)
- `notes` (`id`, `user_id`, `topic`, `course`, `title`, `summary`, `key_points`, `body`, `images`, `source`, `links`, `date`, `label`, `major`, `github_url`, `video_url`, `video_urls`)
- `bytes` (`id`, `user_id`, `topic`, `sub_topic`, `title`, `content`, `images`, `video_url`, `video_urls`, `related_question_ids`, `source`, `major`, `date`, `github_url`)
- `courses` (`id`, `name`)
- `documents` (`id`, `title`, `topic`, `major`, `file_url`, `storage_path`, `file_size`, `uploaded_by`, `created_at`)
- `user_progress` (`id`, `user_id`, `xp`, `streak`, `answered`, `correct`, `accuracy`, `completed_notes`, `completed_bytes`, `last_active_date`, `last_topic`, `updated_at`)
- **Storage Buckets:** `avatars` (public read, authenticated user write), `documents` (authenticated/public read, admin write).
