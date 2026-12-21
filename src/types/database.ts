// Database types generated from Supabase schema
// Run: supabase gen types typescript --local > src/types/database.ts

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface HunterProfile {
  id: string
  hunter_name: string
  age: number
  sex: 'male' | 'female' | 'unspecified' | null
  timezone: string
  preferred_units: 'metric' | 'imperial'
  height_cm: number | null
  weight_kg: number | null
  fitness_level: string
  training_experience: string
  current_activity: string
  self_reported_strength: Json | null
  comfortable_variants: string[] | null
  equipment: string[] | null
  training_location: string | null
  movement_preferences: string[] | null
  disliked_exercises: string[] | null
  total_daily_time_minutes: number | null
  workout_time_budget_minutes: number | null
  preferred_training_days: number[] | null
  rest_day_preferences: string | null
  typical_sleep_time: string | null
  typical_wake_time: string | null
  sleep_quality: string | null
  fitness_goals: Json | null
  goal_priorities: Json | null
  goal_time_horizon: string | null
  dietary_preferences: string[] | null
  food_allergies: string[] | null
  injuries: Json | null
  pain_notes: string | null
  physical_limitations: string[] | null
  movements_to_avoid: string[] | null
  professional_restrictions: string[] | null
  personal_dev_goals: Json | null
  created_at: string
  updated_at: string
}

export interface DailyCheckin {
  id: string
  hunter_id: string
  local_date: string
  sleep_duration_minutes: number | null
  sleep_quality: number | null
  energy_level: number | null
  fatigue_level: number | null
  soreness_level: number | null
  current_pain: string | null
  changed_limitations: string[] | null
  available_time_minutes: number | null
  previous_session_feedback: 'easy' | 'appropriate' | 'too_difficult' | 'none' | null
  created_at: string
}

export interface ExerciseCatalogue {
  id: string
  name: string
  category: string
  required_equipment: string[] | null
  movement_requirements: string[] | null
  impact_level: 'low' | 'moderate' | 'high'
  restriction_tags: string[] | null
  exclusion_tags: string[] | null
  instructions: string
  form_cues: string[] | null
  breathing_cues: string[] | null
  stop_conditions: string[] | null
  dose_options: Json
  rest_interval_seconds: number | null
  expected_duration_minutes: number | null
  easier_variants: string[] | null
  permitted_progressions: string[] | null
  reference_sources: string[] | null
  review_status: 'authored' | 'reviewed' | 'validated'
  created_at: string
  updated_at: string
}

export interface Quest {
  id: string
  hunter_id: string
  plan_version: number
  local_date: string
  title: string
  purpose: string
  source_evidence: string[] | null
  activity_ids: string[] | null
  prescription: Json
  estimated_total_minutes: number | null
  completion_criteria: Json
  allowed_alternatives: Json | null
  xp_budget: number
  status: 'generated' | 'accepted' | 'in_progress' | 'completed' | 'partially_completed' | 'skipped' | 'superseded' | 'expired'
  ai_narrative: string | null
  explanation: string | null
  created_at: string
  updated_at: string
}

export interface SessionLog {
  id: string
  quest_id: string
  hunter_id: string
  activity_id: string
  variant_id: string | null
  sets_completed: number | null
  reps_completed: number[] | null
  duration_seconds: number | null
  distance_meters: number | null
  load_kg: number | null
  planned_sets: number | null
  planned_reps: number[] | null
  planned_duration_seconds: number | null
  planned_load_kg: number | null
  rpe: number | null
  discomfort_level: number | null
  notes: string | null
  started_at: string
  completed_at: string | null
  paused_at: string[] | null
  resumed_at: string[] | null
  status: 'in_progress' | 'completed' | 'paused' | 'stopped' | 'skipped'
  skip_reason: string | null
  created_at: string
}

export interface XpLedger {
  id: string
  hunter_id: string
  event_key: string
  event_type: string
  xp_amount: number
  reference_id: string | null
  reference_type: string | null
  description: string
  metadata: Json | null
  created_at: string
}

export interface AnalysisInsight {
  id: string
  hunter_id: string
  insight_type: string
  time_window_days: number
  calculation_version: string
  confidence: 'low' | 'medium' | 'high'
  evidence_ids: string[] | null
  value: number | null
  description: string | null
  metadata: Json | null
  computed_at: string
}

export interface AdaptationDecision {
  id: string
  hunter_id: string
  quest_id: string | null
  policy_version: string
  decision_type: string
  previous_value: Json | null
  next_value: Json | null
  reason: string
  supporting_observations: string[] | null
  created_at: string
}

export interface DailyReport {
  id: string
  hunter_id: string
  local_date: string
  revision: number
  planned_activities: Json | null
  completed_activities: Json | null
  partial_activities: Json | null
  missed_activities: Json | null
  skipped_activities: Json | null
  recovery_activities: Json | null
  xp_earned: number | null
  recovery_data: Json | null
  evidenced_win: string | null
  priority: string | null
  next_action: string | null
  uncertainty_notes: string | null
  generated_at: string
}

export interface WeeklyReport {
  id: string
  hunter_id: string
  week_start_date: string
  week_end_date: string
  revision: number
  comparison_data: Json | null
  biggest_improvement: string | null
  weakest_area: string | null
  training_adherence: number | null
  rest_adherence: number | null
  schedule_fit: number | null
  performance_changes: Json | null
  workload_adjustments: string[] | null
  next_week_strategy: string | null
  generated_at: string
}

export interface SchedulerJob {
  id: string
  job_key: string
  job_type: string
  status: 'pending' | 'running' | 'completed' | 'failed'
  payload: Json | null
  result: Json | null
  error: string | null
  attempts: number
  max_attempts: number
  scheduled_for: string
  started_at: string | null
  completed_at: string | null
  created_at: string
}

export type Tables = {
  hunter_profiles: HunterProfile
  daily_checkins: DailyCheckin
  exercise_catalogue: ExerciseCatalogue
  quests: Quest
  session_logs: SessionLog
  xp_ledger: XpLedger
  analysis_insights: AnalysisInsight
  adaptation_decisions: AdaptationDecision
  daily_reports: DailyReport
  weekly_reports: WeeklyReport
  scheduler_jobs: SchedulerJob
}