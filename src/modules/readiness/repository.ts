import { getDb, runMigrations, serializeJson, deserializeJson } from '@/lib/db'
import { CheckIn, CheckInWithMeta } from './types'

export async function getCheckIn(hunterId: string, localDate: string): Promise<CheckInWithMeta | null> {
  const db = getDb()
  runMigrations(db)

  const row = db
    .prepare('SELECT * FROM daily_checkins WHERE hunter_id = ? AND local_date = ?')
    .get(hunterId, localDate) as Record<string, unknown> | undefined

  if (!row) return null

  return {
    id: row.id as string,
    hunter_id: row.hunter_id as string,
    local_date: row.local_date as string,
    sleep_duration_minutes: row.sleep_duration_minutes as number | null,
    sleep_quality: row.sleep_quality as number | null,
    energy_level: row.energy_level as number | null,
    fatigue_level: row.fatigue_level as number | null,
    soreness_level: row.soreness_level as number | null,
    current_pain: row.current_pain as string | null,
    changed_limitations: deserializeJson(row.changed_limitations as string | null),
    available_time_minutes: row.available_time_minutes as number | null,
    previous_session_feedback: row.previous_session_feedback as
      | 'easy'
      | 'appropriate'
      | 'too_difficult'
      | 'none'
      | null,
    created_at: row.created_at as string,
  } as CheckInWithMeta
}

export async function getRecentCheckIns(hunterId: string, days: number): Promise<CheckInWithMeta[]> {
  const db = getDb()
  runMigrations(db)

  const rows = db
    .prepare(
      `SELECT * FROM daily_checkins
       WHERE hunter_id = ?
       ORDER BY local_date DESC
       LIMIT ?`
    )
    .all(hunterId, days) as Record<string, unknown>[]

  return rows.map((row) => ({
    id: row.id as string,
    hunter_id: row.hunter_id as string,
    local_date: row.local_date as string,
    sleep_duration_minutes: row.sleep_duration_minutes as number | null,
    sleep_quality: row.sleep_quality as number | null,
    energy_level: row.energy_level as number | null,
    fatigue_level: row.fatigue_level as number | null,
    soreness_level: row.soreness_level as number | null,
    current_pain: row.current_pain as string | null,
    changed_limitations: deserializeJson(row.changed_limitations as string | null),
    available_time_minutes: row.available_time_minutes as number | null,
    previous_session_feedback: row.previous_session_feedback as
      | 'easy'
      | 'appropriate'
      | 'too_difficult'
      | 'none'
      | null,
    created_at: row.created_at as string,
  })) as CheckInWithMeta[]
}

export async function upsertCheckIn(
  hunterId: string,
  localDate: string,
  checkIn: CheckIn
): Promise<CheckInWithMeta> {
  const db = getDb()
  runMigrations(db)

  const existing = db
    .prepare('SELECT id FROM daily_checkins WHERE hunter_id = ? AND local_date = ?')
    .get(hunterId, localDate) as { id: string } | undefined

  if (existing) {
    db.prepare(
      `UPDATE daily_checkins SET
        sleep_duration_minutes = ?,
        sleep_quality = ?,
        energy_level = ?,
        fatigue_level = ?,
        soreness_level = ?,
        current_pain = ?,
        changed_limitations = ?,
        available_time_minutes = ?,
        previous_session_feedback = ?
       WHERE hunter_id = ? AND local_date = ?`
    ).run(
      checkIn.sleep_duration_minutes ?? null,
      checkIn.sleep_quality ?? null,
      checkIn.energy_level ?? null,
      checkIn.fatigue_level ?? null,
      checkIn.soreness_level ?? null,
      checkIn.current_pain ?? null,
      serializeJson(checkIn.changed_limitations),
      checkIn.available_time_minutes ?? null,
      checkIn.previous_session_feedback ?? null,
      hunterId,
      localDate
    )
  } else {
    db.prepare(
      `INSERT INTO daily_checkins (
        hunter_id, local_date, sleep_duration_minutes, sleep_quality,
        energy_level, fatigue_level, soreness_level, current_pain,
        changed_limitations, available_time_minutes, previous_session_feedback
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      hunterId,
      localDate,
      checkIn.sleep_duration_minutes ?? null,
      checkIn.sleep_quality ?? null,
      checkIn.energy_level ?? null,
      checkIn.fatigue_level ?? null,
      checkIn.soreness_level ?? null,
      checkIn.current_pain ?? null,
      serializeJson(checkIn.changed_limitations),
      checkIn.available_time_minutes ?? null,
      checkIn.previous_session_feedback ?? null
    )
  }

  const result = await getCheckIn(hunterId, localDate)
  if (!result) throw new Error('Failed to save check-in')
  return result
}

export async function deleteCheckIn(hunterId: string, localDate: string): Promise<void> {
  const db = getDb()
  runMigrations(db)

  db.prepare('DELETE FROM daily_checkins WHERE hunter_id = ? AND local_date = ?').run(hunterId, localDate)
}
