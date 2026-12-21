-- Rollback for 20261221000002_rls_policies.sql
-- Kept outside supabase/migrations/ so Supabase CLI does not auto-execute it.

DROP POLICY IF EXISTS "exercise_catalogue_read_authenticated" ON public.exercise_catalogue;
DROP POLICY IF EXISTS "weekly_reports_own_read" ON public.weekly_reports;
DROP POLICY IF EXISTS "daily_reports_own_read" ON public.daily_reports;
DROP POLICY IF EXISTS "adaptation_decisions_own_read" ON public.adaptation_decisions;
DROP POLICY IF EXISTS "analysis_insights_own_read" ON public.analysis_insights;
DROP POLICY IF EXISTS "xp_ledger_own_read" ON public.xp_ledger;
DROP POLICY IF EXISTS "session_logs_own_data" ON public.session_logs;
DROP POLICY IF EXISTS "quests_own_data" ON public.quests;
DROP POLICY IF EXISTS "daily_checkins_own_data" ON public.daily_checkins;
DROP POLICY IF EXISTS "hunter_profiles_own_data" ON public.hunter_profiles;

ALTER TABLE IF EXISTS public.scheduler_jobs DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.exercise_catalogue DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.weekly_reports DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.daily_reports DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.adaptation_decisions DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.analysis_insights DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.xp_ledger DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.session_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.quests DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.daily_checkins DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.hunter_profiles DISABLE ROW LEVEL SECURITY;
