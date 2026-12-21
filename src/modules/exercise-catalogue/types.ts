import { z } from 'zod'

export const ExerciseCategorySchema = z.enum([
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
  'warmup',
])
export type ExerciseCategory = z.infer<typeof ExerciseCategorySchema>

export const ImpactLevelSchema = z.enum(['low', 'moderate', 'high'])
export type ImpactLevel = z.infer<typeof ImpactLevelSchema>

export const ReviewStatusSchema = z.enum(['authored', 'reviewed', 'validated'])
export type ReviewStatus = z.infer<typeof ReviewStatusSchema>

export const DoseOptionSchema = z.object({
  variant: z.string(), // e.g., 'beginner', 'intermediate', 'advanced'
  sets: z.number().int().positive(),
  reps: z.union([z.number().int().positive(), z.array(z.number().int().positive())]),
  duration_seconds: z.number().int().positive().optional(),
  load_kg: z.number().positive().optional(),
  rest_seconds: z.number().int().nonnegative().optional(),
  notes: z.string().optional(),
})
export type DoseOption = z.infer<typeof DoseOptionSchema>

export const ExerciseCatalogueSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: ExerciseCategorySchema,
  required_equipment: z.array(z.string()),
  movement_requirements: z.array(z.string()),
  impact_level: ImpactLevelSchema,
  restriction_tags: z.array(z.string()),
  exclusion_tags: z.array(z.string()),
  instructions: z.string(),
  form_cues: z.array(z.string()),
  breathing_cues: z.array(z.string()),
  stop_conditions: z.array(z.string()),
  dose_options: z.array(DoseOptionSchema),
  rest_interval_seconds: z.number().int().positive(),
  expected_duration_minutes: z.number().int().positive(),
  easier_variants: z.array(z.string()),
  permitted_progressions: z.array(z.string()),
  reference_sources: z.array(z.string()),
  review_status: ReviewStatusSchema,
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
})
export type ExerciseCatalogue = z.infer<typeof ExerciseCatalogueSchema>

export const ExerciseFiltersSchema = z.object({
  categories: z.array(ExerciseCategorySchema).optional(),
  equipment: z.array(z.string()).optional(),
  impact_levels: z.array(ImpactLevelSchema).optional(),
  exclude_restrictions: z.array(z.string()).optional(),
  exclude_movements: z.array(z.string()).optional(),
  max_duration_minutes: z.number().int().positive().optional(),
  max_impact: ImpactLevelSchema.optional(),
})
export type ExerciseFilters = z.infer<typeof ExerciseFiltersSchema>

export const SelectedExerciseSchema = z.object({
  exercise_id: z.string(),
  variant: z.string(),
  dose: DoseOptionSchema,
  order: z.number().int().nonnegative(),
})
export type SelectedExercise = z.infer<typeof SelectedExerciseSchema>

export const QuestPrescriptionSchema = z.object({
  warmup: z.array(SelectedExerciseSchema),
  main: z.array(SelectedExerciseSchema),
  cooldown: z.array(SelectedExerciseSchema),
  development: z.array(SelectedExerciseSchema).optional(),
  total_estimated_minutes: z.number().int().positive(),
})
export type QuestPrescription = z.infer<typeof QuestPrescriptionSchema>