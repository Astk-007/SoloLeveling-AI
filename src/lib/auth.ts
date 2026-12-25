import { randomBytes, createHash, timingSafeEqual } from 'crypto'
import { type Db } from './db'
import { compare, hash } from 'bcryptjs'

const SALT_ROUNDS = 12
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 days

export interface SessionUser {
  id: string
  email: string
  hunter_name: string
  role: string
}

export interface AuthSession {
  id: string
  userId: string
  tokenHash: string
  expiresAt: string
}

/**
 * Hash a plaintext password using bcrypt.
 */
export async function hashPassword(password: string): Promise<string> {
  return hash(password, SALT_ROUNDS)
}

/**
 * Verify a plaintext password against a stored hash.
 */
export async function verifyPassword(password: string, hashed: string): Promise<boolean> {
  return compare(password, hashed)
}

/**
 * Generate a secure random session token and its hash.
 * Returns the raw token (to show the user once, e.g. in a cookie) and its hash (to store).
 */
export function generateSessionToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString('hex')
  const tokenHash = createHash('sha256').update(token).digest('hex')
  return { token, tokenHash }
}

/**
 * Create a user account. Returns the new user's id.
 */
export async function createUser(db: Db, input: {
  email: string
  password: string
  hunterName: string
}): Promise<{ userId: string; email: string }> {
  const existing = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(input.email) as { id: string } | undefined

  if (existing) {
    const error = new Error('Email already registered') as Error & { code?: string }
    error.code = 'EMAIL_ALREADY_REGISTERED'
    throw error
  }

  const passwordHash = await hashPassword(input.password)
  const id = randomBytes(16).toString('hex')

  const insert = db.prepare(
    `INSERT INTO users (id, email, password_hash, hunter_name, role, email_verified)
     VALUES (?, ?, ?, ?, 'user', 1)`
  )
  insert.run(id, input.email, passwordHash, input.hunterName)

  return { userId: id, email: input.email }
}

/**
 * Authenticate a user by email and password. Returns the user record without the password hash.
 */
export async function authenticateUser(db: Db, email: string, password: string): Promise<SessionUser | null> {
  const user = db
    .prepare('SELECT id, email, password_hash, hunter_name, role FROM users WHERE email = ?')
    .get(email) as {
      id: string
      email: string
      password_hash: string
      hunter_name: string
      role: string
    } | undefined

  if (!user) return null

  const valid = await verifyPassword(password, user.password_hash)
  if (!valid) return null

  return {
    id: user.id,
    email: user.email,
    hunter_name: user.hunter_name,
    role: user.role,
  }
}

/**
 * Create a session for a user. Returns the raw session token (to be set as a cookie).
 */
export function createSession(db: Db, userId: string): { token: string; session: AuthSession } {
  const { token, tokenHash } = generateSessionToken()
  const id = randomBytes(16).toString('hex')
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString()

  const insert = db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at)
     VALUES (?, ?, ?, ?)`
  )
  insert.run(id, userId, tokenHash, expiresAt)

  const session: AuthSession = { id, userId, tokenHash, expiresAt }
  return { token, session }
}

/**
 * Validate a session token. Returns the session + user if valid, null otherwise.
 * Also deletes expired sessions.
 */
export function validateSession(
  db: Db,
  token: string
): { session: AuthSession; user: SessionUser } | null {
  const tokenHash = createHash('sha256').update(token).digest('hex')

  // Clean up expired sessions first
  db.prepare('DELETE FROM sessions WHERE expires_at < datetime(\'now\')').run()

  const session = db
    .prepare(
      `SELECT s.id, s.user_id, s.token_hash, s.expires_at
       FROM sessions s
       WHERE s.token_hash = ? AND s.expires_at > datetime('now')`
    )
    .get(tokenHash) as {
      id: string
      user_id: string
      token_hash: string
      expires_at: string
    } | undefined

  if (!session) return null

  // Constant-time comparison to prevent timing attacks
  const expected = Buffer.from(tokenHash, 'hex')
  const actual = Buffer.from(session.token_hash, 'hex')
  if (!timingSafeEqual(expected, actual)) return null

  const user = db
    .prepare('SELECT id, email, hunter_name, role FROM users WHERE id = ?')
    .get(session.user_id) as {
      id: string
      email: string
      hunter_name: string
      role: string
    } | undefined

  if (!user) return null

  return {
    session: {
      id: session.id,
      userId: session.user_id,
      tokenHash: session.token_hash,
      expiresAt: session.expires_at,
    },
    user: {
      id: user.id,
      email: user.email,
      hunter_name: user.hunter_name,
      role: user.role,
    },
  }
}

/**
 * Delete a session by token hash.
 */
export function destroySession(db: Db, token: string): void {
  const tokenHash = createHash('sha256').update(token).digest('hex')
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash)
}

/**
 * Delete all sessions for a user (e.g. on password change or account deletion).
 */
export function destroyAllUserSessions(db: Db, userId: string): void {
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId)
}

/**
 * Get a user by email without exposing the password hash.
 */
export function getUserByEmail(db: Db, email: string): SessionUser | null {
  const user = db
    .prepare('SELECT id, email, hunter_name, role FROM users WHERE email = ?')
    .get(email) as {
      id: string
      email: string
      hunter_name: string
      role: string
    } | undefined

  return user ?? null
}

/**
 * Get a user by id without exposing the password hash.
 */
export function getUserById(db: Db, userId: string): SessionUser | null {
  const user = db
    .prepare('SELECT id, email, hunter_name, role FROM users WHERE id = ?')
    .get(userId) as {
      id: string
      email: string
      hunter_name: string
      role: string
    } | undefined

  return user ?? null
}

/**
 * Ensure a hunter_profiles row exists for a user. Creates a minimal profile
 * if one doesn't exist yet (used after registration).
 */
export function ensureHunterProfile(db: Db, userId: string, hunterName: string): void {
  const existing = db
    .prepare('SELECT id FROM hunter_profiles WHERE id = ?')
    .get(userId) as { id: string } | undefined

  if (existing) return

  db.prepare(
    `INSERT INTO hunter_profiles (id, hunter_name, age, timezone, preferred_units,
       fitness_level, training_experience, current_activity)
     VALUES (?, ?, 18, 'UTC', 'metric', 'beginner', 'none', 'sedentary')`
  ).run(userId, hunterName)
}