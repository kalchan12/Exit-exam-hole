# PROJECT.md — ExitPrep (CS Exam Prep Platform)

## 1. Vision & Purpose

**ExitPrep** is an offline-first, gamified exam preparation platform built for Computer Science and Software Engineering students preparing for university Exit Exams. It combines timed mock exam simulations, untimed topic practice, structured study notes, bite-sized learning modules, and PDF resources in one cohesive portal.

## 2. Target Users

1. **Guest Students:** Immediate access to practice questions, timed mock exams, study notes, learning bytes, and local browser progress tracking with zero sign-up friction.
2. **Registered Students:** Cloud-synced progress across devices, editable profile (major, bio, avatar), XP/level progression, daily streaks, and weak-topic analytics.
3. **Content Moderators & Admins:** Authenticated management of users/roles, questions (single, GitHub import, and bulk exam archive import), notes, learning bytes, and PDF documents.

## 3. Core Features

| Area | Route | Description |
|---|---|---|
| Landing | `/home` | Public overview and entry point into guest or authenticated study |
| Authentication | `/auth/login`, `/auth/register` | Email/password sign-in, registration, and guest mode entry |
| Dashboard | `/dashboard` | Daily Challenge, personalized weak-topic focus, recent activity, quick actions |
| Practice Trainer | `/questions` | Untimed practice with topic/difficulty/source filters, instant explanations, and missed-question review |
| Exam Simulator | `/exam` | Timed exit exam mock sessions, persistent in-progress state, question grid navigator, review mode |
| Study Notes | `/notes`, `/notes/view` | Course-grouped markdown notes, GitHub raw content sync, YouTube video lessons |
| Learning Bytes | `/bytes`, `/bytes/view` | Hierarchical micro-lessons (`Subject → Sub-topic → Byte`) linked to related practice questions |
| Documents | `/documents` | Searchable, filterable PDF resources with in-app PDF viewing and download fallback |
| Analytics | `/progress` | XP, level progression, daily streak, topic-by-topic mastery breakdown, and reset controls |
| Profile | `/profile` | Account metadata, major selection, avatar upload, and password/profile updates |
| Admin Console | `/admin/*` | RBAC-protected management for Users, Questions, Notes, Bytes, Documents, and Bulk Import |

## 4. Branding & Design Direction

- **Product Name:** `ExitPrep` (used consistently across metadata, sidebar, auth screens, and landing page).
- **Theme:** Light and Dark modes backed by Material-inspired semantic surface/primary/secondary/tertiary tokens in `src/app/globals.css` and `tailwind.config.ts`.
- **Offline-First Guarantee:** Study materials and local progress must remain usable even when the cloud backend (Supabase) is paused or offline, clearly communicating sync status to the user.
