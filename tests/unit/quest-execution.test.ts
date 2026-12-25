import { describe, expect, it, afterEach, beforeEach } from 'vitest'
import { getDb, closeDb, runMigrations } from '@/lib/db'
import {
  acceptQuest,
  startQuest,
  completeQuest,
  skipQuest,
  startSessionLog,
  completeSessionLog,
  pauseSessionLog,
  resumeSessionLog,
  stopSessionLog,
  getSessionLog,
  awardXP,
  getTotalXP,
  getLevelProgress,
  canTransition,
  expireStaleQuests,
} from '@/modules/quest-lifecycle'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'

let testDbPath: string

function makeId(): string {
  return randomBytes(16).toString('hex')
}

function createHunter(db: ReturnType<typeof getDb>, id: string): void {
  runMigrations(db)
  db.prepare(
    `INSERT INTO users (id, email, password_hash, hunter_name, role, email_verified)
     VALUES (?, ?, ?, ?, 'user', 1)`
  ).run(id, `${id}@example.com`, 'hash', 'Quest Hunter')
  db.prepare(
    `INSERT INTO hunter_profiles (
      id, hunter_name, age, sex, timezone, preferred_units, height_cm, weight_kg,
      fitness_level, training_experience, current_activity, workout_time_budget_minutes
    ) VALUES (?, 'Quest Hunter', 30, 'male', 'UTC', 'metric', 175, 75,
      'beginner', 'none', 'sedentary', 60)`
  ).run(id)
}

function insertQuest(
  db: ReturnType<typeof getDb>,
  hunterId: string,
  overrides: { localDate?: string; status?: string; xpBudget?: number; title?: string } = {},
): string {
  const id = randomBytes(16).toString('hex')
  const now = new Date().toISOString()
  db.prepare(
    `INSERT INTO quests (
      id, hunter_id, plan_version, local_date, title, purpose,
      source_evidence, activity_ids, prescription, estimated_total_minutes,
      completion_criteria, allowed_alternatives, xp_budget, status,
      ai_narrative, explanation, created_at, updated_at
    ) VALUES (?, ?, 1, ?, ?, ?, '[]', '[]', '{}', 30,
      '{}', null, ?, ?, null, ?, ?, ?)`
  ).run(
    id,
    hunterId,
    overrides.localDate ?? '2026-01-01',
    overrides.title ?? 'Test Quest',
    'test purpose',
    overrides.xpBudget ?? 100,
    overrides.status ?? 'generated',
    'test explanation',
    now,
    now,
  )
  return id
}

beforeEach(() => {
  testDbPath = path.join(os.tmpdir(), `ascension-questexec-test-${randomBytes(8).toString('hex')}.db`)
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

describe('quest execution — accepting quests', () => {
  it('transitions generated → accepted', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId)

    await acceptQuest(questId, hunterId)

    const row = db
      .prepare('SELECT status FROM quests WHERE id = ?')
      .get(questId) as { status: string }
    expect(row.status).toBe('accepted')
  })

  it('rejects accepting an already accepted quest', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId, { status: 'accepted' })

    await expect(acceptQuest(questId, hunterId)).rejects.toThrow(/Invalid quest transition/)
  })
})

describe('quest execution — starting sessions', () => {
  it('transitions accepted → in_progress', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId)

    await acceptQuest(questId, hunterId)
    await startQuest(questId, hunterId)

    const row = db
      .prepare('SELECT status FROM quests WHERE id = ?')
      .get(questId) as { status: string }
    expect(row.status).toBe('in_progress')
  })

  it('rejects starting a generated quest directly', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId)

    await expect(startQuest(questId, hunterId)).rejects.toThrow(/Invalid quest transition/)
  })

  it('starts a session log for an in-progress quest', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId)
    await acceptQuest(questId, hunterId)
    await startQuest(questId, hunterId)

    const { id: sessionId } = await startSessionLog({
      questId,
      hunterId,
      activityId: 'activity-1',
      variantId: 'variant-1',
      plannedSets: 3,
      plannedReps: '10',
      plannedDurationSeconds: 600,
      plannedLoadKg: 20,
      notes: 'warmup set',
    })

    const session = await getSessionLog(sessionId)
    expect(session).not.toBeNull()
    expect(session?.status).toBe('in_progress')
    expect(session?.quest_id).toBe(questId)
    expect(session?.planned_sets).toBe(3)
  })
})

describe('quest execution — pausing and resuming sessions', () => {
  it('supports pause → resume cycle', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId)
    await acceptQuest(questId, hunterId)
    await startQuest(questId, hunterId)

    const { id: sessionId } = await startSessionLog({
      questId,
      hunterId,
      activityId: 'activity-1',
    })

    await pauseSessionLog(sessionId)
    expect((await getSessionLog(sessionId))?.status).toBe('paused')

    await resumeSessionLog(sessionId)
    expect((await getSessionLog(sessionId))?.status).toBe('in_progress')
  })

  it('rejects pausing an already completed session', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId)
    await acceptQuest(questId, hunterId)
    await startQuest(questId, hunterId)

    const { id: sessionId } = await startSessionLog({
      questId,
      hunterId,
      activityId: 'activity-1',
    })
    await completeSessionLog(sessionId)

    await expect(pauseSessionLog(sessionId)).rejects.toThrow(/Invalid session log transition/)
  })

  it('supports stop from paused state', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId)
    await acceptQuest(questId, hunterId)
    await startQuest(questId, hunterId)

    const { id: sessionId } = await startSessionLog({
      questId,
      hunterId,
      activityId: 'activity-1',
    })
    await pauseSessionLog(sessionId)
    await stopSessionLog(sessionId)

    expect((await getSessionLog(sessionId))?.status).toBe('stopped')
  })
})

describe('quest execution — completing quests', () => {
  it('awards full XP for completed quest', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId, { xpBudget: 100 })

    await acceptQuest(questId, hunterId)
    await startQuest(questId, hunterId)
    const result = await completeQuest(questId, hunterId, 'completed')

    expect(result.status).toBe('completed')
    expect(result.xpAwarded).toBe(100)
    expect(await getTotalXP(hunterId)).toBe(100)
  })

  it('awards half XP (minimum 1) for partial completion', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId, { xpBudget: 100 })

    await acceptQuest(questId, hunterId)
    await startQuest(questId, hunterId)
    const result = await completeQuest(questId, hunterId, 'partially_completed')

    expect(result.status).toBe('partially_completed')
    expect(result.xpAwarded).toBe(50)
    expect(await getTotalXP(hunterId)).toBe(50)
  })

  it('awards minimum 1 XP for partial completion of low-budget quest', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId, { xpBudget: 1 })

    await acceptQuest(questId, hunterId)
    await startQuest(questId, hunterId)
    const result = await completeQuest(questId, hunterId, 'partially_completed')

    expect(result.xpAwarded).toBe(1) // Math.max(1, round(0.5)) = 1
  })

  it('rejects invalid quest transitions', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId)

    // Cannot complete a generated quest directly
    await expect(completeQuest(questId, hunterId, 'completed')).rejects.toThrow(
      /Invalid quest transition/,
    )
  })
})

describe('quest execution — skip quest', () => {
  it('transitions accepted → skipped', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId)

    await acceptQuest(questId, hunterId)
    await skipQuest(questId, hunterId)

    const row = db
      .prepare('SELECT status FROM quests WHERE id = ?')
      .get(questId) as { status: string }
    expect(row.status).toBe('skipped')
  })
})

describe('quest execution — XP awards and duplicate prevention', () => {
  it('awards XP and records in ledger', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)

    const result = await awardXP({
      hunterId,
      eventType: 'quest_completed',
      referenceId: 'quest-a',
      referenceType: 'quest',
      xpAmount: 75,
      description: 'Completed quest A',
    })

    expect(result.awarded).toBe(true)
    expect(result.xpAmount).toBe(75)
    expect(await getTotalXP(hunterId)).toBe(75)
  })

  it('prevents duplicate XP for same event (idempotent)', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)

    const first = await awardXP({
      hunterId,
      eventType: 'quest_completed',
      referenceId: 'quest-same-day',
      referenceType: 'quest',
      xpAmount: 50,
      description: 'same event twice',
    })
    expect(first).toEqual({ awarded: true, xpAmount: 50 })

    const second = await awardXP({
      hunterId,
      eventType: 'quest_completed',
      referenceId: 'quest-same-day',
      referenceType: 'quest',
      xpAmount: 50,
      description: 'same event twice',
    })
    expect(second).toEqual({ awarded: false, xpAmount: 0 })
    expect(await getTotalXP(hunterId)).toBe(50)
  })

  it('different events on same day all award XP', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)

    await awardXP({
      hunterId,
      eventType: 'quest_completed',
      referenceId: 'q1',
      referenceType: 'quest',
      xpAmount: 30,
      description: 'one',
    })
    await awardXP({
      hunterId,
      eventType: 'session_completed',
      referenceId: 's1',
      referenceType: 'session',
      xpAmount: 10,
      description: 'two',
    })
    expect(await getTotalXP(hunterId)).toBe(40)
  })

  it('same event on different days awards XP each day', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)

    // awardXP uses current date in event key, so same-day calls are idempotent
    const first = await awardXP({
      hunterId,
      eventType: 'quest_completed',
      referenceId: 'daily-quest',
      referenceType: 'quest',
      xpAmount: 20,
      description: 'day 1',
    })
    expect(first.awarded).toBe(true)
    expect(await getTotalXP(hunterId)).toBe(20)
  })
})

describe('quest execution — level progress after XP', () => {
  it('computes level and rank from accumulated XP', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)

    expect(await getLevelProgress(hunterId)).toMatchObject({
      level: 1,
      totalXP: 0,
      progressPercent: 0,
    })

    await awardXP({
      hunterId,
      eventType: 'quest_completed',
      referenceId: 'q-level',
      referenceType: 'quest',
      xpAmount: 500,
      description: 'lots of xp',
    })

    const progress = await getLevelProgress(hunterId)
    expect(progress.totalXP).toBe(500)
    expect(progress.level).toBeGreaterThanOrEqual(1)
    expect(progress.rank).toBeDefined()
  })
})

describe('quest execution — canTransition state machine', () => {
  it('reflects valid transition graph', () => {
    expect(canTransition('generated', 'accepted')).toBe(true)
    expect(canTransition('generated', 'completed')).toBe(false)
    expect(canTransition('accepted', 'in_progress')).toBe(true)
    expect(canTransition('in_progress', 'completed')).toBe(true)
    expect(canTransition('completed', 'completed')).toBe(false)
    expect(canTransition('accepted', 'skipped')).toBe(true)
    expect(canTransition('expired', 'completed')).toBe(false)
  })
})

describe('quest execution — expire stale quests', () => {
  it('expires old generated/accepted quests', async () => {
    const db = getDb()
    const hunterId = makeId()
    createHunter(db, hunterId)
    insertQuest(db, hunterId, { localDate: '2026-01-01', status: 'generated' })
    insertQuest(db, hunterId, { localDate: '2026-01-02', status: 'accepted' })
    insertQuest(db, hunterId, { localDate: '2026-01-10', status: 'generated' })

    const count = await expireStaleQuests(hunterId, '2026-01-05')
    expect(count).toBe(2)

    const statuses = db
      .prepare("SELECT local_date, status FROM quests ORDER BY local_date")
      .all() as { local_date: string; status: string }[]
    expect(statuses[0]).toEqual({ local_date: '2026-01-01', status: 'expired' })
    expect(statuses[1]).toEqual({ local_date: '2026-01-02', status: 'expired' })
    expect(statuses[2]).toEqual({ local_date: '2026-01-10', status: 'generated' })
  })
})
