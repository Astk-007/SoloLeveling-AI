import { z } from 'zod'

// Units
export const UnitsSchema = z.enum(['metric', 'imperial'])
export type Units = z.infer<typeof UnitsSchema>

// Fitness Level
export const FitnessLevelSchema = z.enum([
  'never_exercised',
  'beginner',
  'intermediate',
  'advanced',
  'athlete',
])
export type FitnessLevel = z.infer<typeof FitnessLevelSchema>

// Training Experience
export const TrainingExperienceSchema = z.enum([
  'none',
  'some_self_taught',
  'structured_programs',
  'personal_trainer',
  'competitive_sports',
])
export type TrainingExperience = z.infer<typeof TrainingExperienceSchema>

// Current Activity Level
export const CurrentActivitySchema = z.enum([
  'sedentary',
  'light_activity',
  'moderate_activity',
  'active',
  'very_active',
])
export type CurrentActivity = z.infer<typeof CurrentActivitySchema>

// Optional biological sex is used only for an appropriate BMR estimate.
// It is deliberately not required by the core profile.
export const BiologicalSexSchema = z.enum(['male', 'female', 'unspecified'])
export type BiologicalSex = z.infer<typeof BiologicalSexSchema>

// Sleep Quality
export const SleepQualitySchema = z.enum([
  'very_poor',
  'poor',
  'fair',
  'good',
  'excellent',
])
export type SleepQuality = z.infer<typeof SleepQualitySchema>

// Goal Time Horizon
export const GoalTimeHorizonSchema = z.enum([
  '1_month',
  '3_months',
  '6_months',
  '1_year',
  'ongoing',
])
export type GoalTimeHorizon = z.infer<typeof GoalTimeHorizonSchema>

// Injury/Limitation
export const InjurySchema = z.object({
  area: z.string(),
  description: z.string(),
  severity: z.enum(['mild', 'moderate', 'severe']),
  professional_advice: z.string().optional(),
  date_onset: z.string().optional(),
})
export type Injury = z.infer<typeof InjurySchema>

// Fitness Goal
export const FitnessGoalSchema = z.object({
  id: z.string(),
  category: z.enum(['strength', 'endurance', 'mobility', 'body_composition', 'skill', 'health']),
  description: z.string(),
  priority: z.number().int().min(1).max(10),
  target_date: z.string().optional(),
  metrics: z.record(z.string(), z.number()).optional(),
})
export type FitnessGoal = z.infer<typeof FitnessGoalSchema>

// Personal Development Goal
export const PersonalDevGoalSchema = z.object({
  id: z.string(),
  category: z.enum(['study', 'reading', 'focus', 'reflection', 'skill']),
  description: z.string(),
  target_frequency: z.string().optional(),
  target_duration_minutes: z.number().optional(),
})
export type PersonalDevGoal = z.infer<typeof PersonalDevGoalSchema>

// Equipment
export const EquipmentSchema = z.array(z.enum([
  'none',
  'bodyweight_only',
  'resistance_bands',
  'dumbbells',
  'kettlebells',
  'barbell',
  'pull_up_bar',
  'dip_bars',
  'suspension_trainer',
  'cardio_machine',
  'yoga_mat',
  'foam_roller',
  'other',
]))
export type Equipment = z.infer<typeof EquipmentSchema>

// Movement Preferences
export const MovementPreferencesSchema = z.array(z.enum([
  'push',
  'pull',
  'squat',
  'hinge',
  'lunge',
  'carry',
  'core',
  'mobility',
  'cardio_steady',
  'cardio_intervals',
  'skill_practice',
  'no_preference',
]))
export type MovementPreferences = z.infer<typeof MovementPreferencesSchema>

// Rest Day Preferences
export const RestDayPreferencesSchema = z.enum([
  'fixed_days',
  'flexible',
  'active_recovery',
  'complete_rest',
])
export type RestDayPreferences = z.infer<typeof RestDayPreferencesSchema>

// Time string matching PostgreSQL TIME (HH:MM:SS) and HTML time input (HH:MM)
export const TimeStringSchema = z.string().regex(
  /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/,
  'Expected time in HH:MM or HH:MM:SS format'
)

// Hunter Profile (full)
export const HunterProfileSchema = z.object({
  id: z.string().uuid(),
  hunter_name: z.string().min(1).max(50),
  age: z.number().int().min(18),
  sex: BiologicalSexSchema.optional().nullable(),
  gender: BiologicalSexSchema.optional().nullable(),
  timezone: z.string().min(1),
  preferred_units: UnitsSchema,
  height_cm: z.number().positive().optional().nullable(),
  weight_kg: z.number().positive().optional().nullable(),
  fitness_level: FitnessLevelSchema,
  training_experience: TrainingExperienceSchema,
  current_activity: CurrentActivitySchema,
  self_reported_strength: z.record(z.string(), z.enum(['beginner', 'intermediate', 'advanced'])).optional().nullable(),
  comfortable_variants: z.array(z.string()).optional().nullable(),
  equipment: EquipmentSchema.optional().nullable(),
  training_location: z.enum(['home', 'gym', 'outdoor', 'mixed']).optional().nullable(),
  movement_preferences: MovementPreferencesSchema.optional().nullable(),
  disliked_exercises: z.array(z.string()).optional().nullable(),
  total_daily_time_minutes: z.number().int().positive().optional().nullable(),
  workout_time_budget_minutes: z.number().int().positive().optional().nullable(),
  preferred_training_days: z.array(z.number().int().min(0).max(6)).optional().nullable(),
  rest_day_preferences: RestDayPreferencesSchema.optional().nullable(),
  typical_sleep_time: TimeStringSchema.optional().nullable(),
  typical_wake_time: TimeStringSchema.optional().nullable(),
  sleep_quality: SleepQualitySchema.optional().nullable(),
  fitness_goals: z.array(FitnessGoalSchema).optional().nullable(),
  goal_priorities: z.record(z.string(), z.number()).optional().nullable(),
  goal_time_horizon: GoalTimeHorizonSchema.optional().nullable(),
  dietary_preferences: z.array(z.string()).optional().nullable(),
  food_allergies: z.array(z.string()).optional().nullable(),
  injuries: z.array(InjurySchema).optional().nullable(),
  pain_notes: z.string().optional().nullable(),
  physical_limitations: z.array(z.string()).optional().nullable(),
  movements_to_avoid: z.array(z.string()).optional().nullable(),
  professional_restrictions: z.array(z.string()).optional().nullable(),
  personal_dev_goals: z.array(PersonalDevGoalSchema).optional().nullable(),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
})
export type HunterProfile = z.infer<typeof HunterProfileSchema>

// Assessment types (for onboarding flow)
export const AssessmentStep1Schema = z.object({
  hunter_name: z.string().min(1).max(50),
  age: z.number().int().min(18),
  timezone: z.string().min(1),
  preferred_units: UnitsSchema,
})
export type AssessmentStep1 = z.infer<typeof AssessmentStep1Schema>

export const AssessmentStep2Schema = z.object({
  height_cm: z.number().positive().optional().nullable(),
  weight_kg: z.number().positive().optional().nullable(),
})
export type AssessmentStep2 = z.infer<typeof AssessmentStep2Schema>

export const AssessmentStep3Schema = z.object({
  fitness_level: FitnessLevelSchema,
  training_experience: TrainingExperienceSchema,
  current_activity: CurrentActivitySchema,
})
export type AssessmentStep3 = z.infer<typeof AssessmentStep3Schema>

export const AssessmentStep4Schema = z.object({
  self_reported_strength: z.record(z.string(), z.enum(['beginner', 'intermediate', 'advanced'])).optional().nullable(),
  comfortable_variants: z.array(z.string()).optional().nullable(),
})
export type AssessmentStep4 = z.infer<typeof AssessmentStep4Schema>

export const AssessmentStep5Schema = z.object({
  equipment: EquipmentSchema.optional().nullable(),
  training_location: z.enum(['home', 'gym', 'outdoor', 'mixed']).optional().nullable(),
  movement_preferences: MovementPreferencesSchema.optional().nullable(),
  disliked_exercises: z.array(z.string()).optional().nullable(),
})
export type AssessmentStep5 = z.infer<typeof AssessmentStep5Schema>

export const AssessmentStep6Schema = z.object({
  total_daily_time_minutes: z.number().int().positive().optional().nullable(),
  workout_time_budget_minutes: z.number().int().positive().optional().nullable(),
  preferred_training_days: z.array(z.number().int().min(0).max(6)).optional().nullable(),
  rest_day_preferences: RestDayPreferencesSchema.optional().nullable(),
})
export type AssessmentStep6 = z.infer<typeof AssessmentStep6Schema>

export const AssessmentStep7Schema = z.object({
  typical_sleep_time: TimeStringSchema.optional().nullable(),
  typical_wake_time: TimeStringSchema.optional().nullable(),
  sleep_quality: SleepQualitySchema.optional().nullable(),
})
export type AssessmentStep7 = z.infer<typeof AssessmentStep7Schema>

export const AssessmentStep8Schema = z.object({
  fitness_goals: z.array(FitnessGoalSchema).optional().nullable(),
  goal_priorities: z.record(z.string(), z.number()).optional().nullable(),
  goal_time_horizon: GoalTimeHorizonSchema.optional().nullable(),
})
export type AssessmentStep8 = z.infer<typeof AssessmentStep8Schema>

export const AssessmentStep9Schema = z.object({
  dietary_preferences: z.array(z.string()).optional().nullable(),
  food_allergies: z.array(z.string()).optional().nullable(),
})
export type AssessmentStep9 = z.infer<typeof AssessmentStep9Schema>

export const AssessmentStep10Schema = z.object({
  injuries: z.array(InjurySchema).optional().nullable(),
  pain_notes: z.string().optional().nullable(),
  physical_limitations: z.array(z.string()).optional().nullable(),
  movements_to_avoid: z.array(z.string()).optional().nullable(),
  professional_restrictions: z.array(z.string()).optional().nullable(),
})
export type AssessmentStep10 = z.infer<typeof AssessmentStep10Schema>

export const AssessmentStep11Schema = z.object({
  personal_dev_goals: z.array(PersonalDevGoalSchema).optional().nullable(),
})
export type AssessmentStep11 = z.infer<typeof AssessmentStep11Schema>

export const AssessmentSchema = z.object({
  step1: AssessmentStep1Schema,
  step2: AssessmentStep2Schema.optional(),
  step3: AssessmentStep3Schema,
  step4: AssessmentStep4Schema.optional(),
  step5: AssessmentStep5Schema.optional(),
  step6: AssessmentStep6Schema.optional(),
  step7: AssessmentStep7Schema.optional(),
  step8: AssessmentStep8Schema.optional(),
  step9: AssessmentStep9Schema.optional(),
  step10: AssessmentStep10Schema.optional(),
  step11: AssessmentStep11Schema.optional(),
})
export type Assessment = z.infer<typeof AssessmentSchema>

export const ProfileWithComputedSchema = HunterProfileSchema.extend({
  bmi: z.number().nullable(),
  bmr: z.number().nullable(),
  tdee: z.number().nullable(),
  age_category: z.enum(['young_adult', 'adult', 'older_adult']),
  is_new_user: z.union([z.boolean(), z.literal('unknown')]),
})
export type ProfileWithComputed = z.infer<typeof ProfileWithComputedSchema>