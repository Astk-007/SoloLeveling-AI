-- Rollback for 20261221000001_initial_schema.sql
-- Kept outside supabase/migrations/ so Supabase CLI does not auto-execute it.

DROP TABLE IF EXISTS public.scheduler_jobs CASCADE;
DROP TABLE IF EXISTS public.weekly_reports CASCADE;
DROP TABLE IF EXISTS public.daily_reports CASCADE;
DROP TABLE IF EXISTS public.adaptation_decisions CASCADE;
DROP TABLE IF EXISTS public.analysis_insights CASCADE;
DROP TABLE IF EXISTS public.xp_ledger CASCADE;
DROP TABLE IF EXISTS public.session_logs CASCADE;
DROP TABLE IF EXISTS public.quests CASCADE;
DROP TABLE IF EXISTS public.exercise_catalogue CASCADE;
DROP TABLE IF EXISTS public.daily_checkins CASCADE;
DROP TABLE IF EXISTS public.hunter_profiles CASCADE;

DROP FUNCTION IF EXISTS public.set_updated_at();
