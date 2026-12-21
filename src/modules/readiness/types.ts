import { z } from 'zod'

export const CheckInSchema = z.object({
  sleep_duration_minutes: z.number().int().nonnegative().optional(),
  sleep_quality: z.number().int().min(1).max(5).optional(),
  energy_level: z.number().int().min(1).max(5).optional(),
  fatigue_level: z.number().int().min(1).max(5).optional(),
  soreness_level: z.number().int().min(1).max(5).optional(),
  current_pain: z.string().optional(),
  changed_limitations: z.array(z.string()).optional(),
  available_time_minutes: z.number().int().positive().optional(),
  previous_session_feedback: z.enum(['easy', 'appropriate', 'too_difficult', 'none']).optional(),
})
export type CheckIn = z.infer<typeof CheckInSchema>

export const CheckInWithMetaSchema = CheckInSchema.extend({
  id: z.string().uuid(),
  hunter_id: z.string().uuid(),
  local_date: z.string(),
  created_at: z.string().datetime({ offset: true }),
})
export type CheckInWithMeta = z.infer<typeof CheckInWithMetaSchema>

export const ReadinessScoreSchema = z.object({
  overall: z.number().min(0).max(100),
  sleep: z.number().min(0).max(100),
  energy: z.number().min(0).max(100),
  fatigue: z.number().min(0).max(100),
  soreness: z.number().min(0).max(100),
  pain_penalty: z.number().min(0).max(50),
  time_factor: z.number().min(0).max(1),
  flags: z.array(z.string()),
  missing_fields: z.array(z.string()).optional(),
  uncertainty_score: z.number().min(0).max(100).optional(),
})
export type ReadinessScore = z.infer<typeof ReadinessScoreSchema>

export const ReadinessLevelSchema = z.enum(['optimal', 'good', 'moderate', 'poor', 'rest_recommended'])
export type ReadinessLevel = z.infer<typeof ReadinessLevelSchema>