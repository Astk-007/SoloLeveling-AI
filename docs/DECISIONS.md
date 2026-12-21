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
**Status**: Accepted
**Context**: Need authentication, PostgreSQL database, and real-time capabilities.
**Decision**: Use Supabase (PostgreSQL + Auth + Realtime + Edge Functions).
**Rationale**:
- Integrated auth with email/password, OAuth, magic links
- Row Level Security for multi-tenant data isolation
- PostgreSQL with JSONB for flexible schemas
- Local development via Supabase CLI/Docker
- Cron for scheduled jobs
- Generous free tier for development
**Consequences**: Vendor lock-in to Supabase; migration would require auth + DB changes.