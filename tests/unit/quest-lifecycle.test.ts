import { describe, expect, it, afterEach, beforeEach } from 'vitest'
import { getDb, closeDb, runMigrations } from '@/lib/db'
import {
  acceptQuest,
  startQuest,
  completeQuest,
  skipQuest,
  expireStaleQuests,
  startSessionLog,
  updateSessionLog,
  completeSessionLog,
  pauseSessionLog,
  resumeSessionLog,
  stopSessionLog,
  getSessionLog,
  awardXP,
  getTotalXP,
  getLevelProgress,
  adaptVariantForFeedback,
  canTransition,
} from '@/modules/quest-lifecycle'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'

let testDbPath: string

beforeEach(() => {
  testDbPath = path.join(os.tmpdir(), `ascension-ql-test-${randomBytes(8).toString('hex')}.db`)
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

function createHunter(db: ReturnType<typeof getDb>, id: string): void {
  runMigrations(db)
  db.prepare(
    `INSERT INTO users (id, email, password_hash, hunter_name, role, email_verified)
     VALUES (?, ?, ?, ?, 'user', 1)`
  ).run(id, `${id}@example.com`, 'hash', 'Test Hunter')
  db.prepare(
    `INSERT INTO hunter_profiles (
      id, hunter_name, age, sex, timezone, preferred_units, height_cm, weight_kg,
      fitness_level, training_experience, current_activity, equipment, workout_time_budget_minutes
    ) VALUES (?, 'Test Hunter', 30, 'male', 'UTC', 'metric', 175, 75,
      'beginner', 'none', 'sedentary', '["bodyweight_only"]', 60)`
  ).run(id)
}

function insertQuest(
  db: ReturnType<typeof getDb>,
  hunterId: string,
  overrides: {
    localDate?: string
    status?: string
    xpBudget?: number
    title?: string
  } = {},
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

describe('quest lifecycle state machine', () => {
  it('supports generated → accepted → in_progress → completed with XP award', async () => {
    const db = getDb()
    const hunterId = 'hunter-1'
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId)

    await acceptQuest(questId, hunterId)
    await startQuest(questId, hunterId)
    const result = await completeQuest(questId, hunterId, 'completed')

    expect(result.status).toBe('completed')
    expect(result.xpAwarded).toBe(100)

    const questRow = db
      .prepare('SELECT status FROM quests WHERE id = ?')
      .get(questId) as { status: string }
    expect(questRow.status).toBe('completed')

    // XP ledger entry exists
    const ledger = db
      .prepare('SELECT * FROM xp_ledger WHERE hunter_id = ?')
      .all(hunterId) as { event_type: string; xp_amount: number }[]
    expect(ledger.length).toBe(1)
    expect(ledger[0].event_type).toBe('quest_completed')
    expect(ledger[0].xp_amount).toBe(100)
    expect(await getTotalXP(hunterId)).toBe(100)
  })

  it('awards half XP (minimum 1) for partial completion', async () => {
    const db = getDb()
    const hunterId = 'hunter-2'
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId, { xpBudget: 100 })

    await acceptQuest(questId, hunterId)
    await startQuest(questId, hunterId)
    const result = await completeQuest(questId, hunterId, 'partially_completed')

    expect(result.status).toBe('partially_completed')
    expect(result.xpAwarded).toBe(50)
    expect(await getTotalXP(hunterId)).toBe(50)
  })

  it('rejects invalid state transitions', async () => {
    const db = getDb()
    const hunterId = 'hunter-3'
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId)

    // Cannot complete a generated quest directly
    await expect(completeQuest(questId, hunterId, 'completed')).rejects.toThrow(
      /Invalid quest transition/,
    )
    // Quest is still generated
    const row = db
      .prepare('SELECT status FROM quests WHERE id = ?')
      .get(questId) as { status: string }
    expect(row.status).toBe('generated')

    // cannot transition out of a completed state
    await acceptQuest(questId, hunterId)
    await startQuest(questId, hunterId)
    await completeQuest(questId, hunterId, 'completed')
    await expect(completeQuest(questId, hunterId, 'completed')).rejects.toThrow(
      /Invalid quest transition/,
    )
  })

  it('canTransition reflects the valid transition graph', () => {
    expect(canTransition('generated', 'accepted')).toBe(true)
    expect(canTransition('generated', 'completed')).toBe(false)
    expect(canTransition('accepted', 'in_progress')).toBe(true)
    expect(canTransition('in_progress', 'completed')).toBe(true)
    expect(canTransition('completed', 'completed')).toBe(false)
    expect(canTransition('accepted', 'skipped')).toBe(true)
  })

  it('skipQuest moves accepted → skipped', async () => {
    const db = getDb()
    const hunterId = 'hunter-4'
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId)

    await acceptQuest(questId, hunterId)
    await skipQuest(questId, hunterId)

    const row = db
      .prepare('SELECT status FROM quests WHERE id = ?')
      .get(questId) as { status: string }
    expect(row.status).toBe('skipped')
  })

  it('expireStaleQuests expires old generated/accepted quests', async () => {
    const db = getDb()
    const hunterId = 'hunter-5'
    createHunter(db, hunterId)
    insertQuest(db, hunterId, { localDate: '2026-01-01', status: 'generated' })
    insertQuest(db, hunterId, { localDate: '2026-01-02', status: 'accepted' })
    insertQuest(db, hunterId, { localDate: '2026-01-10', status: 'generated' }) // not expired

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

describe('session logging', () => {
  it('supports start → update → complete cycle', async () => {
    const db = getDb()
    const hunterId = 'hunter-6'
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId)

    const { id: sessionId } = await startSessionLog({
      questId,
      hunterId,
      activityId: 'activity-1',
      plannedSets: 3,
      plannedReps: '10',
    })

    const session = await getSessionLog(sessionId)
    expect(session).not.toBeNull()
    expect(session?.status).toBe('in_progress')
    expect(session?.started_at).toBeDefined()

    await updateSessionLog(sessionId, {
      sets_completed: 3,
      rpe: 7,
      discomfort_level: 2,
      notes: 'felt good',
    })

    await completeSessionLog(sessionId)

    const updated = await getSessionLog(sessionId)
    expect(updated?.status).toBe('completed')
    expect(updated?.sets_completed).toBe(3)
    expect(updated?.rpe).toBe(7)
    expect(updated?.discomfort_level).toBe(2)
    expect(updated?.notes).toBe('felt good')
    expect(updated?.completed_at).toBeDefined()
  })

  it('supports pause → resume → stop cycle', async () => {
    const db = getDb()
    const hunterId = 'hunter-7'
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId)

    const { id: sessionId } = await startSessionLog({
      questId,
      hunterId,
      activityId: 'activity-1',
    })

    await pauseSessionLog(sessionId)
    expect((await getSessionLog(sessionId))?.status).toBe('paused')

    await resumeSessionLog(sessionId)
    expect((await getSessionLog(sessionId))?.status).toBe('in_progress')

    await stopSessionLog(sessionId)
    expect((await getSessionLog(sessionId))?.status).toBe('stopped')
  })

  it('rejects invalid session transitions and unknown sessions', async () => {
    const db = getDb()
    const hunterId = 'hunter-8'
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId)

    await expect(completeSessionLog('nonexistent')).rejects.toThrow(
      /Session log not found/,
    )

    const { id: sessionId } = await startSessionLog({
      questId,
      hunterId,
      activityId: 'activity-1',
    })
    await completeSessionLog(sessionId)
    // cannot pause an already-completed session
    await expect(pauseSessionLog(sessionId)).rejects.toThrow(
      /Invalid session log transition/,
    )
  })

  it('validates ranged fields', async () => {
    const db = getDb()
    const hunterId = 'hunter-9'
    createHunter(db, hunterId)
    const questId = insertQuest(db, hunterId)

    const { id: sessionId } = await startSessionLog({
      questId,
      hunterId,
      activityId: 'activity-1',
    })

    await expect(
      updateSessionLog(sessionId, { rpe: 11 }),
    ).rejects.toThrow(/rpe must be between 1 and 10/)
    await expect(
      updateSessionLog(sessionId, { discomfort_level: -1 }),
    ).rejects.toThrow(/discomfort_level must be between 0 and 10/)
  })
})

describe('XP ledger', () => {
  it('is idempotent: same event key is not awarded twice', async () => {
    const db = getDb()
    const hunterId = 'hunter-10'
    createHunter(db, hunterId)

    const first = await awardXP({
      hunterId,
      eventType: 'quest_completed',
      referenceId: 'quest-a',
      referenceType: 'quest',
      xpAmount: 50,
      description: 'test',
    })
    expect(first).toEqual({ awarded: true, xpAmount: 50 })

    const second = await awardXP({
      hunterId,
      eventType: 'quest_completed',
      referenceId: 'quest-a',
      referenceType: 'quest',
      xpAmount: 50,
      description: 'test',
    })
    expect(second).toEqual({ awarded: false, xpAmount: 0 })
    expect(await getTotalXP(hunterId)).toBe(50)
  })

  it('different events on the same day all award XP', async () => {
    const db = getDb()
    const hunterId = 'hunter-11'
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
})

describe('level progress', () => {
  it('computes level, rank and progress from total XP', async () => {
    const db = getDb()
    const hunterId = 'hunter-12'
    createHunter(db, hunterId)

    expect(await getLevelProgress(hunterId)).toMatchObject({
      level: 1,
      totalXP: 0,
      progressPercent: 0,
    })

    await awardXP({
      hunterId,
      eventType: 'quest_completed',
      referenceId: 'q1',
      referenceType: 'quest',
      xpAmount: 200,
      description: 'test',
    })

    const progress = await getLevelProgress(hunterId)
    expect(progress.totalXP).toBe(200)
    expect(progress.level).toBeGreaterThanOrEqual(1)
    expect(progress.rank).toBeDefined()
    expect(progress.progressPercent).toBeGreaterThanOrEqual(0)
    expect(progress.progressPercent).toBeLessThanOrEqual(100)
  })
})

describe('adaptVariantForFeedback', () => {
  it('steps variants down after too_difficult and up after easy', () => {
    expect(adaptVariantForFeedback('too_difficult', 'advanced')).toBe('intermediate')
    expect(adaptVariantForFeedback('too_difficult', 'intermediate')).toBe('beginner')
    expect(adaptVariantForFeedback('too_difficult', 'beginner')).toBe('beginner')
    expect(adaptVariantForFeedback('easy', 'beginner')).toBe('intermediate')
    expect(adaptVariantForFeedback('easy', 'intermediate')).toBe('advanced')
    expect(adaptVariantForFeedback('easy', 'advanced')).toBe('advanced')
    expect(adaptVariantForFeedback('appropriate', 'intermediate')).toBe('intermediate')
    expect(adaptVariantForFeedback('none', 'beginner')).toBe('beginner')
  })
})
