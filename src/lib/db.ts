import Database from 'better-sqlite3'
import fs from 'fs'
import path from 'path'

/**
 * Resolve the path to the local SQLite database file.
 *
 * Desktop (Electron): stored in the app's user data directory so data
 * persists across restarts and is not bundled with the application.
 * Website (Next.js): stored under the project's data directory.
 */
export function getDbPath(): string {
  // Allow override via environment variable for deployment flexibility
  if (process.env.ASCENSION_DB_PATH) {
    return process.env.ASCENSION_DB_PATH
  }

  // When running under Electron, the main process can set this global.
  const electronDbPath = (globalThis as unknown as { __ASCENSION_DB_PATH__?: string }).__ASCENSION_DB_PATH__
  if (typeof electronDbPath === 'string') {
    return electronDbPath
  }

  // Default: a data directory next to the project
  const dataDir = path.join(process.cwd(), 'data')
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true })
  }
  return path.join(dataDir, 'ascension.db')
}

// Singleton database connection
let dbInstance: Database.Database | null = null

export function getDb(): Database.Database {
  if (dbInstance) return dbInstance

  const dbPath = getDbPath()
  const db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  dbInstance = db
  return db
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close()
    dbInstance = null
  }
}

/**
 * Run all pending schema migrations. Idempotent — safe to call on every
 * application start. Migration files are plain SQL executed in order.
 */
export function runMigrations(db: Database.Database = getDb()): void {
  // Ensure migration tracking table exists
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `)

  const appliedRows = db
    .prepare('SELECT version FROM schema_migrations')
    .all() as { version: number }[]
  const applied = new Set(appliedRows.map((row) => row.version))

  const migrations: { version: number; name: string; sql: string }[] = [
    {
      version: 1,
      name: 'initial_schema',
      sql: `
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          hunter_name TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'user',
          email_verified INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS sessions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          token_hash TEXT NOT NULL UNIQUE,
          expires_at TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
        CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
        CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

        CREATE TABLE IF NOT EXISTS hunter_profiles (
          id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          hunter_name TEXT NOT NULL,
          age INTEGER NOT NULL CHECK (age >= 18),
          sex TEXT CHECK (sex IN ('male', 'female', 'unspecified')),
          timezone TEXT NOT NULL,
          preferred_units TEXT NOT NULL CHECK (preferred_units IN ('metric', 'imperial')),
          height_cm REAL,
          weight_kg REAL,
          fitness_level TEXT NOT NULL,
          training_experience TEXT NOT NULL,
          current_activity TEXT NOT NULL,
          self_reported_strength TEXT,
          comfortable_variants TEXT,
          equipment TEXT,
          training_location TEXT,
          movement_preferences TEXT,
          disliked_exercises TEXT,
          total_daily_time_minutes INTEGER,
          workout_time_budget_minutes INTEGER,
          preferred_training_days TEXT,
          rest_day_preferences TEXT,
          typical_sleep_time TEXT,
          typical_wake_time TEXT,
          sleep_quality TEXT,
          fitness_goals TEXT,
          goal_priorities TEXT,
          goal_time_horizon TEXT,
          dietary_preferences TEXT,
          food_allergies TEXT,
          injuries TEXT,
          pain_notes TEXT,
          physical_limitations TEXT,
          movements_to_avoid TEXT,
          professional_restrictions TEXT,
          personal_dev_goals TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS daily_checkins (
          id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
          hunter_id TEXT NOT NULL REFERENCES hunter_profiles(id) ON DELETE CASCADE,
          local_date TEXT NOT NULL,
          sleep_duration_minutes INTEGER,
          sleep_quality INTEGER CHECK (sleep_quality BETWEEN 1 AND 5),
          energy_level INTEGER CHECK (energy_level BETWEEN 1 AND 5),
          fatigue_level INTEGER CHECK (fatigue_level BETWEEN 1 AND 5),
          soreness_level INTEGER CHECK (soreness_level BETWEEN 1 AND 5),
          current_pain TEXT,
          changed_limitations TEXT,
          available_time_minutes INTEGER,
          previous_session_feedback TEXT CHECK (previous_session_feedback IN ('easy', 'appropriate', 'too_difficult', 'none')),
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          UNIQUE (hunter_id, local_date)
        );

        CREATE INDEX IF NOT EXISTS idx_daily_checkins_hunter_date ON daily_checkins(hunter_id, local_date DESC);

        CREATE TABLE IF NOT EXISTS exercise_catalogue (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          category TEXT NOT NULL,
          required_equipment TEXT,
          movement_requirements TEXT,
          impact_level TEXT NOT NULL CHECK (impact_level IN ('low', 'moderate', 'high')),
          restriction_tags TEXT,
          exclusion_tags TEXT,
          instructions TEXT NOT NULL,
          form_cues TEXT,
          breathing_cues TEXT,
          stop_conditions TEXT,
          dose_options TEXT NOT NULL,
          rest_interval_seconds INTEGER,
          expected_duration_minutes INTEGER,
          easier_variants TEXT,
          permitted_progressions TEXT,
          reference_sources TEXT,
          review_status TEXT NOT NULL CHECK (review_status IN ('authored', 'reviewed', 'validated')),
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE INDEX IF NOT EXISTS idx_exercise_catalogue_category ON exercise_catalogue(category);

        CREATE TABLE IF NOT EXISTS quests (
          id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
          hunter_id TEXT NOT NULL REFERENCES hunter_profiles(id) ON DELETE CASCADE,
          plan_version INTEGER NOT NULL,
          local_date TEXT NOT NULL,
          title TEXT NOT NULL,
          purpose TEXT NOT NULL,
          source_evidence TEXT,
          activity_ids TEXT,
          prescription TEXT NOT NULL,
          estimated_total_minutes INTEGER,
          completion_criteria TEXT NOT NULL,
          allowed_alternatives TEXT,
          xp_budget INTEGER NOT NULL,
          status TEXT NOT NULL CHECK (status IN ('generated', 'accepted', 'in_progress', 'completed', 'partially_completed', 'skipped', 'superseded', 'expired')),
          ai_narrative TEXT,
          explanation TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          UNIQUE (hunter_id, local_date, plan_version)
        );

        CREATE INDEX IF NOT EXISTS idx_quests_hunter_date ON quests(hunter_id, local_date DESC);
        CREATE INDEX IF NOT EXISTS idx_quests_status ON quests(status);

        CREATE TABLE IF NOT EXISTS session_logs (
          id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
          quest_id TEXT NOT NULL REFERENCES quests(id) ON DELETE CASCADE,
          hunter_id TEXT NOT NULL REFERENCES hunter_profiles(id) ON DELETE CASCADE,
          activity_id TEXT NOT NULL,
          variant_id TEXT,
          sets_completed INTEGER,
          reps_completed TEXT,
          duration_seconds INTEGER,
          distance_meters REAL,
          load_kg REAL,
          planned_sets INTEGER,
          planned_reps TEXT,
          planned_duration_seconds INTEGER,
          planned_load_kg REAL,
          rpe INTEGER CHECK (rpe BETWEEN 1 AND 10),
          discomfort_level INTEGER CHECK (discomfort_level BETWEEN 0 AND 10),
          notes TEXT,
          started_at TEXT NOT NULL,
          completed_at TEXT,
          paused_at TEXT,
          resumed_at TEXT,
          status TEXT NOT NULL CHECK (status IN ('in_progress', 'completed', 'paused', 'stopped', 'skipped')),
          skip_reason TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE INDEX IF NOT EXISTS idx_session_logs_hunter_started ON session_logs(hunter_id, started_at DESC);

        CREATE TABLE IF NOT EXISTS xp_ledger (
          id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
          hunter_id TEXT NOT NULL REFERENCES hunter_profiles(id) ON DELETE CASCADE,
          event_key TEXT NOT NULL UNIQUE,
          event_type TEXT NOT NULL,
          xp_amount INTEGER NOT NULL,
          reference_id TEXT,
          reference_type TEXT,
          description TEXT NOT NULL,
          metadata TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS analysis_insights (
          id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
          hunter_id TEXT NOT NULL REFERENCES hunter_profiles(id) ON DELETE CASCADE,
          insight_type TEXT NOT NULL,
          time_window_days INTEGER NOT NULL,
          calculation_version TEXT NOT NULL,
          confidence TEXT NOT NULL CHECK (confidence IN ('low', 'medium', 'high')),
          evidence_ids TEXT,
          value REAL,
          description TEXT,
          metadata TEXT,
          computed_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS adaptation_decisions (
          id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
          hunter_id TEXT NOT NULL REFERENCES hunter_profiles(id) ON DELETE CASCADE,
          quest_id TEXT REFERENCES quests(id) ON DELETE SET NULL,
          policy_version TEXT NOT NULL,
          decision_type TEXT NOT NULL,
          previous_value TEXT,
          next_value TEXT,
          reason TEXT NOT NULL,
          supporting_observations TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS daily_reports (
          id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
          hunter_id TEXT NOT NULL REFERENCES hunter_profiles(id) ON DELETE CASCADE,
          local_date TEXT NOT NULL,
          revision INTEGER NOT NULL DEFAULT 1,
          planned_activities TEXT,
          completed_activities TEXT,
          partial_activities TEXT,
          missed_activities TEXT,
          skipped_activities TEXT,
          recovery_activities TEXT,
          xp_earned INTEGER,
          recovery_data TEXT,
          evidenced_win TEXT,
          priority TEXT,
          next_action TEXT,
          uncertainty_notes TEXT,
          generated_at TEXT NOT NULL DEFAULT (datetime('now')),
          UNIQUE (hunter_id, local_date, revision)
        );

        CREATE TABLE IF NOT EXISTS weekly_reports (
          id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
          hunter_id TEXT NOT NULL REFERENCES hunter_profiles(id) ON DELETE CASCADE,
          week_start_date TEXT NOT NULL,
          week_end_date TEXT NOT NULL,
          revision INTEGER NOT NULL DEFAULT 1,
          comparison_data TEXT,
          biggest_improvement TEXT,
          weakest_area TEXT,
          training_adherence REAL,
          rest_adherence REAL,
          schedule_fit REAL,
          performance_changes TEXT,
          workload_adjustments TEXT,
          next_week_strategy TEXT,
          generated_at TEXT NOT NULL DEFAULT (datetime('now')),
          UNIQUE (hunter_id, week_start_date, revision)
        );

        CREATE TABLE IF NOT EXISTS scheduler_jobs (
          id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
          job_key TEXT NOT NULL UNIQUE,
          job_type TEXT NOT NULL,
          status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed')),
          payload TEXT,
          result TEXT,
          error TEXT,
          attempts INTEGER NOT NULL DEFAULT 0,
          max_attempts INTEGER NOT NULL DEFAULT 3,
          scheduled_for TEXT NOT NULL,
          started_at TEXT,
          completed_at TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE INDEX IF NOT EXISTS idx_scheduler_jobs_status_scheduled ON scheduler_jobs(status, scheduled_for);
      `,
    },
    {
      version: 2,
      name: 'password_reset_tokens',
      sql: `
        CREATE TABLE IF NOT EXISTS password_reset_tokens (
          id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          token_hash TEXT NOT NULL UNIQUE,
          expires_at TEXT NOT NULL,
          used_at TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_id ON password_reset_tokens(user_id);
        CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_token_hash ON password_reset_tokens(token_hash);
        CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_expires_at ON password_reset_tokens(expires_at);
      `,
    },
  ]

  const insertMigration = db.prepare(
    'INSERT INTO schema_migrations (version, name) VALUES (?, ?)'
  )

  const tx = db.transaction(() => {
    for (const migration of migrations) {
      if (applied.has(migration.version)) continue
      db.exec(migration.sql)
      insertMigration.run(migration.version, migration.name)
    }
  })

  tx()
}

/**
 * Helper: serialize a JSON-serializable value for storage in SQLite TEXT columns.
 */
export function serializeJson(value: unknown): string | null {
  if (value === null || value === undefined) return null
  return JSON.stringify(value)
}

/**
 * Helper: parse a stored JSON string back into an object.
 */
export function deserializeJson<T = unknown>(value: string | null): T | null {
  if (!value) return null
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

export type Db = Database.Database