import { describe, expect, it, afterEach, beforeEach } from 'vitest'
import { getDb, closeDb, runMigrations } from '@/lib/db'
import {
  getLevelProgress,
  getXPHistory,
  getQuestHistory,
  getSessionStats,
  getTotalXP,
  awardXP,
} from '@/modules/quest-lifecycle'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomUUID, randomBytes } from 'node:crypto'

let testDbPath: string

let xpCounter = 0
let questCounter = 0

function makeHunterId(): string {
  return randomUUID()
}

function createHunter(db: ReturnType<typeof getDb>, id: string): void {
  runMigrations(db)
  db.prepare(
    `INSERT INTO users (id, email, password_hash, hunter_name, role, email_verified)
     VALUES (?, ?, ?, ?, 'user', 1)`
  ).run(id, `${id}@example.com`, 'hash', 'Progress Hunter')
  db.prepare(
    `INSERT INTO hunter_profiles (
      id, hunter_name, age, sex, timezone, preferred_units, height_cm, weight_kg,
      fitness_level, training_experience, current_activity, workout_time_budget_minutes
    ) VALUES (?, 'Progress Hunter', 30, 'male', 'UTC', 'metric', 175, 75,
      'beginner', 'none', 'sedentary', 60)`
  ).run(id)
}

function insertXP(
  db: ReturnType<typeof getDb>,
  hunterId: string,
  overrides: { eventType?: string; referenceId?: string; xpAmount?: number; createdAt?: string } = {},
): void {
  const id = randomUUID()
  xpCounter += 1
  const eventKey = `${hunterId}-${overrides.eventType ?? 'quest_completed'}-${overrides.referenceId ?? 'ref'}-${xpCounter}-${(overrides.createdAt ?? new Date().toISOString()).split('T')[0].replace(/-/g, '')}`
  db.prepare(
    `INSERT INTO xp_ledger (
      id, hunter_id, event_key, event_type, xp_amount,
      reference_id, reference_type, description, metadata, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    hunterId,
    eventKey,
    overrides.eventType ?? 'quest_completed',
    overrides.xpAmount ?? 100,
    overrides.referenceId ?? `ref-${xpCounter}`,
    'quest',
    'test xp',
    null,
    overrides.createdAt ?? new Date().toISOString(),
  )
}

function insertQuestRow(
  db: ReturnType<typeof getDb>,
  hunterId: string,
  overrides: { localDate?: string; status?: string; title?: string } = {},
): string {
  const id = randomUUID()
  questCounter += 1
  // Use a unique date per call to avoid UNIQUE constraint on (hunter_id, local_date, plan_version)
  const baseDate = new Date('2026-01-01')
  baseDate.setDate(baseDate.getDate() + questCounter)
  const localDate = overrides.localDate ?? baseDate.toISOString().slice(0, 10)
  db.prepare(
    `INSERT INTO quests (
      id, hunter_id, plan_version, local_date, title, purpose,
      source_evidence, activity_ids, prescription, estimated_total_minutes,
      completion_criteria, allowed_alternatives, xp_budget, status,
      ai_narrative, explanation, created_at, updated_at
    ) VALUES (?, ?, 1, ?, ?, ?, '[]', '[]', '{}', 30,
      '{}', null, 100, ?, null, ?, ?, ?)`
  ).run(
    id,
    hunterId,
    localDate,
    overrides.title ?? 'Test Quest',
    'test purpose',
    overrides.status ?? 'generated',
    'test explanation',
    new Date().toISOString(),
    new Date().toISOString(),
  )
  return id
}

function insertSessionLog(
  db: ReturnType<typeof getDb>,
  hunterId: string,
  overrides: { questId?: string; startedAt?: string; status?: string; durationSeconds?: number } = {},
): string {
  const id = randomUUID()
  const questId = overrides.questId ?? randomUUID()
  // Ensure the quest exists with a unique date to avoid UNIQUE constraint
  const existing = db.prepare('SELECT id FROM quests WHERE id = ?').get(questId)
  if (!existing) {
    questCounter += 1
    const baseDate = new Date('2026-02-01')
    baseDate.setDate(baseDate.getDate() + questCounter)
    const localDate = baseDate.toISOString().slice(0, 10)
    db.prepare(
      `INSERT INTO quests (id, hunter_id, plan_version, local_date, title, purpose,
        source_evidence, activity_ids, prescription, estimated_total_minutes,
        completion_criteria, allowed_alternatives, xp_budget, status,
        ai_narrative, explanation, created_at, updated_at)
       VALUES (?, ?, 1, ?, 'Session Quest', 'test', '[]', '[]', '{}', 30,
        '{}', null, 100, 'generated', null, 'test', ?, ?)`
    ).run(questId, hunterId, localDate, new Date().toISOString(), new Date().toISOString())
  }
  db.prepare(
    `INSERT INTO session_logs (
      id, quest_id, hunter_id, activity_id, variant_id, sets_completed, reps_completed,
      duration_seconds, distance_meters, load_kg, planned_sets, planned_reps,
      planned_duration_seconds, planned_load_kg, rpe, discomfort_level, notes,
      started_at, completed_at, paused_at, resumed_at, status, skip_reason, created_at
    ) VALUES (?, ?, ?, 'activity-1', null, null, null, ?, null, null, null, null,
      null, null, null, null, null, ?, null, null, null, ?, null, ?)`
  ).run(
    id,
    questId,
    hunterId,
    overrides.durationSeconds ?? 600,
    overrides.startedAt ?? new Date().toISOString(),
    overrides.status ?? 'completed',
    new Date().toISOString(),
  )
  return id
}

beforeEach(() => {
  testDbPath = path.join(os.tmpdir(), `ascension-progress-test-${randomBytes(8).toString('hex')}.db`)
  process.env.ASCENSION_DB_PATH = testDbPath
  closeDb()
  xpCounter = 0
  questCounter = 0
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

describe('progress — XP history', () => {
  it('returns continuous 30-day array with zeros for empty hunter', async () => {
    const db = getDb()
    const hunterId = makeHunterId()
    createHunter(db, hunterId)

    const history = await getXPHistory(hunterId, 30)
    expect(history.length).toBe(30)
    history.forEach((day) => {
      expect(day.xpAmount).toBe(0)
      expect(day.date).toMatch(/\d{4}-\d{2}-\d{2}/)
    })
  })

  it('returns XP grouped by date for days with awards', async () => {
    const db = getDb()
    const hunterId = makeHunterId()
    createHunter(db, hunterId)

    const today = new Date().toISOString().slice(0, 10)
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)

    insertXP(db, hunterId, { createdAt: `${today}T10:00:00Z`, xpAmount: 100 })
    insertXP(db, hunterId, { createdAt: `${today}T14:00:00Z`, xpAmount: 50 })
    insertXP(db, hunterId, { createdAt: `${yesterday}T09:00:00Z`, xpAmount: 30 })

    const history = await getXPHistory(hunterId, 7)
    expect(history.length).toBe(7)

    const todayEntry = history.find((d) => d.date === today)
    expect(todayEntry).toBeDefined()
    expect(todayEntry?.xpAmount).toBe(150)

    const yesterdayEntry = history.find((d) => d.date === yesterday)
    expect(yesterdayEntry).toBeDefined()
    expect(yesterdayEntry?.xpAmount).toBe(30)

    // Other days are zero
    const zeroDays = history.filter((d) => d.date !== today && d.date !== yesterday)
    expect(zeroDays.every((d) => d.xpAmount === 0)).toBe(true)
  })

  it('clamps range between 7 and 90 days (mirrors API behavior)', async () => {
    const db = getDb()
    const hunterId = makeHunterId()
    createHunter(db, hunterId)

    const history7 = await getXPHistory(hunterId, 7)
    expect(history7.length).toBe(7)

    const history90 = await getXPHistory(hunterId, 90)
    expect(history90.length).toBe(90)
  })
})

describe('progress — level calculations', () => {
  it('getLevelProgress returns level, rank, total XP', async () => {
    const db = getDb()
    const hunterId = makeHunterId()
    createHunter(db, hunterId)

    const initial = await getLevelProgress(hunterId)
    expect(initial.level).toBe(1)
    expect(initial.totalXP).toBe(0)
    expect(initial.rank).toBe('E')
    expect(initial.progressPercent).toBe(0)

    await awardXP({
      hunterId,
      eventType: 'quest_completed',
      referenceId: 'q-progress',
      referenceType: 'quest',
      xpAmount: 200,
      description: 'progress test',
    })

    const after = await getLevelProgress(hunterId)
    expect(after.totalXP).toBe(200)
    expect(after.level).toBeGreaterThanOrEqual(1)
    expect(after.rank).toBeDefined()
    expect(after.xpIntoLevel).toBeGreaterThanOrEqual(0)
    expect(after.xpForNextLevel).toBeGreaterThan(0)
    expect(after.progressPercent).toBeGreaterThanOrEqual(0)
    expect(after.progressPercent).toBeLessThanOrEqual(100)
  })

  it('getTotalXP sums all XP ledger entries', async () => {
    const db = getDb()
    const hunterId = makeHunterId()
    createHunter(db, hunterId)

    await awardXP({ hunterId, eventType: 'quest_completed', referenceId: 'a', referenceType: 'quest', xpAmount: 100, description: 'a' })
    await awardXP({ hunterId, eventType: 'session_completed', referenceId: 'b', referenceType: 'session', xpAmount: 25, description: 'b' })
    await awardXP({ hunterId, eventType: 'quest_partially_completed', referenceId: 'c', referenceType: 'quest', xpAmount: 50, description: 'c' })

    expect(await getTotalXP(hunterId)).toBe(175)
  })

  it('getTotalXP returns 0 for hunter with no XP', async () => {
    const db = getDb()
    const hunterId = makeHunterId()
    createHunter(db, hunterId)
    expect(await getTotalXP(hunterId)).toBe(0)
  })
})

describe('progress — quest statistics', () => {
  it('getQuestHistory returns continuous array with counts', async () => {
    const db = getDb()
    const hunterId = makeHunterId()
    createHunter(db, hunterId)

    const today = new Date().toISOString().slice(0, 10)
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
    const dayBefore = new Date(Date.now() - 172800000).toISOString().slice(0, 10)
    const dayBefore2 = new Date(Date.now() - 259200000).toISOString().slice(0, 10)

    insertQuestRow(db, hunterId, { localDate: today, status: 'completed' })
    insertQuestRow(db, hunterId, { localDate: yesterday, status: 'completed' })
    insertQuestRow(db, hunterId, { localDate: dayBefore, status: 'generated' })
    insertQuestRow(db, hunterId, { localDate: dayBefore2, status: 'partially_completed' })

    const history = await getQuestHistory(hunterId, 7)
    expect(history.length).toBe(7)

    const todayEntry = history.find((d) => d.date === today)
    expect(todayEntry).toBeDefined()
    expect(todayEntry?.total).toBe(1)
    expect(todayEntry?.completed).toBe(1)

    const yesterdayEntry = history.find((d) => d.date === yesterday)
    expect(yesterdayEntry).toBeDefined()
    expect(yesterdayEntry?.total).toBe(1)
    expect(yesterdayEntry?.completed).toBe(1)

    const dayBeforeEntry = history.find((d) => d.date === dayBefore)
    expect(dayBeforeEntry).toBeDefined()
    expect(dayBeforeEntry?.total).toBe(1)
    expect(dayBeforeEntry?.completed).toBe(0)

    const dayBefore2Entry = history.find((d) => d.date === dayBefore2)
    expect(dayBefore2Entry).toBeDefined()
    expect(dayBefore2Entry?.total).toBe(1)
    expect(dayBefore2Entry?.completed).toBe(1) // partially_completed counts as completed
  })

  it('getQuestHistory returns zeros for hunter with no quests', async () => {
    const db = getDb()
    const hunterId = makeHunterId()
    createHunter(db, hunterId)

    const history = await getQuestHistory(hunterId, 7)
    expect(history.length).toBe(7)
    expect(history.every((d) => d.total === 0 && d.completed === 0)).toBe(true)
  })
})

describe('progress — session statistics', () => {
  it('getSessionStats returns sessions and minutes per day', async () => {
    const db = getDb()
    const hunterId = makeHunterId()
    createHunter(db, hunterId)

    const today = new Date().toISOString().slice(0, 10)
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)

    insertSessionLog(db, hunterId, { startedAt: `${today}T08:00:00Z`, status: 'completed', durationSeconds: 600 })
    insertSessionLog(db, hunterId, { startedAt: `${today}T10:00:00Z`, status: 'completed', durationSeconds: 1200 })
    insertSessionLog(db, hunterId, { startedAt: `${yesterday}T09:00:00Z`, status: 'completed', durationSeconds: 300 })
    // in-progress session should NOT count
    insertSessionLog(db, hunterId, { startedAt: `${today}T12:00:00Z`, status: 'in_progress', durationSeconds: 99999 })

    const stats = await getSessionStats(hunterId, 7)
    expect(stats.length).toBe(7)

    const todayEntry = stats.find((d) => d.date === today)
    expect(todayEntry).toBeDefined()
    expect(todayEntry?.sessions).toBe(2)
    expect(todayEntry?.minutes).toBe(30) // (600 + 1200) / 60 = 30

    const yesterdayEntry = stats.find((d) => d.date === yesterday)
    expect(yesterdayEntry).toBeDefined()
    expect(yesterdayEntry?.sessions).toBe(1)
    expect(yesterdayEntry?.minutes).toBe(5)
  })

  it('getSessionStats returns zeros for hunter with no sessions', async () => {
    const db = getDb()
    const hunterId = makeHunterId()
    createHunter(db, hunterId)

    const stats = await getSessionStats(hunterId, 7)
    expect(stats.length).toBe(7)
    expect(stats.every((d) => d.sessions === 0 && d.minutes === 0)).toBe(true)
  })

  it('only counts completed sessions', async () => {
    const db = getDb()
    const hunterId = makeHunterId()
    createHunter(db, hunterId)

    const today = new Date().toISOString().slice(0, 10)
    insertSessionLog(db, hunterId, { startedAt: `${today}T08:00:00Z`, status: 'in_progress', durationSeconds: 600 })
    insertSessionLog(db, hunterId, { startedAt: `${today}T10:00:00Z`, status: 'paused', durationSeconds: 300 })
    insertSessionLog(db, hunterId, { startedAt: `${today}T12:00:00Z`, status: 'stopped', durationSeconds: 100 })

    const stats = await getSessionStats(hunterId, 7)
    const todayEntry = stats.find((d) => d.date === today)
    expect(todayEntry?.sessions).toBe(0)
    expect(todayEntry?.minutes).toBe(0)
  })
})

describe('progress — empty states', () => {
  it('all progress functions return empty/zero for brand-new hunter', async () => {
    const db = getDb()
    const hunterId = makeHunterId()
    createHunter(db, hunterId)

    const [xpHistory, questHistory, sessionStats, progress] = await Promise.all([
      getXPHistory(hunterId, 30),
      getQuestHistory(hunterId, 30),
      getSessionStats(hunterId, 30),
      getLevelProgress(hunterId),
    ])

    expect(xpHistory.length).toBe(30)
    expect(xpHistory.every((d) => d.xpAmount === 0)).toBe(true)

    expect(questHistory.length).toBe(30)
    expect(questHistory.every((d) => d.total === 0 && d.completed === 0)).toBe(true)

    expect(sessionStats.length).toBe(30)
    expect(sessionStats.every((d) => d.sessions === 0 && d.minutes === 0)).toBe(true)

    expect(progress.totalXP).toBe(0)
    expect(progress.level).toBe(1)
    expect(progress.progressPercent).toBe(0)
  })
})
