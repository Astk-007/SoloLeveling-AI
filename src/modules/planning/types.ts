import { z } from 'zod'
import { ExerciseCatalogueSchema } from '@/modules/exercise-catalogue/types'

export const FocusAreaSchema = z.enum([
  'strength_upper_push',
  'strength_upper_pull',
  'strength_lower_squat',
  'strength_lower_hinge',
  'strength_lower_lunge',
  'strength_core',
  'strength_carry',
  'mobility',
  'cardio_steady',
  'cardio_intervals',
  'recovery',
])
export type FocusArea = z.infer<typeof FocusAreaSchema>

export const QuestTypeSchema = z.enum(['training', 'recovery', 'development', 'mixed'])
export type QuestType = z.infer<typeof QuestTypeSchema>

export const PlanQuestPrescriptionSchema = z.object({
  warmup: z.array(z.object({
    exercise_id: z.string(),
    variant: z.string(),
    dose: z.object({
      variant: z.string(),
      sets: z.number().int().positive(),
      reps: z.union([z.number().int().positive(), z.array(z.number().int().positive())]),
      duration_seconds: z.number().int().positive().optional(),
      load_kg: z.number().positive().optional(),
      rest_seconds: z.number().int().nonnegative().optional(),
      notes: z.string().optional(),
    }),
    order: z.number().int().nonnegative(),
  })),
  main: z.array(z.object({
    exercise_id: z.string(),
    variant: z.string(),
    dose: z.object({
      variant: z.string(),
      sets: z.number().int().positive(),
      reps: z.union([z.number().int().positive(), z.array(z.number().int().positive())]),
      duration_seconds: z.number().int().positive().optional(),
      load_kg: z.number().positive().optional(),
      rest_seconds: z.number().int().nonnegative().optional(),
      notes: z.string().optional(),
    }),
    order: z.number().int().nonnegative(),
  })),
  cooldown: z.array(z.object({
    exercise_id: z.string(),
    variant: z.string(),
    dose: z.object({
      variant: z.string(),
      sets: z.number().int().positive(),
      reps: z.union([z.number().int().positive(), z.array(z.number().int().positive())]),
      duration_seconds: z.number().int().positive().optional(),
      load_kg: z.number().positive().optional(),
      rest_seconds: z.number().int().nonnegative().optional(),
      notes: z.string().optional(),
    }),
    order: z.number().int().nonnegative(),
  })),
  development: z.array(z.object({
    exercise_id: z.string(),
    variant: z.string(),
    dose: z.object({
      variant: z.string(),
      sets: z.number().int().positive(),
      reps: z.union([z.number().int().positive(), z.array(z.number().int().positive())]),
      duration_seconds: z.number().int().positive().optional(),
      load_kg: z.number().positive().optional(),
      rest_seconds: z.number().int().nonnegative().optional(),
      notes: z.string().optional(),
    }),
    order: z.number().int().nonnegative(),
  })).optional(),
  total_estimated_minutes: z.number().int().positive(),
})
export type PlanQuestPrescription = z.infer<typeof PlanQuestPrescriptionSchema>

export const QuestSchema = z.object({
  id: z.string().uuid(),
  hunter_id: z.string().uuid(),
  plan_version: z.number().int().positive(),
  local_date: z.string(),
  title: z.string(),
  purpose: z.string(),
  source_evidence: z.array(z.string().uuid()),
  activity_ids: z.array(z.string()),
  prescription: PlanQuestPrescriptionSchema,
  estimated_total_minutes: z.number().int().positive(),
  completion_criteria: z.record(z.string(), z.unknown()),
  allowed_alternatives: z.record(z.string(), z.array(z.string())).optional(),
  xp_budget: z.number().int().nonnegative(),
  status: z.enum(['generated', 'accepted', 'in_progress', 'completed', 'partially_completed', 'skipped', 'superseded', 'expired']),
  ai_narrative: z.string().optional(),
  explanation: z.string(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
})
export type Quest = z.infer<typeof QuestSchema>

export const PlanSnapshotSchema = z.object({
  hunter_id: z.string().uuid(),
  profile: z.any(), // HunterProfile
  check_in: z.any().nullable(), // CheckIn
  recent_sessions: z.array(z.any()),
  recent_checkins: z.array(z.any()),
  insights: z.array(z.any()),
  date: z.string(),
})
export type PlanSnapshot = z.infer<typeof PlanSnapshotSchema>

export const EligibilityFiltersSchema = z.object({
  allowed_categories: z.array(FocusAreaSchema),
  max_impact_level: z.enum(['low', 'moderate', 'high']).optional(),
  excluded_restrictions: z.array(z.string()),
  excluded_movements: z.array(z.string()),
  available_equipment: z.array(z.string()),
  max_duration_minutes: z.number().int().positive(),
  focus_area: FocusAreaSchema.optional(),
})
export type EligibilityFilters = z.infer<typeof EligibilityFiltersSchema>

export const SelectedActivitySchema = z.object({
  exercise: ExerciseCatalogueSchema,
  variant: z.string(),
  dose: z.object({
    variant: z.string(),
    sets: z.number().int().positive(),
    reps: z.union([z.number().int().positive(), z.array(z.number().int().positive())]),
    duration_seconds: z.number().int().positive().optional(),
    load_kg: z.number().positive().optional(),
    rest_seconds: z.number().int().nonnegative().optional(),
    notes: z.string().optional(),
  }),
  reason: z.string(),
})
export type SelectedActivity = z.infer<typeof SelectedActivitySchema>

export const PlanResultSchema = z.object({
  quests: z.array(QuestSchema),
  explanation: z.string(),
  focus_area: FocusAreaSchema,
  eligibility_filters: EligibilityFiltersSchema,
  selected_activities: z.array(SelectedActivitySchema),
  total_estimated_minutes: z.number().int().positive(),
  plan_version: z.number().int().positive(),
})
export type PlanResult = z.infer<typeof PlanResultSchema>