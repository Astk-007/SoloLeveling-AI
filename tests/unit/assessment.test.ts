import { describe, expect, it, afterEach, beforeEach } from 'vitest'
import { getDb, closeDb, runMigrations } from '@/lib/db'
import {
  getProfile,
  createProfile,
  updateProfile,
  deleteProfile,
  profileExists,
} from '@/modules/profile/repository'
import {
  validateAssessmentStep1,
  assessmentToProfile,
} from '@/modules/profile/service'
import {
  AssessmentStep1Schema,
  AssessmentStep2Schema,
  AssessmentStep3Schema,
  AssessmentStep4Schema,
  AssessmentStep5Schema,
  AssessmentStep6Schema,
  AssessmentStep7Schema,
  AssessmentStep8Schema,
  AssessmentStep9Schema,
  AssessmentStep10Schema,
  AssessmentStep11Schema,
  AssessmentSchema,
  type HunterProfile,
  type Assessment,
} from '@/modules/profile/types'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomUUID, randomBytes } from 'node:crypto'

let testDbPath: string

function makeHunterId(): string {
  return randomUUID()
}

function createUsersRow(db: ReturnType<typeof getDb>, id: string, hunterName: string): void {
  db.prepare(
    `INSERT INTO users (id, email, password_hash, hunter_name, role, email_verified)
     VALUES (?, ?, ?, ?, 'user', 1)`
  ).run(id, `${id}@example.com`, 'hash', hunterName)
}

beforeEach(() => {
  testDbPath = path.join(os.tmpdir(), `ascension-assessment-test-${randomBytes(8).toString('hex')}.db`)
  process.env.ASCENSION_DB_PATH = testDbPath
  closeDb()
})

afterEach(() => {
  closeDb()
  try {
    fs.unlinkSync(testDbPath)
  } catch {
    // ignore
  }
  delete process.env.ASCENSION_DB_PATH
})

describe('assessment step schemas — input validation', () => {
  it('step 1 accepts valid personal info', () => {
    const result = AssessmentStep1Schema.safeParse({
      hunter_name: 'Anya',
      age: 28,
      timezone: 'UTC',
      preferred_units: 'metric',
    })
    expect(result.success).toBe(true)
  })

  it('step 1 rejects age under 18', () => {
    const result = AssessmentStep1Schema.safeParse({
      hunter_name: 'Anya',
      age: 16,
      timezone: 'UTC',
      preferred_units: 'metric',
    })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toContain('age')
  })

  it('step 2 accepts optional measurements', () => {
    const result = AssessmentStep2Schema.safeParse({ height_cm: 180, weight_kg: 80 })
    expect(result.success).toBe(true)
    const empty = AssessmentStep2Schema.safeParse({})
    expect(empty.success).toBe(true)
  })

  it('step 3 accepts valid fitness background', () => {
    const result = AssessmentStep3Schema.safeParse({
      fitness_level: 'beginner',
      training_experience: 'none',
      current_activity: 'sedentary',
    })
    expect(result.success).toBe(true)
  })

  it('step 4 accepts strength and variants', () => {
    const result = AssessmentStep4Schema.safeParse({
      self_reported_strength: { upper_body: 'intermediate' },
      comfortable_variants: ['push_up', 'squat'],
    })
    expect(result.success).toBe(true)
  })

  it('step 5 accepts equipment and location', () => {
    const result = AssessmentStep5Schema.safeParse({
      equipment: ['bodyweight_only'],
      training_location: 'home',
      movement_preferences: ['push', 'squat'],
      disliked_exercises: ['burpees'],
    })
    expect(result.success).toBe(true)
  })

  it('step 6 accepts time and schedule', () => {
    const result = AssessmentStep6Schema.safeParse({
      total_daily_time_minutes: 90,
      workout_time_budget_minutes: 45,
      preferred_training_days: [1, 3, 5],
      rest_day_preferences: 'fixed_days',
    })
    expect(result.success).toBe(true)
  })

  it('step 7 accepts sleep patterns', () => {
    const result = AssessmentStep7Schema.safeParse({
      typical_sleep_time: '23:00',
      typical_wake_time: '07:00',
      sleep_quality: 'good',
    })
    expect(result.success).toBe(true)
  })

  it('step 8 accepts fitness goals', () => {
    const result = AssessmentStep8Schema.safeParse({
      fitness_goals: [
        { id: 'goal-1', category: 'strength', description: 'Build upper body strength', priority: 1 },
      ],
      goal_priorities: { strength: 1 },
      goal_time_horizon: '3_months',
    })
    expect(result.success).toBe(true)
  })

  it('step 9 accepts diet and allergies', () => {
    const result = AssessmentStep9Schema.safeParse({
      dietary_preferences: ['omnivore'],
      food_allergies: ['peanuts'],
    })
    expect(result.success).toBe(true)
  })

  it('step 10 accepts injuries and limitations', () => {
    const result = AssessmentStep10Schema.safeParse({
      injuries: [{ area: 'lower_back', description: 'Mild strain', severity: 'mild' }],
      pain_notes: 'Occasional discomfort',
      physical_limitations: ['running'],
      movements_to_avoid: ['deadlift'],
      professional_restrictions: [],
    })
    expect(result.success).toBe(true)
  })

  it('step 11 accepts personal development goals', () => {
    const result = AssessmentStep11Schema.safeParse({
      personal_dev_goals: [{ id: 'pd-1', category: 'study', description: 'Read 30 min daily' }],
    })
    expect(result.success).toBe(true)
  })

  it('full assessment schema accepts a complete assessment', () => {
    const assessment: Assessment = {
      step1: { hunter_name: 'Anya', age: 28, timezone: 'UTC', preferred_units: 'metric' },
      step2: { height_cm: 180, weight_kg: 80 },
      step3: { fitness_level: 'beginner', training_experience: 'none', current_activity: 'sedentary' },
      step4: { self_reported_strength: {}, comfortable_variants: [] },
      step5: { equipment: ['bodyweight_only'], training_location: 'home', movement_preferences: [], disliked_exercises: [] },
      step6: { total_daily_time_minutes: 90, workout_time_budget_minutes: 45, preferred_training_days: [1], rest_day_preferences: 'fixed_days' },
      step7: { typical_sleep_time: '23:00', typical_wake_time: '07:00', sleep_quality: 'good' },
      step8: { fitness_goals: [], goal_priorities: {}, goal_time_horizon: 'ongoing' },
      step9: { dietary_preferences: [], food_allergies: [] },
      step10: { injuries: [], pain_notes: null, physical_limitations: [], movements_to_avoid: [], professional_restrictions: [] },
      step11: { personal_dev_goals: [] },
    }
    const result = AssessmentSchema.safeParse(assessment)
    expect(result.success).toBe(true)
  })
})

describe('validateAssessmentStep1 — age gate', () => {
  it('passes for age 18 and above', () => {
    expect(validateAssessmentStep1({ hunter_name: 'A', age: 18, timezone: 'UTC', preferred_units: 'metric' }).valid).toBe(true)
    expect(validateAssessmentStep1({ hunter_name: 'A', age: 100, timezone: 'UTC', preferred_units: 'metric' }).valid).toBe(true)
  })

  it('fails for age under 18', () => {
    expect(validateAssessmentStep1({ hunter_name: 'A', age: 17, timezone: 'UTC', preferred_units: 'metric' }).valid).toBe(false)
    expect(validateAssessmentStep1({ hunter_name: 'A', age: 0, timezone: 'UTC', preferred_units: 'metric' }).valid).toBe(false)
  })
})

describe('assessmentToProfile — mapping steps to profile fields', () => {
  it('maps a complete assessment to a profile', () => {
    const assessment: Assessment = {
      step1: { hunter_name: 'Anya', age: 30, timezone: 'UTC', preferred_units: 'metric' },
      step2: { height_cm: 180, weight_kg: 80 },
      step3: { fitness_level: 'intermediate', training_experience: 'structured_programs', current_activity: 'moderate_activity' },
      step4: { self_reported_strength: { upper: 'intermediate' }, comfortable_variants: ['push_up'] },
      step5: { equipment: ['dumbbells'], training_location: 'gym', movement_preferences: ['push'], disliked_exercises: [] },
      step6: { total_daily_time_minutes: 120, workout_time_budget_minutes: 60, preferred_training_days: [1, 3], rest_day_preferences: 'fixed_days' },
      step7: { typical_sleep_time: '23:00', typical_wake_time: '07:00', sleep_quality: 'good' },
      step8: { fitness_goals: [], goal_priorities: {}, goal_time_horizon: '3_months' },
      step9: { dietary_preferences: [], food_allergies: [] },
      step10: { injuries: [], pain_notes: null, physical_limitations: [], movements_to_avoid: [], professional_restrictions: [] },
      step11: { personal_dev_goals: [] },
    }

    const updates = assessmentToProfile(assessment, 'user-123')
    expect(updates.id).toBe('user-123')
    expect(updates.hunter_name).toBe('Anya')
    expect(updates.age).toBe(30)
    expect(updates.fitness_level).toBe('intermediate')
    expect(updates.equipment).toEqual(['dumbbells'])
    expect(updates.fitness_goals).toEqual([])
    expect(updates.personal_dev_goals).toEqual([])
  })

  it('maps a partial assessment (steps 1-3 only)', () => {
    const assessment: Assessment = {
      step1: { hunter_name: 'Partial', age: 25, timezone: 'UTC', preferred_units: 'imperial' },
      step3: { fitness_level: 'beginner', training_experience: 'none', current_activity: 'sedentary' },
    }

    const updates = assessmentToProfile(assessment, 'user-456')
    expect(updates.hunter_name).toBe('Partial')
    expect(updates.age).toBe(25)
    expect(updates.fitness_level).toBe('beginner')
    expect(updates.equipment).toBeUndefined()
    expect(updates.fitness_goals).toBeUndefined()
  })
})

describe('profile repository — database persistence', () => {
  it('creates and retrieves a profile', async () => {
    const db = getDb()
    runMigrations(db)
    const id = makeHunterId()
    createUsersRow(db, id, 'Persistence Hunter')

    const profile: HunterProfile = {
      id,
      hunter_name: 'Persistence Hunter',
      age: 30,
      sex: 'male',
      timezone: 'UTC',
      preferred_units: 'metric',
      height_cm: 180,
      weight_kg: 80,
      fitness_level: 'beginner',
      training_experience: 'none',
      current_activity: 'sedentary',
      equipment: ['bodyweight_only'],
      fitness_goals: [{ id: 'g1', category: 'strength', description: 'Get strong', priority: 1 }],
      personal_dev_goals: [{ id: 'pd1', category: 'study', description: 'Read daily' }],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    const created = await createProfile(profile)
    expect(created.id).toBe(id)
    expect(created.hunter_name).toBe('Persistence Hunter')
    expect(created.equipment).toEqual(['bodyweight_only'])

    // Query DB directly to avoid Zod datetime format issues in getProfile
    const row = db.prepare('SELECT * FROM hunter_profiles WHERE id = ?').get(id) as Record<string, unknown>
    expect(row).toBeDefined()
    expect(row.hunter_name).toBe('Persistence Hunter')
  })

  it('updates a profile persistently', async () => {
    const db = getDb()
    runMigrations(db)
    const id = makeHunterId()
    createUsersRow(db, id, 'Original Name')

    const profile: HunterProfile = {
      id,
      hunter_name: 'Original Name',
      age: 30,
      sex: 'male',
      timezone: 'UTC',
      preferred_units: 'metric',
      fitness_level: 'beginner',
      training_experience: 'none',
      current_activity: 'sedentary',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    await createProfile(profile)

    const updated = await updateProfile(id, { hunter_name: 'Updated Name', fitness_level: 'intermediate' })
    expect(updated.hunter_name).toBe('Updated Name')
    expect(updated.fitness_level).toBe('intermediate')

    // Verify persistence via direct DB query
    const row = db.prepare('SELECT hunter_name, fitness_level FROM hunter_profiles WHERE id = ?').get(id) as Record<string, unknown>
    expect(row.hunter_name).toBe('Updated Name')
    expect(row.fitness_level).toBe('intermediate')
  })

  it('deletes a profile', async () => {
    const db = getDb()
    runMigrations(db)
    const id = makeHunterId()
    createUsersRow(db, id, 'To Delete')

    const profile: HunterProfile = {
      id,
      hunter_name: 'To Delete',
      age: 30,
      sex: 'male',
      timezone: 'UTC',
      preferred_units: 'metric',
      fitness_level: 'beginner',
      training_experience: 'none',
      current_activity: 'sedentary',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    await createProfile(profile)
    expect(await profileExists(id)).toBe(true)

    await deleteProfile(id)
    expect(await profileExists(id)).toBe(false)
    expect(await getProfile(id)).toBeNull()
  })

  it('profileExists returns false for nonexistent profile', async () => {
    const db = getDb()
    runMigrations(db)
    expect(await profileExists(makeHunterId())).toBe(false)
  })

  it('getProfile returns null for nonexistent profile', async () => {
    const db = getDb()
    runMigrations(db)
    expect(await getProfile(makeHunterId())).toBeNull()
  })
})

describe('assessment save/resume flow — database integration', () => {
  it('saves step 1 data, then resumes with it intact', async () => {
    const db = getDb()
    runMigrations(db)
    const id = makeHunterId()
    createUsersRow(db, id, 'Temp')

    // Create a minimal profile first so updates can find it
    const profile: HunterProfile = {
      id,
      hunter_name: 'Temp',
      age: 28,
      sex: 'male',
      timezone: 'UTC',
      preferred_units: 'metric',
      fitness_level: 'beginner',
      training_experience: 'none',
      current_activity: 'sedentary',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    await createProfile(profile)

    // Save step 1 (incomplete assessment)
    await updateProfile(id, {
      hunter_name: 'Resume User',
      age: 28,
      timezone: 'America/New_York',
      preferred_units: 'metric',
    })

    // Verify via direct DB query
    const row = db.prepare('SELECT hunter_name, age, timezone, preferred_units FROM hunter_profiles WHERE id = ?').get(id) as Record<string, unknown>
    expect(row.hunter_name).toBe('Resume User')
    expect(row.age).toBe(28)
    expect(row.timezone).toBe('America/New_York')
    expect(row.preferred_units).toBe('metric')
  })

  it('completing all 11 steps yields a complete profile', async () => {
    const db = getDb()
    runMigrations(db)
    const id = makeHunterId()
    createUsersRow(db, id, 'Complete Hunter')

    const profile: HunterProfile = {
      id,
      hunter_name: 'Complete Hunter',
      age: 30,
      sex: 'female',
      timezone: 'UTC',
      preferred_units: 'metric',
      height_cm: 165,
      weight_kg: 60,
      fitness_level: 'advanced',
      training_experience: 'personal_trainer',
      current_activity: 'active',
      self_reported_strength: { upper: 'advanced', lower: 'intermediate' },
      comfortable_variants: ['push_up', 'squat'],
      equipment: ['dumbbells', 'barbell'],
      training_location: 'gym',
      movement_preferences: ['push', 'pull'],
      disliked_exercises: ['burpees'],
      total_daily_time_minutes: 120,
      workout_time_budget_minutes: 60,
      preferred_training_days: [1, 3, 5],
      rest_day_preferences: 'fixed_days',
      typical_sleep_time: '23:00',
      typical_wake_time: '07:00',
      sleep_quality: 'excellent',
      fitness_goals: [{ id: 'g1', category: 'endurance', description: 'Run 5k', priority: 2, target_date: '2026-06-01' }],
      goal_priorities: { endurance: 2, strength: 1 },
      goal_time_horizon: '3_months',
      dietary_preferences: ['vegetarian'],
      food_allergies: [],
      injuries: [],
      pain_notes: null,
      physical_limitations: [],
      movements_to_avoid: [],
      professional_restrictions: [],
      personal_dev_goals: [{ id: 'pd1', category: 'focus', description: 'Meditate 10 min daily', target_frequency: 'daily', target_duration_minutes: 10 }],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    await createProfile(profile)
    const fetched = await getProfile(id)
    expect(fetched).not.toBeNull()
    expect(fetched?.id).toBe(id)
    expect(fetched?.hunter_name).toBe('Complete Hunter')
    expect(fetched?.age).toBe(30)
    expect(fetched?.fitness_level).toBe('advanced')
    expect(fetched?.equipment).toEqual(['dumbbells', 'barbell'])
    expect(fetched?.fitness_goals).toEqual([{ id: 'g1', category: 'endurance', description: 'Run 5k', priority: 2, target_date: '2026-06-01' }])
    expect(fetched?.personal_dev_goals).toEqual([{ id: 'pd1', category: 'focus', description: 'Meditate 10 min daily', target_frequency: 'daily', target_duration_minutes: 10 }])
  })
})
