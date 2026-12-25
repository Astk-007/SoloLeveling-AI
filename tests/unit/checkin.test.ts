import { describe, expect, it, afterEach, beforeEach } from 'vitest'
import { getDb, closeDb, runMigrations } from '@/lib/db'
import { upsertCheckIn, getCheckIn } from '@/modules/readiness/repository'
import { calculateReadinessScore } from '@/modules/readiness/service'
import {
  CheckInSchema,
  ReadinessScoreSchema,
  type CheckIn,
  type ReadinessScore,
} from '@/modules/readiness/types'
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
  db.prepare(
    `INSERT INTO hunter_profiles (
      id, hunter_name, age, sex, timezone, preferred_units, height_cm, weight_kg,
      fitness_level, training_experience, current_activity, workout_time_budget_minutes
    ) VALUES (?, ?, 30, 'male', 'UTC', 'metric', 175, 75,
      'beginner', 'none', 'sedentary', 60)`
  ).run(id, hunterName)
}

beforeEach(() => {
  testDbPath = path.join(os.tmpdir(), `ascension-checkin-test-${randomBytes(8).toString('hex')}.db`)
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

describe('CheckInSchema — valid check-in submissions', () => {
  it('accepts a complete valid check-in', () => {
    const result = CheckInSchema.safeParse({
      energy_level: 4,
      sleep_duration_minutes: 480,
      sleep_quality: 4,
      soreness_level: 2,
      fatigue_level: 3,
      mood: 4,
      available_time_minutes: 60,
      previous_session_feedback: 'appropriate',
    })
    expect(result.success).toBe(true)
  })

  it('accepts all fields at minimum values', () => {
    const result = CheckInSchema.safeParse({
      energy_level: 1,
      sleep_duration_minutes: 240,
      sleep_quality: 1,
      soreness_level: 5,
      fatigue_level: 5,
      mood: 1,
      available_time_minutes: 15,
    })
    expect(result.success).toBe(true)
  })

  it('accepts optional fields omitted', () => {
    const result = CheckInSchema.safeParse({
      energy_level: 3,
      sleep_duration_minutes: 420,
      sleep_quality: 3,
      soreness_level: 3,
      fatigue_level: 3,
      mood: 3,
      available_time_minutes: 45,
    })
    expect(result.success).toBe(true)
  })

  it('accepts energy_level exactly 5', () => {
    const result = CheckInSchema.safeParse({
      energy_level: 5,
      sleep_duration_minutes: 540,
      sleep_quality: 5,
      soreness_level: 1,
      fatigue_level: 1,
      mood: 5,
      available_time_minutes: 90,
    })
    expect(result.success).toBe(true)
  })
})

describe('CheckInSchema — invalid check-in submissions', () => {
  const base = {
    energy_level: 3,
    sleep_duration_minutes: 420,
    sleep_quality: 3,
    soreness_level: 3,
    fatigue_level: 3,
    mood: 3,
    available_time_minutes: 45,
  }

  it('rejects energy_level below 1', () => {
    const result = CheckInSchema.safeParse({ ...base, energy_level: 0 })
    expect(result.success).toBe(false)
  })

  it('rejects energy_level above 5', () => {
    const result = CheckInSchema.safeParse({ ...base, energy_level: 6 })
    expect(result.success).toBe(false)
  })

  it('rejects negative sleep_duration_minutes', () => {
    const result = CheckInSchema.safeParse({ ...base, sleep_duration_minutes: -5 })
    expect(result.success).toBe(false)
  })

  it('rejects sleep_quality below 1', () => {
    const result = CheckInSchema.safeParse({ ...base, sleep_quality: 0 })
    expect(result.success).toBe(false)
  })

  it('rejects sleep_quality above 5', () => {
    const result = CheckInSchema.safeParse({ ...base, sleep_quality: 6 })
    expect(result.success).toBe(false)
  })

  it('rejects soreness_level below 1', () => {
    const result = CheckInSchema.safeParse({ ...base, soreness_level: 0 })
    expect(result.success).toBe(false)
  })

  it('rejects available_time_minutes of 0', () => {
    const result = CheckInSchema.safeParse({ ...base, available_time_minutes: 0 })
    expect(result.success).toBe(false)
  })

  it('rejects invalid previous_session_feedback', () => {
    const result = CheckInSchema.safeParse({ ...base, previous_session_feedback: 'invalid' })
    expect(result.success).toBe(false)
  })
})

describe('upsertCheckIn — duplicate handling and persistence', () => {
  it('creates a check-in for a new hunter', async () => {
    const db = getDb()
    runMigrations(db)
    const id = makeHunterId()
    createUsersRow(db, id, 'New Hunter')

    const checkIn: CheckIn = {
      sleep_duration_minutes: 480,
      sleep_quality: 4,
      energy_level: 4,
      fatigue_level: 2,
      soreness_level: 2,
      available_time_minutes: 60,
      previous_session_feedback: 'appropriate',
    }

    const created = await upsertCheckIn(id, '2026-01-15', checkIn)
    expect(created.hunter_id).toBe(id)
    expect(created.local_date).toBe('2026-01-15')

    const row = db.prepare('SELECT * FROM daily_checkins WHERE id = ?').get(created.id) as Record<string, unknown>
    expect(row).toBeDefined()
    expect(row.hunter_id).toBe(id)
  })

  it('upserts an existing check-in (same hunter + date overwrites)', async () => {
    const db = getDb()
    runMigrations(db)
    const id = makeHunterId()
    createUsersRow(db, id, 'Dup Hunter')

    const checkIn: CheckIn = {
      sleep_duration_minutes: 420,
      sleep_quality: 3,
      energy_level: 3,
      fatigue_level: 3,
      soreness_level: 3,
      available_time_minutes: 45,
    }

    await upsertCheckIn(id, '2026-01-15', checkIn)
    const updated = await upsertCheckIn(id, '2026-01-15', { ...checkIn, energy_level: 5 })

    expect(updated.energy_level).toBe(5)

    // Should be exactly one row (upsert, not duplicate insert)
    const count = db.prepare('SELECT COUNT(*) as c FROM daily_checkins WHERE hunter_id = ? AND local_date = ?').get(id, '2026-01-15') as Record<string, number>
    expect(count.c).toBe(1)
  })

  it('allows different hunters to have check-ins on the same date', async () => {
    const db = getDb()
    runMigrations(db)
    const id1 = makeHunterId()
    const id2 = makeHunterId()
    createUsersRow(db, id1, 'Hunter A')
    createUsersRow(db, id2, 'Hunter B')

    const checkInA: CheckIn = {
      sleep_duration_minutes: 420,
      sleep_quality: 3,
      energy_level: 3,
      fatigue_level: 3,
      soreness_level: 3,
      available_time_minutes: 45,
    }

    const checkInB: CheckIn = {
      sleep_duration_minutes: 480,
      sleep_quality: 4,
      energy_level: 5,
      fatigue_level: 1,
      soreness_level: 1,
      available_time_minutes: 60,
    }

    await upsertCheckIn(id1, '2026-01-15', checkInA)
    await upsertCheckIn(id2, '2026-01-15', checkInB)

    const rowA = db.prepare('SELECT energy_level FROM daily_checkins WHERE hunter_id = ?').get(id1) as Record<string, number>
    const rowB = db.prepare('SELECT energy_level FROM daily_checkins WHERE hunter_id = ?').get(id2) as Record<string, number>
    expect(rowA.energy_level).toBe(3)
    expect(rowB.energy_level).toBe(5)
  })

  it('stores timestamps as ISO strings', async () => {
    const db = getDb()
    runMigrations(db)
    const id = makeHunterId()
    createUsersRow(db, id, 'Timestamp Hunter')

    const checkIn: CheckIn = {
      sleep_duration_minutes: 420,
      sleep_quality: 3,
      energy_level: 3,
      fatigue_level: 3,
      soreness_level: 3,
      available_time_minutes: 45,
    }

    await upsertCheckIn(id, '2026-01-15', checkIn)
    const row = db.prepare('SELECT created_at FROM daily_checkins WHERE hunter_id = ? AND local_date = ?').get(id, '2026-01-15') as Record<string, string>
    expect(row.created_at).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/)
  })
})

describe('readiness calculation from SQLite data', () => {
  it('computes readiness from a stored check-in', async () => {
    const db = getDb()
    runMigrations(db)
    const id = makeHunterId()
    createUsersRow(db, id, 'Readiness Hunter')

    const checkInInput: CheckIn = {
      sleep_duration_minutes: 480,
      sleep_quality: 4,
      energy_level: 4,
      fatigue_level: 2,
      soreness_level: 2,
      available_time_minutes: 60,
      previous_session_feedback: 'appropriate',
    }

    await upsertCheckIn(id, '2026-01-15', checkInInput)
    const stored = await getCheckIn(id, '2026-01-15')
    expect(stored).not.toBeNull()

    // Transform null DB values to undefined/empty for Zod-compatible input
    const scoreInput = {
      ...stored!,
      current_pain: stored!.current_pain ?? undefined,
      changed_limitations: stored!.changed_limitations ?? [],
      previous_session_feedback: stored!.previous_session_feedback ?? undefined,
    }
    const score = calculateReadinessScore(scoreInput)
    expect(score.overall).toBeGreaterThan(0)
    expect(score.overall).toBeLessThanOrEqual(100)
    expect(Array.isArray(score.flags)).toBe(true)
  })

  it('getCheckIn returns null for hunter with no check-ins', async () => {
    const db = getDb()
    runMigrations(db)
    const id = makeHunterId()
    createUsersRow(db, id, 'No Checkin Hunter')

    const stored = await getCheckIn(id, '2026-01-15')
    expect(stored).toBeNull()
  })

  it('ReadinessScoreSchema validates a readiness score object', () => {
    const score: ReadinessScore = {
      overall: 82,
      sleep: 80,
      energy: 85,
      fatigue: 70,
      soreness: 75,
      pain_penalty: 0,
      time_factor: 1,
      flags: ['good_sleep'],
      missing_fields: [],
      uncertainty_score: 0,
    }
    const result = ReadinessScoreSchema.safeParse(score)
    expect(result.success).toBe(true)
  })
})
