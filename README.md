# ExitPrep (CS Exam Prep) — Gamified Exit Exam Preparation Platform

An offline-first, gamified exam preparation platform for Computer Science and Software Engineering students. Built with Next.js 16, React 19, TypeScript, Tailwind CSS, and Supabase, it provides practice questions, timed exit exam simulations, study notes, learning bytes, PDF documents, progress analytics, and an RBAC-protected admin console.

## Features

- **Practice & Mistake Trainer** — Untimed practice by topic, difficulty, or source with instant explanations and missed-question review
- **Exit Exam Simulator** — Timed mock exams with persistent in-progress state, question navigator, auto-submit, and review mode
- **Study Notes** — Searchable, course-organized markdown notes with YouTube lessons and GitHub raw content sync
- **Learning Bytes** — Hierarchical knowledge snippets (`Subject -> Sub-topic -> Byte`) linked to practice questions
- **Documents** — PDF resources stored in Supabase Storage with in-app viewing and download fallback
- **Daily Challenge** — Deterministic 5-question daily challenge to maintain streaks
- **Progress & Gamification** — XP, daily streaks, levels (`Beginner` -> `Grandmaster`), topic mastery, and weak-topic detection
- **Authentication & Guest Mode** — Email/password auth via Supabase plus zero-friction offline guest mode
- **Profile Management** — Editable profile with avatar, bio, major, and gender
- **Admin Console** — Role-protected management for users, questions, notes, bytes, documents, and bulk archive import
- **Dark/Light Mode** — Semantic design tokens with system preference detection and zero-flash hydration

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 16 (App Router) |
| **Language** | TypeScript (strict) |
| **UI** | React 19, Tailwind CSS, Lucide Icons |
| **Database & Auth** | Supabase (PostgreSQL, Auth, Storage) |
| **Content** | Markdown (`react-markdown` + `remark-gfm`), PDF (`react-pdf`) |
| **Offline Persistence** | `localStorage`, `sessionStorage`, and static JSON fallbacks in `public/data/` |

## Documentation & AI Governance

- [AGENTS.md](AGENTS.md) — Engineering conventions, runtime commands, commit rules, and architectural invariants
- [PROJECT.md](PROJECT.md) — Product scope, personas, and route map
- [ARCHITECTURE.md](ARCHITECTURE.md) — Provider hierarchy, offline-first caching, sync lifecycle, and data model
- [SECURITY.md](SECURITY.md) — Trust boundaries, RBAC/RLS policy, sanitization, and upload rules
- [STATE.md](STATE.md) — Current implementation status and verification tracker

## Getting Started

```bash
# Install dependencies (Bun or npm)
bun install

# Configure environment variables
cp .env.example .env.local

# Start development server
bun run dev
```

## Scripts

| Script | Description |
|---|---|
| `bun run dev` | Start development server |
| `bun run build` | Production build |
| `bun run start` | Start production server |
| `bun run typecheck` | Run TypeScript compiler check (`tsc --noEmit`) |
| `bun run lint` | Run ESLint (`eslint .`) |
| `bun run test` | Run automated unit/integration tests |
