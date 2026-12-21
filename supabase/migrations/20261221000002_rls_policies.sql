-- SYSTEM: ASCENSION - Row Level Security Policies
-- Migration: 20261221000002_rls_policies
-- Reversible via: supabase/rollbacks/20261221000002_rls_policies.down.sql

-- Enable RLS on all tables
ALTER TABLE public.hunter_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xp_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analysis_insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.adaptation_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercise_catalogue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheduler_jobs ENABLE ROW LEVEL SECURITY;

-- User-owned mutable tables: strict auth.uid() isolation for both USING and WITH CHECK
DROP POLICY IF EXISTS "hunter_profiles_own_data" ON public.hunter_profiles;
CREATE POLICY "hunter_profiles_own_data"
  ON public.hunter_profiles
  FOR ALL
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "daily_checkins_own_data" ON public.daily_checkins;
CREATE POLICY "daily_checkins_own_data"
  ON public.daily_checkins
  FOR ALL
  TO authenticated
  USING (auth.uid() = hunter_id)
  WITH CHECK (auth.uid() = hunter_id);

DROP POLICY IF EXISTS "quests_own_data" ON public.quests;
CREATE POLICY "quests_own_data"
  ON public.quests
  FOR ALL
  TO authenticated
  USING (auth.uid() = hunter_id)
  WITH CHECK (auth.uid() = hunter_id);

DROP POLICY IF EXISTS "session_logs_own_data" ON public.session_logs;
CREATE POLICY "session_logs_own_data"
  ON public.session_logs
  FOR ALL
  TO authenticated
  USING (auth.uid() = hunter_id)
  WITH CHECK (auth.uid() = hunter_id);

-- Server-authoritative / append-only tables: authenticated users can read only their own rows;
-- writes are performed server-side via service_role (which bypasses RLS).
DROP POLICY IF EXISTS "xp_ledger_own_read" ON public.xp_ledger;
CREATE POLICY "xp_ledger_own_read"
  ON public.xp_ledger
  FOR SELECT
  TO authenticated
  USING (auth.uid() = hunter_id);

DROP POLICY IF EXISTS "analysis_insights_own_read" ON public.analysis_insights;
CREATE POLICY "analysis_insights_own_read"
  ON public.analysis_insights
  FOR SELECT
  TO authenticated
  USING (auth.uid() = hunter_id);

DROP POLICY IF EXISTS "adaptation_decisions_own_read" ON public.adaptation_decisions;
CREATE POLICY "adaptation_decisions_own_read"
  ON public.adaptation_decisions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = hunter_id);

DROP POLICY IF EXISTS "daily_reports_own_read" ON public.daily_reports;
CREATE POLICY "daily_reports_own_read"
  ON public.daily_reports
  FOR SELECT
  TO authenticated
  USING (auth.uid() = hunter_id);

DROP POLICY IF EXISTS "weekly_reports_own_read" ON public.weekly_reports;
CREATE POLICY "weekly_reports_own_read"
  ON public.weekly_reports
  FOR SELECT
  TO authenticated
  USING (auth.uid() = hunter_id);

-- Exercise catalogue: readable by all authenticated users, writable only by service_role
DROP POLICY IF EXISTS "exercise_catalogue_read_authenticated" ON public.exercise_catalogue;
CREATE POLICY "exercise_catalogue_read_authenticated"
  ON public.exercise_catalogue
  FOR SELECT
  TO authenticated
  USING (true);

-- scheduler_jobs has RLS enabled with no client policies (service_role only)
