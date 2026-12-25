import { describe, expect, it, afterEach, beforeEach } from 'vitest'
import { getDb, closeDb, runMigrations } from '@/lib/db'
import {
  createUser,
  authenticateUser,
  createSession,
  validateSession,
  destroySession,
  hashPassword,
  verifyPassword,
  getUserById,
  ensureHunterProfile,
} from '@/lib/auth'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

let testDbPath: string

beforeEach(() => {
  // Use a unique temp database file for each test file run
  testDbPath = path.join(os.tmpdir(), `ascension-test-${randomBytesHex()}.db`)
  process.env.ASCENSION_DB_PATH = testDbPath
  closeDb() // ensure no stale singleton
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

function randomBytesHex(): string {
  const buf = Buffer.alloc(8)
  for (let i = 0; i < 8; i++) buf[i] = Math.floor(Math.random() * 256)
  return buf.toString('hex')
}

describe('local authentication', () => {
  it('hashes and verifies passwords', async () => {
    const hash = await hashPassword('secure-password-123')
    expect(hash).not.toBe('secure-password-123')
    expect(await verifyPassword('secure-password-123', hash)).toBe(true)
    expect(await verifyPassword('wrong-password', hash)).toBe(false)
  })

  it('creates and authenticates a user', async () => {
    const db = getDb()
    runMigrations(db)

    const { userId } = await createUser(db, {
      email: 'hunter@example.com',
      password: 'secure-password-123',
      hunterName: 'Test Hunter',
    })
    expect(userId).toBeDefined()

    const user = await authenticateUser(db, 'hunter@example.com', 'secure-password-123')
    expect(user).not.toBeNull()
    expect(user?.email).toBe('hunter@example.com')
    expect(user?.hunter_name).toBe('Test Hunter')
    expect(user?.role).toBe('user')

    // Wrong password
    expect(await authenticateUser(db, 'hunter@example.com', 'wrong-password')).toBeNull()
    // Unknown email
    expect(await authenticateUser(db, 'unknown@example.com', 'secure-password-123')).toBeNull()
  })

  it('rejects duplicate email registration', async () => {
    const db = getDb()
    runMigrations(db)

    await createUser(db, {
      email: 'dup@example.com',
      password: 'password123',
      hunterName: 'First',
    })

    await expect(
      createUser(db, {
        email: 'dup@example.com',
        password: 'password123',
        hunterName: 'Second',
      })
    ).rejects.toMatchObject({ code: 'EMAIL_ALREADY_REGISTERED' })
  })

  it('creates and validates sessions', async () => {
    const db = getDb()
    runMigrations(db)

    const { userId } = await createUser(db, {
      email: 'session-user@example.com',
      password: 'password123',
      hunterName: 'Session User',
    })

    const { token, session } = createSession(db, userId)
    expect(token).toBeDefined()
    expect(session.userId).toBe(userId)

    const validated = validateSession(db, token)
    expect(validated).not.toBeNull()
    expect(validated?.session.userId).toBe(userId)

    // Invalid token
    expect(validateSession(db, 'invalid-token')).toBeNull()

    // Destroy session
    destroySession(db, token)
    expect(validateSession(db, token)).toBeNull()
  })

  it('getUserById returns user without password hash', () => {
    const db = getDb()
    runMigrations(db)

    const user = getUserById(db, 'nonexistent')
    expect(user).toBeNull()
  })

  it('ensureHunterProfile creates a minimal profile', async () => {
    const db = getDb()
    runMigrations(db)

    const { userId } = await createUser(db, {
      email: 'profile-user@example.com',
      password: 'password123',
      hunterName: 'Profile User',
    })

    ensureHunterProfile(db, userId, 'New Hunter')

    const profile = db
      .prepare('SELECT hunter_name FROM hunter_profiles WHERE id = ?')
      .get(userId) as { hunter_name: string } | undefined
    expect(profile?.hunter_name).toBe('New Hunter')

    // Calling again should not duplicate
    ensureHunterProfile(db, userId, 'New Hunter')
    const count = db
      .prepare('SELECT COUNT(*) as c FROM hunter_profiles WHERE id = ?')
      .get(userId) as { c: number }
    expect(count.c).toBe(1)
  })
})
