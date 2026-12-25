# PHASE 1 AUDIT REPORT — SYSTEM: ASCENSION (Solo Leveling)

**Date:** 2026-12-22
**Scope:** Full repository audit prior to cloud-to-local transformation
**Status:** Complete — ready for Phase 2 (Architecture Transformation)

---

## 1. Existing Architecture Report

### Stack
| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| Framework | Next.js (App Router) | ^14.2.35 | Routing, SSR, API routes |
| Language | TypeScript (strict) | ^5.6.0 | Type safety |
| UI / Styling | React / Tailwind CSS | ^18.3.1 / ^4.3.5 | UI rendering & styling |
| Forms & Validation | react-hook-form, zod | ^7.92.0 / ^4.6.7 | Form handling & validation |
| Auth / DB | @supabase/ssr, @supabase/supabase-js | ^0.12.7 / ^2.119.0 | **MANDATORY CLOUD DEPENDENCY** |
| Icons / Motion / Charts | lucide-react, motion, recharts | ^1.73.0 / ^14.14.0 / ^3.10.1 | UI (motion/recharts unused) |
| Testing | vitest, @testing-library/react, @playwright/test | ^2.1.0 / ^16.0.0 / ^1.48.0 | Unit & E2E |

### Directory Layout
```
src/app/                    Next.js App Router pages & API routes
  api/auth/{signin,signup,signout,recovery}  Supabase Auth route handlers
  dashboard/                Static stub page (no real data)
  demo/                     Static stub page
  auth/{signin,signup,callback,reset-password}  Auth pages
  layout.tsx, page.tsx, providers.tsx, globals.css
src/lib/
  supabase/{client,server}.ts  Supabase browser/server clients (SSRT auth pattern)
  auth-security.ts             In-memory rate limiter (unbounded, spoofable)
  redirect.ts                  Open-redirect allowlist guard
  utils.ts                     XP/level/rank math, local date helpers
src/modules/                 Domain modules (service = pure, repository = DB)
  profile/                     Implemented: BMI, BMR, TDEE, level/rank, assessment, Supabase CRUD
  readiness/                   Implemented (bugs): readiness score, Supabase CRUD
  exercise-catalogue/          Types only; seed data is EMPTY []
  planning/                    Types only (Zod schemas); no service/repository
  analysis/                    PLACEHOLDER
  quest-lifecycle/             PLACEHOLDER
  progression/                 PLACEHOLDER
  reports/                     PLACEHOLDER
  ai-chat/                     PLACEHOLDER
  scheduling/                  PLACEHOLDER
src/types/database.ts        Manually maintained TS interfaces for 11 Supabase tables
supabase/migrations/         2 SQL migrations (created in prior Phase 1, not executed live)
supabase/rollbacks/          2 rollback scripts
tests/
  unit/calculations.test.ts  11 passing Vitest unit tests
  e2e/app.spec.ts            4 passing Playwright smoke tests
public/                      PWA manifest, icons, favicon
docs/                        PRD.md, ARCHITECTURE.md, DECISIONS.md, BUILD_STATUS.md
```

---

## 2. Existing Feature Inventory

### Implemented & Functional
- **Auth pages:** signin, signup, reset-password, callback (all Supabase-dependent — **non-functional** because configured Supabase URL doesn't resolve in DNS)
- **Protected route:** `/dashboard` (middleware + server-side getUser check)
- **Profile service:** `calculateBMI`, `calculateBMR`, `calculateTDEE`, `calculateLevelProgress`, `enrichProfile`, `assessmentToProfile`, `validateAssessmentStep1`
- **Readiness service:** `calculateReadinessScore`, `getReadinessLevel`, `getReadinessRecommendations`
- **XP/Level/Rank utils:** `calculateXPForLevel`, `calculateTotalXPForLevel`, `getLevelFromXP`, `getRankFromLevel`, `HUNTER_RANKS` (E, D, C, B, A, S)
- **11 Vitest unit tests** covering profile calculations and readiness calculations

### Implemented but Non-Functional (Supabase-dependent)
- Profile repository: `getProfile`, `createProfile`, `updateProfile`, `deleteProfile`, `profileExists`
- Readiness repository: `getCheckIn`, `getRecentCheckIns`, `upsertCheckIn`, `deleteCheckIn`
- All `/api/auth/*` route handlers
- Middleware session refresh

### Placeholders / Stubbed (Not Implemented)
- `analysis`, `quest-lifecycle`, `progression`, `reports`, `ai-chat`, `scheduling` — each exports only `{ name, version: '0.1.0' }`
- `exercise-catalogue` seed data is `[]` (0 exercises, PRD calls for 25+)
- `planning` has types only, no service or repository
- `/dashboard` — 3 static text cards, no quests, check-ins, or sign-out
- `/demo` — 3 static cards, no interactivity
- No assessment wizard (11-step resumable form)
- No check-in form, no quest execution UI, no session logging, no reports
- No sign-out UI button
- No PWA service worker (`sw.js` missing)

### Tests
- 11/11 Vitest unit tests pass
- 4/4 Playwright E2E smoke tests pass
- `tsc --noEmit`: 0 errors
- `eslint --max-warnings=0`: 0 errors, 0 warnings

---

## 3. External Dependency Inventory

### Mandatory Cloud Dependencies (MUST BE REMOVED)
| Dependency | Usage | Replacement |
|------------|-------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase client/server/middleware | **None** (local SQLite) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase client auth | **None** (local auth) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase server client | **None** (local auth) |
| `@supabase/ssr` | SSR auth pattern | Local session middleware |
| `@supabase/supabase-js` | Service client, auth calls | `bcryptjs` + SQLite |
| Hosted Supabase PostgreSQL | 11-table database | SQLite (local file) |
| Supabase Auth (`auth.users`) | User accounts | Local `users` table + password hashing |
| Supabase RLS | Multi-tenant isolation | Application-level ownership checks |

### Optional / Future Dependencies (KEYS MUST REMAIN OPTIONAL)
| Dependency | Usage | Status |
|------------|-------|--------|
| `AI_PROVIDER_API_KEY` | AI narratives (OpenAI) | Optional — not configured |
| `AI_PROVIDER_BASE_URL` | AI endpoint | Optional |
| `CRON_SECRET` | Scheduled jobs | Optional |
| `NEXT_PUBLIC_APP_URL` | Email redirect URLs | Optional (not needed for local auth) |

### Unused Dependencies (Should Remove)
- `motion` — 0 imports
- `recharts` — 0 imports (planned for reports)
- `@supabase/auth-helpers-react` — already removed in prior Phase 1

---

## 4. Database Migration Plan (Supabase → SQLite)

### Schema Mapping (11 tables → SQLite)

| Supabase Table | SQLite Table | Notes |
|---------------|-------------|-------|
| `auth.users` | `users` | Add `password_hash`, `email`, `hunter_name`, `role` |
| `hunter_profiles` | `hunter_profiles` | `id` references `users.id`; keep all existing columns |
| `daily_checkins` | `daily_checkins` | Same schema, `id` as TEXT/UUID |
| `exercise_catalogue` | `exercise_catalogue` | Seed with 25+ exercises |
| `quests` | `quests` | Same schema |
| `session_logs` | `session_logs` | Same schema |
| `xp_ledger` | `xp_ledger` | Append-only, unique `event_key` |
| `analysis_insights` | `analysis_insights` | Same schema |
| `adaptation_decisions` | `adaptation_decisions` | Same schema |
| `daily_reports` | `daily_reports` | Same schema |
| `weekly_reports` | `weekly_reports` | Same schema |
| `scheduler_jobs` | `scheduler_jobs` | Local job queue (replaces Supabase Cron) |

### Auth Migration
- Replace Supabase Auth with local authentication:
  - `users` table: `id`, `email` (unique), `password_hash`, `hunter_name`, `role`, `email_verified`, `created_at`, `updated_at`
  - `sessions` table: `id`, `user_id`, `token_hash` (unique), `expires_at`, `created_at`
  - Password hashing: `bcryptjs` (12 salt rounds)
  - Session management: HTTP-only, secure cookies + token rotation
  - No email verification required for local operation (optional later)

### Data Migration
- Existing Supabase data cannot be migrated automatically (hosted project doesn't exist / DNS broken)
- Fresh local database on first run
- Seed `exercise_catalogue` with 25+ exercises
- New user registration creates both `users` row and `hunter_profiles` row

---

## 5. Proposed Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      Next.js App Router (shared)                │
│  Client Components  │  Server Components / API Routes           │
│  - Dashboard        │  - Auth (login/register/logout)           │
│  - Quest UI         │  - Data fetching (SQLite)                 │
│  - Check-in Forms   │  - Quest generation                       │
│  - Reports/Charts   │  - Analysis engine                        │
└─────────────────────────────────────────────────────────────────┘
                                     │
┌────────────────────────────────────▼────────────────────────────┐
│                      Domain Service Layer                        │
│  profile  │ readiness │ exercise-catalogue │ planning            │
│  analysis │ quest-lifecycle │ progression   │ reports             │
│  ai-chat  │ scheduling                                       │
│  (Pure TypeScript, testable, no side effects)                   │
└─────────────────────────────────────────────────────────────────┘
                                     │
┌────────────────────────────────────▼────────────────────────────┐
│                    Data Access Layer (SQLite)                    │
│  repository.ts per module → better-sqlite3 → local .db file     │
│  auth.repository.ts → users + sessions tables                   │
│  Ownership checks in application code (replaces RLS)            │
└─────────────────────────────────────────────────────────────────┘
                                     │
                    ┌────────────────┴────────────────┐
                    ▼                                 ▼
              Local File Storage              Local Jobs Queue
              (uploads directory)             (scheduler_jobs table)
```

### Deployment Variants (shared codebase)

| Variant | Packaging | Database | Auth | Entry Point |
|---------|-----------|----------|------|-------------|
| Website | Next.js build (Node server) | SQLite file on server | Local sessions | `npm run start` |
| Windows Desktop | Electron | SQLite file in `%APPDATA%` | Local sessions | Electron main → Next.js |

### Key Libraries to Add
| Library | Purpose |
|---------|---------|
| `better-sqlite3` | Synchronous SQLite for Node (server/Electron main) |
| `bcryptjs` | Password hashing |
| `crypto` (built-in) | Session token generation |
| `electron` | Desktop packaging (main + preload + renderer) |
| `electron-builder` | Windows installer (.exe) + icon + splash screen |

### Libraries to Remove
- `@supabase/ssr`, `@supabase/supabase-js`
- `motion` (unused)
- `recharts` (unused — re-add when reports built)

---

## 6. Potential Risks

| Risk | Severity | Mitigation |
|------|----------|------------|
| `better-sqlite3` requires native compilation; Electron needs `electron-rebuild` | Medium | Test build on Windows; document prerequisites |
| Data loss during Supabase→SQLite migration | High | Hosted Supabase data is unreachable (DNS broken); fresh local DB is the only viable path. Warn users. |
| Session security without Supabase's built-in protections | Medium | HTTP-only cookies, bcrypt 12 rounds, token expiration, CSRF considerations |
| Replacing 6 placeholder modules is a large scope of work | High | Implement incrementally, module by module, with tests |
| Electron + Next.js build complexity | Medium | Keep desktop packaging separate from website build; use `next build` then Electron loads the built output |
| Losing real-time Supabase features | Low | Not required for core offline functionality |

---

## 7. Exact Implementation Sequence

### PHASE 2: Architecture Transformation
1. Install `better-sqlite3`, `bcryptjs`; remove `@supabase/ssr`, `@supabase/supabase-js`
2. Create `src/lib/db.ts` — SQLite connection singleton + schema initialization
3. Create `src/lib/auth.ts` — local auth (hash, compare, session create/validate)
4. Create `src/middleware.ts` replacement — session-based route protection
5. Replace `/api/auth/*` routes — local signup/login/logout/recovery
6. Migrate `profile/repository.ts` and `readiness/repository.ts` to SQLite
7. Seed `exercise_catalogue` with 25+ exercises
8. Create DB initialization script (runs on first app start)

### PHASE 3: Feature Completion
9. Implement `planning/service.ts` + `planning/repository.ts` — quest generation
10. Implement `quest-lifecycle/service.ts` + repository — state machine, session logs, XP ledger
11. Implement `progression/service.ts` — level/rank/achievement/stride
12. Implement `analysis/service.ts` — productivity/habit analysis
13. Implement `reports/service.ts` — daily/weekly reports, export
14. Implement `scheduling/service.ts` — local job queue
15. Implement `ai-chat/service.ts` — offline command-based assistant
16. Build dashboard UI (real data, quests, readiness, progress)
17. Build assessment wizard (11-step resumable)
18. Build check-in form, quest UI, session logger
19. Fix bugs: `upsertCheckIn` onConflict, `getRecentCheckIns` timezone, rate limiter, security headers

### PHASE 4: Offline Validation
20. Run all 14 tests from requirements (startup, register, login, logout, persistence, quests, XP, level, achievements, profile, dashboard, offline, restart)
21. Fix all discovered errors

### PHASE 5: Windows Desktop Application
22. Evaluate Electron vs Tauri → select one
23. Configure Electron main process, preload, IPC
24. Add icon, splash screen, window config
25. Package as Windows installer (.exe)
26. Test installation, execution, data persistence after restart

### PHASE 6: Website Version
27. Separate production build config
28. Production SQLite path, environment config
29. Deployment readiness testing

### PHASE 7: Final Audit
30. Security audit, performance audit, functional testing, documentation, release checklist

---

## Next Steps

I'm ready to begin Phase 2. Before I do, I need your input on one decision:

**Electron vs Tauri for the Windows desktop application:**

- **Electron:** Bundles Chromium + Node.js. Larger installer (~100-150MB), higher memory usage, but maximum compatibility with existing Next.js/web code and the richest ecosystem for native Windows features (icon, splash screen, system tray, auto-updater).
- **Tauri:** Bundles the system WebView (Edge WebView2 on Windows). Much smaller installer (~10-20MB), lower memory, Rust-based backend. Requires learning Rust for any native-side code beyond IPC.

Given that your codebase is Next.js/TypeScript and you want to minimize unnecessary complexity, **I recommend Electron** — you can reuse the entire Next.js build output as the renderer, and `better-sqlite3` works in the Electron main process without needing Rust.

Would you like me to proceed with **Electron** for the Windows desktop app, or would you prefer **Tauri**?

Once confirmed, I'll start Phase 2 implementation immediately.
