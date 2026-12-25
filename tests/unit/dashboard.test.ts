import { describe, expect, it, afterEach, beforeEach } from 'vitest'
import { getDb, closeDb, runMigrations } from '@/lib/db'
import { upsertCheckIn, getCheckIn } from '@/modules/readiness/repository'
import { calculateReadinessScore } from '@/modules/readiness/service'
import { validateSession } from '@/lib/auth'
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
  testDbPath = path.join(os.tmpdir(), `ascension-dashboard-test-${randomBytes(8).toString('hex')}.db`)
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

describe('dashboard — SQLite data retrieval', () => {
  it('retrieves check-in and readiness from SQLite', async () => {
    const db = getDb()
    runMigrations(db)
    const id = makeHunterId()
    createUsersRow(db, id, 'Dashboard Hunter')

    await upsertCheckIn(id, '2026-01-15', {
      sleep_duration_minutes: 480,
      sleep_quality: 4,
      energy_level: 4,
      fatigue_level: 2,
      soreness_level: 2,
      available_time_minutes: 60,
      previous_session_feedback: 'appropriate',
    })

    // Verify check-in persisted
    const row = db.prepare('SELECT * FROM daily_checkins WHERE hunter_id = ? AND local_date = ?').get(id, '2026-01-15') as Record<string, unknown>
    expect(row).toBeDefined()
    expect(row.hunter_id).toBe(id)
    expect(row.local_date).toBe('2026-01-15')

    // Verify readiness can be computed from SQLite data
    const stored = await getCheckIn(id, '2026-01-15')
    expect(stored).not.toBeNull()
    const scoreInput = {
      ...stored!,
      current_pain: stored!.current_pain ?? undefined,
      changed_limitations: stored!.changed_limitations ?? [],
      previous_session_feedback: stored!.previous_session_feedback ?? undefined,
    }
    const score = calculateReadinessScore(scoreInput)
    expect(score.overall).toBeGreaterThan(0)
  })

  it('retrieves multiple check-ins ordered by date', async () => {
    const db = getDb()
    runMigrations(db)
    const id = makeHunterId()
    createUsersRow(db, id, 'Multi Hunter')

    await upsertCheckIn(id, '2026-01-13', {
      sleep_duration_minutes: 420, sleep_quality: 3, energy_level: 3,
      fatigue_level: 3, soreness_level: 3, available_time_minutes: 45,
    })
    await upsertCheckIn(id, '2026-01-15', {
      sleep_duration_minutes: 480, sleep_quality: 4, energy_level: 4,
      fatigue_level: 2, soreness_level: 2, available_time_minutes: 60,
    })

    const rows = db.prepare('SELECT * FROM daily_checkins WHERE hunter_id = ? ORDER BY local_date').all(id) as Record<string, unknown>[]
    expect(rows.length).toBe(2)
    expect(rows[0].local_date).toBe('2026-01-13')
    expect(rows[1].local_date).toBe('2026-01-15')
  })
})

describe('dashboard — empty states', () => {
  it('returns empty check-in history for new user', async () => {
    const db = getDb()
    runMigrations(db)
    const id = makeHunterId()
    createUsersRow(db, id, 'New Hunter')

    const rows = db.prepare('SELECT * FROM daily_checkins WHERE hunter_id = ?').all(id)
    expect(rows.length).toBe(0)

    const stored = await getCheckIn(id, '2026-01-15')
    expect(stored).toBeNull()
  })

  it('handles empty hunter_profiles table', async () => {
    const db = getDb()
    runMigrations(db)
    const id = makeHunterId()
    // Create user without a profile
    db.prepare(
      `INSERT INTO users (id, email, password_hash, hunter_name, role, email_verified)
       VALUES (?, ?, ?, ?, 'user', 1)`
    ).run(id, `${id}@example.com`, 'hash', 'No Profile Hunter')

    const profile = db.prepare('SELECT * FROM hunter_profiles WHERE id = ?').get(id)
    expect(profile).toBeUndefined()
  })
})

describe('dashboard — user isolation', () => {
  it('hunter A cannot see hunter B check-ins', async () => {
    const db = getDb()
    runMigrations(db)
    const idA = makeHunterId()
    const idB = makeHunterId()
    createUsersRow(db, idA, 'Hunter A')
    createUsersRow(db, idB, 'Hunter B')

    await upsertCheckIn(idA, '2026-01-15', {
      sleep_duration_minutes: 420, sleep_quality: 3, energy_level: 3,
      fatigue_level: 3, soreness_level: 3, available_time_minutes: 45,
    })

    const rowsA = db.prepare('SELECT * FROM daily_checkins WHERE hunter_id = ?').all(idA)
    const rowsB = db.prepare('SELECT * FROM daily_checkins WHERE hunter_id = ?').all(idB)
    expect(rowsA.length).toBe(1)
    expect(rowsB.length).toBe(0)
  })

  it('readiness is isolated per hunter', async () => {
    const db = getDb()
    runMigrations(db)
    const idA = makeHunterId()
    const idB = makeHunterId()
    createUsersRow(db, idA, 'Isolation A')
    createUsersRow(db, idB, 'Isolation B')

    await upsertCheckIn(idA, '2026-01-15', {
      sleep_duration_minutes: 480, sleep_quality: 4, energy_level: 4,
      fatigue_level: 2, soreness_level: 2, available_time_minutes: 60,
    })

    const storedA = await getCheckIn(idA, '2026-01-15')
    const storedB = await getCheckIn(idB, '2026-01-15')
    expect(storedA).not.toBeNull()
    expect(storedB).toBeNull()

    const scoreInput = {
      ...storedA!,
      current_pain: storedA!.current_pain ?? undefined,
      changed_limitations: storedA!.changed_limitations ?? [],
      previous_session_feedback: storedA!.previous_session_feedback ?? undefined,
    }
    const scoreA = calculateReadinessScore(scoreInput)
    expect(scoreA.overall).toBeGreaterThan(0)
  })
})

describe('dashboard — auth protection (unit level)', () => {
  it('validateSession returns null for invalid token', async () => {
    const db = getDb()
    runMigrations(db)
    expect(validateSession(db, 'nonexistent-token')).toBeNull()
    expect(validateSession(db, '')).toBeNull()
  })
})

describe('dashboard — error handling', () => {
  it('getCheckIn returns null for nonexistent hunter', async () => {
    const db = getDb()
    runMigrations(db)
    const stored = await getCheckIn('nonexistent-hunter-id', '2026-01-15')
    expect(stored).toBeNull()
  })
})
