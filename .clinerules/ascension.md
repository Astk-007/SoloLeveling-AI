# SYSTEM: ASCENSION - Cline Rules

## Project Constraints

### Core Philosophy
- **Truthful**: Never invent progress, equate game stats with medical measurements, or use punishment to encourage exercise
- **Personalization**: Materially different needs → materially different plans
- **Safety First**: Constraints applied in order: safety → recovery → capability → time/equipment → goals → preference
- **Deterministic Planning**: AI only writes narratives; rules engine generates quests

### Architecture Rules
- Domain services in `src/modules/*/service.ts` are **pure TypeScript** (no side effects, no DB calls)
- Database operations only in `repository.ts` files
- Server Actions / Route Handlers call domain services
- Zod schemas are single source of truth for validation + types
- All timestamps UTC; local dates from hunter's IANA timezone

### AI Boundaries (STRICT)
- AI adapter is **server-only** (keys never in client bundle)
- AI receives **only** computed metrics + evidence references
- AI **never**: invents exercises, calculates XP, determines safety, creates sessions
- AI **may**: explain insights, summarize progress, answer questions, suggest from eligible catalogue
- If AI unavailable: show deterministic explanations + "AI temporarily unavailable" banner

### Data Integrity
- XP ledger: append-only, unique event keys, transaction-based awards
- No double-awards on retries/regeneration
- Adaptation decisions recorded with reason, previous/next values, policy version
- Corrections = new report revision (same window), not silent history changes

### Testing Requirements
- Unit test all pure domain functions (Vitest)
- Test RLS policies with multi-tenant scenarios
- E2E test critical flows: auth, assessment, quest lifecycle, reports
- Report tests as passed only after running them

### Documentation Maintenance
After every significant change, update:
- `docs/BUILD_STATUS.md` - completed work, check results, blockers, next actions
- `docs/DECISIONS.md` - new architectural decisions (append-only)

## Key Files Reference
- `docs/PRD.md` - Product requirements and scope
- `docs/ARCHITECTURE.md` - Modules, data flows, auth, scheduling, AI boundaries
- `docs/DECISIONS.md` - Important choices and reasons
- `docs/BUILD_STATUS.md` - Current build state

## Commands
```bash
# Development
npm run dev

# Testing
npm run test        # Vitest unit tests
npm run test:e2e    # Playwright E2E tests

# Database (local Supabase)
supabase start
supabase db reset
supabase gen types typescript --local > src/types/database.ts

# Type checking
npm run typecheck
```

## Environment
- Node.js 20+ LTS
- npm (single package manager)
- Docker for local Supabase
- Windows PowerShell compatible commands