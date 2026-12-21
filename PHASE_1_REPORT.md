# PHASE 1 REPORT — Database Foundation, Schema Consistency & Dependency Alignment

**Date:** 2026-12-21  
**Scope:** Phase 1 only (`AUD-001`, `AUD-016`, `AUD-020`)  
**Status:** Completed (migrations created and verified statically; not executed against a live Supabase instance as `supabase` CLI is not installed locally and remote DBs were not touched)

---

## 1. Issues Investigated

- **AUD-001:** Missing Supabase SQL migrations (`supabase/migrations/` did not exist; schema existed only as documentation in `docs/ARCHITECTURE.md`).
- **AUD-016:** Database schema and TypeScript type inconsistencies (`sex`/`gender` missing from `hunter_profiles` SQL & `src/types/database.ts`, `TIME` regex mismatch `HH:MM` vs PostgreSQL `HH:MM:SS`, `TIMESTAMPTZ` `+00:00` offset compatibility in Zod, and unchecked `as HunterProfile` casts in `profile/repository.ts`).
- **AUD-020:** Dependency and type version inconsistencies (`@supabase/auth-helpers-react` unused/deprecated; `@types/react` and `@types/react-dom` at `^19.3.0` while `react`/`react-dom` are `^18.3.1`; `@types/node` at `^26.6.6` vs Node 20+ LTS target).

---

## 2. Root Causes Confirmed

1. **Missing Migrations (`AUD-001`):** The schema in `docs/ARCHITECTURE.md` was never materialized into `supabase/migrations/`. Additionally, `scheduler_jobs` in `docs/ARCHITECTURE.md` lacked `ENABLE ROW LEVEL SECURITY`.
2. **Schema & Type Drift (`AUD-016`):**
   - `src/modules/profile/types.ts` and `calculateBMR()` in `src/modules/profile/service.ts` used `sex` / `gender`, which were absent from `src/types/database.ts` and the `hunter_profiles` SQL definition.
   - `typical_sleep_time` and `typical_wake_time` used `/^([01]\d|2[0-3]):([0-5]\d)$/`, which rejects PostgreSQL `TIME` strings (`HH:MM:SS`).
   - `created_at` / `updated_at` used `z.string().datetime()` without `{ offset: true }`, which in Zod v4 rejects PostgREST `+00:00` offsets.
   - `src/modules/profile/repository.ts` bypassed runtime Zod validation using `as HunterProfile`.
3. **Dependency Drift (`AUD-020`):**
   - `@supabase/auth-helpers-react` had 0 imports across `src/` and `tests/` (`@supabase/ssr` is used instead).
   - `@types/react@19.3.0`, `@types/react-dom@19.3.0`, and `@types/node@26.6.6` did not match the React `18.3.1` runtime and Node 20+ LTS target.

---

## 3. Files Modified

- `src/types/database.ts` — Added `sex: 'male' | 'female' | 'unspecified' | null` to `HunterProfile`.
- `src/modules/profile/types.ts` — Added `TimeStringSchema` (`HH:MM` or `HH:MM:SS`), made `sex`/`gender` nullable/optional, and enabled `{ offset: true }` on `created_at`/`updated_at` datetime schemas.
- `src/modules/profile/repository.ts` — Added `toDbProfilePayload()` to normalize `gender` → `sex` without sending an unknown `gender` column to Postgres, and validated returned rows via `HunterProfileSchema.parse(data)`.
- `src/modules/readiness/types.ts` — Enabled `{ offset: true }` on `CheckInWithMetaSchema.created_at`.
- `package.json` — Removed `@supabase/auth-helpers-react`; aligned `@types/react` (`^18.3.12`), `@types/react-dom` (`^18.3.1`), and `@types/node` (`^20.17.0`).
- `package-lock.json` — Updated via `npm install` to match `package.json`.

---

## 4. Files Created

- `supabase/migrations/20261221000001_initial_schema.sql` — Idempotent creation of all 11 tables, primary/foreign keys (`ON DELETE CASCADE` / `SET NULL`), `CHECK` and `UNIQUE` constraints, 11 query-aligned indexes, and `set_updated_at()` triggers.
- `supabase/migrations/20261221000002_rls_policies.sql` — Enables RLS on all 11 tables and configures per-user `auth.uid()` policies, read-only client policies for server-authoritative/append-only tables, authenticated read-only access for `exercise_catalogue`, and service-role-only access for `scheduler_jobs`.
- `supabase/rollbacks/20261221000001_initial_schema.down.sql` — Reversible teardown script (stored outside `supabase/migrations/` so Supabase CLI does not auto-execute it).
- `supabase/rollbacks/20261221000002_rls_policies.down.sql` — Reversible RLS policy/enablement teardown script.
- `PHASE_1_REPORT.md` — This report.

---

## 5. Database Schema Changes

- Added `sex TEXT CHECK (sex IN ('male', 'female', 'unspecified'))` to `public.hunter_profiles` to match `src/modules/profile/types.ts` and `calculateBMR()`.
- Added `ON DELETE CASCADE` on user-owned foreign keys referencing `auth.users(id)` / `hunter_profiles(id)` / `quests(id)` (and `ON DELETE SET NULL` on `adaptation_decisions.quest_id`).
- Added `set_updated_at()` trigger on `hunter_profiles`, `exercise_catalogue`, and `quests`.
- Added 11 indexes covering `(hunter_id, local_date DESC)`, `(hunter_id, started_at DESC)`, `(hunter_id, created_at DESC)`, `(status, scheduled_for)`, and `exercise_catalogue(category)`.
- **Note:** Migrations were inspected statically against all queries in `src/modules/profile/repository.ts` and `src/modules/readiness/repository.ts`. They have **not** been executed against a live PostgreSQL/Supabase instance (`supabase` CLI is not installed in this environment).

---

## 6. Security Considerations

- **Strict Multi-Tenant Isolation:** `hunter_profiles`, `daily_checkins`, `quests`, and `session_logs` enforce both `USING` and `WITH CHECK` on `auth.uid()`.
- **Server-Authoritative / Append-Only Tables:** `xp_ledger`, `analysis_insights`, `adaptation_decisions`, `daily_reports`, and `weekly_reports` restrict `authenticated` users to `FOR SELECT` only; writes require `service_role` (or future `SECURITY DEFINER` RPCs), preventing client-side XP/report tampering.
- **Internal Job Isolation:** `scheduler_jobs` now has `ENABLE ROW LEVEL SECURITY` with zero client policies (`service_role` only).
- **No Secrets Exposed:** No credentials or `.env.local` values were read or printed.

---

## 7. Dependencies Changed

| Package | Before | After | Reason |
|---|---|---|---|
| `@supabase/auth-helpers-react` | `^0.15.0` | *Removed* | Deprecated & unused (0 imports; `@supabase/ssr` is used) |
| `@types/react` | `^19.3.0` | `^18.3.12` | Match `react@^18.3.1` runtime |
| `@types/react-dom` | `^19.3.0` | `^18.3.1` | Match `react-dom@^18.3.1` runtime |
| `@types/node` | `^26.6.6` | `^20.17.0` | Match Node.js 20+ LTS target |

---

## 8. Tests Executed and Results

| Check | Command | Result | Notes |
|---|---|---|---|
| TypeScript | `npm run typecheck` | **PASS** | 0 errors with React 18 / Node 20 types |
| ESLint | `npm run lint` | **PASS** | 0 errors, 0 warnings (`--max-warnings=0`) |
| Unit Tests | `npm run test` | **PASS** | 11 / 11 tests passed (`tests/unit/calculations.test.ts`) |
| Live DB Migration | *Not executed* | **N/A** | `supabase` CLI not installed; remote DB untouched |

---

## 9. Remaining Problems (Deferred to Later Phases)

- `AUD-009` (`upsertCheckIn` missing `onConflict: 'hunter_id,local_date'`) and `AUD-010` (`getRecentCheckIns` UTC cutoff) in `src/modules/readiness/repository.ts` remain for **Phase 2**.
- `AUD-005`, `AUD-006`, `AUD-007`, `AUD-008` (Auth & security hardening) remain for **Phase 2**.
- `AUD-002`, `AUD-003`, `AUD-004`, `AUD-018` (Domain modules, exercise seed data, dashboard UI, PWA service worker) remain for **Phases 3–4**.
- `npm audit` reported 16 pre-existing vulnerabilities in transitive dependencies (not modified in Phase 1).

---

## 10. Recommendations for Phase 2

1. **Auth & Security Hardening:** Add `import 'server-only'` to `src/lib/supabase/server.ts`, validate env vars at startup (`AUD-007`), replace/bound the in-memory rate limiter (`AUD-005`), strengthen password validation (`AUD-008`), and add HTTP security headers (`AUD-006`).
2. **Readiness Repository Fixes:** Add `{ onConflict: 'hunter_id,local_date' }` to `upsertCheckIn` (`AUD-009`) and use hunter IANA timezone in `getRecentCheckIns` (`AUD-010`), plus runtime `CheckInWithMetaSchema` parsing.
3. **Local Supabase Verification:** When Docker + Supabase CLI are available, run `supabase start && supabase db reset` to verify `20261221000001_initial_schema.sql` and `20261221000002_rls_policies.sql` against a live local Postgres instance.
