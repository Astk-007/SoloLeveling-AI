import { getDb, runMigrations, serializeJson, deserializeJson } from '@/lib/db'
import { HunterProfile, HunterProfileSchema } from './types'

function toDbProfilePayload(profile: Partial<HunterProfile>) {
  const { gender, ...rest } = profile
  return {
    ...rest,
    ...(rest.sex === undefined && gender !== undefined ? { sex: gender } : {}),
  }
}

export async function getProfile(hunterId: string): Promise<HunterProfile | null> {
  const db = getDb()
  runMigrations(db)

  const row = db
    .prepare('SELECT * FROM hunter_profiles WHERE id = ?')
    .get(hunterId) as Record<string, unknown> | undefined

  if (!row) return null

  const profile: Record<string, unknown> = {
    ...row,
    self_reported_strength: deserializeJson(row.self_reported_strength as string | null),
    comfortable_variants: deserializeJson(row.comfortable_variants as string | null),
    equipment: deserializeJson(row.equipment as string | null),
    movement_preferences: deserializeJson(row.movement_preferences as string | null),
    disliked_exercises: deserializeJson(row.disliked_exercises as string | null),
    preferred_training_days: deserializeJson(row.preferred_training_days as string | null),
    fitness_goals: deserializeJson(row.fitness_goals as string | null),
    goal_priorities: deserializeJson(row.goal_priorities as string | null),
    dietary_preferences: deserializeJson(row.dietary_preferences as string | null),
    food_allergies: deserializeJson(row.food_allergies as string | null),
    injuries: deserializeJson(row.injuries as string | null),
    physical_limitations: deserializeJson(row.physical_limitations as string | null),
    movements_to_avoid: deserializeJson(row.movements_to_avoid as string | null),
    professional_restrictions: deserializeJson(row.professional_restrictions as string | null),
    personal_dev_goals: deserializeJson(row.personal_dev_goals as string | null),
  }

  return HunterProfileSchema.parse(profile)
}

export async function createProfile(profile: HunterProfile): Promise<HunterProfile> {
  const db = getDb()
  runMigrations(db)

  const payload = toDbProfilePayload(profile)

  const insert = db.prepare(
    `INSERT INTO hunter_profiles (
      id, hunter_name, age, sex, timezone, preferred_units, height_cm, weight_kg,
      fitness_level, training_experience, current_activity, self_reported_strength,
      comfortable_variants, equipment, training_location, movement_preferences,
      disliked_exercises, total_daily_time_minutes, workout_time_budget_minutes,
      preferred_training_days, rest_day_preferences, typical_sleep_time, typical_wake_time,
      sleep_quality, fitness_goals, goal_priorities, goal_time_horizon,
      dietary_preferences, food_allergies, injuries, pain_notes,
      physical_limitations, movements_to_avoid, professional_restrictions,
      personal_dev_goals, created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    )`
  )

  const now = new Date().toISOString()
  insert.run(
    payload.id,
    payload.hunter_name,
    payload.age,
    payload.sex ?? null,
    payload.timezone,
    payload.preferred_units,
    payload.height_cm ?? null,
    payload.weight_kg ?? null,
    payload.fitness_level,
    payload.training_experience,
    payload.current_activity,
    serializeJson(payload.self_reported_strength),
    serializeJson(payload.comfortable_variants),
    serializeJson(payload.equipment),
    payload.training_location ?? null,
    serializeJson(payload.movement_preferences),
    serializeJson(payload.disliked_exercises),
    payload.total_daily_time_minutes ?? null,
    payload.workout_time_budget_minutes ?? null,
    serializeJson(payload.preferred_training_days),
    payload.rest_day_preferences ?? null,
    payload.typical_sleep_time ?? null,
    payload.typical_wake_time ?? null,
    payload.sleep_quality ?? null,
    serializeJson(payload.fitness_goals),
    serializeJson(payload.goal_priorities),
    payload.goal_time_horizon ?? null,
    serializeJson(payload.dietary_preferences),
    serializeJson(payload.food_allergies),
    serializeJson(payload.injuries),
    payload.pain_notes ?? null,
    serializeJson(payload.physical_limitations),
    serializeJson(payload.movements_to_avoid),
    serializeJson(payload.professional_restrictions),
    serializeJson(payload.personal_dev_goals),
    now,
    now
  )

  const created = await getProfile(profile.id)
  if (!created) {
    throw new Error('Failed to create profile')
  }
  return created
}

export async function updateProfile(hunterId: string, updates: Partial<HunterProfile>): Promise<HunterProfile> {
  const db = getDb()
  runMigrations(db)

  const payload = toDbProfilePayload(updates)

  const setClauses: string[] = []
  const values: unknown[] = []

  const fields: Record<string, unknown> = {
    hunter_name: payload.hunter_name,
    age: payload.age,
    sex: payload.sex,
    timezone: payload.timezone,
    preferred_units: payload.preferred_units,
    height_cm: payload.height_cm,
    weight_kg: payload.weight_kg,
    fitness_level: payload.fitness_level,
    training_experience: payload.training_experience,
    current_activity: payload.current_activity,
    self_reported_strength: serializeJson(payload.self_reported_strength),
    comfortable_variants: serializeJson(payload.comfortable_variants),
    equipment: serializeJson(payload.equipment),
    training_location: payload.training_location,
    movement_preferences: serializeJson(payload.movement_preferences),
    disliked_exercises: serializeJson(payload.disliked_exercises),
    total_daily_time_minutes: payload.total_daily_time_minutes,
    workout_time_budget_minutes: payload.workout_time_budget_minutes,
    preferred_training_days: serializeJson(payload.preferred_training_days),
    rest_day_preferences: payload.rest_day_preferences,
    typical_sleep_time: payload.typical_sleep_time,
    typical_wake_time: payload.typical_wake_time,
    sleep_quality: payload.sleep_quality,
    fitness_goals: serializeJson(payload.fitness_goals),
    goal_priorities: serializeJson(payload.goal_priorities),
    goal_time_horizon: payload.goal_time_horizon,
    dietary_preferences: serializeJson(payload.dietary_preferences),
    food_allergies: serializeJson(payload.food_allergies),
    injuries: serializeJson(payload.injuries),
    pain_notes: payload.pain_notes,
    physical_limitations: serializeJson(payload.physical_limitations),
    movements_to_avoid: serializeJson(payload.movements_to_avoid),
    professional_restrictions: serializeJson(payload.professional_restrictions),
    personal_dev_goals: serializeJson(payload.personal_dev_goals),
    updated_at: new Date().toISOString(),
  }

  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) {
      setClauses.push(`${key} = ?`)
      values.push(value)
    }
  }

  if (setClauses.length === 0) {
    const existing = await getProfile(hunterId)
    if (!existing) throw new Error('Profile not found')
    return existing
  }

  values.push(hunterId)
  db.prepare(`UPDATE hunter_profiles SET ${setClauses.join(', ')} WHERE id = ?`).run(...values)

  const updated = await getProfile(hunterId)
  if (!updated) throw new Error('Profile not found')
  return updated
}

export async function deleteProfile(hunterId: string): Promise<void> {
  const db = getDb()
  runMigrations(db)

  db.prepare('DELETE FROM hunter_profiles WHERE id = ?').run(hunterId)
}

export async function profileExists(hunterId: string): Promise<boolean> {
  const db = getDb()
  runMigrations(db)

  const row = db
    .prepare('SELECT id FROM hunter_profiles WHERE id = ?')
    .get(hunterId) as { id: string } | undefined

  return !!row
}
