# SYSTEM: ASCENSION — Complete Professional Technical Audit Report

**Audit Date:** 2026-12-21  
**Scope:** Full repository static & dynamic audit (audit-only; zero existing files modified)  
**Target Workspace:** `sololeveling`

---

## 1. Executive Summary

**SYSTEM: ASCENSION** is an early-stage Next.js 14 (App Router) + TypeScript + Tailwind CSS v4 + Supabase web application designed as an adaptive fitness and personal development system inspired by *Solo Leveling*.

While the **foundational architecture, documentation, authentication scaffolding, and two pure domain services (`profile` and `readiness`)** are clean and pass TypeScript strict checking (`tsc --noEmit`), ESLint (`--max-warnings=0`), and 11 Vitest unit tests, the project is currently **incomplete and non-functional as an end-to-end product**:

- **No database migrations exist** in version control (`supabase/` directory is absent; SQL schema lives only in `docs/ARCHITECTURE.md`).
- **6 of 10 domain modules are 6-line placeholders**, and `planning` has only type definitions (`types.ts`) with no quest generation service.
- **The exercise catalogue seed data is empty** (`exerciseSeedData = []`), contrary to `docs/BUILD_STATUS.md`.
- **The authenticated dashboard (`/dashboard`) and demo (`/demo`) are static stub pages** with no assessment wizard, daily check-in form, quest execution UI, session logging, reports, or sign-out control.
- **Several P1/P2 bugs and security/reliability gaps** exist in the implemented code (e.g., `upsertCheckIn` missing `onConflict`, UTC-based check-in windowing, in-memory unbounded rate limiter, React 18 runtime paired with `@types/react` v19, and `sex`/`gender` missing from DB schema/types).

---

## 2. Project Architecture

### Intended vs. Actual Architecture

```
Next.js App Router (src/app/)
├── Public Pages: /, /demo, /auth/signin, /auth/signup, /auth/callback, /auth/reset-password
├── Protected Page: /dashboard (enforced by src/middleware.ts + server-side getUser() check)
├── API Routes: /api/auth/{signin, signup, signout, recovery}
│
├── Domain Modules (src/modules/)
│   ├── IMPLEMENTED (Service + Repository + Types):
│   │   ├── profile      (BMI, BMR, TDEE, level/rank, assessment mapping, Supabase CRUD)
│   │   └── readiness    (Readiness score, flags, uncertainty, Supabase CRUD)
│   ├── PARTIAL (Types / Empty Seed Only):
│   │   ├── exercise-catalogue (Zod schemas + empty exerciseSeedData = [])
│   │   └── planning           (Zod schemas only; no service.ts or repository.ts)
│   └── PLACEHOLDERS ONLY:
│       ├── analysis, quest-lifecycle, progression, reports, ai-chat, scheduling
│
└── Infrastructure (src/lib/, src/types/)
    ├── supabase/{client, server}.ts  (Browser, Server, and Service-Role clients)
    ├── auth-security.ts              (In-memory rate limiter + structured error helper)
    ├── redirect.ts                   (Allowlist-based open-redirect guard)
    ├── utils.ts                      (XP/level/rank math, local date formatting)
    └── types/database.ts             (Manually maintained TypeScript interfaces)
```

### Data Flow & Module Boundaries
- Domain services (`src/modules/profile/service.ts`, `src/modules/readiness/service.ts`) are pure TypeScript functions with no direct DB calls, adhering to `.clinerules/ascension.md`.
- Repositories (`repository.ts`) call `createClient()` from `src/lib/supabase/server.ts`.
- Auth routes validate inputs with Zod, enforce IP-based rate limiting via `checkRateLimit()`, and delegate to Supabase Auth.

---

## 3. Technology Stack

| Layer | Technology | Version (from `package.json`) | Purpose / Status |
|---|---|---|---|
| Framework | Next.js (App Router) | `^14.2.35` | Routing, SSR, API routes |
| Language | TypeScript (`strict: true`) | `^5.6.0` | Type safety |
| UI / Styling | React / Tailwind CSS | `^18.3.1` / `^4.3.5` | UI rendering & styling |
| Forms & Validation | `react-hook-form`, `@hookform/resolvers`, `zod` | `^7.92.0` / `^7.0.6` / `^4.6.7` | Form handling & schema validation |
| Backend / Auth / DB | `@supabase/ssr`, `@supabase/supabase-js` | `^0.12.7` / `^2.119.0` | Auth & PostgreSQL client |
| Icons / Motion / Charts | `lucide-react`, `motion`, `recharts` | `^1.73.0` / `^14.14.0` / `^3.10.1` | `lucide-react` used; `motion` & `recharts` unused |
| Testing | `vitest`, `@testing-library/react`, `@playwright/test` | `^2.1.0` / `^16.0.0` / `^1.48.0` | Unit & E2E testing |

---

## 4. Module-by-Module Audit

| Module | Files | Status | Assessment |
|---|---|---|---|
| `profile` | `index.ts`, `types.ts`, `service.ts`, `repository.ts` | **Implemented** | Pure calculations (`calculateBMI`, `calculateBMR`, `calculateTDEE`, `enrichProfile`, `calculateLevelProgress`) are well-structured and tested. Repository lacks runtime Zod parsing and `sex`/`gender` is absent from DB schema. |
| `readiness` | `index.ts`, `types.ts`, `service.ts`, `repository.ts` | **Implemented (with bugs)** | `calculateReadinessScore` handles partial check-ins and uncertainty, but defaults missing scores to `50` (`moderate`). `upsertCheckIn` is missing `onConflict`, and `getRecentCheckIns` uses UTC instead of hunter timezone. |
| `exercise-catalogue` | `index.ts`, `types.ts`, `seed-data.ts` | **Incomplete** | Types and Zod schemas are defined; `exerciseSeedData` is empty (`[]`). No DB repository exists. |
| `planning` | `index.ts`, `types.ts` | **Stub** | Contains schemas only; `DoseOptionSchema` is duplicated 4 times. No `service.ts` or `repository.ts`. |
| `analysis` | `index.ts` | **Placeholder** | Exports `{ name: 'analysis', version: '0.1.0' }` only. |
| `quest-lifecycle` | `index.ts` | **Placeholder** | Exports `{ name: 'quest-lifecycle', version: '0.1.0' }` only. |
| `progression` | `index.ts` | **Placeholder** | Exports `{ name: 'progression', version: '0.1.0' }` only. |
| `reports` | `index.ts` | **Placeholder** | Exports `{ name: 'reports', version: '0.1.0' }` only. |
| `ai-chat` | `index.ts` | **Placeholder** | Exports `{ name: 'ai-chat', version: '0.1.0' }` only. |
| `scheduling` | `index.ts` | **Placeholder** | Exports `{ name: 'scheduling', version: '0.1.0' }` only. |

---

## 5. Critical Issues (P0)

### AUD-001: Missing Database Migrations and Supabase Project Configuration
- **Severity:** P0 - CRITICAL
- **Affected File:** `docs/ARCHITECTURE.md` (lines 116–360); missing `supabase/` directory
- **Description:** The SQL schema (11 tables, constraints, RLS policies) is documented in `docs/ARCHITECTURE.md`, but no `.sql` migration files or `supabase/config.toml` exist in the repository.
- **Root Cause:** Schema was documented without generating migration files.
- **Impact:** Running `supabase db reset` fails; a fresh database has no tables or RLS policies, causing all repository operations to fail.
- **Steps to Reproduce:** Inspect workspace root for `supabase/migrations/`. None exist.
- **Recommended Solution:** Initialize Supabase CLI (`supabase init`), create versioned SQL migrations from `docs/ARCHITECTURE.md` (adding missing columns like `sex` if retained), and verify `supabase db reset`.
- **Dependencies/Risks:** Must align `src/types/database.ts` and module Zod schemas with final SQL column types.

### AUD-002: Six Core Domain Modules and Planning Service Are Unimplemented
- **Severity:** P0 - CRITICAL
- **Affected Files:** `src/modules/analysis/index.ts`, `src/modules/quest-lifecycle/index.ts`, `src/modules/progression/index.ts`, `src/modules/reports/index.ts`, `src/modules/ai-chat/index.ts`, `src/modules/scheduling/index.ts`, `src/modules/planning/index.ts`
- **Description:** Six modules are 6-line placeholders and `planning` has no `service.ts` or `repository.ts`.
- **Root Cause:** Project is at early foundation stage.
- **Impact:** Quest generation, quest state machine, XP ledger, adaptive progression, analysis, reporting, AI narratives, and cron scheduling do not function.
- **Steps to Reproduce:** Open any of the listed `index.ts` files.
- **Recommended Solution:** Implement pure `service.ts` and `repository.ts` per module in priority order: `exercise-catalogue` → `planning` → `quest-lifecycle` → `analysis` → `progression` → `reports` → `ai-chat` → `scheduling`.
- **Dependencies/Risks:** Requires DB schema (AUD-001) and exercise seed data (AUD-003).

### AUD-003: Exercise Catalogue Seed Data Is Empty
- **Severity:** P0 - CRITICAL
- **Affected File:** `src/modules/exercise-catalogue/seed-data.ts` (line 4)
- **Description:** `export const exerciseSeedData: ExerciseCatalogue[] = []` contains zero exercises, contradicting `docs/BUILD_STATUS.md`.
- **Root Cause:** Placeholder stub left in place.
- **Impact:** `getExerciseById` and `getExercisesByCategory` always return `undefined` / `[]`; planning engine cannot select any activities.
- **Steps to Reproduce:** Inspect `src/modules/exercise-catalogue/seed-data.ts` line 4.
- **Recommended Solution:** Author and validate the 25+ exercises across all 12 `ExerciseCategorySchema` categories and seed them into `exercise_catalogue`.
- **Dependencies/Risks:** Must satisfy `ExerciseCatalogueSchema` and clinical/safety review tags.

### AUD-004: Dashboard Is a Static Stub With No Core User Flows
- **Severity:** P0 - CRITICAL
- **Affected File:** `src/app/dashboard/page.tsx` (lines 1–24)
- **Description:** Authenticated users see only three static text cards with no assessment wizard, daily check-in form, quest list, session logger, reports, or sign-out button.
- **Root Cause:** UI components listed as "In Progress" in `docs/BUILD_STATUS.md` have not been built.
- **Impact:** Application is unusable after sign-in.
- **Steps to Reproduce:** Sign in and navigate to `/dashboard`.
- **Recommended Solution:** Build assessment wizard (11 steps), daily check-in form, quest display/execution UI, and sign-out action.
- **Dependencies/Risks:** Depends on `profile`, `readiness`, `planning`, and `quest-lifecycle` backends.

---

## 6. Security Vulnerabilities

### AUD-005: In-Memory Rate Limiter Is Non-Persistent, Unbounded (Memory Leak), and Header-Spoofable
- **Severity:** P1 - HIGH
- **Affected File:** `src/lib/auth-security.ts` (lines 3–19)
- **Description:** `checkRateLimit` stores IP counters in a process-local `Map` (`buckets`) that never prunes expired entries and reads `x-forwarded-for` / `x-real-ip` directly.
- **Root Cause:** Quick in-memory implementation without TTL eviction or shared store.
- **Impact:**
  1. In serverless/multi-instance hosting, rate limits do not share state across instances.
  2. Unique IPs accumulate indefinitely in `buckets`, causing memory growth.
  3. Clients can spoof `x-forwarded-for` unless stripped by a trusted reverse proxy.
- **Steps to Reproduce:** Send requests to `/api/auth/signin` with varying `x-forwarded-for` headers.
- **Recommended Solution:** Replace with a distributed store (e.g., Upstash Redis / Supabase-backed rate limit) or at minimum add bounded LRU/TTL cleanup and trust proxy headers only when configured.
- **Dependencies/Risks:** Low risk to refactor behind `checkRateLimit` interface.

### AUD-006: Missing HTTP Security Headers (CSP, Frame Protections, HSTS, Nosniff)
- **Severity:** P2 - MEDIUM
- **Affected Files:** `next.config.js`, `src/middleware.ts`
- **Description:** Neither `next.config.js` nor `src/middleware.ts` sets `Content-Security-Policy`, `X-Frame-Options` / `frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy`, or `Strict-Transport-Security`.
- **Root Cause:** Default Next.js configuration without security headers.
- **Impact:** Increased exposure to clickjacking and XSS impact if any injection occurs.
- **Steps to Reproduce:** Inspect response headers on `/` or `/auth/signin`.
- **Recommended Solution:** Add `headers()` in `next.config.js` or set headers on `supabaseResponse` in `src/middleware.ts`.
- **Dependencies/Risks:** Test CSP against Next.js inline scripts/styles and Supabase domains.

### AUD-007: Unvalidated Environment Variables & Unprotected Service-Role Helper
- **Severity:** P1 - HIGH
- **Affected Files:** `src/lib/supabase/server.ts` (lines 7–8, 37–50), `src/lib/supabase/client.ts` (lines 4–6), `src/middleware.ts` (lines 9–10), `src/app/api/auth/signup/route.ts` (line 30), `src/app/api/auth/recovery/route.ts` (line 20)
- **Description:** Env vars are accessed with non-null assertions (`!`) or template interpolation (`${process.env.NEXT_PUBLIC_APP_URL}/auth/callback`) without startup validation. `createServiceClient()` in `src/lib/supabase/server.ts` lacks `import 'server-only'`.
- **Root Cause:** Missing centralized env validation schema.
- **Impact:** Missing `NEXT_PUBLIC_APP_URL` produces `"undefined/auth/callback"` in auth emails; missing Supabase keys cause opaque runtime crashes; accidental client import of `server.ts` is not blocked at build time.
- **Steps to Reproduce:** Unset `NEXT_PUBLIC_APP_URL` and trigger `/api/auth/signup`.
- **Recommended Solution:** Add `import 'server-only'` to `src/lib/supabase/server.ts` and validate required env vars with Zod at module/startup boundary.
- **Dependencies/Risks:** Ensure `vitest` / edge middleware compatibility when using `server-only`.

### AUD-008: Weak Password Policy on Signup and Password Reset
- **Severity:** P2 - MEDIUM
- **Affected Files:** `src/app/api/auth/signup/route.ts` (line 8), `src/app/auth/signup/page.tsx` (line 66), `src/app/auth/reset-password/page.tsx` (line 57)
- **Description:** Password validation only enforces `min(8)` characters with no upper bound (potential DoS on hashing if very long) and no complexity/breached-password checks.
- **Root Cause:** Minimal Zod/HTML validation.
- **Impact:** Users can register weak passwords like `12345678` or `aaaaaaaa`.
- **Steps to Reproduce:** Submit `password: "12345678"` to `/api/auth/signup`.
- **Recommended Solution:** Add a reasonable `max(128)` length and enforce password strength rules (and enable Supabase leaked password protection).
- **Dependencies/Risks:** Keep client and server Zod schemas synchronized.

*(Note on `.env.local`: Verified safely without printing values — `AI_PROVIDER_API_KEY` and `CRON_SECRET` are currently placeholder/empty, while Supabase URL/keys and `NEXT_PUBLIC_APP_URL` are set. `.env.local` is properly excluded by `.gitignore`.)*

---

## 7. Functional Issues

### AUD-009: `upsertCheckIn` Missing `onConflict` Target Causes Duplicate Key Errors on Same-Day Updates
- **Severity:** P1 - HIGH
- **Affected File:** `src/modules/readiness/repository.ts` (lines 41–52)
- **Description:** `upsertCheckIn` calls `.upsert({ hunter_id, local_date, ...checkIn })` without `{ onConflict: 'hunter_id,local_date' }`.
- **Root Cause:** Default PostgREST upsert targets the primary key (`id`), which is omitted on new payloads.
- **Impact:** Updating an existing daily check-in for the same `(hunter_id, local_date)` triggers PostgreSQL unique constraint error `23505`.
- **Steps to Reproduce:** Call `upsertCheckIn` twice for the same `hunterId` and `localDate`.
- **Recommended Solution:** Pass `{ onConflict: 'hunter_id,local_date' }` as the second argument to `.upsert(...)`.
- **Dependencies/Risks:** Requires `UNIQUE (hunter_id, local_date)` constraint on `daily_checkins`.

### AUD-010: `getRecentCheckIns` Computes Cutoff Date in Server UTC Instead of Hunter Timezone
- **Severity:** P1 - HIGH
- **Affected File:** `src/modules/readiness/repository.ts` (lines 22–28)
- **Description:** `cutoffDate.toISOString().split('T')[0]` uses UTC date instead of the hunter's IANA timezone (`getLocalDate(timezone)`).
- **Root Cause:** Did not pass `timezone` to `getRecentCheckIns` or use `getLocalDate`.
- **Impact:** Violates PRD/architecture rule ("local dates from hunter's IANA timezone"); off-by-one day errors for non-UTC users.
- **Steps to Reproduce:** Query `getRecentCheckIns(hunterId, 7)` when local date differs from UTC date.
- **Recommended Solution:** Accept `timezone: string` parameter and compute cutoff using `getLocalDate(timezone, cutoffDate)`.
- **Dependencies/Risks:** Update callers once wired.

### AUD-011: Signup Does Not Create `hunter_profiles` Row & No Onboarding Flow Exists
- **Severity:** P1 - HIGH
- **Affected Files:** `src/app/api/auth/signup/route.ts` (lines 22–32), `src/app/dashboard/page.tsx`
- **Description:** `signup` stores `hunter_name` and `age` in Supabase `auth.users` raw metadata only, never inserting into `hunter_profiles` or redirecting to an assessment wizard.
- **Root Cause:** Assessment wizard and DB trigger/onboarding route are not implemented.
- **Impact:** Even after signing up and confirming email, the user has no `hunter_profiles` record.
- **Steps to Reproduce:** Sign up via `/auth/signup` and inspect `hunter_profiles`.
- **Recommended Solution:** Redirect new users without a profile from `/dashboard` to `/assessment` (or `/onboarding`) and create `hunter_profiles` upon assessment submission.
- **Dependencies/Risks:** Requires `hunter_profiles` table and assessment UI.

### AUD-012: `demo/page.tsx` Is a Static Stub Instead of a Functional Local Demo
- **Severity:** P2 - MEDIUM
- **Affected File:** `src/app/demo/page.tsx` (lines 1–31)
- **Description:** Claims "Explore a functional, local-only sample", but only renders 3 static cards with no interactive check-in, quest, or report preview.
- **Root Cause:** Placeholder implementation.
- **Impact:** Users trying Demo Mode cannot interact with the Ascension loop.
- **Steps to Reproduce:** Visit `/demo`.
- **Recommended Solution:** Build an interactive client-side demo using fictional sample data clearly labeled as demo data.
- **Dependencies/Risks:** None.

### AUD-013: Missing Sign-Out UI & Minor Auth UX/Layout Defects
- **Severity:** P3 - LOW
- **Affected Files:** `src/app/auth/signin/page.tsx` (lines 169–184), `src/app/auth/reset-password/page.tsx` (lines 85–87), `src/app/dashboard/page.tsx`
- **Description:**
  1. `/api/auth/signout` exists, but no UI component calls it.
  2. `SignInPage` submit button lacks `inline-flex items-center justify-center`, causing `<Loader2>` and `"Signing in..."` to stack vertically during loading.
  3. `ResetPasswordPage` success state shows text only with no link back to `/auth/signin`.
- **Root Cause:** Incomplete UI polish.
- **Impact:** Minor UX friction; users cannot sign out from UI.
- **Steps to Reproduce:** Trigger loading state on `/auth/signin` or complete password reset on `/auth/reset-password`.
- **Recommended Solution:** Add `inline-flex items-center justify-center` to the SignIn button, add a Sign In link on reset success, and add a Sign Out button to the dashboard header.
- **Dependencies/Risks:** None.

---

## 8. Performance Issues

### AUD-014: Unbounded Rate-Limiter Map Growth in `auth-security.ts`
- **Severity:** P1 - HIGH (see AUD-005)
- **Affected File:** `src/lib/auth-security.ts` (lines 3–19)
- **Description:** `buckets` `Map` grows without bound because expired entries are only overwritten when the exact same `action:ip` key is seen again.
- **Impact:** Long-running Node processes will slowly leak memory under diverse client IPs.

### AUD-015: `middleware.ts` Calls `supabase.auth.getUser()` on All Non-Static Routes
- **Severity:** INFO
- **Affected File:** `src/middleware.ts` (lines 30–35)
- **Description:** `supabase.auth.getUser()` makes a network round-trip to Supabase Auth on every matched route (including `/`, `/demo`, `/api/*`), even though only `/dashboard` is redirected.
- **Recommended Solution:** Acceptable for SSR session refresh per Supabase docs, but consider skipping unnecessary checks on purely static/public routes if latency becomes noticeable.

---

## 9. Database and API Issues

### AUD-016: Schema & Type Mismatch for `sex`/`gender` and `TIME` Format Between `profile/types.ts`, `database.ts`, and `ARCHITECTURE.md`
- **Severity:** P2 - MEDIUM
- **Affected Files:** `src/modules/profile/types.ts` (lines 128–129, 150–151), `src/modules/profile/service.ts` (lines 14–15), `src/types/database.ts` (lines 11–50), `docs/ARCHITECTURE.md` (lines 120–161)
- **Description:**
  1. `HunterProfileSchema` and `calculateBMR()` reference `sex` / `gender`, which do not exist in `src/types/database.ts` or the `hunter_profiles` SQL schema. `calculateBMR()` will always return `null` for DB-loaded profiles.
  2. `typical_sleep_time` / `typical_wake_time` regex `/^([01]\d|2[0-3]):([0-5]\d)$/` rejects PostgreSQL `TIME` strings (`HH:MM:SS`).
  3. `src/modules/profile/repository.ts` uses `data as HunterProfile` without Zod validation.
- **Root Cause:** Types and SQL schema evolved independently.
- **Impact:** Runtime validation failures if `HunterProfileSchema.parse()` is enabled, and BMR/TDEE are permanently `null` from DB data.
- **Recommended Solution:** Align `hunter_profiles` SQL, `database.ts`, and `profile/types.ts` (either add nullable `sex` column or remove BMR dependency on DB column; accept `HH:MM(:SS)?` for `TIME` strings).
- **Dependencies/Risks:** Affects migrations and `calculateBMR` tests.

### AUD-017: `calculateReadinessScore` Defaults Missing Metrics to `50` (`moderate`)
- **Severity:** P2 - MEDIUM
- **Affected File:** `src/modules/readiness/service.ts` (lines 70–97)
- **Description:** When all check-in fields are omitted (`{}`), `weightedScore` defaults to `50` (`overall: 50`), which `getReadinessLevel` classifies as `'moderate'`. Although `missing_fields` and `uncertainty_score: 100` are returned, `overall: 50` can mislead callers into treating a missing check-in as moderate recovery (violating PRD: "Missing check-in ≠ good recovery").
- **Root Cause:** Fallback value `50` used when `availableWeight === 0`.
- **Impact:** Downstream planning could misinterpret missing check-ins unless it explicitly checks `uncertainty_score` / `missing_fields`.
- **Recommended Solution:** Document/enforce explicit handling of `uncertainty_score === 100` in planning, or return a distinct sentinel / `readiness_known: false` flag.
- **Dependencies/Risks:** Update `tests/unit/calculations.test.ts` if return shape changes.

### AUD-018: Missing PWA Service Worker (`sw.js`)
- **Severity:** P1 - HIGH
- **Affected Files:** `public/manifest.json`, `src/app/layout.tsx`, `docs/PRD.md` (line 156)
- **Description:** `manifest.json` is present, but no service worker (`public/sw.js`) or registration exists.
- **Impact:** App is not offline-capable or fully PWA-compliant per PRD.
- **Recommended Solution:** Implement and register a minimal service worker (or `@serwist/next` / custom `sw.js` with network-first for APIs).

### AUD-019: `generateEventKey` Uses UTC Date Instead of Hunter Local Date
- **Severity:** P3 - LOW
- **Affected File:** `src/lib/utils.ts` (lines 86–89)
- **Description:** `date.toISOString().split('T')[0]` uses UTC date rather than `getLocalDate(timezone, date)`.
- **Impact:** Daily XP event deduplication keys may split or collide for users in non-UTC timezones.
- **Recommended Solution:** Accept `localDate: string` (derived via `getLocalDate`) instead of raw `Date`.

---

## 10. Testing Results

### Executed Checks (Safe, Non-Destructive)

| Check | Command | Outcome | Details |
|---|---|---|---|
| TypeScript | `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 errors |
| ESLint | `npm run lint` (`eslint . --max-warnings=0`) | **PASS** | 0 errors, 0 warnings |
| Unit Tests | `npm run test` (`vitest run`) | **PASS** | **11 / 11 passed** (`tests/unit/calculations.test.ts`) |

### Not Executed (Preserving Untouched Project / Avoiding Server Launch)
- **Playwright E2E (`npm run test:e2e`)**: Not executed during this audit to avoid starting a dev server or modifying `test-results/`. Prior `.last-run.json` shows `"status": "passed"` for the 4 smoke tests in `tests/e2e/app.spec.ts`.
- **Production Build (`npm run build`)**: Not executed to keep `.next/` untouched.

### Missing Test Coverage (P3)
- Zero unit tests for `src/lib/utils.ts`, `src/lib/redirect.ts`, `src/lib/auth-security.ts`, `enrichProfile`, `assessmentToProfile`, `getReadinessLevel`, `getReadinessRecommendations`.
- Zero API route tests (`/api/auth/*`).
- Zero repository integration tests or RLS multi-tenant isolation tests.
- Zero component tests (`@testing-library/react` is installed but unused).

---

## 11. Dependency Issues

### AUD-020: React Runtime v18 Paired With `@types/react` v19 & Unused Dependencies
- **Severity:** P2 - MEDIUM
- **Affected File:** `package.json` (lines 16–49)
- **Description:**
  1. `react` / `react-dom` are `^18.3.1`, while `@types/react` and `@types/react-dom` are `^19.3.0`. React 19 types permit APIs/signatures that do not exist in React 18 at runtime.
  2. `@supabase/auth-helpers-react` (`^0.15.0`) is deprecated and unused (0 imports).
  3. `motion` (`^14.14.0`) and `recharts` (`^3.10.1`) are installed in `dependencies` with 0 imports (expected once UI is built, except `@supabase/auth-helpers-react` which should be removed).
  4. `@types/node` (`^26.6.6`) targets Node 26 APIs while the project targets Node 20+ LTS.
- **Recommended Solution:** Pin `@types/react` and `@types/react-dom` to `^18.3.x`, `@types/node` to `^20.x`, and remove `@supabase/auth-helpers-react`.

---

## 12. Code Quality

### AUD-021: Duplicated Zod Schemas Across `exercise-catalogue` and `planning`
- **Severity:** P2 - MEDIUM
- **Affected Files:** `src/modules/planning/types.ts` (lines 23–85), `src/modules/exercise-catalogue/types.ts` (lines 24–33, 66–87)
- **Description:** `DoseOptionSchema` is copy-pasted 4 times inside `PlanQuestPrescriptionSchema` (`warmup`, `main`, `cooldown`, `development`) and again in `SelectedActivitySchema`, duplicating `exercise-catalogue/types.ts`.
- **Recommended Solution:** Import and reuse `DoseOptionSchema` and `SelectedExerciseSchema` from `@/modules/exercise-catalogue/types`.

### AUD-022: Repository Methods Bypass Runtime Zod Validation
- **Severity:** P2 - MEDIUM
- **Affected Files:** `src/modules/profile/repository.ts`, `src/modules/readiness/repository.ts`
- **Description:** Database responses are cast with `as HunterProfile` / `as CheckInWithMeta` without schema validation, and `createClient()` is inconsistent between `server.ts` (`get/set/remove`) and `middleware.ts` (`getAll/setAll`).

---

## 13. Missing Features

Per `docs/PRD.md`, the following features are not yet implemented:
1. **11-step Resumable First-Run Assessment Wizard** (including under-18 notice UI)
2. **Daily Check-in Form & Persistence UI**
3. **Exercise Catalogue Seed Data (25+ exercises) & Filtering**
4. **Deterministic Quest Generation Pipeline (`planning/service.ts`) & "Why this quest?" Panel**
5. **Quest Lifecycle State Machine, Session Logging UI, & Append-Only XP Ledger**
6. **Analysis Engine & Adaptive Difficulty / Progression Policy**
7. **Daily & Weekly Reports (with Recharts + accessible summaries)**
8. **Server-Only AI Provider Adapter & AI Chat UI**
9. **Supabase Cron Scheduling & On-Login Catch-Up**
10. **PWA Service Worker**

---

## 14. Improvement Recommendations & Documentation Accuracy

### AUD-023: Documentation (`BUILD_STATUS.md` and `DECISIONS.md`) Is Out of Sync With Codebase
- **Severity:** P3 - LOW
- **Affected Files:** `docs/BUILD_STATUS.md`, `docs/DECISIONS.md`
- **Description:**
  - `BUILD_STATUS.md` claims `DECISIONS.md` has 15 decisions (it has 2), claims `exercise-catalogue` has 25+ seeded exercises (it has 0), claims `planning` has `service` implemented (it does not), and says "No tests run yet" / Vitest in progress (Vitest is configured and passing).
- **Recommended Solution:** Update `docs/BUILD_STATUS.md` to reflect actual implementation state before continuing feature development.

---

## Summary & Health Score

- **Overall Project Health Score:** **42 / 100**
  *(Clean TypeScript/ESLint/Vitest foundation and solid auth/profile/readiness primitives, heavily penalized by missing DB migrations, 6 placeholder modules, empty exercise seed data, and stubbed dashboard/demo UI.)*
- **Issue Counts:**
  - **P0 (Critical):** 4 (`AUD-001`, `AUD-002`, `AUD-003`, `AUD-004`)
  - **P1 (High):** 6 (`AUD-005`, `AUD-007`, `AUD-009`, `AUD-010`, `AUD-011`, `AUD-018`; `AUD-014` cross-references `AUD-005`)
  - **P2 (Medium):** 8 (`AUD-006`, `AUD-008`, `AUD-012`, `AUD-016`, `AUD-017`, `AUD-020`, `AUD-021`, `AUD-022`)
  - **P3 (Low):** 3 (`AUD-013`, `AUD-019`, `AUD-023`)
  - **INFO:** 1 (`AUD-015`)
- **Tests Executed:**
  - **Passed:** 11 / 11 Vitest unit tests (`tests/unit/calculations.test.ts`), `tsc --noEmit`, `eslint . --max-warnings=0`
  - **Failed:** 0
  - **Not Executed:** Playwright E2E (`tests/e2e/app.spec.ts`), `next build`

### Top 10 Highest-Priority Issues
1. **AUD-001 (P0):** Missing Supabase SQL migrations (`supabase/` directory).
2. **AUD-002 (P0):** 6 domain modules are placeholders; `planning/service.ts` missing.
3. **AUD-003 (P0):** `exerciseSeedData` is empty (`[]`).
4. **AUD-004 (P0):** `/dashboard` is a static stub with no assessment, check-in, or quest UI.
5. **AUD-009 (P1):** `upsertCheckIn` missing `{ onConflict: 'hunter_id,local_date' }`.
6. **AUD-010 (P1):** `getRecentCheckIns` uses UTC date instead of hunter IANA timezone.
7. **AUD-011 (P1):** Signup does not create `hunter_profiles` or route to assessment.
8. **AUD-005 (P1):** In-memory rate limiter is non-persistent, leaks memory, and trusts spoofable headers.
9. **AUD-007 (P1):** Unvalidated env vars and missing `import 'server-only'` on `server.ts`.
10. **AUD-018 (P1):** Missing PWA service worker (`sw.js`).

### Recommended Order for Fixing Issues
1. **Database & Types Foundation:** Initialize `supabase/` migrations (`AUD-001`), align `sex`/`TIME` schema mismatches (`AUD-016`), and fix `package.json` React/Node type versions & remove `@supabase/auth-helpers-react` (`AUD-020`).
2. **Auth & Security Hardening:** Add `server-only` + env validation (`AUD-007`), fix rate limiter (`AUD-005`), strengthen password rules (`AUD-008`), add security headers (`AUD-006`), and fix `upsertCheckIn` / `getRecentCheckIns` (`AUD-009`, `AUD-010`).
3. **Core Domain & Seed Data:** Populate `exerciseSeedData` (`AUD-003`), deduplicate `planning/types.ts` (`AUD-021`), and implement `planning`, `quest-lifecycle`, `analysis`, `progression`, `reports`, `ai-chat`, and `scheduling` (`AUD-002`).
4. **Frontend Flows & PWA:** Build the 11-step assessment wizard (`AUD-011`), functional dashboard (`AUD-004`), interactive `/demo` (`AUD-012`), sign-out & auth UX polish (`AUD-013`), and service worker (`AUD-018`).
5. **Testing & Documentation:** Expand unit/integration/RLS/component tests and sync `docs/BUILD_STATUS.md` (`AUD-023`).
