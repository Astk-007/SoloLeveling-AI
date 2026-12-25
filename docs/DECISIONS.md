# SYSTEM: ASCENSION - Architectural Decisions

## Decision Log

### 1. Next.js App Router with Server Actions
**Date**: 2026-11-14
**Status**: Accepted
**Context**: Need a React framework with server-side rendering, authentication integration, and API routes.
**Decision**: Use Next.js 14 App Router with Server Actions for mutations.
**Rationale**: 
- Built-in Supabase SSR auth support
- Server Actions provide type-safe mutations without separate API routes
- App Router enables React Server Components for data fetching
- Mature ecosystem and TypeScript support
**Consequences**: Learning curve for App Router patterns; Server Actions are relatively new.

### 2. Supabase for Auth + Database
**Date**: 2026-11-14
**Status**: Superseded (by Decision 7, 2026-12-22)
**Context**: Initial build used Supabase (PostgreSQL + Auth + Realtime).
**Decision**: Use Supabase (PostgreSQL + Auth + Realtime + Edge Functions).
**Rationale**:
- Integrated auth with email/password, OAuth, magic links
- Row Level Security for multi-tenant data isolation
- PostgreSQL with JSONB for flexible schemas
- Local development via Supabase CLI/Docker
- Cron for scheduled jobs
- Generous free tier for development
**Consequences**: Vendor lock-in to Supabase; migration would require auth + DB changes. Superseded because the product requirement is a fully offline-capable app with no mandatory cloud services or API keys.

### 3. Local-first data layer: SQLite via better-sqlite3
**Date**: 2026-12-22
**Status**: Accepted
**Context**: Remove Supabase as a mandatory dependency; core features must work offline with no mandatory internet connection or API keys.
**Decision**: SQLite database file (`data/ascension.db`, overridable via `ASCENSION_DB_PATH`) accessed through a connection singleton (`src/lib/db.ts`) with idempotent migrations tracked in a `schema_migrations` table (v1: 11 tables + sessions + users; v2: password_reset_tokens). JSON columns (`serializeJson`/`deserializeJson`) for flexible schema fields.
**Rationale**:
- Zero-config, single file, no database server process
- Works fully offline; trivial to back up or migrate
- Fits Electron desktop packaging (file stored in app user-data directory)
- Synchronous API suits server/Electron main-process usage
**Consequences**: No real-time subscriptions or server-side edge functions; concurrency limited to single-writer SQLite semantics (acceptable for single-user desktop app)

### 4. Local session-based authentication
**Date**: 2026-12-22
**Status**: Accepted
**Context**: Replace Supabase Auth with a self-contained auth system that never exposes credentials or secrets to the browser.
**Decision**: bcryptjs password hashing (12 salt rounds), Node `crypto` session tokens, HTTP-only `ascension_session` cookie, `validateSession` in middleware protecting `/dashboard` routes (`src/lib/auth.ts`, `src/lib/current-user.ts`, `src/middleware.ts`).
**Rationale**:
- No third-party auth provider; no OAuth flows required
- Passwords and session tokens never stored plaintext; tokens hashed in DB
- Session cookie is HTTP-only, never readable by client code
- No API keys or secrets in frontend bundles
**Consequences**: Password recovery implemented via local `password_reset_tokens` table; no OAuth/magic-link providers

### 5. Rule-based quest generation (no generative AI)
**Date**: 2026-12-22
**Status**: Accepted
**Context**: Daily quests must be produced without mandatory AI APIs, with graceful degradation when no AI provider is configured.
**Decision**: Deterministic rule-based generation in `src/modules/planning/service.ts` (`generateDailyQuest`/`saveQuest`) driven by hunter profile, readiness check-in, and exercise catalogue. AI narrative (`ai_narrative` column) optional only.
**Rationale**:
- Guarantees quests are always generated, offline
- Keeps AI optional per security constraints (keys never exposed to browser)
**Consequences**: Quests lack AI-generated narrative flavor unless an optional provider is added later

### 6. Electron for Windows desktop packaging
**Date**: 2026-12-22
**Status**: Accepted
**Context**: Deliver a Windows desktop application; Next.js web variant prepared separately.
**Decision**: Package the Next.js frontend with Electron; database and file storage local to the machine.
**Rationale**:
- Single installer, local data directory outside the app bundle
- Same codebase serves web and desktop variants
**Consequences**: Electron main process is the single writer of the SQLite file; auto-updater and code signing to be addressed in Phase 5

### 7. Supabase removed as a mandatory dependency
**Date**: 2026-12-22
**Status**: Accepted
**Context**: Fulfill the "no mandatory cloud services or API keys" product requirement.
**Decision**: Auth API routes (`/api/auth/*`) migrated from Supabase to local auth; Supabase client code (`src/lib/supabase/*`) is no longer imported by application code. Supabase environment variables remain optional only.
**Rationale**:
- Core functionality (sign up/sign in, profile, check-in, quests, progress) runs entirely on local SQLite
- No mandatory internet connection; no mandatory API keys
**Consequences**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` no longer required; `.env.local` and `.env.example` still contain legacy values pending cleanup
