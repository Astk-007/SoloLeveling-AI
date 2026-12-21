# SYSTEM: ASCENSION - Product Requirements Document

## Vision
Build a complete, adaptive fitness and personal development web application inspired by the immersive System interface in Solo Leveling. The central experience: **Assess the Hunter → establish a baseline → generate suitable quests → record actual performance → explain progress → adapt the next plan.**

## Core Principles
- **Observant & Personal**: The System feels like it's watching and learning from the user
- **Cinematic**: Immersive UI with motion, respecting reduced-motion preferences
- **Truthful**: Never invent progress, equate game statistics with medical measurements, or use punishment to encourage exercise
- **Personalization**: Materially different needs produce materially different plans
- **Safety First**: Constraints applied in order: safety → recovery → capability → time/equipment → goals → preference

## Version 1 Scope
**General-wellness application for adults** (18+). Under-18 users get clear notice that personalized training is not supported.

### Supported Features
- Real accounts with Supabase Auth (email/password, email verification, password recovery)
- Protected routes, session persistence
- Optional demo mode with explicitly labelled fictional data
- Resumable first-run assessment with validation and back navigation
- Daily check-in (sleep, energy, fatigue, soreness, pain, available time, previous session feedback)
- Quest lifecycle (generated → accepted → in-progress → completed/partial/skipped/superseded/expired)
- Exercise catalogue with regressions/progressions, equipment tags, restrictions
- Deterministic analysis (strength, stamina, endurance, adherence, recovery, activity trends, focus consistency)
- Constrained planning with authored rules
- AI communication layer (explain insights, summarize progress, answer questions)
- Adaptive difficulty with versioned policy and explicit decision rules
- Server-authoritative XP/rewards with append-only ledger
- Personal development (focus timer, reading/skill quests, reflection journal, wind-down routine)
- Boss challenges (optional multi-day goals from suitable tasks)
- Daily and weekly reports with evidenced wins, priorities, next actions
- Background scheduling (Supabase Cron) for reports and new-day resets
- PWA shell for installable mobile experience

### Out of Scope (Future Roadmap)
- Native mobile apps
- Wearable integration
- Computer vision
- Social guilds
- Subscriptions/marketplace
- Professional clinical validation claims

## User Journey

### First-Run Assessment (Resumable)
1. Hunter name, adult age, timezone, preferred units
2. Height/weight (optional)
3. Fitness level, previous training experience, current activity
4. Self-reported strength and comfortable exercise variants
5. Equipment, training location, movement preferences, disliked exercises
6. Total daily time, workout time budget, preferred training days, rest-day preferences
7. Sleep/wake schedule and sleep quality
8. Fitness goals, priority, realistic time horizon
9. Dietary preferences and food allergies (when food suggestions enabled)
10. Injuries, pain, physical limitations, movements to avoid, professional restrictions
11. Optional personal development goals (studying, reading, focus, reflection, chosen skill)

### Daily Flow
1. Morning check-in (or pre-workout)
2. Generated quests presented with "Why this quest?" panel
3. Accept/modify/skip quests
4. Execute quest with logging (sets, reps, duration, load, RPE, discomfort, notes)
5. Pause/stop/modify/skip/reschedule with reasons
6. End-of-day report

### Weekly Flow
- Every 7 local dates: compare completed period with prior comparable period
- Biggest supported improvement, weakest area, adherence (training/rest separate), schedule fit, workload adjustments, next 7-day strategy

## Data Model Overview

### Core Entities
- **Hunter Profile**: goals, resources, limitations, baselines, schedule, confidence labels, focus areas
- **Daily Check-in**: sleep, energy, fatigue, soreness, pain, time, previous session feedback
- **Exercise Catalogue**: stable ID, name, category, equipment, restrictions, instructions, dose options, variants, progressions, sources, review status
- **Quest**: title, purpose, source evidence, activity IDs, prescription, estimated time, completion criteria, alternatives, XP budget, status, plan version
- **Session Log**: exercise variant, sets, reps, duration, distance, load, completion vs planned, RPE, discomfort, notes, timestamps
- **XP Ledger**: append-only, unique event keys, transaction-based awards
- **Reports**: daily (planned/completed/partial/missed/skipped/recovery, performance, XP, recovery, win/priority/action), weekly (comparison, improvements, adherence, strategy)

## Acceptance Criteria

### Authentication
- [ ] Sign up with email verification
- [ ] Sign in / sign out
- [ ] Password recovery
- [ ] Protected routes redirect to sign-in
- [ ] Session persistence across refresh

### First-Run Assessment
- [ ] Resumable multi-step form with validation
- [ ] Back navigation preserves data
- [ ] Final editable summary before submit
- [ ] Under-18 shows clear notice, no adult programming applied
- [ ] Creates Hunter Profile with all collected data

### Daily Check-in
- [ ] Short form with all required fields
- [ ] Missing check-in ≠ good recovery
- [ ] Data persists across refresh

### Quest Generation
- [ ] Uses profile, check-in, history snapshot
- [ ] Filters catalogue by restrictions, capability, equipment, recovery
- [ ] Fits warmup/exercise/rest/cooldown in time budget
- [ ] Adds development quests in remaining daily time
- [ ] Final constraint validator runs
- [ ] Versioned plan saved with explanation
- [ ] Stable selection (reload ≠ different workout)
- [ ] "Why this quest?" panel shows actual observations
- [ ] No suitable activity → rest/check-in quest with explanation

### Quest Lifecycle
- [ ] Explicit state transitions
- [ ] Modify/skip unsafe activities without XP/rank loss
- [ ] Server-authoritative XP calculation
- [ ] Append-only ledger with unique event keys
- [ ] No double-awards on retries/regeneration
- [ ] Atomic status/reward/level/achievement updates
- [ ] No AI calls during DB transactions

### Adaptive Difficulty
- [ ] Versioned policy in code with documented thresholds
- [ ] Progression requires ≥3 comparable successful exposures
- [ ] One variable at a time (reps/duration/sets/load/variant)
- [ ] Exercise-specific steps and caps
- [ ] No progression on XP/streak/days/badge/enthusiasm alone
- [ ] No piling missed work onto tomorrow
- [ ] All adaptations recorded with reason, previous/next values, observations, policy version

### Reports
- [ ] Daily: all activity categories, performance, XP, recovery, win/priority/action, uncertainty labels
- [ ] Weekly: 7-local-date comparison, biggest improvement, weakest area, adherence (training/rest separate), schedule fit, workload changes, next strategy
- [ ] Adherence denominator = eligible scheduled training opportunities (excludes planned rest, safety exemptions)
- [ ] First week = baseline report, no fabricated improvements
- [ ] AI writes explanation using server-computed metrics
- [ ] Supportive language for missed quests

### Scheduling
- [ ] Authenticated recurring jobs with DB-backed state
- [ ] Unique job keys, bounded retries, monitoring
- [ ] UTC timestamps, user IANA timezone for local dates
- [ ] Timezone changes prospective only
- [ ] Late jobs process missed period once
- [ ] Corrections = new report revision, same window
- [ ] On-login catch-up as recovery path

### Technical
- [ ] Next.js App Router + TypeScript strict
- [ ] Tailwind CSS + shadcn/ui primitives + Lucide icons
- [ ] Motion for animations (respects reduced-motion)
- [ ] Recharts with accessible text summaries
- [ ] React Hook Form + Zod validation
- [ ] Supabase Auth + PostgreSQL + RLS
- [ ] Server-only AI adapter with validated structured outputs
- [ ] Vitest + Testing Library + Playwright + DB auth tests
- [ ] PWA manifest + service worker
- [ ] .env.example without real secrets
- [ ] Local Supabase CLI/Docker prerequisites documented