import { describe, expect, it, afterEach } from 'vitest'
import { getDb, closeDb, runMigrations, serializeJson, deserializeJson } from '@/lib/db'

describe('SQLite database layer', () => {
  afterEach(() => {
    closeDb()
  })

  it('initializes and runs migrations', () => {
    const db = getDb()
    runMigrations(db)

    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
      .all() as { name: string }[]

    const tableNames = tables.map((t) => t.name)
    expect(tableNames).toContain('users')
    expect(tableNames).toContain('sessions')
    expect(tableNames).toContain('hunter_profiles')
    expect(tableNames).toContain('daily_checkins')
    expect(tableNames).toContain('exercise_catalogue')
    expect(tableNames).toContain('quests')
    expect(tableNames).toContain('session_logs')
    expect(tableNames).toContain('xp_ledger')
    expect(tableNames).toContain('analysis_insights')
    expect(tableNames).toContain('adaptation_decisions')
    expect(tableNames).toContain('daily_reports')
    expect(tableNames).toContain('weekly_reports')
    expect(tableNames).toContain('scheduler_jobs')
    expect(tableNames).toContain('schema_migrations')
  })

  it('tracks applied migrations and is idempotent', () => {
    const db = getDb()
    runMigrations(db)

    let migrations = db
      .prepare('SELECT * FROM schema_migrations')
      .all() as { version: number }[]
    expect(migrations.length).toBeGreaterThan(0)

    // Running again should not duplicate migrations
    runMigrations(db)
    migrations = db
      .prepare('SELECT * FROM schema_migrations')
      .all() as { version: number }[]
    expect(migrations.length).toBe(2)
  })

  it('includes password_reset_tokens migration (version 2)', () => {
    const db = getDb()
    runMigrations(db)

    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
      .all() as { name: string }[]
    const tableNames = tables.map((t) => t.name)
    expect(tableNames).toContain('password_reset_tokens')
  })

  it('serializes and deserializes JSON', () => {
    const obj = { a: 1, b: [1, 2, 3], c: null }
    const serialized = serializeJson(obj)
    expect(serialized).toBe(JSON.stringify(obj))
    expect(deserializeJson(serialized)).toEqual(obj)

    expect(serializeJson(null)).toBeNull()
    expect(deserializeJson(null)).toBeNull()
    expect(deserializeJson('not json')).toBeNull()
  })
})
