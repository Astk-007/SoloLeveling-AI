import {
  HunterProfile,
  Assessment,
  ProfileWithComputed,
  AssessmentStep1,
} from './types'
import { getLevelFromXP, getRankFromLevel } from '@/lib/utils'

export function calculateBMI(heightCm: number | null | undefined, weightKg: number | null | undefined): number | null {
  if (!heightCm || !weightKg) return null
  const heightM = heightCm / 100
  return Math.round((weightKg / (heightM * heightM)) * 10) / 10
}

export function calculateBMR(profile: HunterProfile): number | null {
  if (!profile.height_cm || !profile.weight_kg || !profile.age) return null

  const sex = profile.sex ?? profile.gender
  if (sex !== 'male' && sex !== 'female') return null

  // Mifflin-St Jeor Equation
  const weight = profile.weight_kg
  const height = profile.height_cm
  const age = profile.age

  const sexOffset = sex === 'male' ? 5 : -161
  return Math.round(10 * weight + 6.25 * height - 5 * age + sexOffset)
}

export function calculateTDEE(bmr: number | null, activityLevel: string): number | null {
  if (!bmr) return null

  const multipliers: Record<string, number> = {
    sedentary: 1.2,
    light_activity: 1.375,
    moderate_activity: 1.55,
    active: 1.725,
    very_active: 1.9,
  }

  if (!Object.prototype.hasOwnProperty.call(multipliers, activityLevel)) {
    throw new Error(`Unsupported activity level: ${activityLevel}`)
  }
  const multiplier = multipliers[activityLevel]
  return Math.round(bmr * multiplier)
}

export function getAgeCategory(age: number): 'young_adult' | 'adult' | 'older_adult' {
  if (age < 30) return 'young_adult'
  if (age < 55) return 'adult'
  return 'older_adult'
}

export function enrichProfile(
  profile: HunterProfile,
  history?: { has_profile_record?: boolean; quest_completion_count?: number; session_count?: number } | null
): ProfileWithComputed {
  const bmi = calculateBMI(profile.height_cm, profile.weight_kg)
  const bmr = calculateBMR(profile)
  const tdee = calculateTDEE(bmr, profile.current_activity)
  const age_category = getAgeCategory(profile.age)

  let is_new_user: boolean | 'unknown' = 'unknown'
  if (history) {
    if (
      history.has_profile_record === false ||
      (history.quest_completion_count === 0 && history.session_count === 0)
    ) {
      is_new_user = true
    } else if (
      history.has_profile_record === true ||
      (history.quest_completion_count ?? 0) > 0 ||
      (history.session_count ?? 0) > 0
    ) {
      is_new_user = false
    }
  }

  return {
    ...profile,
    bmi,
    bmr,
    tdee,
    age_category,
    is_new_user,
  }
}

export function validateAssessmentStep1(data: AssessmentStep1): { valid: boolean; error?: string } {
  if (data.age < 18) {
    return { valid: false, error: 'Personalized training is not supported for users under 18 in this version.' }
  }
  return { valid: true }
}

export function assessmentToProfile(assessment: Assessment, userId: string): Partial<HunterProfile> {
  const profile: Partial<HunterProfile> = {
    id: userId,
    hunter_name: assessment.step1.hunter_name,
    age: assessment.step1.age,
    timezone: assessment.step1.timezone,
    preferred_units: assessment.step1.preferred_units,
    fitness_level: assessment.step3.fitness_level,
    training_experience: assessment.step3.training_experience,
    current_activity: assessment.step3.current_activity,
  }

  if (assessment.step2) {
    profile.height_cm = assessment.step2.height_cm ?? null
    profile.weight_kg = assessment.step2.weight_kg ?? null
  }

  if (assessment.step4) {
    profile.self_reported_strength = assessment.step4.self_reported_strength ?? null
    profile.comfortable_variants = assessment.step4.comfortable_variants ?? null
  }

  if (assessment.step5) {
    profile.equipment = assessment.step5.equipment ?? null
    profile.training_location = assessment.step5.training_location ?? null
    profile.movement_preferences = assessment.step5.movement_preferences ?? null
    profile.disliked_exercises = assessment.step5.disliked_exercises ?? null
  }

  if (assessment.step6) {
    profile.total_daily_time_minutes = assessment.step6.total_daily_time_minutes ?? null
    profile.workout_time_budget_minutes = assessment.step6.workout_time_budget_minutes ?? null
    profile.preferred_training_days = assessment.step6.preferred_training_days ?? null
    profile.rest_day_preferences = assessment.step6.rest_day_preferences ?? null
  }

  if (assessment.step7) {
    profile.typical_sleep_time = assessment.step7.typical_sleep_time ?? null
    profile.typical_wake_time = assessment.step7.typical_wake_time ?? null
    profile.sleep_quality = assessment.step7.sleep_quality ?? null
  }

  if (assessment.step8) {
    profile.fitness_goals = assessment.step8.fitness_goals ?? null
    profile.goal_priorities = assessment.step8.goal_priorities ?? null
    profile.goal_time_horizon = assessment.step8.goal_time_horizon ?? null
  }

  if (assessment.step9) {
    profile.dietary_preferences = assessment.step9.dietary_preferences ?? null
    profile.food_allergies = assessment.step9.food_allergies ?? null
  }

  if (assessment.step10) {
    profile.injuries = assessment.step10.injuries ?? null
    profile.pain_notes = assessment.step10.pain_notes ?? null
    profile.physical_limitations = assessment.step10.physical_limitations ?? null
    profile.movements_to_avoid = assessment.step10.movements_to_avoid ?? null
    profile.professional_restrictions = assessment.step10.professional_restrictions ?? null
  }

  if (assessment.step11) {
    profile.personal_dev_goals = assessment.step11.personal_dev_goals ?? null
  }

  return profile
}

export function calculateLevelProgress(totalXP: number) {
  const { level, xpIntoLevel, xpForNextLevel } = getLevelFromXP(totalXP)
  const rank = getRankFromLevel(level)
  const progressPercent = Math.round((xpIntoLevel / xpForNextLevel) * 100)

  return {
    level,
    rank,
    xpIntoLevel,
    xpForNextLevel,
    progressPercent,
    totalXP,
  }
}