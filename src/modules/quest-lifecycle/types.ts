import { z } from 'zod'
import { Quest } from '@/modules/planning/types'

/**
 * Quest status values, kept in sync with the `quests.status` CHECK constraint
 * in the schema and QuestSchema in the planning module.
 */
export type QuestStatus = Quest['status']

export const QuestStatusSchema = z.enum([
  'generated',
  'accepted',
  'in_progress',
  'completed',
  'partially_completed',
  'skipped',
  'superseded',
  'expired',
])

export const SessionLogStatusSchema = z.enum([
  'in_progress',
  'completed',
  'paused',
  'stopped',
  'skipped',
])
export type SessionLogStatus = z.infer<typeof SessionLogStatusSchema>

export const XPEventTypeSchema = z.enum([
  'quest_completed',
  'quest_partially_completed',
  'session_completed',
  'adaptation_applied',
])
export type XPEventType = z.infer<typeof XPEventTypeSchema>

export interface StartSessionLogInput {
  questId: string
  hunterId: string
  activityId: string
  variantId?: string | null
  plannedSets?: number | null
  plannedReps?: string | null
  plannedDurationSeconds?: number | null
  plannedLoadKg?: number | null
  notes?: string | null
}

export interface UpdateSessionLogInput {
  sets_completed?: number | null
  reps_completed?: string | null
  duration_seconds?: number | null
  distance_meters?: number | null
  load_kg?: number | null
  rpe?: number | null
  discomfort_level?: number | null
  notes?: string | null
  status?: SessionLogStatus
  skip_reason?: string | null
  completed_at?: string | null
}

export interface AwardXPInput {
  hunterId: string
  eventType: XPEventType
  referenceId: string
  referenceType: string
  xpAmount: number
  description: string
  metadata?: Record<string, unknown> | null
}

export interface AdaptationDecisionInput {
  hunterId: string
  questId?: string | null
  policyVersion: string
  decisionType: string
  previousValue?: string | null
  nextValue?: string | null
  reason: string
  supportingObservations?: string | null
}

export interface SessionLogRow {
  id: string
  quest_id: string
  hunter_id: string
  activity_id: string
  variant_id: string | null
  sets_completed: number | null
  reps_completed: string | null
  duration_seconds: number | null
  distance_meters: number | null
  load_kg: number | null
  planned_sets: number | null
  planned_reps: string | null
  planned_duration_seconds: number | null
  planned_load_kg: number | null
  rpe: number | null
  discomfort_level: number | null
  notes: string | null
  started_at: string
  completed_at: string | null
  paused_at: string | null
  resumed_at: string | null
  status: SessionLogStatus
  skip_reason: string | null
  created_at: string
}

export interface XPLedgerRow {
  id: string
  hunter_id: string
  event_key: string
  event_type: XPEventType
  xp_amount: number
  reference_id: string
  reference_type: string
  description: string
  metadata: string | null
  created_at: string
}

export interface LevelProgress {
  level: number
  rank: string
  xpIntoLevel: number
  xpForNextLevel: number
  progressPercent: number
  totalXP: number
}
