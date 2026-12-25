import { describe, expect, it, afterEach, beforeEach } from 'vitest'
import { getDb, closeDb, runMigrations } from '@/lib/db'
import { validateSession, createSession, destroySession, createUser, authenticateUser, getUserByEmail } from '@/lib/auth'
import { checkRateLimit } from '@/lib/auth-security'
import type { NextRequest } from 'next/server'
import { CheckInSchema } from '@/modules/readiness/types'
import { HunterProfileSchema, AssessmentStep1Schema } from '@/modules/profile/types'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomUUID, randomBytes } from 'node:crypto'

let testDbPath: string

function makeHunterId(): string {
  return randomUUID()
}

function createHunterWithProfile(db: ReturnType<typeof getDb>, id: string, hunterName: string): void {
  runMigrations(db)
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
  testDbPath = path.join(os.tmpdir(), `ascension-authsec-test-${randomBytes(8).toString('hex')}.db`)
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

describe('authentication — unauthenticated requests', () => {
  it('validateSession returns null with empty token', async () => {
    const db = getDb()
    runMigrations(db)
    expect(validateSession(db, '')).toBeNull()
  })

  it('validateSession returns null for malformed token', async () => {
    const db = getDb()
    runMigrations(db)
    expect(validateSession(db, 'not-a-token')).toBeNull()
    expect(validateSession(db, 'random-string-without-structure')).toBeNull()
  })

  it('validateSession returns null for token of nonexistent user', async () => {
    const db = getDb()
    const id = makeHunterId()
    createHunterWithProfile(db, id, 'Orphan Hunter')
    const { token } = createSession(db, id)

    // Delete the user but keep the session
    db.prepare('DELETE FROM users WHERE id = ?').run(id)

    expect(validateSession(db, token)).toBeNull()
  })
})

describe('authentication — session expiration and destruction', () => {
  it('destroySession removes the session', async () => {
    const db = getDb()
    const id = makeHunterId()
    createHunterWithProfile(db, id, 'Session Destroy')

    const { token } = createSession(db, id)
    expect(validateSession(db, token)).not.toBeNull()

    destroySession(db, token)
    expect(validateSession(db, token)).toBeNull()
  })

  it('validateSession cleans up expired sessions', async () => {
    const db = getDb()
    const id = makeHunterId()
    createHunterWithProfile(db, id, 'Expired Hunter')

    const { token } = createSession(db, id)

    // Manually expire the session in the database
    db.prepare("UPDATE sessions SET expires_at = datetime('now', '-1 day') WHERE user_id = ?").run(id)

    expect(validateSession(db, token)).toBeNull()

    // Session should have been cleaned up
    const remaining = db.prepare('SELECT COUNT(*) as c FROM sessions WHERE user_id = ?').get(id) as { c: number }
    expect(remaining.c).toBe(0)
  })

  it('createSession returns a usable token and session', async () => {
    const db = getDb()
    const id = makeHunterId()
    createHunterWithProfile(db, id, 'Session Create')

    const { token, session } = createSession(db, id)
    expect(token).toBeDefined()
    expect(typeof token).toBe('string')
    expect(token.length).toBeGreaterThan(20)
    expect(session.userId).toBe(id)
    expect(session.expiresAt).toBeDefined()

    const validated = validateSession(db, token)
    expect(validated).not.toBeNull()
    expect(validated!.user.id).toBe(id)
  })
})

describe('authentication — unauthorized user access / data isolation', () => {
  it('user A cannot validate user B session token', async () => {
    const db = getDb()
    const idA = makeHunterId()
    const idB = makeHunterId()
    createHunterWithProfile(db, idA, 'User A')
    createHunterWithProfile(db, idB, 'User B')

    const { token: tokenA } = createSession(db, idA)
    const { token: tokenB } = createSession(db, idB)

    const validatedA = validateSession(db, tokenA)
    const validatedB = validateSession(db, tokenB)

    expect(validatedA?.user.id).toBe(idA)
    expect(validatedB?.user.id).toBe(idB)
    expect(validatedA?.user.id).not.toBe(validatedB?.user.id)
  })

  it('getUserByEmail returns null for nonexistent email', async () => {
    const db = getDb()
    runMigrations(db)
    expect(getUserByEmail(db, 'nonexistent@example.com')).toBeNull()
  })

  it('authenticateUser does not expose password hash', async () => {
    const db = getDb()
    runMigrations(db)
    await createUser(db, {
      email: 'nohash@example.com',
      password: 'secret123',
      hunterName: 'No Hash',
    })

    const user = await authenticateUser(db, 'nohash@example.com', 'secret123')
    expect(user).not.toBeNull()
    // authenticateUser returns SessionUser which intentionally omits password_hash
    expect((user! as unknown as Record<string, unknown>).password_hash).toBeUndefined()
    expect(user!.email).toBe('nohash@example.com')
    expect(user!.id).toBeDefined()
    expect(user!.hunter_name).toBe('No Hash')
  })
})

describe('security — invalid input validation', () => {
  it('check-in schema rejects invalid ratings', () => {
    expect(CheckInSchema.safeParse({ energy_level: 0 }).success).toBe(false)
    expect(CheckInSchema.safeParse({ energy_level: 6 }).success).toBe(false)
    expect(CheckInSchema.safeParse({ fatigue_level: -1 }).success).toBe(false)
    expect(CheckInSchema.safeParse({ sleep_quality: 6 }).success).toBe(false)
    expect(CheckInSchema.safeParse({ sleep_quality: 0 }).success).toBe(false)
    expect(CheckInSchema.safeParse({ sleep_duration_minutes: -5 }).success).toBe(false)
    expect(CheckInSchema.safeParse({ available_time_minutes: 0 }).success).toBe(false)
    expect(CheckInSchema.safeParse({ available_time_minutes: -10 }).success).toBe(false)
  })

  it('check-in schema accepts valid inputs', () => {
    expect(CheckInSchema.safeParse({}).success).toBe(true)
    expect(CheckInSchema.safeParse({ energy_level: 3, fatigue_level: 3 }).success).toBe(true)
    expect(CheckInSchema.safeParse({ sleep_duration_minutes: 480, sleep_quality: 5 }).success).toBe(true)
    expect(CheckInSchema.safeParse({ previous_session_feedback: 'easy' }).success).toBe(true)
    expect(CheckInSchema.safeParse({ previous_session_feedback: 'appropriate' }).success).toBe(true)
    expect(CheckInSchema.safeParse({ previous_session_feedback: 'too_difficult' }).success).toBe(true)
    expect(CheckInSchema.safeParse({ previous_session_feedback: 'none' }).success).toBe(true)
  })

  it('AssessmentStep1 schema validates age', () => {
    expect(AssessmentStep1Schema.safeParse({ hunter_name: 'A', age: 18, timezone: 'UTC', preferred_units: 'metric' }).success).toBe(true)
    expect(AssessmentStep1Schema.safeParse({ hunter_name: 'A', age: 17, timezone: 'UTC', preferred_units: 'metric' }).success).toBe(false)
  })

  it('HunterProfile schema requires id as a string', () => {
    expect(
      HunterProfileSchema.safeParse({
        id: 12345,
        hunter_name: 'X',
        age: 25,
        timezone: 'UTC',
        preferred_units: 'metric',
        fitness_level: 'beginner',
        training_experience: 'none',
        current_activity: 'sedentary',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      }).success
    ).toBe(false)
  })
})

describe('security — rate limiting', () => {
  it('checkRateLimit allows requests under the limit', () => {
    const req = new Request('http://localhost/test', { headers: { 'x-forwarded-for': '1.2.3.4' } }) as unknown as NextRequest
    expect(checkRateLimit(req, 'test-action', 5)).toBe(true)
    expect(checkRateLimit(req, 'test-action', 5)).toBe(true)
    expect(checkRateLimit(req, 'test-action', 5)).toBe(true)
  })

  it('checkRateLimit blocks requests over the limit', () => {
    const req = new Request('http://localhost/test', { headers: { 'x-forwarded-for': '5.6.7.8' } }) as unknown as NextRequest
    for (let i = 0; i < 5; i++) {
      expect(checkRateLimit(req, 'test-action', 5)).toBe(true)
    }
    expect(checkRateLimit(req, 'test-action', 5)).toBe(false)
  })

  it('checkRateLimit uses different buckets for different IPs', () => {
    const reqA = new Request('http://localhost/test', { headers: { 'x-forwarded-for': '10.0.0.1' } }) as unknown as NextRequest
    const reqB = new Request('http://localhost/test', { headers: { 'x-forwarded-for': '10.0.0.2' } }) as unknown as NextRequest
    for (let i = 0; i < 5; i++) {
      expect(checkRateLimit(reqA, 'test-action', 5)).toBe(true)
    }
    // reqA is now blocked, reqB should still work
    expect(checkRateLimit(reqA, 'test-action', 5)).toBe(false)
    expect(checkRateLimit(reqB, 'test-action', 5)).toBe(true)
  })
})

describe('security — data isolation between users', () => {
  it('check-ins created by one user are not returned for another', async () => {
    const db = getDb()
    const idA = makeHunterId()
    const idB = makeHunterId()
    createHunterWithProfile(db, idA, 'Isolation A')
    createHunterWithProfile(db, idB, 'Isolation B')

    const { upsertCheckIn, getCheckIn } = await import('@/modules/readiness/repository')

    await upsertCheckIn(idA, '2026-03-01', { energy_level: 5, sleep_duration_minutes: 420, sleep_quality: 5, soreness_level: 5, fatigue_level: 5, available_time_minutes: 60 })
    await upsertCheckIn(idB, '2026-03-01', { energy_level: 1, sleep_duration_minutes: 420, sleep_quality: 5, soreness_level: 5, fatigue_level: 5, available_time_minutes: 60 })

    const a = await getCheckIn(idA, '2026-03-01')
    const b = await getCheckIn(idB, '2026-03-01')
    expect(a?.energy_level).toBe(5)
    expect(b?.energy_level).toBe(1)
    expect(a?.hunter_id).toBe(idA)
    expect(b?.hunter_id).toBe(idB)
  })

  it('XP ledger entries are isolated per hunter', async () => {
    const db = getDb()
    const idA = makeHunterId()
    const idB = makeHunterId()
    createHunterWithProfile(db, idA, 'XP A')
    createHunterWithProfile(db, idB, 'XP B')

    const { awardXP, getTotalXP } = await import('@/modules/quest-lifecycle')

    await awardXP({ hunterId: idA, eventType: 'quest_completed', referenceId: 'qa', referenceType: 'quest', xpAmount: 100, description: 'a' })
    await awardXP({ hunterId: idB, eventType: 'quest_completed', referenceId: 'qb', referenceType: 'quest', xpAmount: 50, description: 'b' })

    expect(await getTotalXP(idA)).toBe(100)
    expect(await getTotalXP(idB)).toBe(50)
  })

  it('session logs are isolated per hunter', async () => {
    const db = getDb()
    const idA = makeHunterId()
    const idB = makeHunterId()
    createHunterWithProfile(db, idA, 'Session A')
    createHunterWithProfile(db, idB, 'Session B')

    const { startSessionLog, getSessionLogsForHunter } = await import('@/modules/quest-lifecycle')
    const questId = randomUUID()
    db.prepare(
      `INSERT INTO quests (id, hunter_id, plan_version, local_date, title, purpose,
        source_evidence, activity_ids, prescription, estimated_total_minutes,
        completion_criteria, allowed_alternatives, xp_budget, status,
        ai_narrative, explanation, created_at, updated_at)
       VALUES (?, ?, 1, '2026-01-01', 'Q', 'p', '[]', '[]', '{}', 30,
        '{}', null, 100, 'generated', null, 'e', ?, ?)`
    ).run(questId, idA, new Date().toISOString(), new Date().toISOString())

    await startSessionLog({ questId, hunterId: idA, activityId: 'act-1' })
    await startSessionLog({ questId, hunterId: idB, activityId: 'act-1' })

    const logsA = await getSessionLogsForHunter(idA)
    const logsB = await getSessionLogsForHunter(idB)
    expect(logsA.length).toBe(1)
    expect(logsB.length).toBe(1)
    expect(logsA[0].hunter_id).toBe(idA)
    expect(logsB[0].hunter_id).toBe(idB)
  })
})
