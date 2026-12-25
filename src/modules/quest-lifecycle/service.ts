import { getDb, runMigrations, serializeJson } from '@/lib/db'
import { generateEventKey, getLevelFromXP, getRankFromLevel } from '@/lib/utils'
import { deserializeQuest } from '@/modules/planning/service'
import type { Quest } from '@/modules/planning/types'
import { randomBytes } from 'crypto'
import {
  type AdaptationDecisionInput,
  type AwardXPInput,
  type LevelProgress,
  type SessionLogRow,
  type SessionLogStatus,
  type StartSessionLogInput,
  type UpdateSessionLogInput,
  type QuestStatus,
} from './types'

/**
 * Quest lifecycle module.
 *
 * Implements the rule-based quest state machine, per-activity session logging,
 * the XP ledger (idempotent via unique event keys), and simple adaptation
 * decisions based on previous session feedback. No generative AI is involved.
 */

// Valid quest status transitions. A quest may only move forward along these
// edges; any other transition is rejected with a clear error.
const VALID_TRANSITIONS: Record<QuestStatus, QuestStatus[]> = {
  generated: ['accepted', 'expired', 'superseded'],
  accepted: ['in_progress', 'skipped', 'expired', 'superseded'],
  in_progress: ['completed', 'partially_completed'],
  completed: ['superseded'],
  partially_completed: ['superseded'],
  skipped: ['superseded', 'expired'],
  expired: [],
  superseded: [],
}

// Valid session log status transitions
const SESSION_TRANSITIONS: Record<SessionLogStatus, SessionLogStatus[]> = {
  in_progress: ['completed', 'paused', 'stopped'],
  paused: ['in_progress', 'stopped'],
  completed: [],
  stopped: [],
  skipped: [],
}

const XP_FRACTION_FOR_PARTIAL = 0.5

function generateId(): string {
  return randomBytes(16).toString('hex')
}

function nowISO(): string {
  return new Date().toISOString()
}

/**
 * Returns true if a quest may transition from `from` to `to`.
 */
export function canTransition(from: QuestStatus, to: QuestStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false
}

/**
 * Fetches a quest row and deserializes it. Throws if the quest does not exist
 * or does not belong to the given hunter (callers must scope by hunter to
 * prevent cross-user access to quests).
 */
function requireQuest(
  db: ReturnType<typeof getDb>,
  questId: string,
  hunterId: string,
): Quest {
  const row = db
    .prepare('SELECT * FROM quests WHERE id = ? AND hunter_id = ?')
    .get(questId, hunterId) as Record<string, unknown> | undefined

  if (!row) {
    throw new Error(`Quest not found: ${questId}`)
  }
  return deserializeQuest(row)
}

/**
 * Asserts that a quest status transition is allowed, throwing otherwise.
 */
function validateQuestTransition(quest: Quest, to: QuestStatus): void {
  if (!canTransition(quest.status, to)) {
    throw new Error(`Invalid quest transition: ${quest.status} → ${to}`)
  }
}

/**
 * Deserializes a session_logs row.
 */
function deserializeSessionLogRow(row: Record<string, unknown>): SessionLogRow {
  return {
    id: row.id as string,
    quest_id: row.quest_id as string,
    hunter_id: row.hunter_id as string,
    activity_id: row.activity_id as string,
    variant_id: row.variant_id as string | null,
    sets_completed: row.sets_completed as number | null,
    reps_completed: row.reps_completed as string | null,
    duration_seconds: row.duration_seconds as number | null,
    distance_meters: row.distance_meters as number | null,
    load_kg: row.load_kg as number | null,
    planned_sets: row.planned_sets as number | null,
    planned_reps: row.planned_reps as string | null,
    planned_duration_seconds: row.planned_duration_seconds as number | null,
    planned_load_kg: row.planned_load_kg as number | null,
    rpe: row.rpe as number | null,
    discomfort_level: row.discomfort_level as number | null,
    notes: row.notes as string | null,
    started_at: row.started_at as string,
    completed_at: row.completed_at as string | null,
    paused_at: row.paused_at as string | null,
    resumed_at: row.resumed_at as string | null,
    status: row.status as SessionLogStatus,
    skip_reason: row.skip_reason as string | null,
    created_at: row.created_at as string,
  } as SessionLogRow
}

/**
 * Accepts a generated quest: generated → accepted.
 */
export async function acceptQuest(questId: string, hunterId: string): Promise<void> {
  const db = getDb()
  runMigrations(db)

  const quest = requireQuest(db, questId, hunterId)
  validateQuestTransition(quest, 'accepted')

  db.prepare('UPDATE quests SET status = ?, updated_at = ? WHERE id = ?').run(
    'accepted',
    nowISO(),
    questId,
  )
}

/**
 * Starts an accepted quest: accepted → in_progress.
 */
export async function startQuest(questId: string, hunterId: string): Promise<void> {
  const db = getDb()
  runMigrations(db)

  const quest = requireQuest(db, questId, hunterId)
  validateQuestTransition(quest, 'in_progress')

  db.prepare('UPDATE quests SET status = ?, updated_at = ? WHERE id = ?').run(
    'in_progress',
    nowISO(),
    questId,
  )
}

/**
 * Completes an in-progress quest and awards XP.
 *
 * - completed → full xp_budget
 * - partially_completed → half of xp_budget (minimum 1)
 *
 * Any session logs still in progress for this quest are marked completed.
 */
export async function completeQuest(
  questId: string,
  hunterId: string,
  outcome: 'completed' | 'partially_completed',
): Promise<{ xpAwarded: number; status: QuestStatus }> {
  const db = getDb()
  runMigrations(db)

  const quest = requireQuest(db, questId, hunterId)
  validateQuestTransition(quest, outcome)

  // Mark any open session logs for this quest as completed.
  db.prepare(
    `UPDATE session_logs
     SET status = 'completed', completed_at = ?
     WHERE quest_id = ? AND status = 'in_progress'`
  ).run(nowISO(), questId)

  db.prepare('UPDATE quests SET status = ?, updated_at = ? WHERE id = ?').run(
    outcome,
    nowISO(),
    questId,
  )

  const xpAmount =
    outcome === 'completed'
      ? quest.xp_budget
      : Math.max(1, Math.round(quest.xp_budget * XP_FRACTION_FOR_PARTIAL))

  const { awarded } = await awardXP({
    hunterId: quest.hunter_id,
    eventType: outcome === 'completed' ? 'quest_completed' : 'quest_partially_completed',
    referenceId: questId,
    referenceType: 'quest',
    xpAmount,
    description: outcome === 'completed'
      ? `Completed quest "${quest.title}"`
      : `Partially completed quest "${quest.title}"`,
    metadata: { quest_id: questId, local_date: quest.local_date },
  })

  return { xpAwarded: awarded ? xpAmount : 0, status: outcome }
}

/**
 * Skips a quest: accepted → skipped (or generated → skipped).
 */
export async function skipQuest(questId: string, hunterId: string): Promise<void> {
  const db = getDb()
  runMigrations(db)

  const quest = requireQuest(db, questId, hunterId)
  validateQuestTransition(quest, 'skipped')

  db.prepare('UPDATE quests SET status = ?, updated_at = ? WHERE id = ?').run(
    'skipped',
    nowISO(),
    questId,
  )
}

/**
 * Marks old generated/accepted quests as expired.
 * Returns the number of quests expired.
 */
export async function expireStaleQuests(
  hunterId: string,
  beforeLocalDate: string,
): Promise<number> {
  const db = getDb()
  runMigrations(db)

  const info = db.prepare(
    `UPDATE quests
     SET status = 'expired', updated_at = ?
     WHERE hunter_id = ? AND local_date < ? AND status IN ('generated', 'accepted')`
  ).run(nowISO(), hunterId, beforeLocalDate)

  return info.changes as number
}

/**
 * Starts a per-activity session log: status in_progress.
 */
export async function startSessionLog(
  input: StartSessionLogInput,
): Promise<{ id: string }> {
  const db = getDb()
  runMigrations(db)

  const id = generateId()
  const now = nowISO()

  db.prepare(
    `INSERT INTO session_logs (
      id, quest_id, hunter_id, activity_id, variant_id,
      sets_completed, reps_completed, duration_seconds, distance_meters, load_kg,
      planned_sets, planned_reps, planned_duration_seconds, planned_load_kg,
      rpe, discomfort_level, notes,
      started_at, completed_at, paused_at, resumed_at,
      status, skip_reason, created_at
    ) VALUES (?, ?, ?, ?, ?, null, null, null, null, null, ?, ?, ?, ?, null, null, ?, ?, null, null, null, 'in_progress', null, ?)`
  ).run(
    id,
    input.questId,
    input.hunterId,
    input.activityId,
    input.variantId ?? null,
    input.plannedSets ?? null,
    input.plannedReps ?? null,
    input.plannedDurationSeconds ?? null,
    input.plannedLoadKg ?? null,
    input.notes ?? null,
    now,
    now,
  )

  return { id }
}

/**
 * Updates mutable fields on a session log. Ranged values (rpe, discomfort_level)
 * are validated before hitting the database CHECK constraints.
 */
export async function updateSessionLog(
  sessionId: string,
  updates: UpdateSessionLogInput,
): Promise<void> {
  const db = getDb()
  runMigrations(db)

  if (
    updates.rpe !== undefined &&
    updates.rpe !== null &&
    (updates.rpe < 1 || updates.rpe > 10)
  ) {
    throw new Error('rpe must be between 1 and 10')
  }
  if (
    updates.discomfort_level !== undefined &&
    updates.discomfort_level !== null &&
    (updates.discomfort_level < 0 || updates.discomfort_level > 10)
  ) {
    throw new Error('discomfort_level must be between 0 and 10')
  }

  const fields: Array<keyof UpdateSessionLogInput> = [
    'sets_completed',
    'reps_completed',
    'duration_seconds',
    'distance_meters',
    'load_kg',
    'rpe',
    'discomfort_level',
    'notes',
    'status',
    'skip_reason',
    'completed_at',
  ]

  const setClauses: string[] = []
  const values: unknown[] = []

  for (const field of fields) {
    if (Object.prototype.hasOwnProperty.call(updates, field)) {
      setClauses.push(`${field} = ?`)
      values.push(updates[field] ?? null)
    }
  }

  if (setClauses.length === 0) return

  values.push(sessionId)
  db.prepare(`UPDATE session_logs SET ${setClauses.join(', ')} WHERE id = ?`).run(
    ...values,
  )
}

/**
 * Transitions a session log to a new status, validating the transition.
 */
function transitionSessionLog(
  db: ReturnType<typeof getDb>,
  sessionId: string,
  to: SessionLogStatus,
  extraUpdates: Record<string, unknown> = {},
): void {
  const row = db
    .prepare('SELECT status FROM session_logs WHERE id = ?')
    .get(sessionId) as { status: SessionLogStatus } | undefined

  if (!row) {
    throw new Error(`Session log not found: ${sessionId}`)
  }

  if (!SESSION_TRANSITIONS[row.status]?.includes(to)) {
    throw new Error(`Invalid session log transition: ${row.status} → ${to}`)
  }

  const setClauses = ['status = ?']
  const values: unknown[] = [to]

  for (const [key, value] of Object.entries(extraUpdates)) {
    setClauses.push(`${key} = ?`)
    values.push(value)
  }

  values.push(sessionId)
  db.prepare(`UPDATE session_logs SET ${setClauses.join(', ')} WHERE id = ?`).run(
    ...values,
  )
}

/**
 * Completes a session log: in_progress → completed.
 */
export async function completeSessionLog(sessionId: string): Promise<void> {
  const db = getDb()
  runMigrations(db)
  transitionSessionLog(db, sessionId, 'completed', { completed_at: nowISO() })
}

/**
 * Pauses a session log: in_progress → paused.
 */
export async function pauseSessionLog(sessionId: string): Promise<void> {
  const db = getDb()
  runMigrations(db)
  transitionSessionLog(db, sessionId, 'paused', { paused_at: nowISO() })
}

/**
 * Resumes a paused session log: paused → in_progress.
 */
export async function resumeSessionLog(sessionId: string): Promise<void> {
  const db = getDb()
  runMigrations(db)
  transitionSessionLog(db, sessionId, 'in_progress', { resumed_at: nowISO() })
}

/**
 * Stops a session log: in_progress/paused → stopped.
 */
export async function stopSessionLog(sessionId: string): Promise<void> {
  const db = getDb()
  runMigrations(db)
  transitionSessionLog(db, sessionId, 'stopped')
}

/**
 * Gets a single session log by id.
 */
export async function getSessionLog(sessionId: string): Promise<SessionLogRow | null> {
  const db = getDb()
  runMigrations(db)

  const row = db
    .prepare('SELECT * FROM session_logs WHERE id = ?')
    .get(sessionId) as Record<string, unknown> | undefined

  if (!row) return null
  return deserializeSessionLogRow(row)
}

/**
 * Gets all session logs for a quest, most recent first.
 */
export async function getSessionLogsForQuest(questId: string): Promise<SessionLogRow[]> {
  const db = getDb()
  runMigrations(db)

  const rows = db
    .prepare(
      'SELECT * FROM session_logs WHERE quest_id = ? ORDER BY started_at DESC'
    )
    .all(questId) as Record<string, unknown>[]

  return rows.map(deserializeSessionLogRow)
}

/**
 * Gets all session logs for a hunter, most recent first.
 */
export async function getSessionLogsForHunter(hunterId: string): Promise<SessionLogRow[]> {
  const db = getDb()
  runMigrations(db)

  const rows = db
    .prepare(
      'SELECT * FROM session_logs WHERE hunter_id = ? ORDER BY started_at DESC'
    )
    .all(hunterId) as Record<string, unknown>[]

  return rows.map(deserializeSessionLogRow)
}

/**
 * Awards XP to a hunter. Idempotent: the event_key is unique per hunter,
 * event type, reference, and day, so re-awarding for the same event is a
 * no-op and returns awarded: false.
 */
export async function awardXP(
  input: AwardXPInput,
): Promise<{ awarded: boolean; xpAmount: number }> {
  const db = getDb()
  runMigrations(db)

  const eventKey = generateEventKey(
    input.hunterId,
    input.eventType,
    input.referenceId,
    new Date(),
  )

  const existing = db
    .prepare('SELECT id FROM xp_ledger WHERE event_key = ?')
    .get(eventKey) as { id: string } | undefined

  if (existing) {
    return { awarded: false, xpAmount: 0 }
  }

  const id = generateId()
  db.prepare(
    `INSERT INTO xp_ledger (
      id, hunter_id, event_key, event_type, xp_amount,
      reference_id, reference_type, description, metadata
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.hunterId,
    eventKey,
    input.eventType,
    input.xpAmount,
    input.referenceId,
    input.referenceType,
    input.description,
    serializeJson(input.metadata),
  )

  return { awarded: true, xpAmount: input.xpAmount }
}

/**
 * Total XP ever awarded to a hunter.
 */
export async function getTotalXP(hunterId: string): Promise<number> {
  const db = getDb()
  runMigrations(db)

  const row = db
    .prepare(
      'SELECT COALESCE(SUM(xp_amount), 0) AS total FROM xp_ledger WHERE hunter_id = ?'
    )
    .get(hunterId) as { total: number }

  return Number(row.total)
}

/**
 * Level and rank progression for a hunter based on total XP.
 */
export async function getLevelProgress(hunterId: string): Promise<LevelProgress> {
  const totalXP = await getTotalXP(hunterId)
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

/**
 * Rule-based variant adaptation based on the previous session's feedback.
 *
 * - too_difficult: step one variant down (advanced → intermediate → beginner)
 * - easy: step one variant up (beginner → intermediate → advanced)
 * - appropriate / none: keep the current variant
 */
export function adaptVariantForFeedback(
  previousFeedback: 'easy' | 'appropriate' | 'too_difficult' | 'none',
  currentVariant: string,
): string {
  if (previousFeedback === 'too_difficult') {
    if (currentVariant === 'advanced') return 'intermediate'
    if (currentVariant === 'intermediate') return 'beginner'
    return 'beginner'
  }
  if (previousFeedback === 'easy') {
    if (currentVariant === 'beginner') return 'intermediate'
    if (currentVariant === 'intermediate') return 'advanced'
    return 'advanced'
  }
  return currentVariant
}

/**
 * XP earned per day over a trailing window. Used for progress visualization.
 * Returns { date, xpAmount } pairs for each day in the window, including
 * zero-XP days so the line chart is continuous.
 */
export async function getXPHistory(
  hunterId: string,
  days: number,
): Promise<Array<{ date: string; xpAmount: number }>> {
  const db = getDb()
  runMigrations(db)

  const startDate = new Date()
  startDate.setDate(startDate.getDate() - days + 1)
  const startISO = startDate.toISOString()

  const rows = db
    .prepare(
      `SELECT date(created_at) AS date, SUM(xp_amount) AS xp_amount
       FROM xp_ledger
       WHERE hunter_id = ? AND created_at >= ?
       GROUP BY date(created_at)
       ORDER BY date ASC`,
    )
    .all(hunterId, startISO) as Array<{ date: string; xp_amount: number }>

  const byDate = new Map<string, number>()
  rows.forEach((row) => byDate.set(row.date, row.xp_amount))

  const result: Array<{ date: string; xpAmount: number }> = []
  for (let i = 0; i < days; i++) {
    const d = new Date()
    d.setDate(d.getDate() - (days - 1 - i))
    const iso = d.toISOString().slice(0, 10)
    result.push({ date: iso, xpAmount: byDate.get(iso) ?? 0 })
  }
  return result
}

/**
 * Quest counts by status over a trailing window. Used for progress visualization.
 */
export async function getQuestHistory(
  hunterId: string,
  days: number,
): Promise<Array<{ date: string; completed: number; total: number }>> {
  const db = getDb()
  runMigrations(db)

  const startDate = new Date()
  startDate.setDate(startDate.getDate() - days + 1)
  const startISO = startDate.toISOString()

  const rows = db
    .prepare(
      `SELECT local_date AS date,
              COUNT(*) AS total,
              SUM(CASE WHEN status IN ('completed', 'partially_completed') THEN 1 ELSE 0 END) AS completed
       FROM quests
       WHERE hunter_id = ? AND local_date >= ?
       GROUP BY local_date
       ORDER BY date ASC`,
    )
    .all(hunterId, startISO) as Array<{ date: string; completed: number; total: number }>

  const byDate = new Map<string, { completed: number; total: number }>()
  rows.forEach((row) => byDate.set(row.date, { completed: row.completed, total: row.total }))

  const result: Array<{ date: string; completed: number; total: number }> = []
  for (let i = 0; i < days; i++) {
    const d = new Date()
    d.setDate(d.getDate() - (days - 1 - i))
    const iso = d.toISOString().slice(0, 10)
    result.push({ date: iso, ...(byDate.get(iso) ?? { completed: 0, total: 0 }) })
  }
  return result
}

/**
 * Session stats over a trailing window: count and total minutes per day.
 */
export async function getSessionStats(
  hunterId: string,
  days: number,
): Promise<Array<{ date: string; sessions: number; minutes: number }>> {
  const db = getDb()
  runMigrations(db)

  const startDate = new Date()
  startDate.setDate(startDate.getDate() - days + 1)
  const startISO = startDate.toISOString()

  const rows = db
    .prepare(
      `SELECT date(started_at) AS date,
              COUNT(*) AS sessions,
              SUM(duration_seconds) AS total_seconds
       FROM session_logs
       WHERE hunter_id = ? AND started_at >= ? AND status = 'completed'
       GROUP BY date(started_at)
       ORDER BY date ASC`,
    )
    .all(hunterId, startISO) as Array<{ date: string; sessions: number; total_seconds: number }>

  const byDate = new Map<string, { sessions: number; minutes: number }>()
  rows.forEach((row) =>
    byDate.set(row.date, { sessions: row.sessions, minutes: Math.round((row.total_seconds ?? 0) / 60) }),
  )

  const result: Array<{ date: string; sessions: number; minutes: number }> = []
  for (let i = 0; i < days; i++) {
    const d = new Date()
    d.setDate(d.getDate() - (days - 1 - i))
    const iso = d.toISOString().slice(0, 10)
    result.push({ date: iso, ...(byDate.get(iso) ?? { sessions: 0, minutes: 0 }) })
  }
  return result
}

/**
 * Records an adaptation decision in the audit table.
 */
export async function recordAdaptationDecision(
  input: AdaptationDecisionInput,
): Promise<void> {
  const db = getDb()
  runMigrations(db)

  const id = generateId()
  db.prepare(
    `INSERT INTO adaptation_decisions (
      id, hunter_id, quest_id, policy_version, decision_type,
      previous_value, next_value, reason, supporting_observations
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.hunterId,
    input.questId ?? null,
    input.policyVersion,
    input.decisionType,
    input.previousValue ?? null,
    input.nextValue ?? null,
    input.reason,
    input.supportingObservations ?? null,
  )
}

/**
 * QuestLifecycleModule surface for module registration.
 */
export const QuestLifecycleModule = {
  name: 'quest-lifecycle',
  version: '0.1.0',
  canTransition,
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
  getSessionLogsForQuest,
  getSessionLogsForHunter,
  awardXP,
  getTotalXP,
  getLevelProgress,
  adaptVariantForFeedback,
  recordAdaptationDecision,
}
