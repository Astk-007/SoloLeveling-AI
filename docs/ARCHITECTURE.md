# SYSTEM: ASCENSION - Architecture Document

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      Next.js App Router                         │
├─────────────────────────────────────────────────────────────────┤
│  Client Components (React)    │  Server Components / Actions    │
│  - Dashboard, Quest UI        │  - Auth, Data Fetching          │
│  - Check-in Forms             │  - Quest Generation             │
│  - Reports/Charts             │  - Analysis Engine              │
│  - AI Chat                    │  - Planning Engine              │
└───────────────────────────────┴─────────────────────────────────┘
                              │
                    ┌─────────▼─────────┐
                    │   Domain Services │  (Pure TypeScript, testable)
                    ├───────────────────┤
                    │ profile           │
                    │ readiness         │
                    │ exercise-catalogue│
                    │ analysis          │
                    │ planning          │
                    │ quest-lifecycle   │
                    │ progression       │
                    │ reports           │
                    │ ai-chat           │
                    │ scheduling        │
                    └────────┬──────────┘
                             │
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
       ┌────────────┐ ┌──────────┐ ┌──────────────┐
       │  Supabase  │ │   AI     │ │   Scheduler  │
       │  (Postgres)│ │ Provider │ │  (Supabase   │
       │  + Auth    │ │ Adapter  │ │   Cron)      │
       └────────────┘ └──────────┘ └──────────────┘
```
## Module Boundaries

Each module in `src/modules/` exports:
- **Types** (`types.ts`) - Domain types, Zod schemas
- **Service** (`service.ts`) - Pure business logic, no side effects
- **Repository** (`repository.ts`) - Database operations
- **API** (`route.ts` or `actions.ts`) - Next.js route handlers/server actions

Modules do not import from each other's internals. Cross-module communication happens through well-defined service interfaces.

## Data Flow

### Quest Generation Pipeline
```
1. Load Snapshot
   ├── Hunter Profile
   ├── Latest Check-in
   └── Recent History (28 days)
        │
2. Determine Eligibility
   ├── Safety restrictions
   ├── Recovery status
   ├── Demonstrated capability
   ├── Available time/equipment
   ├── Goal relevance
   └── Preferences
        │
3. Select Focus Area (goal-relative, evidence-supported)
        │
4. Filter Catalogue
        │
5. Select Activities (balanced set)
        │
6. Fit to Time Budget
   ├── Warmup
   ├── Exercise blocks
   ├── Rests/transitions
   └── Cool-down
        │
7. Add Development Quests (remaining daily time)
        │
8. Final Constraint Validation
        │
9. Save Versioned Plan + Explanation
        │
10. Attach AI Narrative (after factual validation)
```

### Daily Check-in → Analysis → Planning
```
Check-in submitted
       │
       ▼
Store check-in (with timestamp, timezone)
       │
       ▼
Analysis Engine computes insights:
- Strength progression (comparable variants)
- Stamina (aerobic tolerance)
- Endurance (muscular tolerance)
- Adherence (7/28 day windows)
- Recovery (sleep, fatigue, soreness)
- Activity trends
- Focus consistency
- Body measurements (when supplied)
       │
       ▼
Insights stored with:
- Evidence IDs
- Time window
- Calculation version
- Confidence label
       │
       ▼
Planning Engine uses insights + constraints
       │
       ▼
Generated quests saved with plan version
```
## Database Schema (Supabase/PostgreSQL)

### Core Tables

```sql
-- Users (extends Supabase auth.users)
CREATE TABLE hunter_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id),
  hunter_name TEXT NOT NULL,
  age INTEGER NOT NULL CHECK (age >= 18),
  timezone TEXT NOT NULL,
  preferred_units TEXT NOT NULL CHECK (preferred_units IN ('metric', 'imperial')),
  height_cm NUMERIC,
  weight_kg NUMERIC,
  fitness_level TEXT NOT NULL,
  training_experience TEXT NOT NULL,
  current_activity TEXT NOT NULL,
  self_reported_strength JSONB,
  comfortable_variants TEXT[],
  equipment TEXT[],
  training_location TEXT,
  movement_preferences TEXT[],
  disliked_exercises TEXT[],
  total_daily_time_minutes INTEGER,
  workout_time_budget_minutes INTEGER,
  preferred_training_days INTEGER[],
  rest_day_preferences TEXT,
  typical_sleep_time TIME,
  typical_wake_time TIME,
  sleep_quality TEXT,
  fitness_goals JSONB,
  goal_priorities JSONB,
  goal_time_horizon TEXT,
  dietary_preferences TEXT[],
  food_allergies TEXT[],
  injuries JSONB,
  pain_notes TEXT,
  physical_limitations TEXT[],
  movements_to_avoid TEXT[],
  professional_restrictions TEXT[],
  personal_dev_goals JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Daily check-ins
CREATE TABLE daily_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hunter_id UUID NOT NULL REFERENCES hunter_profiles(id),
  local_date DATE NOT NULL,
  sleep_duration_minutes INTEGER,
  sleep_quality INTEGER CHECK (sleep_quality BETWEEN 1 AND 5),
  energy_level INTEGER CHECK (energy_level BETWEEN 1 AND 5),
  fatigue_level INTEGER CHECK (fatigue_level BETWEEN 1 AND 5),
  soreness_level INTEGER CHECK (soreness_level BETWEEN 1 AND 5),
  current_pain TEXT,
  changed_limitations TEXT[],
  available_time_minutes INTEGER,
  previous_session_feedback TEXT CHECK (previous_session_feedback IN ('easy', 'appropriate', 'too_difficult', 'none')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (hunter_id, local_date)
);

-- Exercise catalogue
CREATE TABLE exercise_catalogue (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  required_equipment TEXT[],
  movement_requirements TEXT[],
  impact_level TEXT NOT NULL CHECK (impact_level IN ('low', 'moderate', 'high')),
  restriction_tags TEXT[],
  exclusion_tags TEXT[],
  instructions TEXT NOT NULL,
  form_cues TEXT[],
  breathing_cues TEXT[],
  stop_conditions TEXT[],
  dose_options JSONB NOT NULL,
  rest_interval_seconds INTEGER,
  expected_duration_minutes INTEGER,
  easier_variants TEXT[],
  permitted_progressions TEXT[],
  reference_sources TEXT[],
  review_status TEXT NOT NULL CHECK (review_status IN ('authored', 'reviewed', 'validated')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```
-- Quests (daily plans)
CREATE TABLE quests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hunter_id UUID NOT NULL REFERENCES hunter_profiles(id),
  plan_version INTEGER NOT NULL,
  local_date DATE NOT NULL,
  title TEXT NOT NULL,
  purpose TEXT NOT NULL,
  source_evidence UUID[],
  activity_ids TEXT[],
  prescription JSONB NOT NULL,
  estimated_total_minutes INTEGER,
  completion_criteria JSONB NOT NULL,
  allowed_alternatives JSONB,
  xp_budget INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('generated', 'accepted', 'in_progress', 'completed', 'partially_completed', 'skipped', 'superseded', 'expired')),
  ai_narrative TEXT,
  explanation TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (hunter_id, local_date, plan_version)
);

-- Session logs (actual performance)
CREATE TABLE session_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quest_id UUID NOT NULL REFERENCES quests(id),
  hunter_id UUID NOT NULL REFERENCES hunter_profiles(id),
  activity_id TEXT NOT NULL,
  variant_id TEXT,
  sets_completed INTEGER,
  reps_completed INTEGER[],
  duration_seconds INTEGER,
  distance_meters NUMERIC,
  load_kg NUMERIC,
  planned_sets INTEGER,
  planned_reps INTEGER[],
  planned_duration_seconds INTEGER,
  planned_load_kg NUMERIC,
  rpe INTEGER CHECK (rpe BETWEEN 1 AND 10),
  discomfort_level INTEGER CHECK (discomfort_level BETWEEN 0 AND 10),
  notes TEXT,
  started_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ,
  paused_at TIMESTAMPTZ[],
  resumed_at TIMESTAMPTZ[],
  status TEXT NOT NULL CHECK (status IN ('in_progress', 'completed', 'paused', 'stopped', 'skipped')),
  skip_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- XP Ledger (append-only)
CREATE TABLE xp_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hunter_id UUID NOT NULL REFERENCES hunter_profiles(id),
  event_key TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  xp_amount INTEGER NOT NULL,
  reference_id UUID,
  reference_type TEXT,
  description TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Analysis insights
CREATE TABLE analysis_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hunter_id UUID NOT NULL REFERENCES hunter_profiles(id),
  insight_type TEXT NOT NULL,
  time_window_days INTEGER NOT NULL,
  calculation_version TEXT NOT NULL,
  confidence TEXT NOT NULL CHECK (confidence IN ('low', 'medium', 'high')),
  evidence_ids UUID[],
  value NUMERIC,
  description TEXT,
  metadata JSONB,
  computed_at TIMESTAMPTZ DEFAULT NOW()
);

-- Adaptation decisions
CREATE TABLE adaptation_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hunter_id UUID NOT NULL REFERENCES hunter_profiles(id),
  quest_id UUID REFERENCES quests(id),
  policy_version TEXT NOT NULL,
  decision_type TEXT NOT NULL,
  previous_value JSONB,
  next_value JSONB,
  reason TEXT NOT NULL,
  supporting_observations UUID[],
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Reports
CREATE TABLE daily_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hunter_id UUID NOT NULL REFERENCES hunter_profiles(id),
  local_date DATE NOT NULL,
  revision INTEGER DEFAULT 1,
  planned_activities JSONB,
  completed_activities JSONB,
  partial_activities JSONB,
  missed_activities JSONB,
  skipped_activities JSONB,
  recovery_activities JSONB,
  xp_earned INTEGER,
  recovery_data JSONB,
  evidenced_win TEXT,
  priority TEXT,
  next_action TEXT,
  uncertainty_notes TEXT,
  generated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (hunter_id, local_date, revision)
);

CREATE TABLE weekly_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hunter_id UUID NOT NULL REFERENCES hunter_profiles(id),
  week_start_date DATE NOT NULL,
  week_end_date DATE NOT NULL,
  revision INTEGER DEFAULT 1,
  comparison_data JSONB,
  biggest_improvement TEXT,
  weakest_area TEXT,
  training_adherence NUMERIC,
  rest_adherence NUMERIC,
  schedule_fit NUMERIC,
  performance_changes JSONB,
  workload_adjustments TEXT[],
  next_week_strategy TEXT,
  generated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (hunter_id, week_start_date, revision)
);

-- Scheduler job state
CREATE TABLE scheduler_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_key TEXT NOT NULL UNIQUE,
  job_type TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  payload JSONB,
  result JSONB,
  error TEXT,
  attempts INTEGER DEFAULT 0,
  max_attempts INTEGER DEFAULT 3,
  scheduled_for TIMESTAMPTZ NOT NULL,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
-- Row Level Security
ALTER TABLE hunter_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE xp_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE analysis_insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE adaptation_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE weekly_reports ENABLE ROW LEVEL SECURITY;

-- Policies: users can only access their own data
CREATE POLICY "own_data" ON hunter_profiles FOR ALL USING (auth.uid() = id);
CREATE POLICY "own_data" ON daily_checkins FOR ALL USING (auth.uid() = hunter_id);
CREATE POLICY "own_data" ON quests FOR ALL USING (auth.uid() = hunter_id);
CREATE POLICY "own_data" ON session_logs FOR ALL USING (auth.uid() = hunter_id);
CREATE POLICY "own_data" ON xp_ledger FOR ALL USING (auth.uid() = hunter_id);
CREATE POLICY "own_data" ON analysis_insights FOR ALL USING (auth.uid() = hunter_id);
CREATE POLICY "own_data" ON adaptation_decisions FOR ALL USING (auth.uid() = hunter_id);
CREATE POLICY "own_data" ON daily_reports FOR ALL USING (auth.uid() = hunter_id);
CREATE POLICY "own_data" ON weekly_reports FOR ALL USING (auth.uid() = hunter_id);

-- Exercise catalogue is readable by all authenticated users
ALTER TABLE exercise_catalogue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read_catalogue" ON exercise_catalogue FOR SELECT USING (auth.role() = 'authenticated');
```

## Authorization

- **Database Grants**: Service role for server actions, anon for public catalogue reads
- **Row Level Security**: All user data protected by `auth.uid()` policies
- **Server-Side Authorization**: Every server action validates ownership before mutating

## AI Boundaries

```
┌────────────────────────────────────────────────────────────┐
│                    AI PROVIDER ADAPTER                     │
│  (Server-only, structured outputs via Zod schemas)         │
├────────────────────────────────────────────────────────────┤
│  ALLOWED:                                                  │
│  - Explain computed insights (given evidence + values)     │
│  - Summarize progress (given metrics + evidence refs)      │
│  - Answer contextual questions (given profile + history)   │
│  - Suggest candidate activities FROM eligible catalogue    │
│                                                            │
│  FORBIDDEN:                                                │
│  - Invent exercise prescriptions                           │
│  - Generate numeric progress/measurements                  │
│  - Create completed sessions                               │
│  - Suggest activities outside eligible catalogue           │
│  - Make safety/capability determinations                   │
│  - Calculate XP, levels, ranks                             │
└────────────────────────────────────────────────────────────┘
```

If AI unavailable: deterministic explanations shown, "AI insights temporarily unavailable" banner displayed.

## Scheduling

- **Supabase Cron** jobs invoke authenticated edge functions
- Each job has unique `job_key` (e.g., `daily-report-{hunter_id}-{date}`)
- Bounded retries (max 3) with exponential backoff
- Job state persisted in `scheduler_jobs` table
- Timezone-aware: all timestamps UTC, local dates derived from hunter's IANA timezone

## Testing Strategy

| Layer | Tool | Scope |
|-------|------|-------|
| Unit (domain services) | Vitest | Pure functions, calculations, policies |
| Component | Testing Library | UI behavior, form validation, accessibility |
| Integration | Vitest + Test DB | Repository patterns, RLS policies |
| E2E | Playwright | Critical user flows (auth, assessment, quest lifecycle) |
| Auth/RLS | Vitest | Policy enforcement, multi-tenant isolation |

## Environment Variables

### Server-Only (never exposed to client)
```
SUPABASE_SERVICE_ROLE_KEY
AI_PROVIDER_API_KEY
AI_PROVIDER_BASE_URL
CRON_SECRET
```

### Public (safe for client)
```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
NEXT_PUBLIC_APP_URL
```

## Local Development

### Prerequisites
- Node.js 20+ (LTS)
- Docker (for local Supabase)
- Supabase CLI (`npm i -g supabase`)

### Setup
```bash
# Start local Supabase
supabase start

# Apply migrations
supabase db reset

# Generate types
supabase gen types typescript --local > src/types/database.ts

# Run dev server
npm run dev
```

### Hosted Alternative
- Create Supabase project at supabase.com
- Run migrations via Supabase Dashboard SQL editor or CLI linked to project
- Configure environment variables in Vercel/hosting platform