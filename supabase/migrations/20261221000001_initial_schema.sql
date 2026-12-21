-- SYSTEM: ASCENSION - Initial Database Schema
-- Migration: 20261221000001_initial_schema
-- Reversible via: supabase/rollbacks/20261221000001_initial_schema.down.sql

-- Helper trigger function to keep updated_at current
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. Hunter Profiles (extends auth.users)
CREATE TABLE IF NOT EXISTS public.hunter_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  hunter_name TEXT NOT NULL CHECK (char_length(hunter_name) BETWEEN 1 AND 50),
  age INTEGER NOT NULL CHECK (age >= 18 AND age <= 120),
  sex TEXT CHECK (sex IN ('male', 'female', 'unspecified')),
  timezone TEXT NOT NULL CHECK (char_length(timezone) >= 1),
  preferred_units TEXT NOT NULL CHECK (preferred_units IN ('metric', 'imperial')),
  height_cm NUMERIC CHECK (height_cm IS NULL OR height_cm > 0),
  weight_kg NUMERIC CHECK (weight_kg IS NULL OR weight_kg > 0),
  fitness_level TEXT NOT NULL,
  training_experience TEXT NOT NULL,
  current_activity TEXT NOT NULL,
  self_reported_strength JSONB,
  comfortable_variants TEXT[],
  equipment TEXT[],
  training_location TEXT CHECK (training_location IS NULL OR training_location IN ('home', 'gym', 'outdoor', 'mixed')),
  movement_preferences TEXT[],
  disliked_exercises TEXT[],
  total_daily_time_minutes INTEGER CHECK (total_daily_time_minutes IS NULL OR total_daily_time_minutes > 0),
  workout_time_budget_minutes INTEGER CHECK (workout_time_budget_minutes IS NULL OR workout_time_budget_minutes > 0),
  preferred_training_days INTEGER[],
  rest_day_preferences TEXT CHECK (rest_day_preferences IS NULL OR rest_day_preferences IN ('fixed_days', 'flexible', 'active_recovery', 'complete_rest')),
  typical_sleep_time TIME,
  typical_wake_time TIME,
  sleep_quality TEXT CHECK (sleep_quality IS NULL OR sleep_quality IN ('very_poor', 'poor', 'fair', 'good', 'excellent')),
  fitness_goals JSONB,
  goal_priorities JSONB,
  goal_time_horizon TEXT CHECK (goal_time_horizon IS NULL OR goal_time_horizon IN ('1_month', '3_months', '6_months', '1_year', 'ongoing')),
  dietary_preferences TEXT[],
  food_allergies TEXT[],
  injuries JSONB,
  pain_notes TEXT,
  physical_limitations TEXT[],
  movements_to_avoid TEXT[],
  professional_restrictions TEXT[],
  personal_dev_goals JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_hunter_profiles_updated_at ON public.hunter_profiles;
CREATE TRIGGER trg_hunter_profiles_updated_at
  BEFORE UPDATE ON public.hunter_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 2. Daily Check-ins
CREATE TABLE IF NOT EXISTS public.daily_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hunter_id UUID NOT NULL REFERENCES public.hunter_profiles(id) ON DELETE CASCADE,
  local_date DATE NOT NULL,
  sleep_duration_minutes INTEGER CHECK (sleep_duration_minutes IS NULL OR sleep_duration_minutes >= 0),
  sleep_quality INTEGER CHECK (sleep_quality IS NULL OR sleep_quality BETWEEN 1 AND 5),
  energy_level INTEGER CHECK (energy_level IS NULL OR energy_level BETWEEN 1 AND 5),
  fatigue_level INTEGER CHECK (fatigue_level IS NULL OR fatigue_level BETWEEN 1 AND 5),
  soreness_level INTEGER CHECK (soreness_level IS NULL OR soreness_level BETWEEN 1 AND 5),
  current_pain TEXT,
  changed_limitations TEXT[],
  available_time_minutes INTEGER CHECK (available_time_minutes IS NULL OR available_time_minutes > 0),
  previous_session_feedback TEXT CHECK (previous_session_feedback IS NULL OR previous_session_feedback IN ('easy', 'appropriate', 'too_difficult', 'none')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (hunter_id, local_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_checkins_hunter_date
  ON public.daily_checkins (hunter_id, local_date DESC);

-- 3. Exercise Catalogue
CREATE TABLE IF NOT EXISTS public.exercise_catalogue (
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
  rest_interval_seconds INTEGER CHECK (rest_interval_seconds IS NULL OR rest_interval_seconds > 0),
  expected_duration_minutes INTEGER CHECK (expected_duration_minutes IS NULL OR expected_duration_minutes > 0),
  easier_variants TEXT[],
  permitted_progressions TEXT[],
  reference_sources TEXT[],
  review_status TEXT NOT NULL CHECK (review_status IN ('authored', 'reviewed', 'validated')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exercise_catalogue_category
  ON public.exercise_catalogue (category);

DROP TRIGGER IF EXISTS trg_exercise_catalogue_updated_at ON public.exercise_catalogue;
CREATE TRIGGER trg_exercise_catalogue_updated_at
  BEFORE UPDATE ON public.exercise_catalogue
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. Quests (daily plans)
CREATE TABLE IF NOT EXISTS public.quests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hunter_id UUID NOT NULL REFERENCES public.hunter_profiles(id) ON DELETE CASCADE,
  plan_version INTEGER NOT NULL CHECK (plan_version > 0),
  local_date DATE NOT NULL,
  title TEXT NOT NULL,
  purpose TEXT NOT NULL,
  source_evidence UUID[],
  activity_ids TEXT[],
  prescription JSONB NOT NULL,
  estimated_total_minutes INTEGER CHECK (estimated_total_minutes IS NULL OR estimated_total_minutes > 0),
  completion_criteria JSONB NOT NULL,
  allowed_alternatives JSONB,
  xp_budget INTEGER NOT NULL CHECK (xp_budget >= 0),
  status TEXT NOT NULL CHECK (status IN ('generated', 'accepted', 'in_progress', 'completed', 'partially_completed', 'skipped', 'superseded', 'expired')),
  ai_narrative TEXT,
  explanation TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (hunter_id, local_date, plan_version)
);

CREATE INDEX IF NOT EXISTS idx_quests_hunter_date
  ON public.quests (hunter_id, local_date DESC);

DROP TRIGGER IF EXISTS trg_quests_updated_at ON public.quests;
CREATE TRIGGER trg_quests_updated_at
  BEFORE UPDATE ON public.quests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 5. Session Logs (actual performance)
CREATE TABLE IF NOT EXISTS public.session_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quest_id UUID NOT NULL REFERENCES public.quests(id) ON DELETE CASCADE,
  hunter_id UUID NOT NULL REFERENCES public.hunter_profiles(id) ON DELETE CASCADE,
  activity_id TEXT NOT NULL,
  variant_id TEXT,
  sets_completed INTEGER CHECK (sets_completed IS NULL OR sets_completed >= 0),
  reps_completed INTEGER[],
  duration_seconds INTEGER CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  distance_meters NUMERIC CHECK (distance_meters IS NULL OR distance_meters >= 0),
  load_kg NUMERIC CHECK (load_kg IS NULL OR load_kg >= 0),
  planned_sets INTEGER CHECK (planned_sets IS NULL OR planned_sets >= 0),
  planned_reps INTEGER[],
  planned_duration_seconds INTEGER CHECK (planned_duration_seconds IS NULL OR planned_duration_seconds >= 0),
  planned_load_kg NUMERIC CHECK (planned_load_kg IS NULL OR planned_load_kg >= 0),
  rpe INTEGER CHECK (rpe IS NULL OR rpe BETWEEN 1 AND 10),
  discomfort_level INTEGER CHECK (discomfort_level IS NULL OR discomfort_level BETWEEN 0 AND 10),
  notes TEXT,
  started_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ,
  paused_at TIMESTAMPTZ[],
  resumed_at TIMESTAMPTZ[],
  status TEXT NOT NULL CHECK (status IN ('in_progress', 'completed', 'paused', 'stopped', 'skipped')),
  skip_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_session_logs_quest_id
  ON public.session_logs (quest_id);

CREATE INDEX IF NOT EXISTS idx_session_logs_hunter_started
  ON public.session_logs (hunter_id, started_at DESC);

-- 6. XP Ledger (append-only)
CREATE TABLE IF NOT EXISTS public.xp_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hunter_id UUID NOT NULL REFERENCES public.hunter_profiles(id) ON DELETE CASCADE,
  event_key TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  xp_amount INTEGER NOT NULL,
  reference_id UUID,
  reference_type TEXT,
  description TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_xp_ledger_hunter_created
  ON public.xp_ledger (hunter_id, created_at DESC);

-- 7. Analysis Insights
CREATE TABLE IF NOT EXISTS public.analysis_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hunter_id UUID NOT NULL REFERENCES public.hunter_profiles(id) ON DELETE CASCADE,
  insight_type TEXT NOT NULL,
  time_window_days INTEGER NOT NULL CHECK (time_window_days > 0),
  calculation_version TEXT NOT NULL,
  confidence TEXT NOT NULL CHECK (confidence IN ('low', 'medium', 'high')),
  evidence_ids UUID[],
  value NUMERIC,
  description TEXT,
  metadata JSONB,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analysis_insights_hunter_type
  ON public.analysis_insights (hunter_id, insight_type, computed_at DESC);

-- 8. Adaptation Decisions
CREATE TABLE IF NOT EXISTS public.adaptation_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hunter_id UUID NOT NULL REFERENCES public.hunter_profiles(id) ON DELETE CASCADE,
  quest_id UUID REFERENCES public.quests(id) ON DELETE SET NULL,
  policy_version TEXT NOT NULL,
  decision_type TEXT NOT NULL,
  previous_value JSONB,
  next_value JSONB,
  reason TEXT NOT NULL,
  supporting_observations UUID[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_adaptation_decisions_hunter_created
  ON public.adaptation_decisions (hunter_id, created_at DESC);

-- 9. Daily Reports
CREATE TABLE IF NOT EXISTS public.daily_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hunter_id UUID NOT NULL REFERENCES public.hunter_profiles(id) ON DELETE CASCADE,
  local_date DATE NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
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
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (hunter_id, local_date, revision)
);

CREATE INDEX IF NOT EXISTS idx_daily_reports_hunter_date
  ON public.daily_reports (hunter_id, local_date DESC);

-- 10. Weekly Reports
CREATE TABLE IF NOT EXISTS public.weekly_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hunter_id UUID NOT NULL REFERENCES public.hunter_profiles(id) ON DELETE CASCADE,
  week_start_date DATE NOT NULL,
  week_end_date DATE NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
  comparison_data JSONB,
  biggest_improvement TEXT,
  weakest_area TEXT,
  training_adherence NUMERIC,
  rest_adherence NUMERIC,
  schedule_fit NUMERIC,
  performance_changes JSONB,
  workload_adjustments TEXT[],
  next_week_strategy TEXT,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (hunter_id, week_start_date, revision)
);

CREATE INDEX IF NOT EXISTS idx_weekly_reports_hunter_week
  ON public.weekly_reports (hunter_id, week_start_date DESC);

-- 11. Scheduler Job State (internal/service-role only)
CREATE TABLE IF NOT EXISTS public.scheduler_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_key TEXT NOT NULL UNIQUE,
  job_type TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  payload JSONB,
  result JSONB,
  error TEXT,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts > 0),
  scheduled_for TIMESTAMPTZ NOT NULL,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scheduler_jobs_status_scheduled
  ON public.scheduler_jobs (status, scheduled_for);
