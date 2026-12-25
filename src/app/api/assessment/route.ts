import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentUser } from '@/lib/current-user'
import { getProfile, updateProfile } from '@/modules/profile/repository'
import type { Assessment } from '@/modules/profile/types'

const stepSchema = z.object({
  step: z.number().int().min(1).max(11),
  data: z.record(z.string(), z.unknown()),
})

export async function GET() {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'Not signed in' } }, { status: 401 })
    }

    const profile = await getProfile(user.id)
    if (!profile) {
      return NextResponse.json({ error: { code: 'PROFILE_NOT_FOUND', message: 'Profile not found' } }, { status: 404 })
    }

    // Determine which steps are complete based on which fields are populated
    const completedSteps: number[] = []
    if (profile.hunter_name && profile.age && profile.timezone && profile.preferred_units) completedSteps.push(1)
    if (profile.height_cm !== null || profile.weight_kg !== null) completedSteps.push(2)
    if (profile.fitness_level && profile.training_experience && profile.current_activity) completedSteps.push(3)
    if (profile.self_reported_strength !== null || profile.comfortable_variants !== null) completedSteps.push(4)
    if (profile.equipment !== null || profile.training_location !== null || profile.movement_preferences !== null) completedSteps.push(5)
    if (profile.total_daily_time_minutes !== null || profile.workout_time_budget_minutes !== null) completedSteps.push(6)
    if (profile.typical_sleep_time !== null || profile.typical_wake_time !== null || profile.sleep_quality !== null) completedSteps.push(7)
    if (profile.fitness_goals !== null || profile.goal_priorities !== null) completedSteps.push(8)
    if (profile.dietary_preferences !== null || profile.food_allergies !== null) completedSteps.push(9)
    if (profile.injuries !== null || profile.pain_notes !== null || profile.physical_limitations !== null) completedSteps.push(10)
    if (profile.personal_dev_goals !== null) completedSteps.push(11)

    const lastCompleted = completedSteps.length > 0 ? Math.max(...completedSteps) : 0
    const nextStep = lastCompleted >= 11 ? 11 : lastCompleted + 1

    return NextResponse.json({
      success: true,
      data: {
        profile,
        completedSteps,
        lastCompleted,
        nextStep,
        isComplete: lastCompleted >= 11,
      },
    })
  } catch (error) {
    console.error('Assessment GET route failed', error)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Unable to load assessment' } },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'Not signed in' } }, { status: 401 })
    }

    const body = await request.json()
    const { step, data } = stepSchema.parse(body)

    const profile = await getProfile(user.id)
    if (!profile) {
      return NextResponse.json({ error: { code: 'PROFILE_NOT_FOUND', message: 'Profile not found' } }, { status: 404 })
    }

    // Build assessment from existing profile + new step data
    const existingAssessment: Assessment = {
      step1: {
        hunter_name: profile.hunter_name,
        age: profile.age,
        timezone: profile.timezone,
        preferred_units: profile.preferred_units,
      },
      step2: profile.height_cm !== null || profile.weight_kg !== null
        ? { height_cm: profile.height_cm ?? undefined, weight_kg: profile.weight_kg ?? undefined }
        : {},
      step3: {
        fitness_level: profile.fitness_level,
        training_experience: profile.training_experience,
        current_activity: profile.current_activity,
      },
      ...(profile.self_reported_strength !== null || profile.comfortable_variants !== null
        ? { step4: { self_reported_strength: profile.self_reported_strength ?? undefined, comfortable_variants: profile.comfortable_variants ?? undefined } }
        : {}),
      ...(profile.equipment !== null || profile.training_location !== null || profile.movement_preferences !== null || profile.disliked_exercises !== null
        ? { step5: { equipment: profile.equipment ?? undefined, training_location: profile.training_location, movement_preferences: profile.movement_preferences ?? undefined, disliked_exercises: profile.disliked_exercises ?? undefined } }
        : {}),
      ...(profile.total_daily_time_minutes !== null || profile.workout_time_budget_minutes !== null || profile.preferred_training_days !== null || profile.rest_day_preferences !== null
        ? { step6: { total_daily_time_minutes: profile.total_daily_time_minutes ?? undefined, workout_time_budget_minutes: profile.workout_time_budget_minutes ?? undefined, preferred_training_days: profile.preferred_training_days ?? undefined, rest_day_preferences: profile.rest_day_preferences } }
        : {}),
      ...(profile.typical_sleep_time !== null || profile.typical_wake_time !== null || profile.sleep_quality !== null
        ? { step7: { typical_sleep_time: profile.typical_sleep_time ?? undefined, typical_wake_time: profile.typical_wake_time ?? undefined, sleep_quality: profile.sleep_quality } }
        : {}),
      ...(profile.fitness_goals !== null || profile.goal_priorities !== null || profile.goal_time_horizon !== null
        ? { step8: { fitness_goals: profile.fitness_goals ?? undefined, goal_priorities: profile.goal_priorities ?? undefined, goal_time_horizon: profile.goal_time_horizon } }
        : {}),
      ...(profile.dietary_preferences !== null || profile.food_allergies !== null
        ? { step9: { dietary_preferences: profile.dietary_preferences ?? undefined, food_allergies: profile.food_allergies ?? undefined } }
        : {}),
      ...(profile.injuries !== null || profile.pain_notes !== null || profile.physical_limitations !== null || profile.movements_to_avoid !== null || profile.professional_restrictions !== null
        ? { step10: { injuries: profile.injuries ?? undefined, pain_notes: profile.pain_notes ?? undefined, physical_limitations: profile.physical_limitations ?? undefined, movements_to_avoid: profile.movements_to_avoid ?? undefined, professional_restrictions: profile.professional_restrictions ?? undefined } }
        : {}),
      ...(profile.personal_dev_goals !== null
        ? { step11: { personal_dev_goals: profile.personal_dev_goals ?? undefined } }
        : {}),
    }

    // Merge new data into the appropriate step
    const stepKey = `step${step}` as keyof Assessment
    const updatedAssessment: Assessment = {
      ...existingAssessment,
      [stepKey]: { ...(existingAssessment[stepKey] as Record<string, unknown>), ...data },
    }

    // Convert assessment back to profile updates
    const updates = assessmentToProfileUpdates(updatedAssessment, user.id)

    const updated = await updateProfile(user.id, updates)

    return NextResponse.json({
      success: true,
      data: { profile: updated, step },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: { code: 'INVALID_INPUT', message: error.issues[0]?.message || 'Invalid input' } },
        { status: 400 }
      )
    }
    console.error('Assessment POST route failed', error)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Unable to save assessment step' } },
      { status: 500 }
    )
  }
}

function assessmentToProfileUpdates(assessment: Assessment, userId: string) {
  const updates: Record<string, unknown> = {
    id: userId,
  }

  if (assessment.step1) {
    updates.hunter_name = assessment.step1.hunter_name
    updates.age = assessment.step1.age
    updates.timezone = assessment.step1.timezone
    updates.preferred_units = assessment.step1.preferred_units
  }
  if (assessment.step2) {
    updates.height_cm = assessment.step2.height_cm ?? null
    updates.weight_kg = assessment.step2.weight_kg ?? null
  }
  if (assessment.step3) {
    updates.fitness_level = assessment.step3.fitness_level
    updates.training_experience = assessment.step3.training_experience
    updates.current_activity = assessment.step3.current_activity
  }
  if (assessment.step4) {
    updates.self_reported_strength = assessment.step4.self_reported_strength ?? null
    updates.comfortable_variants = assessment.step4.comfortable_variants ?? null
  }
  if (assessment.step5) {
    updates.equipment = assessment.step5.equipment ?? null
    updates.training_location = assessment.step5.training_location ?? null
    updates.movement_preferences = assessment.step5.movement_preferences ?? null
    updates.disliked_exercises = assessment.step5.disliked_exercises ?? null
  }
  if (assessment.step6) {
    updates.total_daily_time_minutes = assessment.step6.total_daily_time_minutes ?? null
    updates.workout_time_budget_minutes = assessment.step6.workout_time_budget_minutes ?? null
    updates.preferred_training_days = assessment.step6.preferred_training_days ?? null
    updates.rest_day_preferences = assessment.step6.rest_day_preferences ?? null
  }
  if (assessment.step7) {
    updates.typical_sleep_time = assessment.step7.typical_sleep_time ?? null
    updates.typical_wake_time = assessment.step7.typical_wake_time ?? null
    updates.sleep_quality = assessment.step7.sleep_quality ?? null
  }
  if (assessment.step8) {
    updates.fitness_goals = assessment.step8.fitness_goals ?? null
    updates.goal_priorities = assessment.step8.goal_priorities ?? null
    updates.goal_time_horizon = assessment.step8.goal_time_horizon ?? null
  }
  if (assessment.step9) {
    updates.dietary_preferences = assessment.step9.dietary_preferences ?? null
    updates.food_allergies = assessment.step9.food_allergies ?? null
  }
  if (assessment.step10) {
    updates.injuries = assessment.step10.injuries ?? null
    updates.pain_notes = assessment.step10.pain_notes ?? null
    updates.physical_limitations = assessment.step10.physical_limitations ?? null
    updates.movements_to_avoid = assessment.step10.movements_to_avoid ?? null
    updates.professional_restrictions = assessment.step10.professional_restrictions ?? null
  }
  if (assessment.step11) {
    updates.personal_dev_goals = assessment.step11.personal_dev_goals ?? null
  }

  return updates
}
